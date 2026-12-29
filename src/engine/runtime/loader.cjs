'use strict';
const fs = require('node:fs');
const path = require('node:path');

const RUNTIME_FILES = [
  'deck-builder.js',
  'shared-rules.js',
  'solo-game.js',
  'coop-game.js',
];

function readHeadlessRuntimeSource() {
  return RUNTIME_FILES.map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
}

module.exports = {
  RUNTIME_FILES,
  readHeadlessRuntimeSource,
};
