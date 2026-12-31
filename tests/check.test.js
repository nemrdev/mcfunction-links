'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { checkPack } = require('../lib/check');

const broken = path.join(__dirname, '../examples/broken');
const fixed = path.join(__dirname, '../examples/fixed');
const legacy = path.join(__dirname, 'packs/legacy');
const errors = path.join(__dirname, 'packs/errors');
const mixed = path.join(__dirname, 'packs/mixed');

test('a misspelled schedule has a path, line, entry point and unique spelling hint', () => {
  const report = checkPack(broken);
  assert.equal(report.problemCount, 1);
  assert.deepEqual(report.problems, [{
    code: 'missing-function', from: 'beacon:boot', line: 2,
    file: 'data/beacon/function/boot.mcfunction', target: 'beacon:lights/strat',
    via: ['#minecraft:load', 'beacon:boot'], suggestion: 'beacon:lights/start'
  }]);
  assert.equal(report.truncated, false);
});

test('modern layout resolves nested paths and traces from load', () => {
  const report = checkPack(fixed, { trace: 'beacon:lights/start' });
  assert.equal(report.layout, 'modern');
  assert.equal(report.functions, 2);
  assert.equal(report.tags, 1);
  assert.equal(report.links, 2);
  assert.equal(report.problemCount, 0);
  assert.deepEqual(report.trace.path, ['#minecraft:load', 'beacon:boot', 'beacon:lights/start']);
});

test('a legacy loop terminates and an unqualified name resolves to minecraft', () => {
  const report = checkPack(legacy, { trace: 'chime' });
  assert.equal(report.layout, 'legacy');
  assert.equal(report.links, 7);
  assert.equal(report.problemCount, 1);
  assert.equal(report.problems[0].target, 'vendor:clock');
  assert.deepEqual(report.trace.path, ['#minecraft:tick', '#bell:ring', 'bell:loop', 'minecraft:chime']);
  assert.deepEqual(report.skipped, { macros: 1, optional: 2, external: 0 });
});

test('explicit external namespaces only permit unresolved links in that namespace', () => {
  const report = checkPack(legacy, { external: ['vendor'], trace: 'bell:manual' });
  assert.equal(report.trace.path, null);
  assert.equal(report.problemCount, 0);
  assert.deepEqual(report.skipped, { macros: 1, optional: 2, external: 1 });
  assert.equal(checkPack(legacy, { external: ['other'] }).problemCount, 1);
  assert.throws(() => checkPack(legacy, { external: ['vendor:clock'] }), /namespace/);
  assert.throws(() => checkPack(legacy, { external: 'vendor' }), /array/);
});

test('mixed layouts must be chosen explicitly and cannot hide missing links', () => {
  assert.throws(() => checkPack(mixed), /Mixed layouts/);
  assert.equal(checkPack(mixed, { layout: 'modern' }).problemCount, 0);
  assert.equal(checkPack(mixed, { layout: 'legacy' }).problems[0].target, 'bell:new');
  assert.throws(() => checkPack(mixed, { layout: 'invalid' }), /layout/);
  assert.throws(() => checkPack(fixed, { layout: 'legacy' }), /No functions/);
});

test('malformed JSON, entries, IDs and paths have precise diagnostics', () => {
  const report = checkPack(errors);
  const get = code => report.problems.filter(item => item.code === code);
  assert.equal(report.problemCount, 12);
  assert.equal(get('invalid-json').length, 1);
  assert.equal(get('invalid-path').length, 1);
  assert.equal(get('invalid-values')[0].pointer, '/values');
  assert.deepEqual(get('invalid-entry').map(p => p.pointer), ['/values/1', '/values/2', '/values/5']);
  assert.deepEqual(get('invalid-id').map(p => p.line), [1, 2, 3]);
  assert.deepEqual(get('missing-tag').map(p => p.target), ['#bell:missing', '#bell:absent']);
  assert.equal(get('missing-function')[0].pointer, '/values/3');
  assert.equal(get('missing-function')[0].suggestion, undefined);
});

test('unknown trace IDs and paths with no data directory are input errors', () => {
  assert.throws(() => checkPack(fixed, { trace: '#foo' }), /--trace/);
  assert.throws(() => checkPack(__dirname), /data\//);
});

test('stops at a symbolic link without following it', t => {
  const stat = fs.lstatSync;
  t.mock.method(fs, 'lstatSync', (file, ...args) =>
    path.basename(file) === 'function' ? { isSymbolicLink: () => true } : stat(file, ...args));
  assert.throws(() => checkPack(fixed), /symbolic link/);
});

test('checks the per-file limit before reading the contents', t => {
  const stat = fs.lstatSync;
  t.mock.method(fs, 'lstatSync', (file, ...args) =>
    path.basename(file) === 'boot.mcfunction' ?
      { isFile: () => true, size: 1024 * 1024 + 1 } : stat(file, ...args));
  assert.throws(() => checkPack(fixed), /exceeds 1 MiB/);
});

// Supply test text in memory without rewriting files or creating temporary packs.
function replaceBoot(t, text) {
  const read = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, ...args) =>
    path.basename(file) === 'boot.mcfunction' ? text : read(file, ...args));
}

test('hundreds of broken links retain full counts and bounded detail', t => {
  replaceBoot(t, 'function beacon:absent\n'.repeat(137));
  const report = checkPack(fixed);
  assert.equal(report.links, 138);
  assert.equal(report.problemCount, 137);
  assert.equal(report.problems.length, 100);
  assert.equal(report.truncated, true);
});

test('links to a tag do not suggest similarly named functions and vice versa', t => {
  replaceBoot(t, 'function #beacon:boot\nfunction beacon:lights/star\nfunction other:boot');
  const report = checkPack(fixed);
  assert.deepEqual(report.problems.map(p => p.suggestion), [undefined, 'beacon:lights/start', undefined]);
});

test('a shorter static route wins even if a longer route is listed first', t => {
  const read = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, ...args) =>
    path.basename(file) === 'load.json' ? '{"values":["beacon:boot","beacon:lights/start"]}' : read(file, ...args));
  const report = checkPack(fixed, { trace: 'beacon:lights/start' });
  assert.deepEqual(report.trace.path, ['#minecraft:load', 'beacon:lights/start']);
});
