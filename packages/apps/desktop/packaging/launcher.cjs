// The exe's own script. It loads the app folder next to the exe.
const path = require('node:path');
const { createRequire } = require('node:module');

const appDir = path.join(path.dirname(process.execPath), 'app');
createRequire(path.join(appDir, 'launcher.cjs'))('./boot.cjs');
