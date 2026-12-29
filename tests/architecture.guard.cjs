'use strict';
// Architecture Boundary & Headless Purity Guard (inspired by @mc/client guard tests)
// Enforces:
//   1. Strict acyclic dependency graph: `client -> cards -> engine -> content`
//   2. 100% headless purity of `src/content`, `src/engine`, and `src/cards` (zero DOM / Three.js / Audio / Storage globals)
//   3. Clean root directory (no monolithic `cards.json`, `engine.js`, `stage3d.js`, or loose `.css` / `test-*.cjs` files)
//   4. Content pack schema & cross-reference integrity across all installed packs

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { REPO_ROOT, loadDataset, loadEngineV2 } = require('./harness.cjs');

function walkFiles(dir, exts = ['.ts', '.js', '.cjs']) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.includes(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

function extractImports(code) {
  const imports = [];
  const re = /(?:from\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\))/g;
  let m;
  while ((m = re.exec(code))) {
    imports.push(m[1] || m[2]);
  }
  return imports;
}

// 1. Strict Layered Dependency Direction (`client -> cards -> engine -> content`)
for (const file of walkFiles(path.join(REPO_ROOT, 'src/content'))) {
  const rel = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
  const imports = extractImports(stripComments(fs.readFileSync(file, 'utf8')));
  for (const imp of imports) {
    assert.ok(
      !/\/(engine|cards|client)(\/|$)/.test(imp),
      `Layer violation in ${rel}: @lotr/content must not import "${imp}"`
    );
  }
}

for (const file of walkFiles(path.join(REPO_ROOT, 'src/engine'))) {
  const rel = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
  const imports = extractImports(stripComments(fs.readFileSync(file, 'utf8')));
  for (const imp of imports) {
    assert.ok(
      !/\/(cards|client)(\/|$)/.test(imp),
      `Layer violation in ${rel}: @lotr/engine must not import upward from "${imp}"`
    );
  }
}

for (const file of walkFiles(path.join(REPO_ROOT, 'src/cards'))) {
  const rel = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
  const imports = extractImports(stripComments(fs.readFileSync(file, 'utf8')));
  for (const imp of imports) {
    assert.ok(
      !/\/client(\/|$)/.test(imp),
      `Layer violation in ${rel}: @lotr/cards must not import upward from "${imp}"`
    );
  }
}

// 2. 100% Headless Purity Check on `content`, `engine`, and `cards`
const FORBIDDEN_UI_PATTERNS = [
  /\bdocument\./,
  /\bwindow\./,
  /\bTHREE\./,
  /\bnew\s+AudioContext\b/,
  /\blocalStorage\./,
  /\bStage3D\b/,
  /\.innerHTML\b/,
  /\.querySelector(?:All)?\b/,
];

for (const layer of ['src/content', 'src/engine', 'src/cards']) {
  for (const file of walkFiles(path.join(REPO_ROOT, layer))) {
    const rel = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    for (const pat of FORBIDDEN_UI_PATTERNS) {
      assert.ok(
        !pat.test(code),
        `Headless purity violation in ${rel}: matched forbidden browser/UI pattern ${pat}`
      );
    }
  }
}

// 3. Root Directory Cleanliness Guard
const rootEntries = fs.readdirSync(REPO_ROOT);
for (const bannedRoot of ['cards.json', 'engine.js', 'stage3d.js', 'ui.js', 'table.js', 'hub.js']) {
  assert.ok(
    !rootEntries.includes(bannedRoot),
    `Root cleanliness violation: legacy monolith "${bannedRoot}" must live in its dedicated src/ module folder`
  );
}
assert.equal(
  rootEntries.filter((n) => n.endsWith('.css')).length,
  0,
  'No loose .css files allowed in project root (belong in src/client/styles/)'
);
assert.equal(
  rootEntries.filter((n) => /^test.*\.cjs$/.test(n)).length,
  0,
  'No loose test*.cjs files allowed in project root (belong in tests/)'
);

// 4. Content Pack Schema & Validator Guard
const ds = loadDataset({ fresh: true });
const EngineV2 = loadEngineV2();
const validation = EngineV2.validateContentDataset(ds);
assert.equal(
  validation.valid,
  true,
  `Content dataset schema validation failed: ${validation.errors.join('; ')}`
);
assert.ok(Object.keys(ds.packRanges).length >= 8, 'All 8 content packs loaded with index ranges');

console.log(
  `Lulus · Architecture Guard — Acyclic Graph (client -> cards -> engine -> content), 100% Headless Engine & Cards, Clean Root, & ${ds.cards.length} Validated Cards across ${Object.keys(ds.packRanges).length} Packs!`
);
