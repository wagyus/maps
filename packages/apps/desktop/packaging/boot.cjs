// Loads the bundled app, which is an ES module.
const path = require('node:path');
const { pathToFileURL } = require('node:url');

import(pathToFileURL(path.join(__dirname, 'bin', 'main.js')).href).catch(
  err => {
    console.error(err);
    console.log('\nATS GPS stopped. Press Enter to close this window.');
    process.stdin.resume();
    process.stdin.once('data', () => process.exit(1));
  },
);
