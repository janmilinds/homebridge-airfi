import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AirfiInformationService } from '../../src/services';
import { AirfiSimulator } from '../helpers/AirfiSimulator';
import { hap, requireService } from '../helpers/homebridge';
import { startAccessory } from '../helpers/platform';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

const { getVersionString } = AirfiInformationService;

const {
  FirmwareRevision,
  HardwareRevision,
  Manufacturer,
  Model,
  SerialNumber,
} = hap.Characteristic;

describe('AirfiInformationService', () => {
  describe('getVersionString', () => {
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

  describe('in HomeKit', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      new AirfiSimulator({ hardware: 120, firmware: 310 }).install();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    async function startInformation() {
      const { accessory } = await startAccessory();
      return requireService(accessory, hap.Service.AccessoryInformation);
    }

    it('shows the manufacturer, model, serial number and software', async () => {
      const information = await startInformation();

      expect(information.getCharacteristic(Manufacturer).value).toBe('Airfi');
      expect(information.getCharacteristic(Model).value).toBe('Model 60');
      expect(information.getCharacteristic(SerialNumber).value).toBe(
        '12345678'
      );
      expect(information.getCharacteristic(FirmwareRevision).value).toBe(
        '3.1.0'
      );
    });

    it('answers a read of the hardware version', async () => {
      const information = await startInformation();

      await expect(
        information.getCharacteristic(HardwareRevision).handleGetRequest()
      ).resolves.toBe('1.2.0');
    });

    // Known bug: updateState updates the firmware version twice and never
    // the hardware version. Change this to `it` with the fix.
    it.fails('shows the hardware version', async () => {
      const information = await startInformation();

      expect(information.getCharacteristic(HardwareRevision).value).toBe(
        '1.2.0'
      );
    });
  });
});
