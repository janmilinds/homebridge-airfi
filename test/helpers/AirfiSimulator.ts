import { RegisterType } from '../../src/constants';
import { RegisterAddress } from '../../src/types';

/**
 * Input and holding register counts per map version, as the unit reports the
 * version in `3x00003`. Source: docs/development/REGISTER_MAP.md.
 */
export const MAP_REGISTER_COUNTS: Record<number, [number, number]> = {
  150: [31, 12],
  200: [40, 34],
  210: [40, 51],
  230: [40, 55],
  240: [40, 55],
  250: [40, 58],
  260: [41, 58],
  270: [42, 59],
  280: [44, 63],
  290: [47, 65],
  300: [47, 65],
  340: [50, 68],
  360: [52, 68],
};

/**
 * Values a running unit typically holds, as `[register, value, map versions]`.
 */
const DEFAULT_VALUES: [RegisterAddress, number, number, number?][] = [
  ['3x00004', 50, 150], // outdoor air 5.0 °C
  ['3x00006', 215, 150], // extract air 21.5 °C
  ['3x00007', 80, 150], // exhaust air 8.0 °C
  ['3x00008', 175, 150], // supply air 17.5 °C
  ['3x00014', 40, 150, 150], // extract air humidity 40 % on map 1.5
  ['3x00023', 40, 200], // extract air humidity 40 % from map 2.0
  ['4x00001', 3, 150], // fan speed 3
  ['4x00005', 180, 150], // supply air setting 18 °C
  ['4x00050', 18, 210], // supply air minimum 18 °C
];

interface AirfiSimulatorOptions {
  /** Hardware version as the unit reports it in `3x00001`. */
  hardware?: number;
  /** Software version as the unit reports it in `3x00002`. */
  firmware?: number;
  /** Map version as the unit reports it in `3x00003`. */
  map?: number;
}

interface ReadRequest {
  type: RegisterType;
  start: number;
  length: number;
}

/**
 * An Airfi air handling unit held in memory: the registers of one map
 * version, answering reads and writes as the unit does over Modbus TCP.
 *
 * The default is a unit on software 3.1.0 with map 2.7.0, which has every
 * feature the plugin supports.
 */
export class AirfiSimulator {
  /** The unit `FakeModbusRTU` connects to. */
  static current: AirfiSimulator | undefined;

  readonly input: number[];

  readonly holding: number[];

  /** Every read the unit answered or refused, in order. */
  readonly reads: ReadRequest[] = [];

  /** Every write the unit accepted, as `[address, value]`, in order. */
  readonly writes: [number, number][] = [];

  connections = 0;

  /** When set, connecting fails with this error. */
  connectError: Error | undefined;

  /** When set, every read fails with this error. */
  readError: Error | undefined;

  /** When set, every write fails with this error. */
  writeError: Error | undefined;

  constructor({
    hardware = 100,
    firmware = 310,
    map = 270,
  }: AirfiSimulatorOptions = {}) {
    const [inputCount, holdingCount] = MAP_REGISTER_COUNTS[map] ?? [];

    if (inputCount === undefined) {
      throw new Error(`No register counts for map version ${map}`);
    }

    this.input = Array(inputCount).fill(0);
    this.holding = Array(holdingCount).fill(0);
    this.input.splice(0, 3, hardware, firmware, map);

    for (const [registerAddress, value, since, until] of DEFAULT_VALUES) {
      if (map >= since && map <= (until ?? Infinity)) {
        this.set(registerAddress, value);
      }
    }
  }

  /**
   * Whether the unit's map has the register.
   */
  has(registerAddress: RegisterAddress): boolean {
    const [type, address] = registerAddress.split('x').map(Number);
    const registers = type === RegisterType.Input ? this.input : this.holding;

    return address >= 1 && address <= registers.length;
  }

  /**
   * Makes this unit the one `FakeModbusRTU` connects to.
   */
  install(): this {
    AirfiSimulator.current = this;
    return this;
  }

  /**
   * Sets a register as the unit itself would, for example a new sensor value.
   */
  set(registerAddress: RegisterAddress, value: number): this {
    if (!this.has(registerAddress)) {
      throw new Error(`${registerAddress} is not part of the unit's map`);
    }

    const [type, address] = registerAddress.split('x').map(Number);
    const registers = type === RegisterType.Input ? this.input : this.holding;
    registers[address - 1] = value;
    return this;
  }

  /**
   * Answers a read like the unit: a read reaching past the last register of
   * the map fails as a whole with Modbus exception 2.
   */
  read(type: RegisterType, start: number, length: number): number[] {
    this.reads.push({ type, start, length });

    if (this.readError) {
      throw this.readError;
    }

    const registers = type === RegisterType.Input ? this.input : this.holding;

    if (start < 1 || start - 1 + length > registers.length) {
      throw new Error(
        'Modbus exception 2: Illegal data address (register not supported ' +
          'by device)'
      );
    }

    return registers.slice(start - 1, start - 1 + length);
  }

  /**
   * Accepts a write into a holding register.
   */
  write(address: number, value: number): void {
    if (this.writeError) {
      throw this.writeError;
    }

    if (address < 1 || address > this.holding.length) {
      throw new Error(
        'Modbus exception 2: Illegal data address (register not supported ' +
          'by device)'
      );
    }

    this.holding[address - 1] = value;
    this.writes.push([address, value]);
  }
}

/**
 * Stands in for the `modbus-serial` client and talks to
 * `AirfiSimulator.current`. Use it with
 * `vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'))`.
 */
export class FakeModbusRTU {
  /** The client created last. */
  static latest: FakeModbusRTU | undefined;

  host: string | undefined;

  port: number | undefined;

  isOpen = false;

  constructor() {
    FakeModbusRTU.latest = this;
  }

  setID(): void {
    return;
  }

  setTimeout(): void {
    return;
  }

  private get unit(): AirfiSimulator {
    if (!AirfiSimulator.current) {
      throw new Error('No AirfiSimulator installed');
    }
    return AirfiSimulator.current;
  }

  async connectTCP(host: string, { port }: { port: number }): Promise<void> {
    this.host = host;
    this.port = port;

    if (this.unit.connectError) {
      throw this.unit.connectError;
    }

    this.unit.connections++;
    this.isOpen = true;
  }

  close(callback?: () => void): void {
    this.isOpen = false;
    callback?.();
  }

  async readHoldingRegisters(start: number, length: number) {
    return { data: this.unit.read(RegisterType.Holding, start, length) };
  }

  async readInputRegisters(start: number, length: number) {
    return { data: this.unit.read(RegisterType.Input, start, length) };
  }

  async writeRegister(address: number, value: number) {
    this.unit.write(address, value);
    return { address, value };
  }
}
