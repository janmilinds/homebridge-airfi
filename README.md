<p align="center">
  <img src="https://github.com/homebridge/branding/raw/latest/logos/homebridge-wordmark-logo-vertical.png" width="150" alt="Homebridge">
</p>

# Homebridge Airfi

[![npm version][npm-version-shield]][npm]
[![npm downloads][npm-downloads-shield]][npm]
[![Build and Lint][build-shield]][build]
[![License][license-shield]](LICENSE)

Control your [Airfi](https://airfi.fi/en/air-handling-units/) ventilation unit from the Apple Home app and with Siri.
The plugin talks to the unit directly over your own network, so it needs no cloud account and no internet connection.

> [!CAUTION]
> **Updating from 1.x?** Version 2 has a new structure, and the plugin must be **configured again** after the update.
> Home app automations and scenes that use the unit may need to be created again. See
> [Updating from version 1.x](#updating-from-version-1x).

## Why Homebridge Airfi

- **The unit in the Home app.** Set the ventilation speed, switch between at home and away, and set the supply air
  temperature from the Home app, Control Center, or by asking Siri.
- **Temperatures and humidity for automations.** Outdoor, supply, extract and exhaust air temperatures and the extract
  air humidity appear as HomeKit sensors, ready for automations, such as boosting the ventilation when the humidity
  rises.
- **Local only.** Homebridge talks to the unit over Modbus TCP in your own network.

Also included: switches for the fireplace, sauna and boosted cooling functions where the unit's software supports
them, default names in English, Finnish and Swedish, and automatic reconnection when the unit has been out of reach.

## What appears in the Home app

The unit appears as one accessory, named after its model and serial number, for example _Airfi Model 60 12345678_.

| Tile                       | What it does                                                                                                                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ventilation** (fan)      | Speeds 1–5 of the unit, shown as 20–100 %. Turning the fan off puts the unit in **away** mode, which keeps the ventilation running at the lowest speed; turning it on returns the unit to **at home** mode. The ventilation never stops. |
| **Supply air temperature** | The temperature of the air blown into the rooms, and its setting, 10–21 °C in steps of 1 °C. The mode is always Auto.                                                                                                                    |
| **Outdoor air**            | Temperature of the air coming in from outside.                                                                                                                                                                                           |
| **Supply air**             | Temperature of the air going into the rooms.                                                                                                                                                                                             |
| **Extract air**            | Temperature of the air coming out of the rooms.                                                                                                                                                                                          |
| **Exhaust air**            | Temperature of the air leaving the building.                                                                                                                                                                                             |
| **Extract air humidity**   | Relative humidity of the air coming out of the rooms.                                                                                                                                                                                    |

### Optional switches

These switches appear only when you turn them on in the plugin settings and the unit's software supports them
(Modbus register map 2.5 or newer, which comes with software 3.0.0 or newer):

| Switch                 | What it does                                                                                                         |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Fireplace function** | Creates overpressure indoors, which helps when lighting a fireplace. It stays on for at most an hour.                |
| **Sauna function**     | Keeps the unit from raising the ventilation when it detects a sudden rise in humidity.                               |
| **Boosted cooling**    | The unit watches the temperatures and raises the airflow when cooler outdoor air can help, such as on summer nights. |

The accessory information also shows the unit's model, serial number, software version and hardware version.

## Supported units

Airfi models **60, 100, 130, 150, 250 and 350**.

The unit's software must be **1.6.5 or newer** (Modbus register map 1.5 or newer); **3.0.0 or newer** is recommended,
because the optional switches need it. Software version **3.2.0 is not supported**: update or downgrade the unit to
another version. Airfi's instructions for updating the software: [English](https://airfi.fi/en/support/),
[Finnish](https://airfi.fi/tuki/).

### Requirements

- Homebridge 1.8.0 or newer, including Homebridge 2
- Node.js 20, 22, 24 or 26
- The unit connected to the same network as Homebridge, reachable on Modbus TCP port 502

> [!TIP]
> The plugin finds the unit by its IP address. Give the unit a fixed address in your router (a DHCP reservation), so
> that it does not change after a power cut or a router restart.

## Installation

Search for **Homebridge Airfi** under **Plugins** in the Homebridge UI and select **Install**.

<details>
<summary><strong>Install from the command line</strong></summary>

```sh
npm install -g homebridge-airfi
```

</details>

## Configuration

Open the plugin's settings in the Homebridge UI (**Plugins** > **Homebridge Airfi** > ⋮ > **Plugin Config**), select
**Add air handling unit**, and fill in:

- **Host**: the unit's IP address, such as `192.168.1.50`
- **Port**: `502` unless you have changed it on the unit
- **Model**: the unit's model
- **Serial number**: digits only. It is on the type plate inside the unit and in the Airfi app.

Under **Air handling unit features**, turn on the [optional switches](#optional-switches) you want. Save, and restart
Homebridge.

> [!TIP]
> Running the plugin as a [child bridge](https://github.com/homebridge/homebridge/wiki/Child-Bridges) keeps the rest of
> Homebridge running if the plugin has a problem, and lets you restart it on its own.

### All settings

The same settings in `config.json`:

```json
{
  "platforms": [
    {
      "platform": "Homebridge Airfi",
      "name": "Homebridge Airfi",
      "language": "en",
      "devices": [
        {
          "host": "192.168.1.50",
          "port": 502,
          "model": "Model 60",
          "serialNumber": "12345678",
          "exposeFireplaceFunctionSwitch": false,
          "exposeSaunaFunctionSwitch": false,
          "exposeBoostedCoolingSwitch": false
        }
      ],
      "debug": {
        "printModbusMap": false
      }
    }
  ]
}
```

| Setting                                   | Required | Default            | Description                                                                           |
| ----------------------------------------- | -------- | ------------------ | ------------------------------------------------------------------------------------- |
| `name`                                    | yes      | `Homebridge Airfi` | Name of the plugin in the Homebridge log.                                             |
| `language`                                | yes      | `en`               | Language of the tiles' default names: `en` English, `fi` Finnish, `sv` Swedish.       |
| `devices`                                 | yes      |                    | The unit. Exactly one unit per Homebridge installation.                               |
| `devices[].host`                          | yes      |                    | IP address (IPv4) of the unit.                                                        |
| `devices[].port`                          | yes      | `502`              | Modbus TCP port of the unit.                                                          |
| `devices[].model`                         | yes      | `Model 60`         | `Model 60`, `Model 100`, `Model 130`, `Model 150`, `Model 250` or `Model 350`.        |
| `devices[].serialNumber`                  | yes      |                    | Serial number of the unit, 5–10 digits. The accessory is identified by it.            |
| `devices[].exposeFireplaceFunctionSwitch` | no       | `false`            | Show the Fireplace function switch.                                                   |
| `devices[].exposeSaunaFunctionSwitch`     | no       | `false`            | Show the Sauna function switch.                                                       |
| `devices[].exposeBoostedCoolingSwitch`    | no       | `false`            | Show the Boosted cooling switch.                                                      |
| `debug.printModbusMap`                    | no       | `false`            | In debug mode, log every value read from the unit together with its register address. |

> [!WARNING]
> The accessory is identified by the serial number. If you change it, Homebridge removes the accessory and adds a new
> one, and the Home app loses its room, scenes and automations.

## Setup in the Home app

By default the unit appears as a single tile. To reach each control directly, open the accessory's settings and
select **Show as Separate Tiles**.

<img alt="The Home app showing the Airfi accessory's settings with the option Show as Separate Tiles." src="./images/setup.jpg" width="320">

## How it works

- The plugin reads the unit every 3 seconds. A change you make in the Home app is sent to the unit within a second.
- The temperature and humidity sensors and the accessory information are refreshed once a minute.
- When Homebridge starts and the unit cannot be reached, the plugin tries again after 15 and 30 seconds and then every
  minute. After 15 minutes it gives up until Homebridge is restarted.
- If the connection is lost while running, the plugin pauses for 10 seconds and then continues.

## Troubleshooting

- **"Error initializing … (attempt 1)"** followed by retries: the plugin cannot reach the unit. Check that the unit
  is powered on and connected to the network, and that its IP address and port are correct. The unit must answer on
  TCP port 502 from the Homebridge machine.
- **"Plugin configuration is invalid"**: the log line above it names the setting that is wrong, such as a serial
  number with letters in it.
- **"Air handling unit firmware version 3.2.0 is unsupported"**: update the unit's software, or go back to an earlier
  version.
- **A switch does not appear**: check that it is turned on in the settings, and that the unit's Modbus map version in
  the log is 2.5.0 or newer. The plugin logs the unit's software and map version when it starts.
- **Names in the wrong language**: change `language` and restart Homebridge.

For a closer look, turn on Homebridge's debug mode (**Settings** > **Homebridge Debug Mode** in the Homebridge UI) and,
if needed, `debug.printModbusMap`. Include that log when you [report a problem][issues].

## Updating from version 1.x

Version 2 changed how the unit is set up, and the old configuration does not carry over:

1. Update the plugin and open its settings.
2. Add the unit again with its host, port, model and serial number, and save.
3. Restart Homebridge.
4. In the Home app, check the unit's room, and create again any scenes and automations that stopped working.

## Development

- Project guidelines for contributors and AI agents: [AGENTS.md](AGENTS.md)
- Changes: [CHANGELOG.md](CHANGELOG.md)
- The unit's Modbus registers: [docs/development/REGISTER_MAP.md](docs/development/REGISTER_MAP.md)

## License

Licensed under the Apache License 2.0. See [LICENSE](LICENSE).

[build]: https://github.com/janmilinds/homebridge-airfi/actions/workflows/build.yml
[build-shield]: https://github.com/janmilinds/homebridge-airfi/actions/workflows/build.yml/badge.svg
[issues]: https://github.com/janmilinds/homebridge-airfi/issues
[license-shield]: https://img.shields.io/github/license/janmilinds/homebridge-airfi
[npm]: https://www.npmjs.com/package/homebridge-airfi
[npm-downloads-shield]: https://img.shields.io/npm/dt/homebridge-airfi
[npm-version-shield]: https://img.shields.io/npm/v/homebridge-airfi
