import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AirfiAirHandlingUnitAccessory } from '../../src/accessory';
import { AirfiHomebridgePlatform } from '../../src/AirfiHomebridgePlatform';
import { AirfiDeviceContext } from '../../src/types';
import { AirfiSimulator, FakeModbusRTU } from '../helpers/AirfiSimulator';
import { createApi, hap, PlatformAccessory } from '../helpers/homebridge';
import { mockLogger } from '../helpers/logger';
import {
  DEVICE_CONFIG,
  platformConfig,
  startAccessory,
  startPlatform,
} from '../helpers/platform';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

const NAME = 'Airfi Model 60 12345678';

describe('AirfiAirHandlingUnitAccessory', () => {
  let unit: AirfiSimulator;

  beforeEach(() => {
    vi.useFakeTimers();
    unit = new AirfiSimulator().install();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('initialisation retries', () => {
    beforeEach(() => {
      unit.connectError = new Error('connect EHOSTUNREACH');
    });

    it('retries after 15, 30 and then every 60 seconds', async () => {
      const connect = vi.spyOn(FakeModbusRTU.prototype, 'connectTCP');
      const { log } = startPlatform();

      const attempts: number[] = [];
      for (const seconds of [14, 1, 29, 1, 59, 1, 59, 1]) {
        await vi.advanceTimersByTimeAsync(seconds * 1000);
        attempts.push(connect.mock.calls.length);
      }

      expect(attempts).toEqual([1, 2, 2, 3, 3, 4, 4, 5]);
      expect(log.info).toHaveBeenCalledWith(
        `Retrying connection to "${NAME}" in 15 seconds...`
      );
      expect(log.info).toHaveBeenCalledWith(
        `Retrying connection to "${NAME}" in 30 seconds...`
      );
      expect(log.info).toHaveBeenCalledWith(
        `Retrying connection to "${NAME}" in 60 seconds...`
      );
    });

    it('logs the number of retries once the unit answers', async () => {
      const { log } = startPlatform();

      await vi.advanceTimersByTimeAsync(15_000);
      unit.connectError = undefined;
      await vi.advanceTimersByTimeAsync(30_000);

      expect(log.info).toHaveBeenCalledWith(
        `Successfully connected to "${NAME}" after 2 retry attempt(s)`
      );
    });

    it('stops retrying after 15 minutes', async () => {
      const connect = vi.spyOn(FakeModbusRTU.prototype, 'connectTCP');
      const { log } = startPlatform();

      // The attempt due last before the 15 minutes are up may end after them.
      await vi.advanceTimersByTimeAsync(16 * 60_000);
      const attempts = connect.mock.calls.length;
      await vi.advanceTimersByTimeAsync(60 * 60_000);

      expect(connect).toHaveBeenCalledTimes(attempts);
      expect(log.error).toHaveBeenCalledWith(
        `Failed to initialize "${NAME}" after 15 minutes of retries: ` +
          'connect EHOSTUNREACH'
      );
    });

    it('stops retrying when destroyed', async () => {
      const connect = vi.spyOn(FakeModbusRTU.prototype, 'connectTCP');
      const platform = new AirfiHomebridgePlatform(
        mockLogger(),
        platformConfig(),
        createApi()
      );
      const platformAccessory = new PlatformAccessory<AirfiDeviceContext>(
        NAME,
        hap.uuid.generate(DEVICE_CONFIG.serialNumber)
      );
      platformAccessory.context = { config: DEVICE_CONFIG };

      const accessory = new AirfiAirHandlingUnitAccessory(
        platformAccessory,
        platform
      );
      await vi.advanceTimersByTimeAsync(0);
      accessory.destroy();
      await vi.advanceTimersByTimeAsync(60_000);

      expect(connect).toHaveBeenCalledOnce();
    });
  });

  it('restarts the sync loop after a failed sync', async () => {
    const { log } = await startAccessory();

    unit.readError = new Error('Timed out');
    await vi.advanceTimersByTimeAsync(3000);

    expect(log.warn).toHaveBeenCalledWith(
      'Restarting device data sync in 10 seconds...'
    );

    unit.readError = undefined;
    await vi.advanceTimersByTimeAsync(10_000);

    expect(log.info).toHaveBeenCalledWith('Device data sync restarted');

    const reads = unit.reads.length;
    await vi.advanceTimersByTimeAsync(1000);

    expect(unit.reads).toHaveLength(reads + 4);
  });
});
