import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { findSteamAppSync } from 'steam-locate';

const atsSteamId = '270880';

/** Whether `dir` is the game's own folder, with its .scs files. */
export function isGameDir(dir: string): boolean {
  return fs.existsSync(path.join(dir, 'base.scs'));
}

/** People can paste the folder with the game's .exe, or quote it. */
export function toGameDir(input: string): string {
  let dir = path.resolve(input.trim().replace(/^"(.*)"$/, '$1'));
  if (/\.exe$/i.test(dir)) {
    dir = path.dirname(dir);
  }
  // e.g., ...\American Truck Simulator\bin\win_x64
  if (/[\\/]bin[\\/]win_x(64|86)$/i.test(dir)) {
    dir = path.resolve(dir, '..', '..');
  }
  return dir;
}

/** Finds ATS in Steam's libraries. */
export function findGameDir(): string | undefined {
  try {
    const app = findSteamAppSync(atsSteamId);
    return app.isInstalled && app.installDir && isGameDir(app.installDir)
      ? app.installDir
      : undefined;
  } catch {
    return undefined;
  }
}

export async function askForGameDir(): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    for (;;) {
      const answer = await rl.question(
        'Paste the folder that American Truck Simulator is installed in,\n' +
          'e.g., C:\\Program Files (x86)\\Steam\\steamapps\\common\\American Truck Simulator\n> ',
      );
      const dir = toGameDir(answer);
      if (isGameDir(dir)) {
        return dir;
      }
      console.log(`That folder doesn't have the game's base.scs file.\n`);
    }
  } finally {
    rl.close();
  }
}

/**
 * Identifies the game's version and DLCs, to know when the map data needs to
 * be built again.
 */
export function toFingerprint(gameDir: string): string {
  const hash = crypto.createHash('sha256');
  const names = fs
    .readdirSync(gameDir)
    .filter(name => name.endsWith('.scs'))
    .sort();
  for (const name of names) {
    const { size, mtimeMs } = fs.statSync(path.join(gameDir, name));
    hash.update(`${name}:${size}:${Math.round(mtimeMs)}\n`);
  }
  return hash.digest('hex').slice(0, 16);
}

export function toPluginPath(gameDir: string): string {
  return path.join(gameDir, 'bin', 'win_x64', 'plugins', 'scs-telemetry.dll');
}

export type PluginResult = 'installed' | 'present' | 'failed';

/**
 * Installs the telemetry plugin that lets this app read the game, unless it's
 * already there. Asks Windows for permission if the game's folder needs it.
 */
export function installPlugin(gameDir: string, source: string): PluginResult {
  const target = toPluginPath(gameDir);
  if (fs.existsSync(target)) {
    return 'present';
  }
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
    return 'installed';
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'EPERM' && code !== 'EACCES') {
      return 'failed';
    }
  }
  // e.g., games in Program Files.
  const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;
  const script = path.join(os.tmpdir(), 'ats-gps-install-plugin.ps1');
  fs.writeFileSync(
    script,
    [
      `New-Item -ItemType Directory -Force -Path ${quote(path.dirname(target))} | Out-Null`,
      `Copy-Item -Force -LiteralPath ${quote(source)} -Destination ${quote(target)}`,
    ].join('\r\n'),
  );
  spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',${quote(`"${script}"`)}`,
    ],
    { stdio: 'ignore' },
  );
  fs.rmSync(script, { force: true });
  return fs.existsSync(target) ? 'installed' : 'failed';
}

/** The log of the game's last run, which lists the mods it used. */
export function findGameLog(): string | undefined {
  const { stdout } = spawnSync(
    'reg',
    [
      'query',
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Shell Folders',
      '/v',
      'Personal',
    ],
    { encoding: 'utf8' },
  );
  const documents =
    /REG_SZ\s+(.+)/.exec(stdout ?? '')?.[1].trim() ??
    path.join(os.homedir(), 'Documents');
  const gameLog = path.join(
    documents,
    'American Truck Simulator',
    'game.log.txt',
  );
  return fs.existsSync(gameLog) ? gameLog : undefined;
}
