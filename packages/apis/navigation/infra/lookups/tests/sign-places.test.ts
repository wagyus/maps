import type { MileageTarget } from '@truckermudgeon/map/types';
import { describe, expect, it } from 'vitest';
import { createPlaceFinder, toSignRoads, toTowns } from '../sign-places';

const sign = { x: 0, y: 0 };

describe('createPlaceFinder', () => {
  const find = createPlaceFinder([
    { name: 'Vancouver', x: 100, y: 0 },
    { name: 'Vancouver', x: 9000, y: 0 },
    { name: 'Fort Collins', aliases: ['Ft. C'], x: 5, y: 5 },
  ]);

  it('returns the closest place with a name', () => {
    expect(find('VANCOUVER', sign)?.x).toBe(100);
    expect(find('Vancouver', { x: 8000, y: 0 })?.x).toBe(9000);
  });

  it('understands abbreviations and aliases', () => {
    expect(find('Ft. Collins', sign)?.name).toBe('Fort Collins');
    expect(find('FT C', sign)?.name).toBe('Fort Collins');
  });

  it('returns nothing for other text', () => {
    expect(find('Exit Only', sign)).toBeUndefined();
  });
});

describe('toTowns', () => {
  it('skips targets that are not towns, or have no position', () => {
    const target = (defaultName: string, x: number | undefined = 1) =>
      ({ defaultName, nameVariants: [], x, y: 1 }) as unknown as MileageTarget;
    const names = toTowns([
      target('Hilt'),
      target('Exit 18'),
      target('Jct I-86'),
      target('Oregon State Line'),
      { ...target('Nowhere'), x: undefined },
    ]).map(t => t.name);
    expect(names).toEqual(['Hilt']);
  });
});

describe('toSignRoads', () => {
  it('finds shields and numbers', () => {
    expect(
      toSignRoads(['/def/sign/atlas/ca_99_guide.sii', '5', 'Exit 5', 'Reno']),
    ).toEqual(['ca99', '5']);
  });
});
