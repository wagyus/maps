// Packages ATS-GPS.exe, with its app folder, into dist/ATS-GPS, and zips it.
//
// Usage: node packaging/build.mjs [--plugin <dir>] [--skip-page]
//
//   --plugin     a folder with the telemetry plugin's scs-telemetry.dll (64-bit)
//                and its LICENSE, to include in the package.
//   --skip-page  reuse the page built last time.
//
// Needs Node 25.5 or later, which can build single executable applications,
// and the parser's add-ons: npm run build -w packages/clis/parser
import AdmZip from 'adm-zip';
import esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = fileURLToPath(new URL('..', import.meta.url));
const packages = path.resolve(pkgDir, '..', '..');
const repo = path.resolve(packages, '..');
const require = createRequire(import.meta.url);
const pkg = JSON.parse(
  fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'),
);
const version = (process.env.ATS_GPS_VERSION ?? pkg.version).replace(/^v/, '');

const args = process.argv.slice(2);
const option = name => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const pluginDir = option('--plugin') ?? process.env.ATS_GPS_PLUGIN_DIR;

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 25 || (major === 25 && minor < 5)) {
  throw new Error(
    `Node ${process.versions.node} can't build the exe. Use 25.5 or later.`,
  );
}

const dist = path.join(pkgDir, 'dist');
const out = path.join(dist, 'ATS-GPS');
const appOut = path.join(out, 'app');
const pageOut = path.join(appOut, 'page');
const keptPage = path.join(dist, 'page');

const step = title => console.log(`\n== ${title}`);
const run = (command, commandArgs, options) => {
  const { status } = spawnSync(command, commandArgs, {
    stdio: 'inherit',
    ...options,
  });
  if (status !== 0) {
    throw new Error(
      `${command} ${commandArgs.join(' ')} failed (exit ${status})`,
    );
  }
};
const copy = (from, to) => {
  if (!fs.existsSync(from)) {
    throw new Error(`missing ${from}`);
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
};

// keep the page between builds, for --skip-page.
if (fs.existsSync(pageOut)) {
  fs.rmSync(keptPage, { recursive: true, force: true });
  fs.renameSync(pageOut, keptPage);
}
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(appOut, { recursive: true });

step('page');
if (args.includes('--skip-page') && fs.existsSync(keptPage)) {
  fs.renameSync(keptPage, pageOut);
} else {
  const navigator = path.join(packages, 'apps', 'navigator');
  const vite = path.join(
    path.dirname(require.resolve('vite/package.json', { paths: [navigator] })),
    'bin',
    'vite.js',
  );
  run(process.execPath, [vite, 'build', '--outDir', pageOut, '--emptyOutDir'], {
    cwd: navigator,
    env: { ...process.env, VITE_TILE_SERVER: 'true', VITE_HTTPS_PORT: '5443' },
  });
}

step('code');
const workers = [
  'find-route-worker-wrapper',
  'search-worker-wrapper',
  'search-results-worker-wrapper',
];
await esbuild.build({
  absWorkingDir: pkgDir,
  entryPoints: [
    { in: 'src/main.ts', out: 'bin/main' },
    ...workers.map(name => ({
      in: `src/workers/${name}.ts`,
      out: `workers/${name}`,
    })),
  ],
  outdir: appOut,
  chunkNames: 'bin/[name]-[hash]',
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  // it finds its own worker files next to it.
  external: ['tinypool'],
  banner: {
    // for CommonJS dependencies that require Node's modules.
    js: "import { createRequire as __atsGpsCreateRequire } from 'node:module'; const require = __atsGpsCreateRequire(import.meta.url);",
  },
  plugins: [
    {
      name: 'native-addons',
      setup(build) {
        // trucksim-telemetry's add-on, which is copied into the addons folder.
        build.onResolve({ filter: /scsSDKTelemetry$/ }, () => ({
          path: '../addons/scsSDKTelemetry.node',
          external: true,
        }));
        // only for sending logs to Loki, which this app doesn't.
        build.onResolve({ filter: /^snappy$/ }, () => ({
          path: 'snappy',
          namespace: 'stub',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents:
            "const fail = () => { throw new Error('snappy is not included'); }; module.exports = { compress: fail, compressSync: fail, uncompress: fail, uncompressSync: fail };",
          loader: 'js',
        }));
      },
    },
  ],
  logLevel: 'warning',
});

step('files');
fs.writeFileSync(path.join(appOut, 'package.json'), '{ "type": "module" }\n');
fs.writeFileSync(path.join(appOut, 'version.txt'), `${version}\n`);
copy(path.join(pkgDir, 'packaging', 'boot.cjs'), path.join(appOut, 'boot.cjs'));
copy(
  path.join(pkgDir, 'packaging', 'bindings.cjs'),
  path.join(appOut, 'node_modules', 'bindings', 'index.js'),
);
fs.writeFileSync(
  path.join(appOut, 'node_modules', 'bindings', 'package.json'),
  '{ "name": "bindings", "main": "index.js" }\n',
);
copy(
  path.dirname(
    require.resolve('tinypool/package.json', {
      paths: [path.join(packages, 'apis', 'navigation')],
    }),
  ),
  path.join(appOut, 'node_modules', 'tinypool'),
);
const parserAddons = path.join(packages, 'clis', 'parser', 'build', 'Release');
for (const name of ['cityhash', 'gdeflate']) {
  copy(
    path.join(parserAddons, `${name}.node`),
    path.join(appOut, 'addons', `${name}.node`),
  );
}
const telemetry = path.dirname(
  require.resolve('trucksim-telemetry/package.json', {
    paths: [path.join(packages, 'clis', 'navigator')],
  }),
);
copy(
  path.join(telemetry, 'build', 'Release', 'scsSDKTelemetry.node'),
  path.join(appOut, 'addons', 'scsSDKTelemetry.node'),
);
copy(
  path.join(packages, 'clis', 'generator', 'resources'),
  path.join(appOut, 'resources'),
);
if (pluginDir) {
  copy(
    path.join(pluginDir, 'scs-telemetry.dll'),
    path.join(appOut, 'plugin', 'scs-telemetry.dll'),
  );
  copy(path.join(pluginDir, 'LICENSE'), path.join(appOut, 'plugin', 'LICENSE'));
} else {
  console.warn(
    'no --plugin folder: the package will not install the telemetry plugin.',
  );
}
copy(path.join(repo, 'LICENSE'), path.join(out, 'LICENSE.txt'));
copy(
  path.join(pkgDir, 'packaging', 'README.txt'),
  path.join(out, 'README.txt'),
);

step('exe');
const seaConfig = path.join(dist, 'sea-config.json');
fs.writeFileSync(
  seaConfig,
  JSON.stringify({
    main: path.join(pkgDir, 'packaging', 'launcher.cjs'),
    output: path.join(out, 'ATS-GPS.exe'),
    disableExperimentalSEAWarning: true,
    useCodeCache: false,
  }),
);
run(process.execPath, ['--build-sea', seaConfig]);

step('zip');
const zipFile = path.join(dist, `ATS-GPS-${version}-win64.zip`);
fs.rmSync(zipFile, { force: true });
const zip = new AdmZip();
zip.addLocalFolder(out, 'ATS-GPS');
zip.writeZip(zipFile);
console.log(
  `${zipFile}: ${(fs.statSync(zipFile).size / 2 ** 20).toFixed(0)} MB`,
);
