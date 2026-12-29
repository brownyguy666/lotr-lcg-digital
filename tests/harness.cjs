'use strict';
const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const { loadContentDataset } = require(path.join(REPO_ROOT, 'src/content/loader.cjs'));
const { readHeadlessRuntimeSource } = require(path.join(REPO_ROOT, 'src/engine/runtime/loader.cjs'));

function loadDataset(options) {
  return loadContentDataset(options);
}

function readEngineSource() {
  return readHeadlessRuntimeSource();
}

function loadEngineV2() {
  return require(path.join(REPO_ROOT, 'dist/engine-v2.cjs'));
}

function readBundleHtml(version = '1.0') {
  return fs.readFileSync(path.join(REPO_ROOT, 'dist', `LOTR-v${version}.html`), 'utf8');
}

function readClientFile(relFromClient) {
  return fs.readFileSync(path.join(REPO_ROOT, 'src/client', relFromClient), 'utf8');
}

function loadRoutes(players = 3) {
  return JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'tests/fixtures', `routes${players}.json`), 'utf8')
  );
}

module.exports = {
  REPO_ROOT,
  loadDataset,
  readEngineSource,
  loadEngineV2,
  readBundleHtml,
  readClientFile,
  loadRoutes,
};
