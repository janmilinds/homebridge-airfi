import { describe, expect, it } from 'vitest';

import { AirfiTemperatureSensorService } from '../../src/services';

const { convertTemperature } = AirfiTemperatureSensorService;

describe('AirfiTemperatureSensorService.convertTemperature', () => {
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

  // Known bug: negative values are off by 0.1 °C because the conversion
  // subtracts 65535 instead of 65536. Change these to `it.each` with the fix.
  it.fails.each([
    [65535, -0.1],
    [65526, -1],
    [65336, -20],
    [62804, -273.2],
  ])('converts the signed value %i to %d °C', (value, celsius) => {
    expect(convertTemperature(value)).toBe(celsius);
  });
});
