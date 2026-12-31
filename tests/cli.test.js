'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

function run(...args) {
  return spawnSync(process.execPath, ['cli.js', ...args], {
    encoding: 'utf8', cwd: path.join(__dirname, '..'), windowsHide: true
  });
}

test('the CLI prints a copyable diagnosis and a trace for the two examples', () => {
  const before = run('examples/broken');
  assert.equal(before.status, 2);
  assert.equal(before.stderr, '');
  assert.match(before.stdout, /boot\.mcfunction:2  missing-function beacon:lights\/strat/);
  assert.match(before.stdout, /Did you mean beacon:lights\/start\?/);
  const after = run('examples/fixed', '--trace', 'beacon:lights/start');
  assert.equal(after.status, 0);
  assert.match(after.stdout, /#minecraft:load -> beacon:boot -> beacon:lights\/start/);
  assert.match(after.stdout, /0 findings/);
});

test('JSON reports are machine-readable on success and on findings', () => {
  const before = run('--json', 'examples/broken');
  assert.equal(before.status, 2);
  assert.equal(JSON.parse(before.stdout).problems[0].line, 2);
  const allowed = run('tests/packs/legacy', '--external', 'library', '--external', 'vendor', '--json');
  assert.equal(allowed.status, 0);
  assert.equal(JSON.parse(allowed.stdout).skipped.external, 1);
});

test('help succeeds and invalid input writes only to stderr with exit code 1', () => {
  const help = run('--help');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--trace/);
  for (const args of [[], ['--unknown'], ['--json', 'tests/packs/mixed'], ['examples/fixed', '--trace', 'absent']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.length > 0);
  }
});
