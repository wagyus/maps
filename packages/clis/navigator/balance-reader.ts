import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { findSteamPath } from 'steam-locate';
import { readBalance } from './save-file';

const games = {
  ats: { steamId: '270880', documentsDir: 'American Truck Simulator' },
  ets2: { steamId: '227300', documentsDir: 'Euro Truck Simulator 2' },
};

export interface Balance {
  balance: number;
  /** When the game wrote the save file that `balance` is from. */
  savedAt: number;
}

/**
 * Telemetry doesn't have the bank balance, so read it from the newest save
 * file. The game saves automatically every few minutes.
 */
export function createBalanceReader(options: {
  getProfileDirs?: (game: 'ats' | 'ets2') => Promise<string[]>;
  onError: (err: unknown) => void;
}): {
  read: () => Balance | undefined;
  update: (game: 'ats' | 'ets2') => Promise<void>;
} {
  const { getProfileDirs = findProfileDirs, onError } = options;
  let current: (Balance & { filePath: string }) | undefined;
  let updating = false;

  return {
    read: () => current,
    update: async game => {
      if (updating) {
        return;
      }
      updating = true;
      try {
        const newest = await findNewestSave(await getProfileDirs(game));
        if (
          !newest ||
          (newest.filePath === current?.filePath &&
            newest.savedAt === current.savedAt)
        ) {
          return;
        }
        const balance = readBalance(await fs.readFile(newest.filePath));
        current = balance != null ? { ...newest, balance } : undefined;
      } catch (err) {
        // e.g., because the game is still writing the file. try again later.
        onError(err);
      } finally {
        updating = false;
      }
    },
  };
}

async function findProfileDirs(game: 'ats' | 'ets2'): Promise<string[]> {
  const { steamId, documentsDir } = games[game];
  const gameDir = path.join(os.homedir(), 'Documents', documentsDir);
  const dirs = [
    path.join(gameDir, 'profiles'),
    path.join(gameDir, 'steam_profiles'),
  ];
  try {
    // profiles that are in the Steam Cloud
    const userData = path.join(await findSteamPath(), 'userdata');
    for (const user of await list(userData)) {
      dirs.push(path.join(userData, user, steamId, 'remote', 'profiles'));
    }
  } catch {
    // Steam isn't installed.
  }
  return dirs;
}

async function findNewestSave(
  profileDirs: string[],
): Promise<{ filePath: string; savedAt: number } | undefined> {
  let newest: { filePath: string; savedAt: number } | undefined;
  for (const profileDir of profileDirs) {
    for (const profile of await list(profileDir)) {
      const saveDir = path.join(profileDir, profile, 'save');
      for (const save of await list(saveDir)) {
        const filePath = path.join(saveDir, save, 'game.sii');
        const savedAt = await fs.stat(filePath).then(
          stat => stat.mtimeMs,
          () => undefined,
        );
        if (savedAt != null && savedAt > (newest?.savedAt ?? 0)) {
          newest = { filePath, savedAt };
        }
      }
    }
  }
  return newest;
}

async function list(dir: string): Promise<string[]> {
  return fs.readdir(dir).catch(() => []);
}
