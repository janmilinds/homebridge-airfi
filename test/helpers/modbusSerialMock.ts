import { FakeModbusRTU } from './AirfiSimulator';

/**
 * Module replacing `modbus-serial` in tests:
 * `vi.mock('modbus-serial', () => import('../helpers/modbusSerialMock.js'))`.
 */
export default FakeModbusRTU;
