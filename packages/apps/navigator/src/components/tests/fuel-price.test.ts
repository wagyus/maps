import { describe, expect, it } from 'vitest';
import { toFuelPriceString } from '../text';

describe('toFuelPriceString', () => {
  it('shows the price per gallon, or per liter', () => {
    const price = { perLiter: 2.16938, currency: 'USD' } as const;
    expect(toFuelPriceString(price, 'imperial')).toBe('$8.21/gal');
    expect(toFuelPriceString(price, 'metric')).toBe('$2.17/L');
    expect(
      toFuelPriceString({ perLiter: 1.5, currency: 'EUR' }, 'metric'),
    ).toBe('€1.50/L');
  });
});
