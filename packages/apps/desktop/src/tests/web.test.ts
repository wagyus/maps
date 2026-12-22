import fs from 'node:fs';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TileService } from '../tiles';
import { createWebHandler, listen } from '../web';

describe('web handler', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-'));
  const pageDir = path.join(dir, 'page');
  let server: http.Server;
  let base: string;

  beforeAll(async () => {
    fs.mkdirSync(path.join(pageDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(pageDir, 'index.html'), '<html>page</html>');
    fs.writeFileSync(path.join(pageDir, 'assets', 'app.js'), 'app');
    fs.writeFileSync(path.join(dir, 'secret.txt'), 'secret');
    fs.writeFileSync(path.join(dir, 'sprites.json'), '{}');
    const handler = createWebHandler({
      pageDir,
      files: { '/sprites.json': path.join(dir, 'sprites.json') },
      tiles: new TileService([]),
      serverPort: 1,
    });
    server = await listen(handler, 0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  const get = (url: string) => fetch(base + url);

  it("serves the page's files, and the page for its routes", async () => {
    expect(await (await get('/assets/app.js')).text()).toBe('app');
    expect(await (await get('/')).text()).toBe('<html>page</html>');
    expect(await (await get('/some/route')).text()).toBe('<html>page</html>');
    expect((await get('/missing.png')).status).toBe(404);
  });

  it('serves mapped files', async () => {
    expect(await (await get('/sprites.json')).text()).toBe('{}');
  });

  it("doesn't serve files outside the page", async () => {
    expect((await get('/../secret.txt')).status).not.toBe(200);
    expect((await get('/%2e%2e/secret.txt')).status).toBe(404);
  });

  it('answers 404 for unknown tilesets', async () => {
    expect((await get('/tiles/nope.json')).status).toBe(404);
    expect((await get('/tiles/nope/1/2/3.pbf')).status).toBe(404);
  });
});
