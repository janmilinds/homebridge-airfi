import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import configSchema from '../config.schema.json';
import i18n from '../src/i18n';
import en from '../src/i18n/en.json';
import fi from '../src/i18n/fi.json';
import sv from '../src/i18n/sv.json';
import { AirfiSimulator } from './helpers/AirfiSimulator';
import { hap, PlatformAccessory } from './helpers/homebridge';
import { platformConfig, startPlatform } from './helpers/platform';

vi.mock('modbus-serial', () => import('./helpers/modbusSerialMock.js'));

/**
 * Lists the entries of a translation file as `[key, name]`, such as
 * `['service.fan', 'Ventilation']`.
 */
function entries(translations: object, prefix = ''): [string, string][] {
  return Object.entries(translations).flatMap(([key, value]) =>
    typeof value === 'object'
      ? entries(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, String(value)]]
  );
}

function keys(translations: object): string[] {
  return entries(translations).map(([key]) => key);
}

/** Checks a service name against HomeKit's rules for names. */
const HOMEKIT_NAME = /^[\p{L}\p{N}][\p{L}\p{N} '.,-]*[\p{L}\p{N}]$/u;

describe('translations', () => {
  it.each([
    ['fi', fi],
    ['sv', sv],
  ])('%s has the same keys as en', (_, translations) => {
    expect(keys(translations)).toEqual(keys(en));
  });

  it.each([
    ['en', en],
    ['fi', fi],
    ['sv', sv],
  ])('%s has only names HomeKit accepts', (_, translations) => {
    for (const [key, name] of entries(translations)) {
      expect(name, key).toMatch(HOMEKIT_NAME);
    }
  });

  it('offers the same languages in the configuration', () => {
    const languages = configSchema.schema.properties.language.oneOf.flatMap(
      ({ enum: values }) => values
    );

    expect(languages).toEqual(['en', 'fi', 'sv']);
    expect(i18n.options.supportedLngs).toEqual(
      expect.arrayContaining(languages)
    );
  });

  describe('in HomeKit', () => {
    beforeAll(async () => {
      await i18n.loadLanguages(['en', 'fi', 'sv']);
    });

    beforeEach(() => {
      vi.useFakeTimers();
      new AirfiSimulator().install();
    });

    afterEach(async () => {
      vi.useRealTimers();
      await i18n.changeLanguage('en');
    });

    it.each([
      ['fi', fi],
      ['sv', sv],
    ])('names the services in %s', async (language, translations) => {
      const { api } = startPlatform({
        config: platformConfig({}, { language: language as 'fi' | 'sv' }),
      });
      await vi.waitFor(() =>
        expect(api.registerPlatformAccessories).toHaveBeenCalled()
      );
      const [, , [accessory]] = api.registerPlatformAccessories.mock
        .calls[0] as [string, string, PlatformAccessory[]];

      expect(
        accessory
          .getService(hap.Service.Fanv2)
          ?.getCharacteristic(hap.Characteristic.ConfiguredName).value
      ).toBe(translations.service.fan);
    });
  });
});
