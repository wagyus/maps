import type { LegacyTile } from 'geojson-vt';
import GeoJSONVT from 'geojson-vt';
import fs from 'node:fs';
import zlib from 'node:zlib';
import vtpbf from 'vt-pbf';

/**
 * A set of map tiles, cut on request from GeoJSON files. These match the
 * .pmtiles files that tippecanoe would make, which isn't available on Windows.
 */
export interface Tileset {
  name: string;
  minzoom: number;
  maxzoom: number;
  /** Layer names to GeoJSON files. */
  layers: Record<string, string>;
  /** The feature properties to keep. Others are dropped, like tippecanoe's -y. */
  properties?: readonly string[];
}

interface LoadedTileset extends Tileset {
  indices: Record<string, GeoJSONVT>;
  bounds: [number, number, number, number];
}

const emptyTile = Buffer.alloc(0);

export class TileService {
  private readonly loaded = new Map<string, Promise<LoadedTileset>>();
  private readonly cache = new Map<string, Buffer>();

  constructor(private readonly tilesets: readonly Tileset[]) {}

  /** Starts loading the GeoJSON files, so that the first tiles come quicker. */
  preload(): void {
    for (const { name } of this.tilesets) {
      void this.load(name)?.catch(() => undefined);
    }
  }

  has(name: string): boolean {
    return this.tilesets.some(t => t.name === name);
  }

  async tileJson(name: string, tileUrl: string) {
    const tileset = await this.load(name);
    if (!tileset) {
      return undefined;
    }
    return {
      tilejson: '3.0.0',
      tiles: [tileUrl],
      minzoom: tileset.minzoom,
      maxzoom: tileset.maxzoom,
      bounds: tileset.bounds,
      vector_layers: Object.keys(tileset.layers).map(id => ({
        id,
        fields: {},
      })),
    };
  }

  /** Returns a gzipped vector tile, which is empty if there's nothing there. */
  async tile(
    name: string,
    z: number,
    x: number,
    y: number,
  ): Promise<Buffer | undefined> {
    const tileset = await this.load(name);
    if (!tileset) {
      return undefined;
    }
    if (z < tileset.minzoom || z > tileset.maxzoom) {
      return emptyTile;
    }
    const key = `${name}/${z}/${x}/${y}`;
    const cached = this.cache.get(key);
    if (cached) {
      return cached;
    }
    const layers: Record<string, LegacyTile> = {};
    for (const [layer, index] of Object.entries(tileset.indices)) {
      const tile = index.getTile(z, x, y);
      if (tile?.features.length) {
        layers[layer] = tile;
      }
    }
    const data = Object.keys(layers).length
      ? zlib.gzipSync(vtpbf.fromGeojsonVt(layers, { version: 2, extent: 4096 }))
      : emptyTile;
    this.cache.set(key, data);
    if (this.cache.size > 5000) {
      // forget the oldest.
      this.cache.delete(this.cache.keys().next().value!);
    }
    return data;
  }

  private load(name: string): Promise<LoadedTileset> | undefined {
    const tileset = this.tilesets.find(t => t.name === name);
    if (!tileset) {
      return undefined;
    }
    let loaded = this.loaded.get(name);
    if (!loaded) {
      loaded = Promise.resolve().then(() => loadTileset(tileset));
      this.loaded.set(name, loaded);
    }
    return loaded;
  }
}

function loadTileset(tileset: Tileset): LoadedTileset {
  const indices: LoadedTileset['indices'] = {};
  const bounds: LoadedTileset['bounds'] = [180, 90, -180, -90];
  for (const [layer, file] of Object.entries(tileset.layers)) {
    const geojson = JSON.parse(
      fs.readFileSync(file, 'utf8'),
    ) as GeoJSON.FeatureCollection;
    const keep = tileset.properties && new Set(tileset.properties);
    for (const feature of geojson.features) {
      if (keep && feature.properties) {
        for (const key of Object.keys(feature.properties)) {
          if (!keep.has(key)) {
            delete feature.properties[key];
          }
        }
      }
      extendBounds(bounds, feature.geometry);
    }
    indices[layer] = new GeoJSONVT(geojson, {
      maxZoom: tileset.maxzoom,
      indexMaxZoom: 5,
      // like tippecanoe's -b 10, in tile pixels of 256.
      buffer: 160,
      tolerance: 3,
      extent: 4096,
    });
  }
  return { ...tileset, indices, bounds };
}

function extendBounds(
  bounds: LoadedTileset['bounds'],
  geometry: GeoJSON.Geometry | null,
): void {
  if (!geometry) {
    return;
  }
  if (geometry.type === 'GeometryCollection') {
    for (const g of geometry.geometries) {
      extendBounds(bounds, g);
    }
    return;
  }
  const visit = (coords: unknown): void => {
    if (typeof (coords as number[])[0] === 'number') {
      const [lon, lat] = coords as number[];
      bounds[0] = Math.min(bounds[0], lon);
      bounds[1] = Math.min(bounds[1], lat);
      bounds[2] = Math.max(bounds[2], lon);
      bounds[3] = Math.max(bounds[3], lat);
      return;
    }
    for (const c of coords as unknown[]) {
      visit(c);
    }
  };
  visit(geometry.coordinates);
}
