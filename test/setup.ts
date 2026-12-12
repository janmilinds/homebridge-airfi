import { afterEach, beforeEach, expect, vi } from 'vitest';

// HAP-NodeJS reports characteristic warnings, such as a value outside a
// characteristic's range, on the console when nothing listens for them;
// Homebridge shows them to users as plugin warnings. The plugin itself logs
// through Homebridge only. Either way, a console message fails the test.
beforeEach(() => {
  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => undefined);
  }
});

afterEach(() => {
  const messages = (['log', 'info', 'warn', 'error'] as const).flatMap(
    // eslint-disable-next-line no-console -- reads the spies, does not log
    (method) => vi.mocked(console[method]).mock.calls.map(String)
  );

  expect(messages, 'Unexpected console output').toEqual([]);
});
