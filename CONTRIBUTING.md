# Contributing

Bug reports, ideas and pull requests are welcome.

## Reporting a problem

Open an [issue](https://github.com/janmilinds/homebridge-airfi/issues/new/choose) with the bug report form. The most
useful part is the Homebridge log in debug mode, from the start of Homebridge to the moment the problem appears, and
the unit's software and Modbus map version, which the plugin logs when it starts.

## Development setup

You need Node.js 22 or newer and a Homebridge installation to try the plugin in.

```sh
npm install
npm run watch   # builds, links the plugin into your Homebridge and restarts it on every change
```

`npm run watch` runs Homebridge in debug mode with your own Homebridge configuration (`~/.homebridge`), so add the
plugin's platform there first. See [AGENTS.md](AGENTS.md) for how the code is organised, the parts that must not
change without warning, and the Modbus details; the registers are described in
[docs/development/REGISTER_MAP.md](docs/development/REGISTER_MAP.md).

Before opening a pull request:

```sh
npm run lint    # ESLint and Prettier, no warnings allowed
npm run build
npm test        # unit tests with Vitest; npm run test:coverage also reports coverage
```

## Pull requests

- One change per pull request, on a branch of its own.
- Pull requests are squash merged, so the **title becomes the commit** on `main` and the line in the changelog. Write
  it as a [Conventional Commit](https://www.conventionalcommits.org/) subject: `feat: …`, `fix: …`, `docs: …`. A
  change that breaks existing setups takes a `!`, such as `feat!: …`.
- Do not edit `CHANGELOG.md`; it is written from the commit messages at release time.
- Update the README in the same pull request when users see the change, and service names in all three languages
  (`src/i18n/en.json`, `fi.json`, `sv.json`).
- Fill in the verification part of the pull request template honestly: what was tested, and whether it was tried
  with a real unit.

## AI-assisted contributions

AI assistance is welcome. Say in the pull request how much of the change an AI tool wrote and how much of it you
reviewed and tested yourself. Agents working on this repository follow [AGENTS.md](AGENTS.md).

## License

Contributions are licensed under the [Apache License 2.0](LICENSE), like the rest of the project.
