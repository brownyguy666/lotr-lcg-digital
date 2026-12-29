'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const mode = process.argv[2] || 'all'; // 'all' | 'headless' | 'packs' | 'client'

const SUITES = {
  guard: ['tests/architecture.guard.cjs'],
  headless: [
    'tests/engine/test-engine-v2.cjs',
    'tests/engine/test-v2-catalog-bridge.cjs',
    'tests/engine/test-v2-audit-arch3.cjs',
    'tests/engine/check.cjs',
    'tests/engine/test-bugs.cjs',
  ],
  packs: [
    'tests/packs/test-mec102.cjs',
    'tests/packs/test-mec103-106.cjs',
    'tests/packs/test-mirkwood5.cjs',
    'tests/packs/test-mec107.cjs',
    'tests/packs/test-mec108.cjs',
    'tests/packs/test-mec109.cjs',
    'tests/packs/test-mec110.cjs',
  ],
  client: [
    'tests/client/test8.cjs',
    'tests/client/test9.cjs',
    'tests/client/test-scenes.cjs',
    'tests/client/test-3d.cjs',
    'tests/client/test-audio.cjs',
    'tests/client/test-release.cjs',
    ['tests/client/test-ui.cjs', '2'],
    ['tests/client/test-ui.cjs', '3'],
    ['tests/client/test-ui.cjs', '4'],
  ],
};

const groups =
  mode === 'headless'
    ? [...SUITES.guard, ...SUITES.headless, ...SUITES.packs]
    : mode === 'packs'
    ? [...SUITES.guard, ...SUITES.packs]
    : mode === 'client'
    ? [...SUITES.guard, ...SUITES.client]
    : [...SUITES.guard, ...SUITES.headless, ...SUITES.packs, ...SUITES.client];

let passed = 0;
for (const entry of groups) {
  const [relScript, ...args] = Array.isArray(entry) ? entry : [entry];
  const label = args.length ? `${relScript} ${args.join(' ')}` : relScript;
  process.stdout.write(`▶ ${label}\n`);
  execFileSync(process.execPath, [path.join(REPO_ROOT, relScript), ...args], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });
  passed++;
}
console.log(`\n✓ Semua ${passed} suite pengujian lulus bersih (${mode}).`);
