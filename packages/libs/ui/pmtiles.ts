import type { Extent } from '@truckermudgeon/base/geom';
import * as maplibregl from 'maplibre-gl';
import * as pmtiles from 'pmtiles';

let pmTilesProtocolAdded = false;
let isTileServer = false;

/**
 * Gets tiles from a server's `/tiles` API instead of from .pmtiles files, e.g.,
 * when the server cuts them from GeoJSON. Call before any map is shown.
 */
export function setTileServerMode() {
  isTileServer = true;
}

export function addPmTilesProtocol() {
  if (pmTilesProtocolAdded) {
    return;
  }

  if (isTileServer) {
    maplibregl.addProtocol('pmtiles', getFromTileServer);
  } else {
    const protocol = new pmtiles.Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);
  }
  pmTilesProtocolAdded = true;
}

/**
 * Maps `pmtiles://<root>/<name>.pmtiles` to `<root>/tiles/<name>.json`, and
 * its tiles to `<root>/tiles/<name>/<z>/<x>/<y>.pbf`.
 */
async function getFromTileServer(
  params: maplibregl.RequestParameters,
  abortController: AbortController,
): Promise<{ data: maplibregl.AddProtocolResponseData }> {
  const match =
    /^pmtiles:\/\/(.*?)\/?([\w-]+)\.pmtiles(?:\/(\d+)\/(\d+)\/(\d+))?$/.exec(
      params.url,
    );
  if (!match) {
    throw new Error(`unexpected tile URL: ${params.url}`);
  }
  const [, root, name, z, x, y] = match;
  const { signal } = abortController;
  if (z == null) {
    const res = await fetch(`${root}/tiles/${name}.json`, { signal });
    if (!res.ok) {
      throw new Error(`no tiles for ${name} (${res.status})`);
    }
    const tileJson = (await res.json()) as Record<string, unknown>;
    return {
      data: {
        ...tileJson,
        tiles: [`pmtiles://${root}/${name}.pmtiles/{z}/{x}/{y}`],
      },
    };
  }
  const res = await fetch(`${root}/tiles/${name}/${z}/${x}/${y}.pbf`, {
    signal,
  });
  if (res.status === 204) {
    return { data: new Uint8Array() };
  }
  if (!res.ok) {
    throw new Error(`no tile ${name}/${z}/${x}/${y} (${res.status})`);
  }
  return { data: new Uint8Array(await res.arrayBuffer()) };
}

const boundsCache = new Map<string, Promise<Extent>>();

export function getPmTilesBounds(url: string): Promise<Extent> {
  if (boundsCache.has(url)) {
    return boundsCache.get(url)!;
  }

  if (isTileServer) {
    const [, root, name] = /^(.*?)\/?([\w-]+)\.pmtiles$/.exec(url) ?? [];
    const extentPromise = fetch(`${root}/tiles/${name}.json`)
      .then(res => res.json() as Promise<{ bounds: Extent }>)
      .then(({ bounds }) => bounds);
    boundsCache.set(url, extentPromise);
    return extentPromise;
  }

  const extentPromise = new pmtiles.PMTiles(url)
    .getHeader()
    .then(
      ({ minLon, minLat, maxLon, maxLat }): Extent => [
        minLon,
        minLat,
        maxLon,
        maxLat,
      ],
    );
  boundsCache.set(url, extentPromise);
  return extentPromise;
}
