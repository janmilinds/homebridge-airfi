import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PLATFORM_NAME, PLUGIN_NAME } from '../src/settings';
import { AirfiPlatformConfig } from '../src/types';
import { AirfiSimulator } from './helpers/AirfiSimulator';
import { hap, PlatformAccessory } from './helpers/homebridge';
import {
  DEVICE_CONFIG,
  platformConfig,
  startAccessory,
  startPlatform,
} from './helpers/platform';

vi.mock('modbus-serial', () => import('./helpers/modbusSerialMock.js'));

describe('AirfiHomebridgePlatform', () => {
  let unit: AirfiSimulator;

  beforeEach(() => {
    vi.useFakeTimers();
    unit = new AirfiSimulator().install();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('configuration', () => {
    it('accepts a valid configuration', () => {
      const { api, log } = startPlatform();

      expect(log.error).not.toHaveBeenCalled();
      expect(api.listenerCount('didFinishLaunching')).toBe(1);
    });

    it.each<[string, AirfiPlatformConfig, string]>([
      [
        'a missing host',
        platformConfig({ host: undefined }),
        'Property "devices[0]" requires property "host"',
      ],
      [
        'a host name',
        platformConfig({ host: 'airfi.local' }),
        'Property "devices[0].host" does not conform to the "ipv4" format',
      ],
      [
        'a port out of range',
        platformConfig({ port: 70000 }),
        'Property "devices[0].port" must be less than or equal to 65535',
      ],
      [
        'an unknown model',
        platformConfig({ model: 'Model 70' }),
        'Property "devices[0].model" is not exactly one from "Model 60",' +
          '"Model 100","Model 130","Model 150","Model 250","Model 350"',
      ],
      [
        'a serial number with letters',
        platformConfig({ serialNumber: 'AB123456' }),
        'Property "devices[0].serialNumber" does not match pattern ' +
          '"^\\\\d{5,10}$"',
      ],
      [
        'two units',
        platformConfig(
          {},
          {
            devices: [
              DEVICE_CONFIG,
              { ...DEVICE_CONFIG, serialNumber: '87654321' },
            ],
          }
        ),
        'Property "devices" does not meet maximum length of 1',
      ],
      [
        'no units',
        platformConfig({}, { devices: [] }),
        'Property "devices" does not meet minimum length of 1',
      ],
      [
        'an unsupported language',
        platformConfig({}, { language: 'de' as 'en' }),
        'Property "language" is not exactly one from "English","Finnish",' +
          '"Swedish"',
      ],
    ])('refuses %s', (_, config, message) => {
      const { api, log } = startPlatform({ config });

      expect(log.error).toHaveBeenCalledWith(message);
      expect(log.error).toHaveBeenLastCalledWith(
        'Plugin configuration is invalid. Please check the configuration ' +
          'and restart Homebridge.'
      );
      expect(api.listenerCount('didFinishLaunching')).toBe(0);
    });

    it('uses the platform name as the log prefix', () => {
      const { log } = startPlatform({
        config: platformConfig({}, { name: 'Ventilation' }),
      });

      expect(log.prefix).toBe('Ventilation');
    });
  });

  describe('a new accessory', () => {
    it('is registered once the unit has been initialised', async () => {
      const { accessory, api, log } = await startAccessory();

      expect(api.registerPlatformAccessories).toHaveBeenCalledExactlyOnceWith(
        PLUGIN_NAME,
        PLATFORM_NAME,
        [accessory]
      );
      expect(accessory.context.config).toEqual(DEVICE_CONFIG);
      expect(log.info).toHaveBeenCalledWith(
        'Adding new accessory:',
        'Airfi Model 60 12345678'
      );
    });

    // Regression test for #45: "#" is not allowed in a HomeKit name.
    it('is named after the model and serial number', async () => {
      const { accessory } = await startAccessory();

      expect(accessory.displayName).toBe('Airfi Model 60 12345678');
    });

    // The UUID identifies the accessory in HomeKit. A change makes users add
    // the unit again and set up its rooms, scenes and automations anew: it is
    // a breaking change.
    it('has a UUID made from the serial number', async () => {
      const { accessory } = await startAccessory();

      expect(accessory.UUID).toMatchInlineSnapshot(
        `"7c222fb2-927d-4828-af22-f592134e8932"`
      );
    });

    it('is not registered while the unit cannot be reached', async () => {
      unit.connectError = new Error('connect EHOSTUNREACH');
      const { api, log } = startPlatform();

      await vi.advanceTimersByTimeAsync(10_000);

      expect(log.warn).toHaveBeenCalledWith(
        'Error initializing "Airfi Model 60 12345678" (attempt 1): ' +
          'connect EHOSTUNREACH'
      );
      expect(api.registerPlatformAccessories).not.toHaveBeenCalled();

      unit.connectError = undefined;
      await vi.advanceTimersByTimeAsync(5_000);

      expect(api.registerPlatformAccessories).toHaveBeenCalledOnce();
    });

    it('is given up after 15 minutes without the unit', async () => {
      unit.connectError = new Error('connect EHOSTUNREACH');
      const { api, log } = startPlatform();

      await vi.advanceTimersByTimeAsync(16 * 60_000);

      expect(log.error).toHaveBeenCalledWith(
        'Failed to initialize new accessory:',
        'Airfi Model 60 12345678'
      );
      expect(api.registerPlatformAccessories).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('a cached accessory', () => {
    function cachedAccessory(name: string, serialNumber: string) {
      const accessory = new PlatformAccessory(
        'Airfi',
        hap.uuid.generate(serialNumber)
      );
      // As Homebridge restores it; HAP would warn about a "#" on creation.
      accessory.displayName = name;
      accessory.context = {
        config: { ...DEVICE_CONFIG, host: '192.168.1.9', serialNumber },
      };

      return accessory;
    }

    it('is reused with the current configuration', async () => {
      const cached = cachedAccessory('Airfi Model 60 #12345678', '12345678');

      const { api, log } = startPlatform({ cached: [cached] });
      await vi.waitFor(() =>
        expect(log.info).toHaveBeenCalledWith(
          'Loading accessory from cache:',
          'Airfi Model 60 12345678'
        )
      );

      expect(cached.displayName).toBe('Airfi Model 60 12345678');
      expect(cached.context.config).toEqual(DEVICE_CONFIG);
      expect(cached.getService(hap.Service.Fanv2)).toBeDefined();
      expect(api.registerPlatformAccessories).not.toHaveBeenCalled();
      expect(api.unregisterPlatformAccessories).not.toHaveBeenCalled();
    });

    it('is kept in Homebridge when the unit cannot be reached', async () => {
      unit.connectError = new Error('connect EHOSTUNREACH');
      const cached = cachedAccessory('Airfi Model 60 12345678', '12345678');

      const { api, log, platform } = startPlatform({ cached: [cached] });
      await vi.advanceTimersByTimeAsync(16 * 60_000);

      expect(log.warn).toHaveBeenCalledWith(
        'Failed to load accessory from cache:',
        'Airfi Model 60 12345678'
      );
      expect(platform.accessories).toEqual([]);
      expect(api.unregisterPlatformAccessories).not.toHaveBeenCalled();
    });

    it('is unregistered when its unit is no longer configured', async () => {
      const obsolete = cachedAccessory('Airfi Model 60 99999', '99999');

      const { api, log } = startPlatform({ cached: [obsolete] });

      expect(api.unregisterPlatformAccessories).toHaveBeenCalledWith(
        PLUGIN_NAME,
        PLATFORM_NAME,
        [obsolete]
      );
      expect(log.info).toHaveBeenCalledWith(
        'Unregistering obsolete accessories:',
        ['Airfi Model 60 99999']
      );
      await vi.waitFor(() =>
        expect(api.registerPlatformAccessories).toHaveBeenCalledOnce()
      );
    });
  });
});
