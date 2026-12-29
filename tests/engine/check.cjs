'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { REPO_ROOT, loadDataset, readEngineSource } = require('../harness.cjs');
new Function(
  'data',
  'assert',
  readEngineSource() +
    '\n' +
    fs.readFileSync(path.join(REPO_ROOT, 'tests/fixtures/test.js'), 'utf8') +
    '\n' +
    fs.readFileSync(path.join(REPO_ROOT, 'tests/fixtures/group-tests.js'), 'utf8')
)(loadDataset(), assert);
