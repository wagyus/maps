import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  parseActiveModPaths,
  parseCompanyNames,
  readModCompanyNames,
} from '../mod-company-names';
import { openMods } from '../mod-files';

const company = (token: string, name: string) =>
  `company_permanent: company.permanent.${token}\r\n{\r\n\tname: "${name}"\r\n\tsort_name: "x"\r\n}\r\n`;

describe('parseActiveModPaths', () => {
  it('returns the mods of the last loaded profile, in load order', () => {
    const log = [
      '00:00:01.0 : [fs] device C:/game/base.scs mounted to scs pool.',
      '00:00:10.0 : [mods] Active 1 mods (local: 1, workshop: 0)',
      '00:00:10.1 : [fs] device C:/mod/old.scs mounted to mod pool.',
      '00:01:10.0 : [mods] Active 2 mods (local: 1, workshop: 1)',
      '00:01:10.1 : [fs] device C:/my mods/a.scs mounted to mod pool.',
      '00:01:10.2 : [fs] device C:/workshop/123/latest mounted to mod pool.',
    ].join('\r\n');
    expect(parseActiveModPaths(log)).toEqual([
      'C:/my mods/a.scs',
      'C:/workshop/123/latest',
    ]);
  });

  it('returns nothing when there are no active mods', () => {
    expect(parseActiveModPaths('')).toEqual([]);
    expect(
      parseActiveModPaths(
        '[fs] device C:/a.scs mounted to mod pool.\n[mods] Active 0 mods (local: 0, workshop: 0)',
      ),
    ).toEqual([]);
  });
});

describe('parseCompanyNames', () => {
  it('reads names, not sort names', () => {
    expect(parseCompanyNames(company('ven_whs', 'Kuhne & Nagel'))).toEqual(
      new Map([['ven_whs', 'Kuhne & Nagel']]),
    );
  });

  it('decodes escapes and ignores localization keys', () => {
    expect(
      parseCompanyNames(
        company('a', 'Caf\\xc3\\xa9 \\"X\\"') + company('b', '@@b_name@@'),
      ),
    ).toEqual(new Map([['a', 'Café "X"']]));
  });
});

describe('readModCompanyNames', () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mod-names-'));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true }));

  const makeMod = (mod: string, files: Record<string, string>) => {
    const companyDir = path.join(dir, mod, 'def/company');
    fs.mkdirSync(companyDir, { recursive: true });
    for (const [name, text] of Object.entries(files)) {
      fs.writeFileSync(path.join(companyDir, name), text);
    }
    return path.join(dir, mod);
  };

  it('lets later mods override earlier ones', () => {
    const first = makeMod('first', {
      'a.sui': company('a', 'A1'),
      'b.sui': company('b', 'B1'),
    });
    const second = makeMod('second', { 'a.sui': company('a', 'A2') });
    expect(readModCompanyNames(openMods([first, second], vi.fn()))).toEqual(
      new Map([
        ['a', 'A2'],
        ['b', 'B1'],
      ]),
    );
  });

  it('skips mods without companies, and reports unreadable ones', () => {
    fs.mkdirSync(path.join(dir, 'empty'));
    const broken = path.join(dir, 'broken.scs');
    fs.writeFileSync(broken, 'x'.repeat(200));
    const onUnreadable = vi.fn();
    const mod = makeMod('mod', { 'a.sui': company('a', 'A') });
    expect(
      readModCompanyNames(
        openMods([path.join(dir, 'empty'), broken, mod], onUnreadable),
      ),
    ).toEqual(new Map([['a', 'A']]));
    expect(onUnreadable).toHaveBeenCalledOnce();
    expect(onUnreadable.mock.calls[0][0]).toBe(broken);
  });
});
