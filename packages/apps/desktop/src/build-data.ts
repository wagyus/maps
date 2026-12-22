import AdmZip from 'adm-zip';
import fs from 'node:fs';
import path from 'node:path';
import type { Part } from './parts';
import { runPart } from './parts';
import { app, dirs, files } from './paths';

/** Changes when the steps below change, so that old data is rebuilt. */
export const dataVersion = 1;

export interface BuildInfo {
  dataVersion: number;
  /** Of the game's files. See `toFingerprint`. */
  fingerprint: string;
  builtAt: string;
}

export function readBuildInfo(): BuildInfo | undefined {
  try {
    return JSON.parse(fs.readFileSync(files.buildInfo, 'utf8')) as BuildInfo;
  } catch {
    return undefined;
  }
}

export function needsBuild(fingerprint: string): boolean {
  const info = readBuildInfo();
  return (
    info?.dataVersion !== dataVersion ||
    info.fingerprint !== fingerprint ||
    !fs.existsSync(path.join(dirs.generated, 'usa-navigation.zip'))
  );
}

interface Step {
  title: string;
  part: Part;
  args: string[];
}

function toSteps(gameDir: string): Step[] {
  const { parser, generated, tiles } = dirs;
  const generate = (title: string, ...args: string[]): Step => ({
    title,
    part: 'generator',
    args,
  });
  return [
    {
      title: "Reading the game's map",
      part: 'parser',
      args: ['-i', gameDir, '-o', parser],
    },
    generate('Connecting the roads', 'graph', '-i', parser, '-o', generated),
    generate(
      'Finding roundabouts',
      'roundabouts',
      '-m',
      'usa',
      '-i',
      parser,
      '-g',
      generated,
      '-o',
      generated,
    ),
    generate(
      'Naming towns',
      'extra-labels',
      '--no-meta',
      '-m',
      'usa',
      '-i',
      parser,
      '-o',
      generated,
    ),
    generate(
      'Indexing places for search',
      'search',
      '-m',
      'usa',
      '-i',
      parser,
      '-o',
      generated,
      '-x',
      path.join(generated, 'extra-labels.geojson'),
    ),
    generate(
      'Drawing the map',
      'map',
      '-m',
      'usa',
      '-t',
      'geojson',
      '-h',
      '--dataOverridesPath',
      path.join(app.resources, 'trucksim-overrides.json'),
      '-i',
      parser,
      '-o',
      tiles,
    ),
    generate(
      'Drawing buildings',
      'footprints',
      '-m',
      'usa',
      '-t',
      'geojson',
      '-i',
      parser,
      '-o',
      tiles,
    ),
    generate('Shading terrain', 'relief', '-i', parser, '-o', tiles),
  ];
}

/**
 * Builds the map data from the game's own files. Takes a few minutes.
 * Progress goes to the console; details go to a log file.
 */
export async function buildData(
  gameDir: string,
  fingerprint: string,
): Promise<void> {
  for (const dir of Object.values(dirs)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const logFile = path.join(dirs.logs, 'build-data.log');
  fs.writeFileSync(logFile, `building map data from ${gameDir}\n`);
  console.log(`Details go to ${logFile}`);

  const steps = toSteps(gameDir);
  const started = Date.now();
  for (const [i, step] of steps.entries()) {
    const stepStarted = Date.now();
    process.stdout.write(`  ${i + 1}/${steps.length + 1} ${step.title}...`);
    await runPart(step.part, step.args, logFile);
    console.log(` ${toSeconds(Date.now() - stepStarted)}`);
  }
  process.stdout.write(
    `  ${steps.length + 1}/${steps.length + 1} Packing it up...`,
  );
  bundleNavigationData();
  console.log(' done');

  const info: BuildInfo = {
    dataVersion,
    fingerprint,
    builtAt: new Date().toISOString(),
  };
  fs.writeFileSync(files.buildInfo, JSON.stringify(info, null, 2));
  console.log(`Map data ready, in ${toSeconds(Date.now() - started)}.`);
}

/** Bundles what the navigation server reads into one file. */
function bundleNavigationData() {
  const zip = new AdmZip();
  for (const name of fs.readdirSync(dirs.parser)) {
    if (/^usa-.*\.json$/.test(name)) {
      zip.addLocalFile(path.join(dirs.parser, name));
    }
  }
  for (const name of [
    'usa-graph.json',
    'usa-roundabouts.json',
    'extra-labels.geojson',
    'ats-search.geojson',
  ]) {
    zip.addLocalFile(path.join(dirs.generated, name));
  }
  zip.writeZip(path.join(dirs.generated, 'usa-navigation.zip'));
}

/**
 * Names companies and gas stations as the mods the game last ran with do, and
 * makes the page's icons, with the mods' icons on top.
 */
export async function updateCompanies(gameLog: string | undefined) {
  const logFile = path.join(dirs.logs, 'companies.log');
  fs.writeFileSync(logFile, '');
  const iconDir = path.join(dirs.generated, 'mod-icons');
  if (gameLog) {
    await runPart(
      'mod-names',
      ['-l', gameLog, '-o', dirs.generated, '--iconDir', iconDir],
      logFile,
    );
  }
  await runPart(
    'generator',
    [
      'spritesheet',
      '-i',
      dirs.parser,
      '-o',
      dirs.generated,
      ...(fs.existsSync(iconDir) ? ['--iconOverridesDir', iconDir] : []),
    ],
    logFile,
  );
}

function toSeconds(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}
