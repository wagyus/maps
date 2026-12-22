import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import type { TileService } from './tiles';

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.geojson': 'application/geo+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pbf': 'application/x-protobuf',
};

export interface WebOptions {
  /** The built page. */
  pageDir: string;
  /** URL paths of files that aren't in the page, e.g., its icons. */
  files: Record<string, string>;
  tiles: TileService;
  /** The navigation server's port, for its websocket. */
  serverPort: number;
}

/** Serves the page, its map tiles and icons, and the server's websocket. */
export function createWebHandler(options: WebOptions) {
  const pageDir = path.resolve(options.pageDir);

  const handleRequest = (
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    void (async () => {
      const tileMatch = /^\/tiles\/([\w-]+)\/(\d+)\/(\d+)\/(\d+)\.pbf$/.exec(
        pathname,
      );
      if (tileMatch) {
        const [, name, z, x, y] = tileMatch;
        const tile = await options.tiles.tile(name, +z, +x, +y);
        if (!tile) {
          return send(res, 404);
        }
        if (!tile.length) {
          return send(res, 204);
        }
        res.writeHead(200, {
          'Content-Type': contentTypes['.pbf'],
          'Content-Encoding': 'gzip',
          'Cache-Control': 'no-cache',
        });
        return res.end(tile);
      }
      const tileJsonMatch = /^\/tiles\/([\w-]+)\.json$/.exec(pathname);
      if (tileJsonMatch) {
        const [, name] = tileJsonMatch;
        const json = await options.tiles.tileJson(
          name,
          `/tiles/${name}/{z}/{x}/{y}.pbf`,
        );
        if (!json) {
          return send(res, 404);
        }
        res.writeHead(200, { 'Content-Type': contentTypes['.json'] });
        return res.end(JSON.stringify(json));
      }

      const mapped = options.files[pathname];
      if (mapped) {
        return sendFile(res, mapped, 'no-cache');
      }
      const file = path.resolve(pageDir, '.' + pathname);
      if (file.startsWith(pageDir + path.sep) && isFile(file)) {
        // the build gives changed files new names.
        const cache = pathname.startsWith('/assets/')
          ? 'max-age=31536000, immutable'
          : 'no-cache';
        return sendFile(res, file, cache);
      }
      if (path.extname(pathname) === '') {
        return sendFile(res, path.join(pageDir, 'index.html'), 'no-cache');
      }
      send(res, 404);
    })().catch(err => {
      console.error('request failed', pathname, err);
      if (!res.headersSent) {
        send(res, 500);
      } else {
        res.destroy();
      }
    });
  };

  const handleUpgrade = (
    req: http.IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) => {
    if (req.url?.split('?')[0] !== '/navigator') {
      socket.destroy();
      return;
    }
    const upstream = net.connect(options.serverPort, '127.0.0.1', () => {
      const headers: string[] = [];
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        headers.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`);
      }
      upstream.write(`GET ${req.url} HTTP/1.1\r\n${headers.join('')}\r\n`);
      upstream.write(head);
      upstream.pipe(socket).pipe(upstream);
    });
    for (const [from, to] of [
      [socket, upstream],
      [upstream, socket],
    ] as const) {
      from.on('error', () => to.destroy());
      from.on('close', () => to.destroy());
    }
  };

  return { handleRequest, handleUpgrade };
}

export async function listen(
  handler: ReturnType<typeof createWebHandler>,
  port: number,
  tls?: { key: string; cert: string },
): Promise<http.Server> {
  const server = tls
    ? https.createServer(tls, handler.handleRequest)
    : http.createServer(handler.handleRequest);
  server.on('upgrade', handler.handleUpgrade);
  // e.g., phones that don't trust the certificate yet.
  server.on('tlsClientError', () => undefined);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => resolve());
  });
  return server;
}

function isFile(file: string): boolean {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function send(res: http.ServerResponse, status: number) {
  res.writeHead(status);
  res.end();
}

function sendFile(res: http.ServerResponse, file: string, cache: string) {
  if (!isFile(file)) {
    return send(res, 404);
  }
  res.writeHead(200, {
    'Content-Type':
      contentTypes[path.extname(file).toLowerCase()] ??
      'application/octet-stream',
    'Cache-Control': cache,
  });
  fs.createReadStream(file).pipe(res);
}
