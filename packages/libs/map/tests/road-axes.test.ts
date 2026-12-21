import { describe, expect, it } from 'vitest';
import { calculateRoadAxes } from '../road-axes';

const sign = (...textItems: string[]) => ({ textItems });
const signs = (count: number, atlas: string, direction: string) =>
  Array.from({ length: count }, () =>
    sign(`/def/sign/atlas/${atlas}.sii`, direction),
  );

const axisOf = (icon: string, items: ReturnType<typeof sign>[] = []) =>
  calculateRoadAxes(new Set([icon]), items).get(icon);

describe('calculateRoadAxes', () => {
  it('uses the directions on signs', () => {
    expect(
      axisOf('us96', signs(3, 'us_96', '<sub scale=1.16>N</sub>ORTH')),
    ).toBe('north-south');
    expect(axisOf('is710', signs(3, 'is_710_2', 'SOUTH'))).toBe('north-south');
    expect(axisOf('ca_r99', signs(3, 'ca_99_guide', 'North'))).toBe(
      'north-south',
    );
  });

  it('falls back to the numbering convention', () => {
    expect(axisOf('is5')).toBe('north-south');
    expect(axisOf('us20')).toBe('east-west');
    expect(axisOf('us93alt')).toBe('north-south');
    // signs that are few, or disagree
    expect(axisOf('is5', signs(1, 'is_5', 'EAST'))).toBe('north-south');
    expect(
      axisOf('is17', [
        ...signs(2, 'is_17', 'EAST'),
        ...signs(2, 'is_17', 'NORTH'),
      ]),
    ).toBe('north-south');
  });

  it('leaves out roads without a convention', () => {
    expect(axisOf('is405')).toBeUndefined();
    expect(axisOf('ca_r99')).toBeUndefined();
  });

  it('ignores signs for several roads or directions', () => {
    const item = '/def/sign/atlas/is_405.sii';
    expect(
      axisOf(
        'is405',
        Array.from({ length: 5 }, () => sign(item, 'NORTH', 'SOUTH')),
      ),
    ).toBeUndefined();
  });
});
