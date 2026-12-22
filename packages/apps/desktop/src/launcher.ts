import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderANSI } from 'uqr';
import {
  buildData,
  needsBuild,
  readBuildInfo,
  updateCompanies,
} from './build-data';
import { getCertificate } from './certificate';
import {
  askForGameDir,
  findGameDir,
  findGameLog,
  installPlugin,
  isGameDir,
  toFingerprint,
} from './game';
import { startPart } from './parts';
import { app, appDir, dataDir, dirs, files } from './paths';
import type { Tileset } from './tiles';
import { TileService } from './tiles';
import { createWebHandler, listen } from './web';

const serverPort = 62840;
const httpPort = 5173;
const httpsPort = 5443;
const healthUrl = `http://127.0.0.1:${serverPort}/health`;

interface Settings {
  gameDir?: string;
}

const children = new Set<ChildProcess>();
let stopping = false;

export async function launch(): Promise<void> {
  console.log(`ATS GPS ${readVersion()}\n`);
  process.on('exit', stopChildren);
  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));

  if (await isServerUp()) {
    console.log('ATS GPS is already running. Close its other window first.');
    return waitForKey(1);
  }
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(dirs.logs, { recursive: true });

  const gameDir = await chooseGameDir();
  console.log(`Game: ${gameDir}`);
  checkPlugin(gameDir);

  const fingerprint = toFingerprint(gameDir);
  if (needsBuild(fingerprint)) {
    console.log(
      readBuildInfo()
        ? '\nThe game changed since the map data was built. Building it again.'
        : "\nFirst start: building the map data from your game's files.",
    );
    console.log(
      'This takes a few minutes and only happens once per game update.',
    );
    try {
      await buildData(gameDir, fingerprint);
    } catch (err) {
      console.log(
        `\n\nCould not build the map data. ${(err as Error).message}`,
      );
      return waitForKey(1);
    }
  }

  try {
    await updateCompanies(findGameLog());
  } catch (err) {
    console.log(
      `Could not update company names and icons: ${(err as Error).message}`,
    );
  }

  console.log('\nLoading the map. This can take a minute...');
  startServer();
  while (!stopping && !(await isServerUp())) {
    await sleep(1000);
  }
  if (stopping) {
    return;
  }

  const tiles = new TileService(toTilesets());
  tiles.preload();
  const handler = createWebHandler({
    pageDir: app.page,
    tiles,
    serverPort,
    files: {
      '/extra-labels.geojson': path.join(
        dirs.generated,
        'extra-labels.geojson',
      ),
      '/ats-relief.png': path.join(dirs.tiles, 'ats-relief.png'),
      ...Object.fromEntries(
        [
          'sprites.json',
          'sprites.png',
          'sprites@2x.json',
          'sprites@2x.png',
        ].map(name => [`/${name}`, path.join(dirs.generated, name)]),
      ),
    },
  });
  try {
    await listen(handler, httpPort);
  } catch (err) {
    console.log(`Could not open port ${httpPort}: ${(err as Error).message}`);
    stop(1);
    return;
  }
  const addresses = findAddresses();
  let hasHttps = false;
  try {
    await listen(
      handler,
      httpsPort,
      await getCertificate(dirs.https, addresses),
    );
    hasHttps = true;
  } catch (err) {
    console.log(`Phones can't keep their screen on: ${(err as Error).message}`);
  }

  const phoneUrl = (address: string) =>
    hasHttps
      ? `https://${address}:${httpsPort}`
      : `http://${address}:${httpPort}`;
  console.log('\nReady.');
  console.log(`  On this PC, open http://localhost:${httpPort}`);
  for (const address of addresses) {
    console.log(
      `  On a phone or tablet on the same Wi-Fi, open ${phoneUrl(address)}`,
    );
  }
  if (hasHttps) {
    console.log(
      '  (Phones warn about its certificate once. It is made by this PC, for this PC.)',
    );
  }
  startTelemetry(addresses[0] && phoneUrl(addresses[0]));
}

async function chooseGameDir(): Promise<string> {
  const settings = readSettings();
  if (settings.gameDir && isGameDir(settings.gameDir)) {
    return settings.gameDir;
  }
  const gameDir = findGameDir() ?? (await askForGameDir());
  writeSettings({ ...settings, gameDir });
  return gameDir;
}

function checkPlugin(gameDir: string) {
  if (!fs.existsSync(app.plugin)) {
    return;
  }
  switch (installPlugin(gameDir, app.plugin)) {
    case 'present':
      break;
    case 'installed':
      console.log(
        'Installed the telemetry plugin that lets ATS GPS read the game.\n' +
          'If ATS is running, restart it. When it asks about advanced SDK features, choose OK.',
      );
      break;
    case 'failed':
      console.log(
        `Could not install the telemetry plugin. Copy\n  ${app.plugin}\n` +
          `into\n  ${path.join(gameDir, 'bin', 'win_x64', 'plugins')}`,
      );
      break;
  }
}

function startServer() {
  const logFile = path.join(dirs.logs, 'server.log');
  fs.writeFileSync(logFile, '');
  const child = startPart('server', [dirs.generated], {
    env: {
      NODE_ENV: 'development',
      PORT: String(serverPort),
      ALLOW_LAN: 'true',
      TRIP_HISTORY_FILE: files.tripHistory,
    },
  });
  track(child);
  for (const stream of [child.stdout!, child.stderr!]) {
    stream.on('data', (text: Buffer) => fs.appendFileSync(logFile, text));
  }
  child.on('exit', code => {
    if (!stopping) {
      console.log(
        `\nThe navigation server stopped (exit ${code}). See ${logFile}`,
      );
      stop(1);
    }
  });
}

/** Reads the game. It stops when nobody pairs in 10 minutes; a new one gets a new code. */
function startTelemetry(phoneUrl: string | undefined) {
  const logFile = path.join(dirs.logs, 'telemetry.log');
  const child = startPart('telemetry', [], {
    env: { NODE_ENV: 'development' },
  });
  track(child);
  let output = '';
  for (const stream of [child.stdout!, child.stderr!]) {
    stream.setEncoding('utf8');
    stream.on('data', (text: string) => {
      fs.appendFileSync(logFile, text);
      output += text;
      let match;
      while (
        (match =
          /(additional device, use )?pairing code:\s+([a-z0-9]{4,})/i.exec(
            output,
          ))
      ) {
        showPairingCode(match[2], phoneUrl, !!match[1]);
        output = output.slice(match.index + match[0].length);
      }
      output = output.slice(-500);
    });
  }
  child.on('exit', () => {
    if (!stopping) {
      setTimeout(() => !stopping && startTelemetry(phoneUrl), 3000);
    }
  });
}

function showPairingCode(
  code: string,
  phoneUrl: string | undefined,
  isAdditional: boolean,
) {
  console.log(
    `\n${isAdditional ? 'To add another device, use' : 'Pairing code:'}  ${code.toUpperCase()}` +
      ' (valid for 10 minutes)',
  );
  if (phoneUrl && !isAdditional) {
    console.log('Or scan this with a phone on the same Wi-Fi:\n');
    console.log(renderANSI(`${phoneUrl}/?pair=${code}`));
  }
}

function toTilesets(): Tileset[] {
  const res = (name: string) => path.join(app.resources, `${name}.geojson`);
  return [
    {
      name: 'world',
      minzoom: 4,
      maxzoom: 8,
      layers: {
        water: res('water'),
        countries: res('countries'),
        states: res('states'),
      },
      properties: ['name'],
    },
    {
      name: 'ats',
      minzoom: 4,
      maxzoom: 13,
      layers: { ats: path.join(dirs.tiles, 'ats.geojson') },
      properties: [
        'type',
        'dlcGuard',
        'zIndex',
        'height',
        'hidden',
        'secret',
        'poiType',
        'poiName',
        'sprite',
        'scaleRank',
        'capital',
        'roadType',
        'color',
        'name',
      ],
    },
    {
      name: 'ats-footprints',
      minzoom: 4,
      maxzoom: 12,
      layers: { footprints: path.join(dirs.tiles, 'ats-footprints.geojson') },
      properties: ['type', 'height'],
    },
    {
      name: 'ats-relief',
      minzoom: 9,
      maxzoom: 12,
      layers: { relief: path.join(dirs.tiles, 'ats-relief.geojson') },
      properties: ['major'],
    },
  ];
}

function findAddresses(): string[] {
  return (
    Object.entries(os.networkInterfaces())
      // these belong to WSL and virtual machines. phones can't reach them.
      .filter(([name]) => !name.startsWith('vEthernet'))
      .flatMap(([, list]) => list ?? [])
      .filter(
        a =>
          a.family === 'IPv4' &&
          !a.internal &&
          !a.address.startsWith('169.254.'),
      )
      .map(a => a.address)
  );
}

async function isServerUp(): Promise<boolean> {
  try {
    return (await fetch(healthUrl)).ok;
  } catch {
    return false;
  }
}

function readSettings(): Settings {
  try {
    return JSON.parse(fs.readFileSync(files.settings, 'utf8')) as Settings;
  } catch {
    return {};
  }
}

function writeSettings(settings: Settings) {
  fs.writeFileSync(files.settings, JSON.stringify(settings, null, 2));
}

function readVersion(): string {
  try {
    return fs.readFileSync(path.join(appDir, 'version.txt'), 'utf8').trim();
  } catch {
    return '(development)';
  }
}

function track(child: ChildProcess) {
  children.add(child);
  child.on('exit', () => children.delete(child));
}

function stopChildren() {
  for (const child of children) {
    child.kill();
  }
}

function stop(code: number) {
  if (stopping) {
    return;
  }
  stopping = true;
  stopChildren();
  process.exitCode = code;
  setTimeout(() => process.exit(code), 1000).unref();
}

/** Keeps the window open, so that its message can be read. */
async function waitForKey(code: number): Promise<void> {
  console.log('\nPress Enter to close this window.');
  process.stdin.resume();
  await new Promise(resolve => process.stdin.once('data', resolve));
  process.exit(code);
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
