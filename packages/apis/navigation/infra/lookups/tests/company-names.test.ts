import type { Company, ServiceArea } from '@truckermudgeon/map/types';
import { describe, expect, it } from 'vitest';
import {
  readCompanyNames,
  renameCompanyDefs,
  renameCompanyResult,
  renameServiceAreas,
} from '../company-names';

describe('company names', () => {
  it('reads names, if there are any', () => {
    const source = (files: Record<string, string>) => ({
      has: (name: string) => name in files,
      readUtf8: (name: string) => files[name],
      describe: () => 'test',
    });
    expect(readCompanyNames(source({}), 'usa').size).toBe(0);
    expect(
      readCompanyNames(
        source({ 'usa-company-names.json': '{"ven_whs":"Kuhne & Nagel"}' }),
        'usa',
      ).get('ven_whs'),
    ).toBe('Kuhne & Nagel');
  });

  it('renames only the companies that have a new name', () => {
    const defs = new Map(
      ['a', 'b'].map(token => [token, { token, name: token } as Company]),
    );
    const renamed = renameCompanyDefs(defs, new Map([['a', 'New']]));
    expect([...renamed.values()].map(d => d.name)).toEqual(['New', 'b']);
  });

  it('renames gas brands, and leaves other service areas alone', () => {
    const areas = new Map(
      ['Haulett', 'NAF', 'Kenworth', ''].map((description, i) => [
        BigInt(i),
        { description, facilities: new Set() } as unknown as ServiceArea,
      ]),
    );
    const renamed = renameServiceAreas(
      areas,
      new Map([['hau_oil_gst', "Love's"]]),
    );
    expect([...renamed.values()].map(a => a.description)).toEqual([
      "Love's",
      'NAF',
      'Kenworth',
      '',
    ]);
  });

  it('keeps label suffixes, and the original name as a tag', () => {
    const result = { label: 'Venture (North)', tags: ['company'] };
    expect(renameCompanyResult(result, 'Venture', 'Kuhne & Nagel')).toEqual({
      label: 'Kuhne & Nagel (North)',
      tags: ['company', 'Venture'],
    });
    expect(renameCompanyResult(result, 'Venture', undefined)).toBe(result);
  });
});
