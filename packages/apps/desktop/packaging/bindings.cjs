// Stands in for the `bindings` package, which finds add-ons next to the
// package that asks for them. Here, they're all in the addons folder.
const path = require('node:path');

module.exports = name =>
  require(path.join(__dirname, '..', '..', 'addons', `${name}.node`));
