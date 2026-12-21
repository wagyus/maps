const KM_PER_MILE = 1.609344;
const LITERS_PER_GALLON = 3.785412;

export type Units = 'metric' | 'imperial';
export type Currency = 'USD' | 'EUR';

/** Formats a non-negative number of minutes. */
export function formatHoursAndMinutes(minutes: number): string {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  return hours > 0 ? `${hours}h ${rounded % 60}m` : `${rounded}m`;
}

export function formatMoney(amount: number, currency: Currency): string {
  // big amounts don't fit.
  const isBig = Math.abs(amount) >= 10_000_000;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: isBig ? 2 : 0,
    notation: isBig ? 'compact' : 'standard',
  }).format(amount);
}

export function formatEconomy(litersPer100Km: number, units: Units): string {
  return units === 'imperial'
    ? `${((100 / KM_PER_MILE / litersPer100Km) * LITERS_PER_GALLON).toFixed(1)} mpg`
    : `${litersPer100Km.toFixed(1)} L/100 km`;
}

export function formatDistance(km: number, units: Units): string {
  return units === 'imperial'
    ? `${Math.round(km / KM_PER_MILE).toLocaleString('en-US')} mi`
    : `${Math.round(km).toLocaleString('en-US')} km`;
}

export function formatFuel(liters: number, units: Units): string {
  return units === 'imperial'
    ? `${(liters / LITERS_PER_GALLON).toFixed(1)} gal`
    : `${liters.toFixed(1)} L`;
}

export function formatMass(kg: number, units: Units): string {
  return units === 'imperial'
    ? `${Math.round(kg * 2.204623).toLocaleString('en-US')} lb`
    : `${(kg / 1000).toFixed(1)} t`;
}
