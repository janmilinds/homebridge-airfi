import { beforeEach, describe, expect, it } from 'vitest';

import { AirfiFeatureManager } from '../../src/device/AirfiFeatureManager';
import { FeatureFlags } from '../../src/types';
import { mockLogger } from '../helpers/logger';

const NO_FEATURES: FeatureFlags = {
  fireplaceFunction: false,
  boostedCooling: false,
  legacyHumidityRegister: false,
  minimumTemperatureSet: false,
  saunaFunction: false,
};

describe('AirfiFeatureManager', () => {
  let log: ReturnType<typeof mockLogger>;
  let featureManager: AirfiFeatureManager;

  /**
   * Initialises the feature manager for a unit on software 3.1.0 with the
   * given map version.
   */
  function initialize(map: number) {
    featureManager.initialize('Airfi', [100, 310, map]);
  }

  function featureFlags(): FeatureFlags {
    return Object.fromEntries(
      Object.keys(NO_FEATURES).map((key) => [
        key,
        featureManager.hasFeature(key as keyof FeatureFlags),
      ])
    ) as unknown as FeatureFlags;
  }

  beforeEach(() => {
    log = mockLogger();
    featureManager = new AirfiFeatureManager(log);
  });

  it('has no features before initialisation', () => {
    expect(featureFlags()).toEqual(NO_FEATURES);
  });

  it('logs the software and map version', () => {
    initialize(270);

    expect(log.info).toHaveBeenCalledWith('  Firmware version:', '3.1.0');
    expect(log.info).toHaveBeenCalledWith('  Modbus map version:', '2.7.0');
  });

  describe('register lengths', () => {
    it.each([
      [150, [31, 12]],
      [200, [40, 34]],
      [210, [40, 51]],
      [230, [40, 55]],
      [250, [40, 58]],
      [270, [42, 59]],
    ])('reads the registers of map %i', (map, lengths) => {
      initialize(map);

      expect(featureManager.getRegisterLengths()).toEqual(lengths);
    });

    it.each([
      [151, [31, 12]],
      [240, [40, 55]],
      [245, [40, 55]],
      [260, [40, 58]],
    ])('uses the lower known map for map %i', (map, lengths) => {
      initialize(map);

      expect(featureManager.getRegisterLengths()).toEqual(lengths);
    });

    it.each([280, 290, 300, 360, 999])(
      'uses the lengths of map 2.7 for the newer map %i',
      (map) => {
        initialize(map);

        expect(featureManager.getRegisterLengths()).toEqual([42, 59]);
      }
    );
  });

  describe('feature flags', () => {
    it.each([
      [150, { ...NO_FEATURES, legacyHumidityRegister: true }],
      [200, NO_FEATURES],
      [210, { ...NO_FEATURES, minimumTemperatureSet: true }],
      [240, { ...NO_FEATURES, minimumTemperatureSet: true }],
      [
        250,
        {
          fireplaceFunction: true,
          boostedCooling: true,
          legacyHumidityRegister: false,
          minimumTemperatureSet: true,
          saunaFunction: true,
        },
      ],
      [
        270,
        {
          fireplaceFunction: true,
          boostedCooling: true,
          legacyHumidityRegister: false,
          minimumTemperatureSet: true,
          saunaFunction: true,
        },
      ],
    ])('enables the features of map %i', (map, flags) => {
      initialize(map);

      expect(featureFlags()).toEqual(flags);
    });
  });

  describe('unsupported units', () => {
    it('refuses a map older than 1.5', () => {
      expect(() => featureManager.initialize('Airfi', [100, 165, 140])).toThrow(
        'Device firmware version 1.6.5 is unsupported'
      );
    });

    it('refuses software 3.2.0', () => {
      expect(() => featureManager.initialize('Airfi', [100, 320, 270])).toThrow(
        'Air handling unit firmware version 3.2.0 is unsupported'
      );
    });

    it.each([[[]], [[100]], [[100, 310]]])(
      'refuses an incomplete version lookup %j',
      (values) => {
        expect(() => featureManager.initialize('Airfi', values)).toThrow(
          'Failed to retrieve data from the air handling unit'
        );
      }
    );

    it('enables no features for a refused unit', () => {
      expect(() =>
        featureManager.initialize('Airfi', [100, 320, 270])
      ).toThrow();

      expect(featureFlags()).toEqual(NO_FEATURES);
    });
  });
});
