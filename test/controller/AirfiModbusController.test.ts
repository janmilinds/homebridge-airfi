import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterType } from '../../src/constants';
import { AirfiModbusController } from '../../src/controller';
import { AirfiSimulator, FakeModbusRTU } from '../helpers/AirfiSimulator';
import { mockLogger } from '../helpers/logger';

vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'));

describe('AirfiModbusController', () => {
  let unit: AirfiSimulator;
  let log: ReturnType<typeof mockLogger>;
  let controller: AirfiModbusController;

  beforeEach(() => {
    unit = new AirfiSimulator().install();
    log = mockLogger();
    controller = new AirfiModbusController('192.168.1.10', 502, log);
  });

  describe('open and close', () => {
    it('connects to the configured host and port', async () => {
      await controller.open();

      const client = FakeModbusRTU.latest;
      expect(client?.host).toBe('192.168.1.10');
      expect(client?.port).toBe(502);
      expect(unit.connections).toBe(1);
    });

    it('does not connect twice', async () => {
      await controller.open();
      await controller.open();

      expect(unit.connections).toBe(1);
      expect(log.warn).toHaveBeenCalledWith(
        'Already connected to modbus server'
      );
    });

    it('stays disconnected when connecting fails', async () => {
      unit.connectError = new Error('connect ECONNREFUSED');

      await expect(controller.open()).rejects.toThrow('ECONNREFUSED');
      await expect(controller.read(1, 3, RegisterType.Input)).rejects.toThrow(
        'no connection'
      );
    });

    it('closes an open connection', async () => {
      await controller.open();
      controller.close();

      expect(FakeModbusRTU.latest?.isOpen).toBe(false);
      await expect(controller.read(1, 3, RegisterType.Input)).rejects.toThrow(
        'no connection'
      );
    });

    it('ignores closing a closed connection', () => {
      controller.close();

      expect(log.debug).toHaveBeenCalledWith('Disconnected already');
    });
  });

  describe('read', () => {
    beforeEach(async () => {
      await controller.open();
    });

    it('reads input registers', async () => {
      await expect(controller.read(1, 3, RegisterType.Input)).resolves.toEqual([
        100, 310, 270,
      ]);
      expect(unit.reads).toEqual([
        { type: RegisterType.Input, start: 1, length: 3 },
      ]);
    });

    it('splits a read into parts of at most 30 registers', async () => {
      unit.holding.forEach((_, i) => (unit.holding[i] = i + 1));

      const values = await controller.read(1, 59, RegisterType.Holding);

      expect(unit.reads).toEqual([
        { type: RegisterType.Holding, start: 1, length: 30 },
        { type: RegisterType.Holding, start: 31, length: 29 },
      ]);
      expect(values).toEqual(unit.holding);
    });

    it('reads exactly 30 registers at once', async () => {
      await controller.read(1, 30, RegisterType.Holding);

      expect(unit.reads).toEqual([
        { type: RegisterType.Holding, start: 1, length: 30 },
      ]);
    });

    it('continues the parts from a start address other than 1', async () => {
      await controller.read(10, 31, RegisterType.Input);

      expect(unit.reads).toEqual([
        { type: RegisterType.Input, start: 10, length: 30 },
        { type: RegisterType.Input, start: 40, length: 1 },
      ]);
    });

    it('fails as a whole when the read reaches past the map', async () => {
      await expect(controller.read(1, 43, RegisterType.Input)).rejects.toThrow(
        'Unable to read register - "Modbus exception 2: Illegal data address'
      );
    });

    it('fails when the unit returns fewer values than asked', async () => {
      vi.spyOn(
        FakeModbusRTU.prototype,
        'readInputRegisters'
      ).mockResolvedValueOnce({
        data: [100, 310],
      });

      await expect(controller.read(1, 3, RegisterType.Input)).rejects.toThrow(
        'Result length (2) does not match with query length (3)'
      );
    });

    it('logs the values read as a list by default', async () => {
      await controller.read(1, 3, RegisterType.Input);

      expect(log.debug).toHaveBeenCalledWith(
        'Values for input register from 1 to 3:',
        [100, 310, 270]
      );
    });

    it('logs the values read by register address with printModbusMap', async () => {
      controller = new AirfiModbusController('192.168.1.10', 502, log, {
        printModbusMap: true,
      });
      await controller.open();
      await controller.read(9, 3, RegisterType.Holding);

      expect(log.debug).toHaveBeenCalledWith(
        'Values for holding register from 9 to 3:',
        { '4x00009': 0, '4x00010': 0, '4x00011': 0 }
      );
    });
  });

  describe('write', () => {
    it('writes a value into a holding register', async () => {
      await controller.open();
      await controller.write(12, 1);

      expect(unit.writes).toEqual([[12, 1]]);
      expect(unit.holding[11]).toBe(1);
    });

    it('fails without a connection', async () => {
      await expect(controller.write(12, 1)).rejects.toThrow('no connection');
      expect(unit.writes).toEqual([]);
    });

    it('names the value and register when the write fails', async () => {
      unit.writeError = new Error('Timed out');
      await controller.open();

      await expect(controller.write(5, 180)).rejects.toThrow(
        'Unable to write value "180" to register "5" - "Timed out"'
      );
    });
  });
});
