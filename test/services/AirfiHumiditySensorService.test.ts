import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AirfiSimulator } from '../helpers/AirfiSimulator';
import { hap, requireService } from '../helpers/homebridge';
import { startAccessory } from '../helpers/platform';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

describe('AirfiHumiditySensorService', () => {
  let unit: AirfiSimulator;

  async function startHumiditySensor() {
    const { accessory } = await startAccessory();
    return requireService(
      accessory,
      hap.Service.HumiditySensor
    ).getCharacteristic(hap.Characteristic.CurrentRelativeHumidity);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    unit = new AirfiSimulator().install();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the extract air humidity', async () => {
    const humidity = await startHumiditySensor();

    expect(humidity.value).toBe(40);

    unit.set('3x00023', 55);
    await vi.advanceTimersByTimeAsync(65_000);

    expect(humidity.value).toBe(55);
  });

  // Known bug: map 1.5 has the humidity in 3x00014, but the plugin reads
  // 3x00023 on every map. Change this to `it` with the fix.
  it.fails('shows the extract air humidity on map 1.5', async () => {
    unit = new AirfiSimulator({ map: 150 }).install();

    const humidity = await startHumiditySensor();

    expect(humidity.value).toBe(40);
  });
});
