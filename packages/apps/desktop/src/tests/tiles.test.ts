import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { TileService } from '../tiles';

function writeGeoJson(features: GeoJSON.Feature[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiles-'));
  const file = path.join(dir, 'roads.geojson');
  fs.writeFileSync(
    file,
    JSON.stringify({ type: 'FeatureCollection', features }),
  );
  return file;
}

const road: GeoJSON.Feature = {
  type: 'Feature',
  properties: { type: 'road', secretNote: 'dropped' },
  geometry: {
    type: 'LineString',
    coordinates: [
      [-122.4, 47.5],
      [-122.3, 47.6],
    ],
  },
};

describe('TileService', () => {
  const tiles = new TileService([
    {
      name: 'test',
      minzoom: 4,
      maxzoom: 10,
      layers: { roads: writeGeoJson([road]) },
      properties: ['type'],
    },
  ]);

  it('describes a tileset', async () => {
    const json = await tiles.tileJson('test', '/tiles/test/{z}/{x}/{y}.pbf');
    expect(json).toMatchObject({
      minzoom: 4,
      maxzoom: 10,
      tiles: ['/tiles/test/{z}/{x}/{y}.pbf'],
      vector_layers: [{ id: 'roads' }],
    });
    expect(json!.bounds.map(n => Math.round(n * 10) / 10)).toEqual([
      -122.4, 47.5, -122.3, 47.6,
    ]);
  });

  it('cuts gzipped vector tiles with only the kept properties', async () => {
    // the tile with Seattle in it, at zoom 8.
    const tile = await tiles.tile('test', 8, 40, 89);
    const data = zlib.gunzipSync(tile!).toString('latin1');
    expect(data).toContain('roads');
    expect(data).toContain('type');
    expect(data).not.toContain('secretNote');
  });

  it('returns empty tiles where there is nothing, and nothing for unknown sets', async () => {
    expect((await tiles.tile('test', 8, 0, 0))!.length).toBe(0);
    expect((await tiles.tile('test', 2, 0, 0))!.length).toBe(0);
    expect(await tiles.tile('nope', 8, 40, 89)).toBeUndefined();
    expect(await tiles.tileJson('nope', '')).toBeUndefined();
  });
});
