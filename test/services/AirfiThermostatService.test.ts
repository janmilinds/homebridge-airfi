import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AirfiSimulator } from '../helpers/AirfiSimulator';
import { hap, requireService } from '../helpers/homebridge';
import { startAccessory } from '../helpers/platform';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

const {
  CurrentHeatingCoolingState,
  CurrentTemperature,
  TargetHeatingCoolingState,
  TargetTemperature,
  TemperatureDisplayUnits,
} = hap.Characteristic;

describe('AirfiThermostatService', () => {
  let unit: AirfiSimulator;

  async function startThermostat() {
    const { accessory } = await startAccessory();
    return requireService(accessory, hap.Service.Thermostat);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    unit = new AirfiSimulator().install();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the supply air setting and temperature', async () => {
    const thermostat = await startThermostat();

    expect(thermostat.getCharacteristic(TargetTemperature).value).toBe(18);
    expect(thermostat.getCharacteristic(CurrentTemperature).value).toBe(17.5);
  });

  it('offers 10–21 °C in whole degrees', async () => {
    const thermostat = await startThermostat();

    expect(thermostat.getCharacteristic(TargetTemperature).props).toMatchObject(
      { minValue: 10, maxValue: 21, minStep: 1 }
    );
  });

  it('always shows automatic mode in degrees Celsius', async () => {
    const thermostat = await startThermostat();

    await expect(
      thermostat.getCharacteristic(TargetHeatingCoolingState).handleGetRequest()
    ).resolves.toBe(TargetHeatingCoolingState.AUTO);
    await expect(
      thermostat
        .getCharacteristic(CurrentHeatingCoolingState)
        .handleGetRequest()
    ).resolves.toBe(CurrentHeatingCoolingState.OFF);
    await expect(
      thermostat.getCharacteristic(TemperatureDisplayUnits).handleGetRequest()
    ).resolves.toBe(TemperatureDisplayUnits.CELSIUS);
    expect(
      thermostat.getCharacteristic(TargetHeatingCoolingState).props.minValue
    ).toBe(TargetHeatingCoolingState.AUTO);
  });

  it('writes the setting and the supply air minimum', async () => {
    const thermostat = await startThermostat();

    await thermostat.getCharacteristic(TargetTemperature).handleSetRequest(20);
    await vi.advanceTimersByTimeAsync(1000);

    expect(unit.writes).toEqual([
      [5, 200],
      [50, 20],
    ]);
  });

  it('writes only the setting before map 2.1', async () => {
    unit = new AirfiSimulator({ map: 200 }).install();
    const thermostat = await startThermostat();

    await thermostat.getCharacteristic(TargetTemperature).handleSetRequest(20);
    await vi.advanceTimersByTimeAsync(1000);

    expect(unit.writes).toEqual([[5, 200]]);
  });

  it('writes nothing when the setting does not change', async () => {
    const thermostat = await startThermostat();

    await thermostat.getCharacteristic(TargetTemperature).handleSetRequest(18);
    await vi.advanceTimersByTimeAsync(6000);

    expect(unit.writes).toEqual([]);
  });

  it('keeps the supply air minimum in step with a setting made on the unit', async () => {
    const thermostat = await startThermostat();

    unit.set('4x00005', 200);
    await vi.advanceTimersByTimeAsync(6000);

    expect(thermostat.getCharacteristic(TargetTemperature).value).toBe(20);
    expect(unit.writes).toContainEqual([50, 20]);
  });

  it('leaves the supply air minimum alone before map 2.1', async () => {
    unit = new AirfiSimulator({ map: 200 }).install();
    await startThermostat();

    unit.set('4x00005', 200);
    await vi.advanceTimersByTimeAsync(6000);

    expect(unit.writes).toEqual([]);
  });
});
