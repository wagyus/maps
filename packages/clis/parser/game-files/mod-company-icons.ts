import path from 'node:path';
import { parseDds } from './dds-parser';
import type { ModFiles } from './mod-files';

const iconDir = 'material/ui/company/small';

/**
 * Returns the PNGs of the company icons that the given mods replace, by icon
 * name (e.g. `gal_oil_gst`). Mods later in the list override earlier ones.
 *
 * An icon's .mat file names the .tobj file to draw. Mods tend to replace only
 * the latter, so the game's own .mat files are needed too.
 */
export function readModCompanyIcons(
  game: ModFiles,
  mods: readonly ModFiles[],
  onUnreadable: (icon: string, reason: string) => void,
): Map<string, Buffer> {
  const mats = new Map<string, ModFiles>();
  for (const source of [game, ...mods]) {
    for (const name of source.list(iconDir)) {
      if (name.endsWith('.mat')) {
        mats.set(name, source);
      }
    }
  }

  const icons = new Map<string, Buffer>();
  for (const [matName, source] of mats) {
    const icon = matName.replace(/\.mat$/, '');
    try {
      const mat = source.read(`${iconDir}/${matName}`)?.toString('utf-8') ?? '';
      const tobjPath = parseTobjPath(mat);
      const dds = tobjPath && readModDds(tobjPath, mods);
      if (dds) {
        icons.set(icon, parseDds(dds, undefined));
      }
    } catch (err) {
      onUnreadable(icon, err instanceof Error ? err.message : String(err));
    }
  }
  return icons;
}

/** Returns the path of the .tobj file drawn by an icon's .mat file. */
export function parseTobjPath(mat: string): string | undefined {
  // signed distance field icons aren't plain images.
  if (mat.includes('ui.sdf')) {
    return undefined;
  }
  const tobj = /\b(?:source|texture)\s*:\s*"([^"]+\.tobj)"/.exec(mat)?.[1];
  return tobj && toArchivePath(tobj);
}

function toArchivePath(p: string): string {
  return p.startsWith('/') ? p.slice(1) : path.posix.join(iconDir, p);
}

function readModDds(
  tobjPath: string,
  mods: readonly ModFiles[],
): Buffer | undefined {
  const readLast = (filePath: string) => {
    for (const mod of mods.toReversed()) {
      const data = mod.read(filePath);
      if (data) {
        return data;
      }
    }
    return undefined;
  };

  const tobj = readLast(tobjPath);
  // in SCS archives, .tobj files are read as complete .dds files.
  if (tobj?.toString('latin1', 0, 4) === 'DDS ') {
    return tobj;
  }
  // elsewhere, they end with the length and path of a separate .dds file.
  const ddsPath = tobj
    ? toArchivePath(tobj.toString('utf-8', 48, 48 + tobj.readUInt32LE(40)))
    : tobjPath.replace(/\.tobj$/, '.dds');
  return readLast(ddsPath);
}
