import { AirfiService } from './AirfiService';
import { AirfiAirHandlingUnitAccessory } from '../accessory';
import { RegisterAddress, ServiceOptions } from '../types';

/**
 * Defines the humidity sensor service to read relative humidity from the
 * air handling unit's sensor.
 */
export class AirfiHumiditySensorService extends AirfiService {
  static readonly READ_ADDRESS_RELATIVE_HUMIDITY: RegisterAddress = '3x00023';

  static readonly READ_ADDRESS_RELATIVE_HUMIDITY_MAP_1_5: RegisterAddress =
    '3x00014';

  private relativeHumidity = 0;

  /**
   * {@inheritDoc AirfiService.constructor}
   */
  constructor(
    accessory: AirfiAirHandlingUnitAccessory,
    serviceOptions: ServiceOptions
  ) {
    super(accessory, {
      ...serviceOptions,
      service: accessory.getPlatform().Service.HumiditySensor,
    });

    this.service
      .getCharacteristic(this.Characteristic.CurrentRelativeHumidity)
      .onGet(this.getRelativeHumidity.bind(this));

    this.updateState();

    this.log.debug('Airfi HumiditySensor service initialized.');
  }

  private async getRelativeHumidity() {
    this.log.debug('HumiditySensor RelativeHumidity is', this.relativeHumidity);
    return this.relativeHumidity;
  }

  /**
   * {@inheritDoc AirfiService.updateState}
   */
  protected updateState() {
    // Read relative humidity value.
    this.relativeHumidity = this.device.getRegisterValue(
      this.device.hasFeature('legacyHumidityRegister')
        ? AirfiHumiditySensorService.READ_ADDRESS_RELATIVE_HUMIDITY_MAP_1_5
        : AirfiHumiditySensorService.READ_ADDRESS_RELATIVE_HUMIDITY
    );
    this.service
      .getCharacteristic(this.Characteristic.CurrentRelativeHumidity)
      .updateValue(this.relativeHumidity);
  }
}
