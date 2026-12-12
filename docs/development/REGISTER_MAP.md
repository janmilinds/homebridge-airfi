# Airfi Modbus register map

The Modbus registers of an Airfi unit, from register map 1.5, the oldest the plugin supports, and the ones the plugin
uses. **Since** is the map version that introduced a register.

Supply air goes into the rooms, extract air comes out of them, exhaust air leaves the building. `3x00004` is input
register 4 (read only), `4x00012` holding register 12 (read and write).

## Communication

| Setting            | Value                                      |
| ------------------ | ------------------------------------------ |
| Modbus TCP         | port 502, unit ID 1 (factory defaults)     |
| Modbus RTU         | 38400 baud, 8N1, ID 1                      |
| Registers per read | at most 30; the plugin splits longer reads |
| Register size      | 16-bit integer                             |
| Addressing         | register _n_ at protocol address _n_       |
| Timeout            | 2 seconds in the plugin                    |

A read that reaches past the map's last register fails as a whole with Modbus exception 2, so the plugin reads only as
many registers as the unit's map has.

## Map versions

Airfi adds registers for new features without changing those already published.[^academy]
The unit reports its software and map version as three digits, one per version part: map 245 is 2.4.5.

| Map | From software    | Input | Holding | Added                                                            |
| --- | ---------------- | ----- | ------- | ---------------------------------------------------------------- |
| 1.3 |                  | 4–31  | 1–9     | Modbus RTU only; not supported by the plugin                     |
| 1.5 | 1.6.5            | 1–31  | 1–12    | Modbus TCP, home / away                                          |
| 2.0 |                  | 1–40  | 1–34    | identity registers, AUX, alarms, constant pressure, filter guard |
| 2.1 | 2.3.0            | 1–40  | 1–51    | fan speed tuning, bypass, supply air minimum, enhanced cooling   |
| 2.3 |                  | 1–40  | 1–55    | away setpoint, cooling and preheating limits, AUX2               |
| 2.4 | 2.9.3            | 1–40  | 1–55    |                                                                  |
| 2.5 | 3.0.0[^reported] | 1–40  | 1–58    | humidity transmitter mode, sauna mode, fireplace                 |
| 2.6 | 3.0.2[^reported] | 1–41  | 1–58    | S1 read value                                                    |
| 2.7 | 3.2.0[^reported] | 1–42  | 1–59    | room sensor, menu lock                                           |
| 2.8 | 3.4.0            | 1–44  | 1–63    | post-heating valve, defrost, CO2 and boost settings              |
| 2.9 | 3.7.0            | 1–47  | 1–65    | airflow, AUX1 status, boost blocking                             |
| 3.0 | 3.8.0            | 1–47  | 1–65    | fan rpm                                                          |
| 3.4 | 4.0.0            | 1–50  | 1–68    | status output valve, bypass state, CO2 reading, Modbus sensors   |
| 3.6 | 4.1.0            | 1–52  | 1–68    | `3x00051`–`52`                                                   |

Maps older than 1.5 and software 3.2.0 are not supported; the plugin stops with an error.

## What the plugin uses

### Registers read per map version

`AirfiFeatureManager.getRegisterLengths()` sets how many registers the plugin reads. A map version between two known
ones uses the lengths of the lower one; a newer, unknown map uses those of 2.7.

| Map | Input read | Holding read | What the plugin enables                          |
| --- | ---------- | ------------ | ------------------------------------------------ |
| 1.5 | 1–31       | 1–12         | fan, temperatures, humidity, supply air setting  |
| 2.0 | 1–40       | 1–34         |                                                  |
| 2.1 | 1–40       | 1–51         | supply air minimum kept in step with the setting |
| 2.3 | 1–40       | 1–55         |                                                  |
| 2.5 | 1–40       | 1–58         | fireplace, sauna and boosted cooling switches    |
| 2.7 | 1–42       | 1–59         |                                                  |

### Registers

| Register  | Plugin use                                                 | Since |
| --------- | ---------------------------------------------------------- | ----- |
| `3x00001` | accessory information: hardware version                    | 1.5   |
| `3x00002` | accessory information: software version; 3.2.0 is rejected | 1.5   |
| `3x00003` | register lengths and feature flags                         | 1.5   |
| `3x00004` | Outdoor air sensor                                         | 1.5   |
| `3x00006` | Extract air sensor                                         | 1.5   |
| `3x00007` | Exhaust air sensor                                         | 1.5   |
| `3x00008` | Supply air sensor, thermostat current temperature          | 1.5   |
| `3x00014` | Extract air humidity sensor on map 1.5                     | 1.5   |
| `3x00023` | Extract air humidity sensor                                | 2.0   |
| `4x00001` | fan speed; the plugin writes 1–5, never 0                  | 1.5   |
| `4x00005` | thermostat target, 10–21 °C in whole degrees               | 1.5   |
| `4x00012` | fan Active, inverted: 0 home is Active                     | 1.5   |
| `4x00050` | written with the thermostat target                         | 2.1   |
| `4x00051` | Boosted cooling switch (offered from map 2.5)              | 2.1   |
| `4x00057` | Sauna function switch                                      | 2.5   |
| `4x00058` | Fireplace function switch                                  | 2.5   |

## Map 1.5

Map 1.5 has the registers marked 1.5 below, and a few with another meaning than from map 2.0 on:

| Register  | Map 1.5                                           | Range   | Unit   |
| --------- | ------------------------------------------------- | ------- | ------ |
| `3x00014` | Measured humidity                                 | 0–100   | %RH    |
| `3x00028` | Temperature setpoint                              | 170–260 | °C ×10 |
| `3x00030` | Humidity boost setpoint                           | 0–100   | %RH    |
| `4x00005` | Temperature setpoint                              | 170–260 | °C ×10 |
| `4x00006` | CO2 boost setpoint                                | 0–2000  | ppm    |
| `4x00007` | Humidity boost setpoint                           | 0–100   | %RH    |
| `4x00009` | Heat exchanger bypass: 0 auto, 1 summer, 2 winter | 0–2     |        |

`3x00023` is not part of map 1.5. Map 1.3 (software before 1.6.5) has no Modbus TCP and no `4x00010`–`12`.

## Input registers (`3x`, read only)

| Register       | Name                                     | Range   | Unit / scale   | Values and notes                                                                                                                                            | Since |
| -------------- | ---------------------------------------- | ------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `3x00001`      | Hardware version                         |         |                | see [map versions](#map-versions)                                                                                                                           | 1.5   |
| `3x00002`      | Software version                         |         |                | as `3x00001`                                                                                                                                                | 1.5   |
| `3x00003`      | Map version                              |         |                | as `3x00001`                                                                                                                                                | 1.5   |
| `3x00004`      | T1 outdoor air temperature               |         | °C ×10         | signed 16-bit                                                                                                                                               | 1.5   |
| `3x00005`      | T2 supply air temperature                |         | °C ×10         | [^no-sensor]                                                                                                                                                | 2.0   |
| `3x00006`      | T3 extract air temperature               |         | °C ×10         |                                                                                                                                                             | 1.5   |
| `3x00007`      | T4 exhaust air temperature               |         | °C ×10         |                                                                                                                                                             | 1.5   |
| `3x00008`      | T5 supply air temperature                |         | °C ×10         | into the home, after the post-heater                                                                                                                        | 1.5   |
| `3x00009`      | T6 freeze protection temperature         |         | °C ×10         | water models only[^no-sensor]                                                                                                                               | 1.5   |
| `3x00010`      | reserved                                 |         |                |                                                                                                                                                             | 2.0   |
| `3x00011`      | Extract fan control                      | 0–100   | %              | [^fan-percent]                                                                                                                                              | 1.5   |
| `3x00012`      | Supply fan control                       | 0–100   | %              | [^fan-percent]                                                                                                                                              | 1.5   |
| `3x00013`      | AUX3 mode                                | 0–3     |                | 0 not in use, 1 switch, 2 transmitter, 3 filter guard                                                                                                       | 2.0   |
| `3x00014`      | AUX4 mode                                | 0–3     |                | as `3x00013`                                                                                                                                                | 2.0   |
| `3x00015`      | Fireplace / pressure equalization (AUX1) | 0–1     |                | 0 off, 1 on                                                                                                                                                 | 1.5   |
| `3x00016`      | Home / away                              | 0–1     |                | 0 home, 1 away                                                                                                                                              | 1.5   |
| `3x00017`      | Emergency stop                           | 0–1     |                | 0 off, 1 on                                                                                                                                                 | 1.5   |
| `3x00018`      | Freezing risk alarm                      | 0–1     |                | water coil                                                                                                                                                  | 2.0   |
| `3x00019`      | Unit fault                               | 0–1     |                | 0 no fault, 1 fault                                                                                                                                         | 1.5   |
| `3x00020`      | reserved                                 |         |                |                                                                                                                                                             | 2.0   |
| `3x00021`      | Supply fan speed                         |         | rpm            | [^rpm]                                                                                                                                                      | 3.0   |
| `3x00022`      | Extract fan speed                        |         | rpm            | [^rpm]                                                                                                                                                      | 3.0   |
| `3x00023`      | Measured humidity                        | 25–100  | %RH            | internal sensor                                                                                                                                             | 2.0   |
| `3x00024`      | Fan speed                                | 0–5     |                |                                                                                                                                                             | 1.5   |
| `3x00025`      | Forced control                           | 0–3     |                | values unknown                                                                                                                                              | 1.5   |
| `3x00026`      | Direct control on / off                  | 0–1     |                |                                                                                                                                                             | 1.5   |
| `3x00027`      | Direct control                           | 0–100   | %              | Model 250: at most 75 %                                                                                                                                     | 1.5   |
| `3x00028`      | Temperature setpoint                     | 0–260   | °C ×10         |                                                                                                                                                             | 1.5   |
| `3x00029`      | AUX3 setpoint                            |         |                | depends on the actuator                                                                                                                                     | 2.0   |
| `3x00030`      | AUX4 setpoint                            |         |                | depends on the actuator                                                                                                                                     | 2.0   |
| `3x00031`      | Filter change interval                   | 0–6     | times per year |                                                                                                                                                             | 1.5   |
| `3x00032`      | Error info                               | bitmask |                | see [error codes](#error-codes)                                                                                                                             | 2.0   |
| `3x00033`      | AUX3 read value                          |         |                | humidity, CO2 or other, depending on the actuator                                                                                                           | 2.0   |
| `3x00034`      | AUX4 read value                          |         |                | as `3x00033`                                                                                                                                                | 2.0   |
| `3x00035`      | Constant pressure alarm, supply          | 0–9     |                | 0 none, 1 no setpoint entered, 2 deviation, 9 possible failure                                                                                              | 2.0   |
| `3x00036`      | Constant pressure alarm, extract         | 0–9     |                | as `3x00035`                                                                                                                                                | 2.0   |
| `3x00037`      | Filter guard alarm                       | 0–7     |                | 0 none, 1 supply filter dirty, 2 extract filter dirty, 3 both, 4 sensor fault supply, 5 sensor fault extract, 6 sensor fault both, 7 inaccurate calibration | 2.0   |
| `3x00038`      | AUX2 status                              | 0–1     |                |                                                                                                                                                             | 2.0   |
| `3x00039`      | Fire risk alarm                          | 0–1     |                |                                                                                                                                                             | 2.0   |
| `3x00040`      | Cooker hood damper                       | 0–1     |                | 0 closed, 1 open                                                                                                                                            | 2.0   |
| `3x00041`      | S1 read value                            |         |                | humidity, CO2 or other, depending on the actuator                                                                                                           | 2.6   |
| `3x00042`      | Room sensor                              |         | °C             | temperature of the selected measurement                                                                                                                     | 2.7   |
| `3x00043`      | Post-heating control valve               | 0–100   | /10            | water models with an electric control valve                                                                                                                 | 2.8   |
| `3x00044`      | Defrost active                           | 0–1     |                |                                                                                                                                                             | 2.8   |
| `3x00045`      | Airflow, supply                          | 0–3000  | m³/h           | C series                                                                                                                                                    | 2.9   |
| `3x00046`      | Airflow, extract                         | 0–3000  | m³/h           | C series                                                                                                                                                    | 2.9   |
| `3x00047`      | AUX1 status                              | 0–1     |                |                                                                                                                                                             | 2.9   |
| `3x00048`      | Status output valve control              | 0–100   | %              | 0 when the status output does not drive a valve                                                                                                             | 3.4   |
| `3x00049`      | Bypass state                             | 0–1     |                | 0 winter, 1 summer or dynamic                                                                                                                               | 3.4   |
| `3x00050`      | CO2                                      | 0–2000  | ppm            |                                                                                                                                                             | 3.4   |
| `3x00051`–`52` | unknown                                  |         |                |                                                                                                                                                             | 3.6   |

## Holding registers (`4x`, read and write)

| Register       | Name                                            | Range     | Unit / scale   | Values and notes                                                                                        | Since |
| -------------- | ----------------------------------------------- | --------- | -------------- | ------------------------------------------------------------------------------------------------------- | ----- |
| `4x00001`      | Speed                                           | 0–5       |                | 0 stops both fans                                                                                       | 1.5   |
| `4x00002`      | Forced control                                  | 0–2       |                | 0 off, 1 emergency stop, 2 away; writing 0 also acknowledges critical alarms                            | 1.5   |
| `4x00003`      | Direct control enabled                          | 0–1       |                |                                                                                                         | 1.5   |
| `4x00004`      | Direct control                                  | 0–100     | %              | both fans; Model 250: at most 75 %                                                                      | 1.5   |
| `4x00005`      | Temperature setpoint                            | 50–260    | °C ×10         | water models at least 130; whole degrees only, 215 sets 21 °C                                           | 1.5   |
| `4x00006`      | AUX3 setpoint                                   | 0–3000    |                | depends on the actuator; at most 100 in humidity mode                                                   | 2.0   |
| `4x00007`      | AUX4 setpoint                                   | 0–3000    |                | as `4x00006`                                                                                            | 2.0   |
| `4x00008`      | Filter change interval                          | 0–6       | times per year | default 0                                                                                               | 1.5   |
| `4x00009`      | Constant pressure control mode                  | 0–2       |                | 0 not in use, 1 at speeds 1–2, 2 at speeds 1–5                                                          | 2.0   |
| `4x00010`      | Supply fan direct control                       | 25–100    | %              | Model 250: at most 75 %                                                                                 | 1.5   |
| `4x00011`      | Extract fan direct control                      | 25–100    | %              | Model 250: at most 75 %                                                                                 | 1.5   |
| `4x00012`      | Home / away                                     | 0–1       |                | 0 home, 1 away                                                                                          | 1.5   |
| `4x00013`–`17` | Constant pressure setpoint, supply, speeds 1–5  | 0–500     | Pa             |                                                                                                         | 2.0   |
| `4x00018`–`22` | Constant pressure setpoint, extract, speeds 1–5 | 0–500     | Pa             |                                                                                                         | 2.0   |
| `4x00023`      | Constant pressure deviation alarm threshold     | 5–300     | Pa             | default 10                                                                                              | 2.0   |
| `4x00024`      | Filter guard mode                               | 0–2       |                | 0 off, 1 on, 2 calibrate (then on)                                                                      | 2.0   |
| `4x00025`      | Filter guard fouling factor, supply             | 15–30     | ×10            | default 20                                                                                              | 2.0   |
| `4x00026`      | Filter guard fouling factor, extract            | 15–30     | ×10            | default 20                                                                                              | 2.0   |
| `4x00027`      | Critical alarm acknowledgement                  | 0–1       |                | 0 clears when the alarm ends, 1 waits for `4x00002` = 0; emergency stop, fire risk, water coil freezing | 2.0   |
| `4x00028`      | Humidity boost: control factor                  | 10–100    | %              | default 15                                                                                              | 2.0   |
| `4x00029`      | Humidity boost: deviation                       | 1–5       | %              | default 5                                                                                               | 2.0   |
| `4x00030`      | Fire risk limit, supply air                     | 0–99      | °C             | 0 off, default 50                                                                                       | 2.0   |
| `4x00031`      | Fire risk limit, extract air                    | 0–99      | °C             | 0 off, default 70                                                                                       | 2.0   |
| `4x00032`      | Post-ventilation time                           | 0–10      | min            | default 3                                                                                               | 2.0   |
| `4x00033`      | Alarm buzzer                                    | 0–1       |                | 0 sounds (default), 1 silent                                                                            | 2.0   |
| `4x00034`      | Filter change reminder                          | 0–1       |                | 1 the filters are due; write 0 to reset                                                                 | 2.0   |
| `4x00035`–`39` | Supply fan speed at speeds 1–5                  | 25–100    | %              | defaults 30, 40, 50, 75, 100                                                                            | 2.1   |
| `4x00040`–`44` | Extract fan speed at speeds 1–5                 | 25–100    | %              | as `4x00035`–`39`                                                                                       | 2.1   |
| `4x00045`      | Separate supply values or common correction     | 0–1       |                | 0 separate values per speed, 1 one correction for all speeds                                            | 2.1   |
| `4x00046`      | Supply fan correction                           | 1–199     | %              | 100 = none, 95 = −5 %, 105 = +5 %                                                                       | 2.1   |
| `4x00047`      | Bypass setpoint                                 | 15–30     | °C             | default 22                                                                                              | 2.1   |
| `4x00048`      | Bypass outdoor air lower limit                  | 1–30      | °C             | water models at least 9; default 9                                                                      | 2.1   |
| `4x00049`      | Bypass delay                                    | 5–30      | min            |                                                                                                         | 2.1   |
| `4x00050`      | Supply air minimum                              | 10–25     | °C             | not scaled; default 14                                                                                  | 2.1   |
| `4x00051`      | Enhanced cooling allowed                        | 0–1       |                |                                                                                                         | 2.1   |
| `4x00052`      | Away temperature setpoint                       | 50–260    | °C ×10         | default 170                                                                                             | 2.3   |
| `4x00053`      | Cooling temperature limit                       | 10–25, 99 | °C             | 99 = controlled by `4x00055`                                                                            | 2.3   |
| `4x00054`      | Preheating temperature limit                    | 2–6, 99   | °C             | below zero, written without the sign: 2 = −2 °C; 99 = controlled by `4x00055`                           | 2.3   |
| `4x00055`      | AUX2 forced control                             | 0–1       |                | 0 off, 1 on                                                                                             | 2.3   |
| `4x00056`      | Internal humidity transmitter mode              | 0–2       |                | 0 switch, 1 transmitter, 2 not in use                                                                   | 2.5   |
| `4x00057`      | Sauna mode                                      | 0–1       |                | 0 off, 1 on                                                                                             | 2.5   |
| `4x00058`      | Pressure equalization / fireplace               | 0–1       |                | on for at most 1 h per on command; also reads 1 while AUX1 is active, except in motion detection mode   | 2.5   |
| `4x00059`      | Control knob menu lock                          | 0–1       |                | 0 menu usable, 1 locked                                                                                 | 2.7   |
| `4x00060`      | CO2 boost setpoint                              | 200–3000  | ppm            |                                                                                                         | 2.8   |
| `4x00061`      | CO2 mode                                        | 0–1       |                | 0 off, 1 transmitter                                                                                    | 2.8   |
| `4x00062`      | Boost time                                      | 0–120     | min            | [^boost-time]                                                                                           | 2.8   |
| `4x00063`      | Boost speed                                     | 0–100     | %              | default 30[^boost-speed]                                                                                | 2.8   |
| `4x00064`      | Boost blocking                                  | 0–4       |                | 0 all allowed, 1 humidity blocked, 2 CO2 blocked, 3 both blocked, 4 all blocked                         | 2.9   |
| `4x00065`      | AUX1 status                                     | 0–1       |                | on for at most 1 h per on command                                                                       | 2.9   |
| `4x00066`      | Modbus humidity sensor                          | 0–100     | %RH            | written by a Modbus client; 65535 when none has                                                         | 3.4   |
| `4x00067`      | Modbus CO2 sensor                               | 0–10000   | ppm            | as `4x00066`                                                                                            | 3.4   |
| `4x00068`      | Modbus temperature sensor                       | −50–50    | °C ×10         | written by a Modbus client; 64536 (−100.0 °C) when none has                                             | 3.4   |

## Error codes

`3x00032`: each active code sets its bit, so the register holds the sum, such as 10 for E1 and E3.

| Code | Bit | Meaning                                                                  |
| ---- | --- | ------------------------------------------------------------------------ |
| E0   | 0   | General alarm                                                            |
| E1   | 1   | Fans stopped by a Modbus or Ethernet command                             |
| E2   | 2   | Bypass damper fault                                                      |
| E3   | 3   | Supply fan not turning                                                   |
| E4   | 4   | Extract fan not turning                                                  |
| E5   | 5   | Water coil freeze protection                                             |
| E6   | 6   | Sensor fault                                                             |
| E7   | 7   | Frost protection pressure transmitter fault                              |
| E8   | 8   | Supply and extract temperatures implausible: check the unit's handedness |
| E9   | 9   | Constant pressure control alarm                                          |

## Sources

Airfi's [Modbus register map](https://airfi.fi/en/dokumentit/modbus-register-map/),
[installation instructions](https://airfi.fi/en/support/brochures-and-instructions/?_post_tag=installation-instructions)
and [software update changelog](https://airfi.fi/en/support/brochures-and-instructions/?_post_tag=software-update);
Airfi's register map documents 1.32, 1.5, 2.0, 2.1, 2.3, 2.5 and 2.7; and readings from a unit.

[^academy]: [Airfi Academy: Modbus RTU or Modbus TCP in air handling units](https://airfi.fi/en/airfi-academy/modbus-rtu-or-modbus-tcp-in-air-handling-units-key-differences-and-connection-methods/).

[^reported]: Software 3.0.0, 3.0.2 and 3.2.0 report the previous map version, 2.4.5, 2.5 and 2.6. Software 3.0.2 and 3.2.0 still return the registers of the map in this row.

[^no-sensor]: About −60 to −63 °C (64906–64936) when no sensor is fitted; `3x00009` reads 0 instead on some software.

[^fan-percent]: The control percentage the unit commands, equal to the fan's speed setting (`4x00035`–`44`); 0 at speed 0. Filled from map 2.4 on; reads 0 on 2.1.

[^rpm]: Reads 0 on software 3.4.0 and older. About 600 rpm at the lowest speed setting, about 2 700 rpm at 100 %, 0 when stopped.

[^boost-time]: Writing a number of minutes starts a boost and the register counts down; 0 ends it. No input register shows a running boost.

[^boost-speed]: Relative to each fan's control percentage: 50 runs it at 1.5 times. If either fan would exceed 100 %, the unit skips the boost.
