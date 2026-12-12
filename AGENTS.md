# AI Agent Instructions

Always-loaded context for every AI coding agent working on this repository. Only what an agent cannot infer from the
code belongs here: the project's identity, its contracts, its traps and its workflow rules.

## Project overview

**Identity — use these everywhere, never a variant:**

- **npm package / `PLUGIN_NAME`:** `homebridge-airfi`
- **Platform alias / `PLATFORM_NAME`:** `Homebridge Airfi` (also `pluginAlias` in `config.schema.json`)
- **Plugin type:** dynamic platform, one Airfi air handling unit per installation (`devices` has `maxItems: 1`)
- **Repository:** janmilinds/homebridge-airfi
- **Template:** [homebridge/homebridge-plugin-template](https://github.com/homebridge/homebridge-plugin-template)

The plugin connects to the unit over **Modbus TCP** (`modbus-serial`) on the local network and exposes it to HomeKit
through Homebridge. There is no cloud API.

**Key directories:**

- `src/` — plugin code (TypeScript, compiled to `dist/` by `tsc`)
- `src/i18n/` — default service names in `en`, `fi` and `sv`
- `docs/development/REGISTER_MAP.md` — the unit's Modbus registers, the source of truth for addresses and scaling
- `images/` — pictures used by the README
- `.agents/scratch/` — gitignored working space for plans and notes; never committed

## Architecture

Each layer calls only the one below it:

```text
AirfiHomebridgePlatform          validates config, creates and restores accessories
└─ AirfiAirHandlingUnitAccessory owns the device, retries initialisation, then builds the services
   ├─ AirfiServiceFactory        creates the HomeKit services and links them to the fan service
   │  └─ Airfi*Service           one class per HomeKit service, reads and writes through the device only
   └─ AirfiDevice                register cache, write queue, sync loop
      ├─ AirfiFeatureManager     firmware and register map version → register lengths, feature flags
      └─ AirfiModbusController   Modbus TCP client: open, read (in chunks of 30), write, close
```

- **Services never touch `AirfiModbusController`.** They read with `device.getRegisterValue()` and write with
  `device.queueInsert()`. `queueInsert` updates the local cache at once, so HomeKit sees the new value before the next
  read.
- **The sync loop** ticks every second. Each tick opens a connection, writes the queue if it has anything, reads every
  register on every third tick, and closes. Services refresh their characteristics from the cache on their own
  `updateFrequency`.
- **Initialisation** reads input registers 1–3 (hardware, firmware and register map version) first. If it fails, it is
  retried after 15, 30 and then every 60 seconds, and retrying stops after 15 minutes.

## Contracts — breaking changes, warn before implementing

Warn the developer and get explicit approval before changing any of these. Users lose their Home app tiles, rooms,
scenes and automations when they change.

- **The accessory UUID** — `api.hap.uuid.generate(serialNumber)`.
- **A service's `name` and `subtype`**, as given in `AirfiServiceFactory`. HomeKit identifies the service by them.
- **The HomeKit service type behind a service**, such as `Fanv2` for the ventilation or `Thermostat` for the supply
  air temperature.
- **Keys and allowed values in `config.schema.json`.** The file is both the Homebridge UI form and the runtime
  validation (`jsonschema` in `AirfiHomebridgePlatform.validateConfig()`). Removing or renaming a key breaks existing
  configurations, including keys that look unused.
- **`PLATFORM_NAME` and `PLUGIN_NAME`.**
- **Supported Homebridge and Node.js versions** (`engines` in `package.json`).

Record such a change with `!` after the type and a `BREAKING CHANGE:` footer.

## Traps

- **Register addresses** are written as `3x00004` (input register 4, read only) or `4x00012` (holding register 12,
  read and write). Only holding registers can be written; `queueInsert` rejects anything else and any non-finite
  value.
- **Scaling differs per register.** Temperatures are °C × 10 as a signed 16-bit integer. The supply air setpoint
  `4x00005` is also × 10, but its minimum `4x00050` is whole degrees. Check `docs/development/REGISTER_MAP.md`, never
  guess.
- **The fan's Active state is inverted** on the unit: `4x00012` is 0 for home and 1 for away. Away keeps the
  ventilation running at the lowest speed; the unit is never switched off.
- **A read past the end of the unit's register map fails as a whole.** Supporting a new register map version means
  adding its register lengths to `AirfiFeatureManager.getRegisterLengths()`. A newer, unknown map falls back to the
  lengths of the highest known one.
- **New registers are feature-gated** by register map version through `FeatureFlags` in `AirfiFeatureManager`, never
  by model or firmware string. Firmware 3.2.0 is refused on purpose.
- **An optional service** needs all of: a feature flag, an `expose…` key in `config.schema.json` (schema and layout),
  the matching field in `AirfiDeviceConfig` in `src/types.d.ts`, names in all three `src/i18n/*.json` files, and the
  README.
- **HomeKit names** may contain only letters, numbers, spaces and common punctuation, and must start and end with a
  letter or number. `#` is not allowed.
- **Both Homebridge 1.8+ and 2.x are supported.** Do not use an API that exists in only one of them. The Node.js
  versions in `engines` and in the CI matrix (`.github/workflows/build.yml`) stay the same list.
- **Never use `console`.** Log through the platform's `log`: `debug` for detail, `info` for state changes a user
  wants to see, `warn` and `error` for problems the user can act on.

## Validation

Run before every commit, and fix everything they report:

```bash
npm run lint    # ESLint + Prettier, zero warnings allowed
npm run build   # tsc into dist/
npm test        # type-checks test/ and runs Vitest
```

Tests live in `test/`, mirroring `src/` (`test/device/AirfiDevice.test.ts` tests `src/device/AirfiDevice.ts`).
`test/helpers/AirfiSimulator.ts` holds a unit's registers in memory for one map version and replaces `modbus-serial`
through `vi.mock`; a read past the end of its map fails as on the real unit. `startAccessory()` in
`test/helpers/platform.ts` starts the platform against it with the real HAP, so a service is tested as HomeKit uses it:
`handleSetRequest()` on a characteristic, then what the simulator received. Any console output fails a test, because
that is where HAP reports invalid characteristic values.

A bug fix gets a test that fails without the fix. A known bug not fixed yet is pinned with `it.fails`, which turns into
`it` in the fix. CI fails below the coverage thresholds in `vitest.config.mts` (`npm test -- --coverage`). Say plainly
which behaviour the tests do not cover.

`npm run watch` builds, links the plugin and runs a local Homebridge (`homebridge -I -D`) under nodemon. It runs until
stopped: start it in the background, and ask before starting or restarting it because it uses the developer's own
Homebridge configuration. Agents have no access to a real Airfi unit; never claim a change was tested on one.

## Working with the developer

### Commits, branches and pull requests

- **Never commit or push unless asked.** A previous request is not standing permission.
- **[Conventional Commits](https://www.conventionalcommits.org/)** with the types `feat`, `fix`, `perf`, `build`,
  `refactor`, `chore`, `docs`, `test` and `ci`. Subject in lower case, no full stop, at most 100 characters. The type
  decides the version: `feat` raises the minor version, `fix` and `perf` the patch version, `!` the major version.
  commitlint enforces the format on pull request titles (`.commitlintrc.json`); check a message before committing with
  `printf '%s\n' "<subject>" | npx commitlint`.
- **Dependencies:** `build(deps)` for runtime dependencies (they reach users), `chore(deps)` for development
  dependencies.
- **No attribution trailers** such as `Co-Authored-By` in commit messages.
- **Never edit `CHANGELOG.md`** in a feature or fix commit. The changelog is written from the commit messages at
  release time.
- **One branch per change**, named `<type>/<short-kebab>` (`fix/negative-temperatures`), branched from current `main`.
  Never commit on `main`.
- **One logical change per pull request.** Pull requests are squash merged, so the title becomes the commit on `main`
  and follows the same format as a commit subject. An unrelated fix, refactoring or dependency update is a pull request
  of its own.
- **A pull request still being worked on is a draft.**

### Scope of a change

- One feature or fix: implement it completely, even across several files.
- Several independent changes: one at a time, offering a commit between them.
- More than about ten files, or an architectural change: write a plan to `.agents/scratch/plans/` and get it confirmed
  first.
- **A fixed bug stays fixed:** look for the same mistake elsewhere and fix it in the same change or list it, and name
  the root cause in the commit body.

### Translations

The service names in `src/i18n/` are updated in **all three languages** (`en`, `fi`, `sv`) in the same change. Keep
the keys identical across the files.

### Code that predates these rules

Bring the function or block you are already editing into line with these rules as part of the change. Do not migrate
other files on the side; name the deviation and offer it as its own change. Nothing on the breaking-changes list is
changed this way.

### Template compatibility

The project follows homebridge-plugin-template and syncs from it by hand. Keep the files it shares with the template
(`eslint.config.mjs`, `tsconfig.json`, `nodemon.json`, `.prettierrc`, `.github/workflows/`, the scripts in
`package.json`) close to the template's versions so later syncs stay easy. Deviate only on purpose, and say why in the
commit body.

### Documentation

- `README.md` is the complete user guide: installation, configuration, what appears in the Home app, troubleshooting.
  Update it in the same change as any behaviour a user can see.
- Do not humanise the plugin, the unit or any software: they do not talk, find, ask, watch, try or give up. Say what
  happens: the plugin connects, reads, retries; a value is written; retrying stops.
- Write for Homebridge users who know their unit, not Modbus. Register addresses and map versions go after the
  plain-language sentence, never instead of it.
- Do not create Markdown files in code directories or documentation in `.github/` beyond the files GitHub defines.
  Ask before adding permanent documentation.
- Code, comments, commit messages and documentation are in English.

## Code style

Prettier and ESLint decide formatting (80 columns, two spaces, single quotes, semicolons). Classes and methods with
logic of their own have a JSDoc comment. Other comments only explain what the code cannot say: a workaround, a
deliberate deviation, a constraint from the unit or HomeKit.

## Reference

- [Homebridge plugin development](https://developers.homebridge.io/)
- [HAP service and characteristic types](https://developers.homebridge.io/#/service)
- Airfi Modbus registers: [`docs/development/REGISTER_MAP.md`](docs/development/REGISTER_MAP.md); update it when a
  new register map version or register comes into use
