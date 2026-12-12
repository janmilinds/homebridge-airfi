import type { PlatformAccessory } from 'homebridge';
import { expect, vi } from 'vitest';

import { AirfiHomebridgePlatform } from '../../src/AirfiHomebridgePlatform';
import { PLATFORM_NAME } from '../../src/settings';
import {
  AirfiDeviceConfig,
  AirfiDeviceContext,
  AirfiPlatformConfig,
} from '../../src/types';
import { createApi } from './homebridge';
import { mockLogger } from './logger';

export const DEVICE_CONFIG: AirfiDeviceConfig = {
  host: '192.168.1.10',
  port: 502,
  model: 'Model 60',
  serialNumber: '12345678',
};

/**
 * Creates a valid platform configuration with one unit, as the Homebridge UI
 * saves it.
 */
export function platformConfig(
  device: Partial<AirfiDeviceConfig> = {},
  config: Partial<AirfiPlatformConfig> = {}
): AirfiPlatformConfig {
  return {
    platform: PLATFORM_NAME,
    name: 'Homebridge Airfi',
    language: 'en',
    devices: [{ ...DEVICE_CONFIG, ...device }],
    ...config,
  };
}

interface StartOptions {
  config?: AirfiPlatformConfig;
  /** Accessories Homebridge restores from its cache before launching. */
  cached?: PlatformAccessory[];
}

/**
 * Starts the platform as Homebridge does: constructs it, restores the cached
 * accessories and emits `didFinishLaunching`. Install an `AirfiSimulator`
 * first.
 */
export function startPlatform({
  config = platformConfig(),
  cached = [],
}: StartOptions = {}) {
  const log = mockLogger();
  const api = createApi();
  const platform = new AirfiHomebridgePlatform(log, config, api);

  cached.forEach((accessory) => platform.configureAccessory(accessory));
  api.emit('didFinishLaunching');

  return { api, log, platform };
}

/**
 * Starts the platform with a new accessory and waits until Homebridge has
 * been asked to register it.
 */
export async function startAccessory(device: Partial<AirfiDeviceConfig> = {}) {
  const started = startPlatform({ config: platformConfig(device) });

  await vi.waitFor(() =>
    expect(started.api.registerPlatformAccessories).toHaveBeenCalled()
  );

  const [, , [accessory]] = started.api.registerPlatformAccessories.mock
    .calls[0] as [string, string, PlatformAccessory<AirfiDeviceContext>[]];

  return { ...started, accessory };
}
