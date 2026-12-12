import * as hap from '@homebridge/hap-nodejs';
import type { API, Service, WithUUID } from 'homebridge';
import { EventEmitter } from 'node:events';
import { vi } from 'vitest';

// The homebridge package does not export the class, but it is the one
// `api.platformAccessory` gives a plugin at run time.
import { PlatformAccessory } from '../../node_modules/homebridge/dist/platformAccessory.js';

if (
  !(
    new PlatformAccessory('Check', hap.uuid.generate('check'))
      ._associatedHAPAccessory instanceof hap.Accessory
  )
) {
  throw new Error(
    'The tests and Homebridge use different copies of @homebridge/hap-nodejs. ' +
      'Install the version Homebridge depends on.'
  );
}

export { hap, PlatformAccessory };

/**
 * Creates the Homebridge API a platform receives, with the real HAP and
 * PlatformAccessory, and spies for registering and unregistering accessories.
 * Emit `didFinishLaunching` on it as Homebridge does after restoring the
 * cached accessories.
 */
export function createApi() {
  const api = Object.assign(new EventEmitter(), {
    hap,
    platformAccessory: PlatformAccessory,
    registerPlatformAccessories: vi.fn(),
    unregisterPlatformAccessories: vi.fn(),
    updatePlatformAccessories: vi.fn(),
  });

  return api as unknown as Omit<API, keyof typeof api> & typeof api;
}

/**
 * Lists the services of an accessory as HomeKit identifies them: type, name
 * and subtype.
 */
export function describeServices(services: Service[]) {
  return services.map(({ constructor, UUID, displayName, subtype }) =>
    `${constructor.name} ${UUID} "${displayName}" ${subtype ?? ''}`.trimEnd()
  );
}

/**
 * Returns the accessory's service of the given type, and subtype if given,
 * failing the test when there is none.
 */
export function requireService(
  accessory: PlatformAccessory,
  type: WithUUID<typeof Service>,
  subtype?: string
): Service {
  const service = subtype
    ? accessory.getServiceById(type, subtype)
    : accessory.getService(type);

  if (!service) {
    throw new Error(`No ${type.name} service ${subtype ?? ''}`.trimEnd());
  }

  return service;
}
