import type { Position } from '@truckermudgeon/base/geom';
import type { RoadHeading } from '@truckermudgeon/map/road-icons';
import { describe, expect, it } from 'vitest';
import type { CityStep, SignPlace } from '../headed-cities';
import { addCities } from '../headed-cities';

const i5 = { icon: 'is5', heading: 'North' } as const;
const step = (
  geometry: Position[],
  numberedRoad: { icon: string; heading?: RoadHeading } | undefined,
  banner?: Partial<NonNullable<CityStep['maneuver']['banner']>>,
): CityStep => ({
  maneuver: {
    banner: banner && { text: 'I-5 North', icon: 'is5', ...banner },
  },
  geometry,
  numberedRoad,
});
const place = (
  name: string,
  x: number,
  y: number,
  roads: string[] = [],
): SignPlace => ({ name, x, y, roads });

// y increases to the south, so this goes north.
const north = (from: number, to: number): Position[] => [
  [0, from],
  [0, (from + to) / 2],
  [0, to],
];
const towardOf = (
  steps: CityStep[],
  signs: SignPlace[],
  cities: SignPlace[] = [],
) => {
  addCities(steps, cities, () => signs);
  return steps.map(s => s.maneuver.banner?.toward);
};

describe('addCities', () => {
  it('uses the city ahead on a sign about the road', () => {
    const signs = [
      place('Portland', 0, 50_000, ['is5']),
      place('Seattle', 0, -50_000, ['is5']),
    ];
    expect(towardOf([step(north(0, -9000), i5, {})], signs)).toEqual([
      'Seattle',
    ]);
  });

  it('matches signs that only have the number of the road', () => {
    const signs = [place('Seattle', 0, -50_000, ['5'])];
    expect(towardOf([step(north(0, -9000), i5, {})], signs)).toEqual([
      'Seattle',
    ]);
  });

  it('ignores cities on signs about other roads', () => {
    const signs = [place('Everett', 0, -50_000, ['is405'])];
    expect(towardOf([step(north(0, -9000), i5, {})], signs)).toEqual([
      undefined,
    ]);
  });

  it('prefers a city that the route goes through', () => {
    const signs = [
      place('Tacoma', 5000, -8000, ['is5']),
      place('Seattle', 0, -40_000),
    ];
    expect(towardOf([step(north(0, -40_000), i5, {})], signs)).toEqual([
      'Seattle',
    ]);
  });

  it('starts from the road after a ramp', () => {
    const steps = [
      step(north(0, -100), undefined, {}),
      step(north(-100, -30_000), i5),
    ];
    const signs = [place('Seattle', 0, -50_000, ['is5'])];
    expect(towardOf(steps, signs)).toEqual(['Seattle', undefined]);
  });

  it('keeps the city until it is reached', () => {
    const steps = [
      step(north(0, -10_000), i5, {}),
      step(north(-10_000, -20_000), i5, {}),
      step(north(-49_000, -90_000), i5, {}),
    ];
    let calls = 0;
    addCities(steps, [], () => [
      // the first step looks twice: at its start, and where the road begins.
      ++calls <= 2
        ? place('Seattle', 0, -50_000, ['is5'])
        : place('Everett', 0, -80_000, ['is5']),
    ]);
    expect(steps.map(s => s.maneuver.banner?.toward)).toEqual([
      'Seattle',
      'Seattle',
      'Everett',
    ]);
  });

  it('falls back to the next city on the road', () => {
    const cities = [
      place('Here', 0, -1000),
      place('Olympia', 1000, -20_000),
      place('Tacoma', 0, -40_000),
    ];
    expect(towardOf([step(north(0, -40_000), i5, {})], [], cities)).toEqual([
      'Olympia',
    ]);
  });

  it('does not use a city that is on another numbered road', () => {
    const steps = [
      step(north(0, -10_000), i5, {}),
      step(north(-10_000, -40_000), { icon: 'is90' }, { icon: 'is90' }),
    ];
    const cities = [place('Spokane', 0, -40_000)];
    expect(towardOf(steps, [], cities)).toEqual([undefined, 'Spokane']);
  });

  it('keeps the name of an exit, unless it is a city that is behind', () => {
    const signs = [
      place('St Portland', 0, 50_000, ['is5']),
      place('Seattle', 0, -50_000, ['is5']),
    ];
    const toward = (name: string) =>
      towardOf([step(north(0, -9000), i5, { toward: name })], signs);
    expect(toward('Julian Rd')).toEqual(['Julian Rd']);
    expect(toward('St. Portland')).toEqual(['Seattle']);
  });

  it('leaves other banners alone', () => {
    const steps = [step(north(0, -9000), undefined, { icon: undefined })];
    const cities = [place('Seattle', 0, -9000)];
    expect(towardOf(steps, [], cities)).toEqual([undefined]);
  });
});
