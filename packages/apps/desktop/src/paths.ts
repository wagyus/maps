import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The folder next to the exe, with the page, add-ons and resources. The
 * bundled code is in its `bin` folder.
 */
export const appDir =
  process.env.ATS_GPS_APP_DIR ?? fileURLToPath(new URL('..', import.meta.url));

/** Where the map data, settings and logs are kept. */
export const dataDir =
  process.env.ATS_GPS_DATA ??
  path.join(process.env.LOCALAPPDATA ?? os.homedir(), 'ATS-GPS');

export const dirs = {
  /** The parser's output: JSON files and icons. */
  parser: path.join(dataDir, 'parser'),
  /** What the navigation server reads, and the page's icons. */
  generated: path.join(dataDir, 'generated'),
  /** GeoJSON for the map's tiles, and the relief image. */
  tiles: path.join(dataDir, 'tiles'),
  logs: path.join(dataDir, 'logs'),
  https: path.join(dataDir, 'https'),
};

export const files = {
  settings: path.join(dataDir, 'settings.json'),
  /** What the map data was built from. */
  buildInfo: path.join(dataDir, 'build-info.json'),
  tripHistory: path.join(dataDir, 'trip-history.jsonl'),
};

export const app = {
  page: path.join(appDir, 'page'),
  resources: path.join(appDir, 'resources'),
  plugin: path.join(appDir, 'plugin', 'scs-telemetry.dll'),
};
