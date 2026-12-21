import { readZipDir } from '@truckermudgeon/io';
import fs from 'node:fs';
import path from 'node:path';
import { ScsArchive } from './scs-archive';

const companyDir = 'def/company';

interface TextFile {
  name: string;
  text: string;
}

/**
 * Returns the paths of the mods used by the most recently loaded profile in a
 * `game.log.txt`, in load order. Paths can be directories or archives.
 */
export function parseActiveModPaths(gameLog: string): string[] {
  const lines = gameLog.split(/\r?\n/);
  // logged once per profile load, before that profile's mods are mounted.
  const start = lines.findLastIndex(l => /\[mods\] Active \d+ mods/.test(l));
  if (start === -1) {
    return [];
  }
  return lines
    .slice(start)
    .map(l => /\[fs\] device (.+) mounted to mod pool\./.exec(l)?.[1])
    .filter(p => p != null);
}

/** Returns company names by token, from the text of a company .sii/.sui file. */
export function parseCompanyNames(sii: string): Map<string, string> {
  const names = new Map<string, string>();
  const units = sii.matchAll(
    /company_permanent\s*:\s*company\.permanent\.(\w+)\s*\{([^}]*)\}/g,
  );
  for (const [, token, body] of units) {
    const name = /^\s*name\s*:\s*"((?:[^"\\]|\\.)*)"/m.exec(body)?.[1];
    // names like @@foo@@ are keys into localization files, which aren't read.
    if (name && !name.includes('@@')) {
      names.set(token, unescape(name));
    }
  }
  return names;
}

/**
 * Returns the company names defined by the given mods, by company token. Mods
 * later in the list override earlier ones, as they do in the game.
 */
export function readModCompanyNames(
  modPaths: readonly string[],
  onUnreadable: (modPath: string, reason: string) => void,
): Map<string, string> {
  const names = new Map<string, string>();
  for (const modPath of modPaths) {
    let files: TextFile[];
    try {
      files = readCompanyFiles(modPath);
    } catch (err) {
      onUnreadable(modPath, err instanceof Error ? err.message : String(err));
      continue;
    }
    // e.g., foo.dlc_tx.sui before foo.sui, so that the latter's name is used.
    files.sort(
      (a, b) =>
        Number(b.name.includes('.dlc_')) - Number(a.name.includes('.dlc_')),
    );
    for (const { text } of files) {
      for (const [token, name] of parseCompanyNames(text)) {
        names.set(token, name);
      }
    }
  }
  return names;
}

function readCompanyFiles(modPath: string): TextFile[] {
  const isCompanyFile = (name: string) => /\.su?ii?$/i.test(name);

  if (fs.statSync(modPath).isDirectory()) {
    const dir = path.join(modPath, companyDir);
    if (!fs.existsSync(dir)) {
      return [];
    }
    return fs
      .readdirSync(dir)
      .filter(isCompanyFile)
      .map(name => ({
        name,
        text: fs.readFileSync(path.join(dir, name), 'utf-8'),
      }));
  }

  const archive = new ScsArchive(modPath, path.basename(modPath));
  try {
    if (archive.isValid()) {
      const { directories, files } = archive.parseEntries();
      return (directories.get(companyDir)?.files ?? [])
        .filter(isCompanyFile)
        .map(name => ({
          name,
          text:
            files.get(`${companyDir}/${name}`)?.read().toString('utf-8') ?? '',
        }));
    }
  } finally {
    archive.dispose();
  }
  // not a (supported) SCS archive: mods can also be plain zip files.
  return readZipDir(modPath, companyDir).filter(f => isCompanyFile(f.name));
}

/** Decodes \" and \\, and \xNN escapes, which are bytes of UTF-8 text. */
function unescape(s: string): string {
  return s
    .replace(/(?:\\x[0-9a-f]{2})+/gi, bytes =>
      Buffer.from(bytes.replaceAll(/\\x/gi, ''), 'hex').toString('utf-8'),
    )
    .replace(/\\(["\\])/g, '$1');
}
