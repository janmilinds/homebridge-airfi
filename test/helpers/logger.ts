import { Logging } from 'homebridge';
import { vi } from 'vitest';

/**
 * Creates a Homebridge logger whose methods are spies, for asserting what the
 * plugin logs.
 */
export function mockLogger() {
  const log = Object.assign(vi.fn(), {
    prefix: 'Homebridge Airfi',
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    log: vi.fn(),
    success: vi.fn(),
    warn: vi.fn(),
  });

  return log as typeof log & Logging;
}
