#!/usr/bin/env -S npx tsx

import fs from 'node:fs';
import path from 'node:path';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { readModCompanyIcons } from './game-files/mod-company-icons';
import {
  parseActiveModPaths,
  parseBaseScsPath,
  readModCompanyNames,
} from './game-files/mod-company-names';
import type { ModFiles } from './game-files/mod-files';
import { openMod, openMods } from './game-files/mod-files';
import { logger } from './logger';

function main() {
  const args = yargs(hideBin(process.argv))
    .usage(
      'Writes the company names used by active mods to {usa,europe}-company-names.json, and optionally their icons to PNG files.\n',
    )
    .option('gameLog', {
      alias: 'l',
      describe: 'Path to game.log.txt, which lists the active mods',
      type: 'string',
      demandOption: true,
    })
    .option('map', {
      alias: 'm',
      choices: ['usa', 'europe'] as const,
      default: 'usa' as const,
    })
    .option('outputDir', {
      alias: 'o',
      describe: 'Path to dir the JSON file should be written to',
      type: 'string',
      demandOption: true,
    })
    .option('iconDir', {
      describe:
        'Path to dir company icons should be written to. PNG files already in it are deleted',
      type: 'string',
    })
    .parseSync();

  const gameLog = fs.readFileSync(args.gameLog, 'utf-8');
  const modPaths = parseActiveModPaths(gameLog);
  const mods = openMods(modPaths, (modPath, reason) =>
    logger.warn(`could not read ${modPath}: ${reason}`),
  );
  const names = readModCompanyNames(mods);
  fs.writeFileSync(
    path.join(args.outputDir, `${args.map}-company-names.json`),
    JSON.stringify(Object.fromEntries(names), null, 2),
  );
  logger.success(
    names.size,
    'company names from mods;',
    modPaths.length,
    'active mods checked',
  );

  if (args.iconDir) {
    writeIcons(args.iconDir, parseBaseScsPath(gameLog), mods);
  }
  mods.forEach(mod => mod.close());
}

function writeIcons(
  iconDir: string,
  baseScsPath: string | undefined,
  mods: readonly ModFiles[],
) {
  let icons = new Map<string, Buffer>();
  if (baseScsPath) {
    const game = openMod(baseScsPath);
    icons = readModCompanyIcons(game, mods, (icon, reason) =>
      logger.warn(`could not read icon ${icon}: ${reason}`),
    );
    game.close();
  } else {
    logger.warn('no base.scs in game log; not reading company icons');
  }

  fs.mkdirSync(iconDir, { recursive: true });
  for (const file of fs.readdirSync(iconDir)) {
    if (file.endsWith('.png')) {
      fs.rmSync(path.join(iconDir, file));
    }
  }
  for (const [icon, png] of icons) {
    fs.writeFileSync(path.join(iconDir, `${icon}.png`), png);
  }
  logger.success(icons.size, 'company icons from mods');
}

main();
