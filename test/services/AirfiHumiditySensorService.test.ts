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

  // Regression test: map 1.5 has the humidity in 3x00014, but 3x00023 was
  // read on every map.
  it('shows the extract air humidity on map 1.5', async () => {
    unit = new AirfiSimulator({ map: 150 }).install();
    unit.set('3x00023', 99);

    const humidity = await startHumiditySensor();

    expect(humidity.value).toBe(40);

    unit.set('3x00014', 55);
    await vi.advanceTimersByTimeAsync(65_000);

    expect(humidity.value).toBe(55);
  });
});
