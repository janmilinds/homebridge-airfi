import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AirfiDeviceConfig } from '../../../src/types';
import { AirfiSimulator } from '../../helpers/AirfiSimulator';
import {
  describeServices,
  hap,
  PlatformAccessory,
  requireService,
} from '../../helpers/homebridge';
import {
  platformConfig,
  startAccessory,
  startPlatform,
} from '../../helpers/platform';

vi.mock('modbus-serial', () => import('../../helpers/modbusSerialMock.js'));

const ALL_SWITCHES: Partial<AirfiDeviceConfig> = {
  exposeBoostedCoolingSwitch: true,
  exposeFireplaceFunctionSwitch: true,
  exposeSaunaFunctionSwitch: true,
};

describe('AirfiServiceFactory', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    new AirfiSimulator().install();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // HomeKit identifies a service by its type, name and subtype. A change here
  // loses the user's Home app tiles, rooms, scenes and automations: it is a
  // breaking change.
  it('creates the services HomeKit knows the unit by', async () => {
    const { accessory } = await startAccessory(ALL_SWITCHES);

    expect(describeServices(accessory.services)).toMatchInlineSnapshot(`
      [
        "AccessoryInformation 0000003E-0000-1000-8000-0026BB765291 """,
        "Fanv2 000000B7-0000-1000-8000-0026BB765291 "Ventilation"",
        "Thermostat 0000004A-0000-1000-8000-0026BB765291 "SupplyAirTemperature"",
        "TemperatureSensor 0000008A-0000-1000-8000-0026BB765291 "OutdoorAir" _outdoorAirTemp",
        "TemperatureSensor 0000008A-0000-1000-8000-0026BB765291 "ExtractAir" _extractAirTemp",
        "TemperatureSensor 0000008A-0000-1000-8000-0026BB765291 "ExhaustAir" _exhaustAirTemp",
        "TemperatureSensor 0000008A-0000-1000-8000-0026BB765291 "SupplyAir" _supplyAirTemp",
        "HumiditySensor 00000082-0000-1000-8000-0026BB765291 "ExtractAirHumidity"",
        "Switch 00000049-0000-1000-8000-0026BB765291 "FireplaceFunction" _fireplace",
        "Switch 00000049-0000-1000-8000-0026BB765291 "BoostedCooling" _boosted_cooling",
        "Switch 00000049-0000-1000-8000-0026BB765291 "SaunaFunction" _sauna",
      ]
    `);
  });

  it('names the services in the configured language', async () => {
    const { accessory } = await startAccessory(ALL_SWITCHES);

    const names = accessory.services.map(
      (service) =>
        service.getCharacteristic(hap.Characteristic.ConfiguredName).value
    );

    expect(names).toEqual([
      'Airfi Model 60 12345678',
      'Ventilation',
      'Supply air temperature',
      'Outdoor air',
      'Extract air',
      'Exhaust air',
      'Supply air',
      'Extract air humidity',
      'Fireplace function',
      'Boosted cooling',
      'Sauna function',
    ]);
  });

  it('makes the ventilation the primary service and links the others to it', async () => {
    const { accessory } = await startAccessory(ALL_SWITCHES);
    const ventilation = requireService(accessory, hap.Service.Fanv2);

    expect(ventilation.isPrimaryService).toBe(true);
    expect(ventilation.linkedServices).toEqual(
      accessory.services.filter(
        (service) =>
          service !== ventilation &&
          service.UUID !== hap.Service.AccessoryInformation.UUID
      )
    );
  });

  describe('switches', () => {
    function switchNames(accessory: PlatformAccessory) {
      return accessory.services
        .filter(({ UUID }) => UUID === hap.Service.Switch.UUID)
        .map(({ displayName }) => displayName);
    }

    it('creates no switches unless the configuration exposes them', async () => {
      const { accessory } = await startAccessory();

      expect(switchNames(accessory)).toEqual([]);
    });

    // Regression test for #38: the switches were read from the platform
    // configuration instead of the unit's.
    it.each([
      ['exposeFireplaceFunctionSwitch', 'FireplaceFunction'],
      ['exposeBoostedCoolingSwitch', 'BoostedCooling'],
      ['exposeSaunaFunctionSwitch', 'SaunaFunction'],
    ])('creates the switch for %s', async (key, name) => {
      const { accessory } = await startAccessory({ [key]: true });

      expect(switchNames(accessory)).toEqual([name]);
    });

    it.each([150, 200, 210, 240])(
      'creates no switches on map %i',
      async (map) => {
        new AirfiSimulator({ map }).install();

        const { accessory } = await startAccessory(ALL_SWITCHES);

        expect(switchNames(accessory)).toEqual([]);
      }
    );
  });

  describe('a cached accessory', () => {
    /**
     * Starts Homebridge again with the accessory the previous start
     * registered, as Homebridge restores it from its cache.
     */
    async function restart(
      cached: PlatformAccessory,
      device: Partial<AirfiDeviceConfig> = {}
    ) {
      const { log } = startPlatform({
        config: platformConfig(device),
        cached: [cached],
      });

      await vi.waitFor(() =>
        expect(log.info).toHaveBeenCalledWith(
          'Loading accessory from cache:',
          cached.displayName
        )
      );
    }

    it('keeps its services and accessory information', async () => {
      const { accessory } = await startAccessory(ALL_SWITCHES);
      const services = describeServices(accessory.services);
      const information = requireService(
        accessory,
        hap.Service.AccessoryInformation
      );

      await restart(accessory, ALL_SWITCHES);

      // HomeKit tells the services apart by type, name and subtype, not by
      // their order.
      expect(describeServices(accessory.services).sort()).toEqual(
        services.sort()
      );
      expect(requireService(accessory, hap.Service.AccessoryInformation)).toBe(
        information
      );
    });

    // Known bug: clearExistingServices removes services while iterating over
    // the same array, so it skips every other one. Services the plugin no
    // longer creates can stay, and the fireplace and sauna switches stay in
    // the Home app after the configuration stops exposing them. Change these
    // to `it` with the fix.
    it.fails('loses a service the plugin no longer creates', async () => {
      const { accessory } = await startAccessory();
      accessory.addService(hap.Service.Lightbulb, 'Unknown');

      await restart(accessory);

      expect(accessory.getService(hap.Service.Lightbulb)).toBeUndefined();
    });

    it.fails(
      'loses the switches the configuration no longer exposes',
      async () => {
        const { accessory } = await startAccessory(ALL_SWITCHES);

        await restart(accessory);

        expect(accessory.getService(hap.Service.Switch)).toBeUndefined();
      }
    );
  });
});
