import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterAddress } from '../../src/types';
import { AirfiSimulator } from '../helpers/AirfiSimulator';
import { hap, requireService } from '../helpers/homebridge';
import { startAccessory } from '../helpers/platform';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

const SWITCHES: [string, RegisterAddress, number][] = [
  ['_fireplace', '4x00058', 58],
  ['_boosted_cooling', '4x00051', 51],
  ['_sauna', '4x00057', 57],
];

describe('AirfiSwitchService', () => {
  let unit: AirfiSimulator;

  async function startSwitch(subtype: string) {
    const { accessory } = await startAccessory({
      exposeBoostedCoolingSwitch: true,
      exposeFireplaceFunctionSwitch: true,
      exposeSaunaFunctionSwitch: true,
    });

    return requireService(
      accessory,
      hap.Service.Switch,
      subtype
    ).getCharacteristic(hap.Characteristic.On);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    unit = new AirfiSimulator().install();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe.each(SWITCHES)('%s', (subtype, registerAddress, address) => {
    it('shows the state of the function', async () => {
      const on = await startSwitch(subtype);

      expect(on.value).toBe(false);

      unit.set(registerAddress, 1);
      await vi.advanceTimersByTimeAsync(6000);

      expect(on.value).toBe(true);
    });

    it('switches the function on', async () => {
      const on = await startSwitch(subtype);

      await on.handleSetRequest(true);
      await vi.advanceTimersByTimeAsync(1000);

      expect(unit.writes).toEqual([[address, 1]]);
    });

    it('switches the function off', async () => {
      unit.set(registerAddress, 1);
      const on = await startSwitch(subtype);

      await on.handleSetRequest(false);
      await vi.advanceTimersByTimeAsync(1000);

      expect(unit.writes).toEqual([[address, 0]]);
    });
  });
});
