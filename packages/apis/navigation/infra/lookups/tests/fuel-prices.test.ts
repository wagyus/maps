import { describe, expect, it } from 'vitest';
import type { SearchResult } from '../../../types';
import { addFuelPrices } from '../search';

const result = (stateCode: string, facilityUrls: string[]) =>
  ({ stateCode, facilityUrls }) as SearchResult;

describe('addFuelPrices', () => {
  it("adds the state's price to places that sell fuel", () => {
    const [gas, parking, unknownState] = addFuelPrices(
      [
        result('CA', ['/icons/gas_ico.png', '/icons/parking_ico.png']),
        result('CA', ['/icons/parking_ico.png']),
        result('XX', ['/icons/gas_ico.png']),
      ],
      [{ code: 'CA', fuelPrice: 2.16938 }],
      'USD',
    );
    expect(gas.fuelPrice).toEqual({ perLiter: 2.16938, currency: 'USD' });
    expect(parking.fuelPrice).toBeUndefined();
    expect(unknownState.fuelPrice).toBeUndefined();
  });
});
