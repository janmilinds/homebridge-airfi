import { describe, expect, it } from 'vitest';

import { AirfiFanService } from '../../src/services';

// The conversions are private; bracket access keeps their types.
/* eslint-disable dot-notation */
const convertActiveState = AirfiFanService['convertActiveState'];
const convertRotationSpeed = AirfiFanService['convertRotationSpeed'];
/* eslint-enable dot-notation */

describe('AirfiFanService', () => {
  describe('convertActiveState', () => {
    it('shows home (0) as Active and away (1) as inactive', () => {
      expect(convertActiveState(0)).toBe(1);
      expect(convertActiveState(1)).toBe(0);
    });
  });

  describe('convertRotationSpeed', () => {
    it.each([
      [0, 0],
      [1, 20],
      [2, 40],
      [3, 60],
      [4, 80],
      [5, 100],
    ])('reads speed %i as %i %', (speed, percentage) => {
      expect(convertRotationSpeed(speed, 'read')).toBe(percentage);
    });

    it.each([
      [1, 1],
      [20, 1],
      [21, 2],
      [40, 2],
      [41, 3],
      [60, 3],
      [80, 4],
      [99, 5],
      [100, 5],
    ])('writes %i % as speed %i', (percentage, speed) => {
      expect(convertRotationSpeed(percentage, 'write')).toBe(speed);
    });
  });
});
