#!/usr/bin/env -S npx tsx

import fs from 'node:fs';
import path from 'node:path';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import {
  parseActiveModPaths,
  readModCompanyNames,
} from './game-files/mod-company-names';
import { logger } from './logger';

function main() {
  const args = yargs(hideBin(process.argv))
    .usage(
      'Writes the company names used by active mods to {usa,europe}-company-names.json.\n',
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
    .parseSync();

  const modPaths = parseActiveModPaths(fs.readFileSync(args.gameLog, 'utf-8'));
  const names = readModCompanyNames(modPaths, (modPath, reason) =>
    logger.warn(`could not read company names from ${modPath}: ${reason}`),
  );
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
}

main();
