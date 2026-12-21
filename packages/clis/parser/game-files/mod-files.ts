import { openZip } from '@truckermudgeon/io';
import fs from 'node:fs';
import path from 'node:path';
import { ScsArchive } from './scs-archive';

/** The files of a mod or game archive. Paths look like `def/company/a.sui`. */
export interface ModFiles {
  path: string;
  /** Returns the names of the files directly inside `dir`. */
  list(dir: string): readonly string[];
  read(filePath: string): Buffer | undefined;
  close(): void;
}

/** Opens a mod, which can be a folder, an SCS archive, or a plain zip file. */
export function openMod(modPath: string): ModFiles {
  if (fs.statSync(modPath).isDirectory()) {
    return {
      path: modPath,
      list: dir => {
        const fullDir = path.join(modPath, dir);
        return fs.existsSync(fullDir)
          ? fs
              .readdirSync(fullDir, { withFileTypes: true })
              .filter(e => e.isFile())
              .map(e => e.name)
          : [];
      },
      read: filePath => {
        const fullPath = path.join(modPath, filePath);
        return fs.existsSync(fullPath) ? fs.readFileSync(fullPath) : undefined;
      },
      close: () => undefined,
    };
  }

  const archive = new ScsArchive(modPath, path.basename(modPath));
  try {
    if (archive.isValid()) {
      const { directories, files } = archive.parseEntries();
      return {
        path: modPath,
        list: dir => directories.get(dir)?.files ?? [],
        read: filePath => files.get(filePath)?.read(),
        close: () => archive.dispose(),
      };
    }
  } catch (err) {
    archive.dispose();
    throw err;
  }
  archive.dispose();
  return { path: modPath, ...openZip(modPath), close: () => undefined };
}

/** Opens the given mods, reporting and leaving out those that can't be read. */
export function openMods(
  modPaths: readonly string[],
  onUnreadable: (modPath: string, reason: string) => void,
): ModFiles[] {
  return modPaths.flatMap(modPath => {
    try {
      return [openMod(modPath)];
    } catch (err) {
      onUnreadable(modPath, err instanceof Error ? err.message : String(err));
      return [];
    }
  });
}
