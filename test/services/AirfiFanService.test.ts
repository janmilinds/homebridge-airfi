import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AirfiFanService } from '../../src/services';
import { AirfiSimulator } from '../helpers/AirfiSimulator';
import { hap, requireService } from '../helpers/homebridge';
import { startAccessory } from '../helpers/platform';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

const { Active, RotationSpeed } = hap.Characteristic;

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

  describe('in HomeKit', () => {
    let unit: AirfiSimulator;

    async function startFan() {
      const { accessory } = await startAccessory();
      const fan = requireService(accessory, hap.Service.Fanv2);

      return {
        active: fan.getCharacteristic(Active),
        rotationSpeed: fan.getCharacteristic(RotationSpeed),
      };
    }

    beforeEach(() => {
      vi.useFakeTimers();
      unit = new AirfiSimulator().install();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('shows home as Active and the speed as a percentage', async () => {
      const { active, rotationSpeed } = await startFan();

      expect(active.value).toBe(Active.ACTIVE);
      expect(rotationSpeed.value).toBe(60);
      expect(rotationSpeed.props.minStep).toBe(20);
    });

    it('shows away as inactive', async () => {
      unit.set('4x00012', 1);

      const { active } = await startFan();

      expect(active.value).toBe(Active.INACTIVE);
    });

    it('writes away when switched off', async () => {
      const { active } = await startFan();

      await active.handleSetRequest(Active.INACTIVE);
      await vi.advanceTimersByTimeAsync(1000);

      expect(unit.writes).toEqual([[12, 1]]);
    });

    it('writes home when switched on', async () => {
      unit.set('4x00012', 1);
      const { active } = await startFan();

      const set = active.handleSetRequest(Active.ACTIVE);
      await vi.advanceTimersByTimeAsync(1000);
      await set;

      expect(unit.writes).toEqual([[12, 0]]);
    });

    it('writes nothing when the state does not change', async () => {
      const { active } = await startFan();

      await active.handleSetRequest(Active.ACTIVE);
      await vi.advanceTimersByTimeAsync(3000);

      expect(unit.writes).toEqual([]);
    });

    it.each([
      [20, 1],
      [40, 2],
      [80, 4],
      [100, 5],
    ])('writes %i % as speed %i', async (percentage, speed) => {
      const { rotationSpeed } = await startFan();

      await rotationSpeed.handleSetRequest(percentage);
      await vi.advanceTimersByTimeAsync(1000);

      expect(unit.writes).toEqual([[1, speed]]);
    });

    it('never writes speed 0, which HomeKit sends when switching off', async () => {
      const { rotationSpeed } = await startFan();

      await rotationSpeed.handleSetRequest(0);
      await vi.advanceTimersByTimeAsync(3000);

      expect(unit.writes).toEqual([]);
    });

    it('writes home before the speed when both are set while away', async () => {
      unit.set('4x00012', 1);
      const { active, rotationSpeed } = await startFan();

      const sets = Promise.all([
        active.handleSetRequest(Active.ACTIVE),
        rotationSpeed.handleSetRequest(80),
      ]);
      await vi.advanceTimersByTimeAsync(2000);
      await sets;

      expect(unit.writes).toEqual([
        [12, 0],
        [1, 4],
      ]);
    });

    it('shows changes made on the unit', async () => {
      const { active, rotationSpeed } = await startFan();

      unit.set('4x00001', 5).set('4x00012', 1);
      await vi.advanceTimersByTimeAsync(6000);

      expect(rotationSpeed.value).toBe(100);
      expect(active.value).toBe(Active.INACTIVE);
    });
  });
});
