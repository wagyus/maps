import { readMapData, writeGeojsonFile } from '@truckermudgeon/io';
import {
  fromAtsCoordsToWgs84,
  fromEts2CoordsToWgs84,
} from '@truckermudgeon/map/projections';
import { reliefExtents } from '@truckermudgeon/map/relief';
import { featureCollection, lineString } from '@turf/helpers';
import fs from 'fs';
import { Jimp } from 'jimp';
import path from 'path';
import type { Argv, BuilderArguments } from 'yargs';
import { logger } from '../logger';
import {
  calculateHeightMap,
  drawRelief,
  roundCorners,
  traceContours,
} from '../relief';
import { maybeEnsureOutputDir, untildify } from './path-helpers';

export const command = 'relief';
export const describe =
  'Generates shaded relief.png and contour lines from map-parser JSON files';

export const builder = (yargs: Argv) =>
  yargs
    .option('map', {
      alias: 'm',
      describe: 'Source map',
      choices: ['usa', 'europe'] as const,
      default: 'usa' as const,
    })
    .option('inputDir', {
      alias: 'i',
      describe: 'Path to dir containing elevation.json files',
      type: 'string',
      coerce: untildify,
      demandOption: true,
    })
    .option('outputDir', {
      alias: 'o',
      describe: 'Path to dir output files should be written to',
      type: 'string',
      coerce: untildify,
      demandOption: true,
    })
    .option('width', {
      alias: 'w',
      describe: 'Width of the image, in pixels',
      type: 'number',
      default: 3072,
    })
    .option('interval', {
      describe: 'Height between contour lines, in game meters',
      type: 'number',
      default: 10,
    })
    .option('dryRun', {
      describe: "Don't write out any files.",
      type: 'boolean',
      default: false,
    })
    .check(maybeEnsureOutputDir);

export async function handler(args: BuilderArguments<typeof builder>) {
  const { elevation } = readMapData(args.inputDir, args.map, {
    mapDataKeys: ['elevation'],
  });
  const game = args.map === 'usa' ? 'ats' : 'ets2';
  const heightMap = calculateHeightMap(elevation, {
    toLonLat: game === 'ats' ? fromAtsCoordsToWgs84 : fromEts2CoordsToWgs84,
    extent: reliefExtents[game],
    width: args.width,
  });
  const { width, height } = heightMap;
  const png = await new Jimp({
    width,
    height,
    data: Buffer.from(drawRelief(heightMap).buffer),
  }).getBuffer('image/png');

  const file = path.join(args.outputDir, `${game}-relief.png`);
  if (!args.dryRun) {
    logger.log('writing', file + '...');
    fs.writeFileSync(file, png);
  }
  logger.success(
    `${width}x${height} relief,`,
    (png.length / 1e6).toFixed(1),
    'MB',
  );

  const { interval } = args;
  const heights = elevation.map(p => p[2]);
  const min = heights.reduce((a, b) => Math.min(a, b));
  const max = heights.reduce((a, b) => Math.max(a, b));
  const lines = [];
  for (let i = Math.ceil(min / interval); i * interval <= max; i++) {
    for (const line of traceContours(heightMap, i * interval)) {
      lines.push(
        lineString(
          roundCorners(roundCorners(line)).map(p =>
            heightMap.toLonLat(p).map(n => Number(n.toFixed(5))),
          ),
          { major: i % 5 === 0 },
        ),
      );
    }
  }
  if (!args.dryRun) {
    writeGeojsonFile(
      path.join(args.outputDir, `${game}-relief.geojson`),
      featureCollection(lines),
    );
  }
  logger.success(lines.length, 'contour lines');
}
