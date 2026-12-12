import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AirfiTemperatureSensorService } from '../../src/services';
import { AirfiSimulator } from '../helpers/AirfiSimulator';
import { hap, requireService } from '../helpers/homebridge';
import { startAccessory } from '../helpers/platform';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

const { convertTemperature } = AirfiTemperatureSensorService;

describe('AirfiTemperatureSensorService', () => {
  describe('convertTemperature', () => {
    it.each([
      [0, 0],
      [1, 0.1],
      [215, 21.5],
      [62803, 6280.3],
    ])('converts %i to %d °C', (value, celsius) => {
      expect(convertTemperature(value)).toBe(celsius);
    });

    it.each([NaN, Infinity, -Infinity])('converts %s to 0 °C', (value) => {
      expect(convertTemperature(value)).toBe(0);
    });

    // Regression test: negative values were 0.1 °C too high.
    it.each([
      [65535, -0.1],
      [65526, -1],
      [65336, -20],
      [62804, -273.2],
    ])('converts the signed value %i to %d °C', (value, celsius) => {
      expect(convertTemperature(value)).toBe(celsius);
    });
  });

  describe('in HomeKit', () => {
    let unit: AirfiSimulator;

    beforeEach(() => {
      vi.useFakeTimers();
      unit = new AirfiSimulator().install();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it.each([
      ['_outdoorAirTemp', '3x00004', 5],
      ['_extractAirTemp', '3x00006', 21.5],
      ['_exhaustAirTemp', '3x00007', 8],
      ['_supplyAirTemp', '3x00008', 17.5],
    ] as const)(
      'shows sensor %s from %s',
      async (subtype, registerAddress, celsius) => {
        const { accessory } = await startAccessory();
        const sensor = requireService(
          accessory,
          hap.Service.TemperatureSensor,
          subtype
        );
        const temperature = sensor.getCharacteristic(
          hap.Characteristic.CurrentTemperature
        );

        expect(temperature.value).toBe(celsius);

        unit.set(registerAddress, 123);
        await vi.advanceTimersByTimeAsync(65_000);

        // HAP rounds to its 0.1 step in floating point.
        expect(temperature.value).toBeCloseTo(12.3);
      }
    );

    it('shows a temperature below zero', async () => {
      unit.set('3x00004', 65436);

      const { accessory } = await startAccessory();
      const sensor = requireService(
        accessory,
        hap.Service.TemperatureSensor,
        '_outdoorAirTemp'
      );

      expect(
        sensor.getCharacteristic(hap.Characteristic.CurrentTemperature).value
      ).toBe(-10);
    });
  });
});
