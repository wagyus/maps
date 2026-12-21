import { PNG } from 'pngjs';
import { describe, expect, it, vi } from 'vitest';
import { parseDds } from '../dds-parser';
import { parseTobjPath, readModCompanyIcons } from '../mod-company-icons';
import type { ModFiles } from '../mod-files';

const dir = 'material/ui/company/small';

const mat = (tobj: string) =>
  `effect : "ui.rfx" {\n\ttexture : "texture" {\n\t\tsource : "${tobj}"\n\t}\n}\n`;

/** Returns a 1x1 uncompressed .dds file. */
function dds(r: number, g: number, b: number): Buffer {
  const file = Buffer.alloc(132);
  file.write('DDS ');
  file.writeUInt32LE(124, 4);
  file.writeUInt32LE(1, 12);
  file.writeUInt32LE(1, 16);
  file.set([b, g, r, 255], 128);
  return file;
}

function tobj(ddsPath: string): Buffer {
  const file = Buffer.alloc(48 + ddsPath.length);
  file.writeUInt32LE(ddsPath.length, 40);
  file.write(ddsPath, 48);
  return file;
}

function files(entries: Record<string, string | Buffer>): ModFiles {
  const byPath = new Map(
    Object.entries(entries).map(([k, v]) => [`${dir}/${k}`, Buffer.from(v)]),
  );
  return {
    path: '',
    list: d => (d === dir ? Object.keys(entries) : []),
    read: p => byPath.get(p),
    close: () => undefined,
  };
}

const colors = (icons: Map<string, Buffer>) =>
  Object.fromEntries(
    [...icons].map(([k, png]) => [k, [...PNG.sync.read(png).data]]),
  );

describe('parseDds', () => {
  it('ignores mipmaps of compressed images', () => {
    const file = Buffer.alloc(128 + 3 * 16);
    dds(0, 0, 0).copy(file, 0, 0, 128);
    file.writeUInt32LE(4, 12);
    file.writeUInt32LE(4, 16);
    file.write('DXT5', 84);
    const { width, height } = PNG.sync.read(parseDds(file, undefined));
    expect([width, height]).toEqual([4, 4]);
  });
});

describe('parseTobjPath', () => {
  it('supports relative and absolute paths, and both .mat formats', () => {
    expect(parseTobjPath(mat('naf.tobj'))).toBe(`${dir}/naf.tobj`);
    expect(parseTobjPath(mat('/a/b.tobj'))).toBe('a/b.tobj');
    expect(parseTobjPath('material : "ui" { texture : "x.tobj" }')).toBe(
      `${dir}/x.tobj`,
    );
  });

  it('ignores signed distance field icons', () => {
    expect(
      parseTobjPath(mat('naf.tobj').replace('ui.rfx', 'ui.sdf.rfx')),
    ).toBeUndefined();
  });
});

describe('readModCompanyIcons', () => {
  const game = files({
    'naf_oil_gst.mat': mat('naf.tobj'),
    'ven_whs.mat': mat('venture.tobj'),
    'venture.tobj': dds(9, 9, 9),
  });

  it('returns only replaced icons, with later mods overriding', () => {
    const first = files({
      'naf.tobj': tobj(`/${dir}/naf.dds`),
      'naf.dds': dds(1, 2, 3),
    });
    // as read from an SCS archive.
    const second = files({ 'naf.tobj': dds(4, 5, 6) });
    expect(colors(readModCompanyIcons(game, [first], vi.fn()))).toEqual({
      naf_oil_gst: [1, 2, 3, 255],
    });
    expect(colors(readModCompanyIcons(game, [first, second], vi.fn()))).toEqual(
      { naf_oil_gst: [4, 5, 6, 255] },
    );
  });

  it('reports unreadable icons, and reads the others', () => {
    const mod = files({
      'naf.tobj': tobj(`/${dir}/naf.dds`),
      'naf.dds': 'not an image',
      'venture.dds': dds(7, 8, 9),
    });
    const onUnreadable = vi.fn();
    expect(colors(readModCompanyIcons(game, [mod], onUnreadable))).toEqual({
      ven_whs: [7, 8, 9, 255],
    });
    expect(onUnreadable).toHaveBeenCalledOnce();
  });
});
