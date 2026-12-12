import { describe, expect, it } from 'vitest';

import { AirfiInformationService } from '../../src/services';

const { getVersionString } = AirfiInformationService;

describe('AirfiInformationService.getVersionString', () => {
  it.each([
    [100, '1.0.0'],
    [165, '1.6.5'],
    [270, '2.7.0'],
    [310, '3.1.0'],
    ['310', '3.1.0'],
  ])('reads %j as version %s', (value, version) => {
    expect(getVersionString(value)).toBe(version);
  });

  it.each([0, undefined, null, ''])(
    'reads the missing value %j as 0.0.0',
    (value) => {
      expect(getVersionString(value as unknown as number)).toBe('0.0.0');
    }
  );
});
