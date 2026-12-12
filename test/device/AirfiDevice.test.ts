import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterType } from '../../src/constants';
import { AirfiDevice } from '../../src/device';
import { RegisterAddress } from '../../src/types';
import { AirfiSimulator, MAP_REGISTER_COUNTS } from '../helpers/AirfiSimulator';
import { mockLogger } from '../helpers/logger';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

describe('AirfiDevice', () => {
  let unit: AirfiSimulator;
  let log: ReturnType<typeof mockLogger>;
  let device: AirfiDevice;

  /** Lets the one-second sync loop tick the given number of times. */
  async function tick(times = 1) {
    await vi.advanceTimersByTimeAsync(times * 1000);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    unit = new AirfiSimulator().install();
    log = mockLogger();
    device = new AirfiDevice('192.168.1.10', 502, log, 'Airfi');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('initialize', () => {
    it('looks up the versions, then reads every register', async () => {
      await device.initialize();

      expect(unit.reads).toEqual([
        { type: RegisterType.Input, start: 1, length: 3 },
        { type: RegisterType.Holding, start: 1, length: 30 },
        { type: RegisterType.Holding, start: 31, length: 29 },
        { type: RegisterType.Input, start: 1, length: 30 },
        { type: RegisterType.Input, start: 31, length: 12 },
      ]);
      expect(device.hasFeature('saunaFunction')).toBe(true);
    });

    it.each(Object.keys(MAP_REGISTER_COUNTS).map(Number))(
      'reads no register past the end of map %i',
      async (map) => {
        unit = new AirfiSimulator({ map }).install();

        await device.initialize();

        expect(log.error).not.toHaveBeenCalled();
        expect(device.getRegisterValue('3x00003')).toBe(map);
      }
    );

    it('keeps a single sync loop when initialised again', async () => {
      await device.initialize();
      await device.initialize();

      expect(vi.getTimerCount()).toBe(1);
    });

    it('fails without starting the sync loop when the unit is unreachable', async () => {
      unit.connectError = new Error('connect EHOSTUNREACH');

      await expect(device.initialize()).rejects.toThrow('EHOSTUNREACH');
      expect(vi.getTimerCount()).toBe(0);
    });

    it('fails without starting the sync loop on software 3.2.0', async () => {
      unit = new AirfiSimulator({ firmware: 320 }).install();

      await expect(device.initialize()).rejects.toThrow('3.2.0');
      expect(unit.reads).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('getRegisterValue', () => {
    beforeEach(async () => {
      unit.set('3x00004', 215).set('4x00005', 180).set('4x00059', 7);
      await device.initialize();
    });

    it('returns input and holding register values by address', () => {
      expect(device.getRegisterValue('3x00004')).toBe(215);
      expect(device.getRegisterValue('4x00005')).toBe(180);
      expect(device.getRegisterValue('4x00059')).toBe(7);
    });

    it('returns 0 for a register that was not read', () => {
      expect(device.getRegisterValue('3x00043')).toBe(0);
      expect(device.getRegisterValue('4x00060')).toBe(0);
    });

    it.each(['4x0005', '5x00005', '4y00005', '4x000050'])(
      'logs an error for the malformed address %s',
      (address) => {
        expect(device.getRegisterValue(address as RegisterAddress)).toBe(-1);
        expect(log.error).toHaveBeenCalledWith(
          `Invalid register address format for "${address}"`
        );
      }
    );
  });

  describe('queueInsert', () => {
    it('updates the cached value at once', () => {
      device.queueInsert('4x00012', 1);

      expect(device.getRegisterValue('4x00012')).toBe(1);
      expect(unit.writes).toEqual([]);
    });

    it('refuses to write an input register', () => {
      device.queueInsert('3x00004' as RegisterAddress, 1);

      expect(log.error).toHaveBeenCalledWith(
        'Wrong write register type "3". Only holding register is writable'
      );
      expect(device.getRegisterValue('3x00004')).toBe(0);
    });

    it.each([NaN, Infinity, -Infinity])('refuses the value %s', (value) => {
      device.queueInsert('4x00005', 180);
      device.queueInsert('4x00005', value);

      expect(log.warn).toHaveBeenCalledWith(
        `Rejecting invalid value "${value}" for register "4x00005"`
      );
      expect(device.getRegisterValue('4x00005')).toBe(180);
    });
  });

  describe('sync loop', () => {
    beforeEach(async () => {
      await device.initialize();
      unit.reads.length = 0;
      unit.connections = 0;
    });

    it('connects and reads on every third tick only', async () => {
      await tick(2);
      expect(unit.connections).toBe(0);

      await tick();
      expect(unit.connections).toBe(1);
      expect(unit.reads).toHaveLength(4);

      await tick(3);
      expect(unit.connections).toBe(2);
      expect(unit.reads).toHaveLength(8);
    });

    it('reads values the unit changed', async () => {
      unit.set('3x00008', 172);

      await tick(3);

      expect(device.getRegisterValue('3x00008')).toBe(172);
    });

    it('writes a queued value on the next tick', async () => {
      device.queueInsert('4x00001', 4);

      await tick();

      expect(unit.writes).toEqual([[1, 4]]);
      expect(unit.reads).toEqual([]);
    });

    it('writes each queued register once with its latest value', async () => {
      device.queueInsert('4x00005', 190);
      device.queueInsert('4x00012', 1);
      device.queueInsert('4x00005', 200);

      await tick();
      await tick();

      expect(unit.writes).toEqual([
        [5, 200],
        [12, 1],
      ]);
    });

    it('writes before reading, so the read returns the new value', async () => {
      await tick(2);
      device.queueInsert('4x00001', 5);

      await tick();

      expect(unit.writes).toEqual([[1, 5]]);
      expect(unit.reads).toHaveLength(4);
      expect(device.getRegisterValue('4x00001')).toBe(5);
    });

    it('requests a restart when a sync fails', async () => {
      const restartRequired = vi.fn();
      device.on('restart-required', restartRequired);
      unit.readError = new Error('Timed out');

      await tick(3);

      expect(log.error).toHaveBeenCalledWith(
        'Device sync failed: Unable to read register - "Timed out"'
      );
      expect(restartRequired).toHaveBeenCalledWith(10);
    });

    it('requests a restart when the previous sync is still running', async () => {
      const restartRequired = vi.fn();
      device.on('restart-required', restartRequired);
      device.queueInsert('4x00001', 3);

      // The first sync is still connecting when the second one starts.
      const running = device.deviceSync();
      await device.deviceSync();
      await running;

      expect(log.warn).toHaveBeenCalledWith(
        'Airfi is busy completing previous operations'
      );
      expect(restartRequired).toHaveBeenCalledWith(10);
    });
  });

  describe('restartSync', () => {
    beforeEach(async () => {
      await device.initialize();
      unit.connections = 0;
    });

    it('pauses the sync loop for the given time', async () => {
      const restarted = device.restartSync(10);

      await tick(9);
      expect(unit.connections).toBe(0);

      await tick(1);
      await restarted;
      expect(log.info).toHaveBeenCalledWith('Device data sync restarted');

      await tick(1);
      expect(unit.connections).toBe(1);
    });

    // Regression test for #43 and #45: syncs piled up and the Home app
    // stopped responding.
    it('keeps a single sync loop when restarts overlap', async () => {
      const restarts = [device.restartSync(10), device.restartSync(10)];
      await tick(10);
      await Promise.all(restarts);

      expect(log.warn).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(1);
    });

    it('keeps a single sync loop after consecutive restarts', async () => {
      for (let i = 0; i < 3; i++) {
        const restarted = device.restartSync(10);
        await tick(10);
        await restarted;
      }

      expect(vi.getTimerCount()).toBe(1);
    });
  });
});
