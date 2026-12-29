'use strict';
const fs = require('node:fs');
const path = require('node:path');

const STAGE3D_FILES = [
  'config-and-state.js',
  'textures.js',
  'environment.js',
  'board-sync.js',
  'vfx-and-input.js',
];

function readStage3DSource() {
  return STAGE3D_FILES.map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
}

module.exports = {
  STAGE3D_FILES,
  readStage3DSource,
};
