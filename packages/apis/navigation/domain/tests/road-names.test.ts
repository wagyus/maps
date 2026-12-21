import { describe, expect, it } from 'vitest';
import { toRoadName } from '../road-names';

describe('toRoadName', () => {
  it.each([
    ['is5', 'I-5'],
    ['us101', 'US-101'],
    ['us89a', 'US-89A'],
    ['us93alt', 'US-93 Alt'],
    ['bus80', 'Business 80'],
    ['ca_r99', 'CA-99'],
    ['az95', 'AZ-95'],
    ['toll_ico', undefined],
  ])('%s -> %s', (icon, name) => {
    expect(toRoadName(icon)).toBe(name);
  });
});
