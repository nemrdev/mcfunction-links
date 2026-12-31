#!/usr/bin/env node
'use strict';

const { parseArgs } = require('node:util');
const { checkPack } = require('./lib/check');

const usage = [
  'node cli.js PACK [--json] [--trace ID] [--layout auto|modern|legacy] [--external NAMESPACE]',
  'PACK is an unpacked Java data pack directory containing data/.',
  'Repeat --external to allow missing links supplied by other packs.',
  'Use --trace to show a static path from #minecraft:load or #minecraft:tick.',
  'Exit 0 for no findings, 1 for a usage or read error, 2 for a report with findings.'
].join('\n');

function describe(report) {
  const lines = [];
  for (const item of report.problems) {
    let where = item.file;
    if (item.line) where += ':' + item.line;
    if (item.pointer) where += '#' + item.pointer;
    lines.push(where + '  ' + item.code + (item.target ? ' ' + item.target : ''));
    if (item.via) lines.push('  via ' + item.via.join(' -> '));
    if (item.suggestion) lines.push('  Did you mean ' + item.suggestion + '?');
  }
  if (report.truncated) lines.push('Showing only the first 100 findings.');
  if (report.trace) {
    const { target, path } = report.trace;
    lines.push(path ? path.join(' -> ') : 'No static load or tick path to ' + target + '.');
  }
  const count = (n, label) => n + ' ' + label + (n === 1 ? '' : 's');
  lines.push([
    report.layout, count(report.functions, 'function'), count(report.tags, 'tag'),
    count(report.links, 'link'), count(report.problemCount, 'finding')
  ].join(' | '));
  const { macros, optional, external } = report.skipped;
  if (macros || optional || external) {
    lines.push('Skipped ' + [count(macros, 'macro line'), count(optional, 'optional link'),
      count(external, 'external link')].join(', ') + '.');
  }
  return lines.join('\n');
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      json: { type: 'boolean' },
      trace: { type: 'string' },
      layout: { type: 'string' },
      external: { type: 'string', multiple: true }
    }
  });
  if (values.help) return console.log(usage);
  if (positionals.length !== 1) throw Error(usage);
  const report = checkPack(positionals[0], values);
  console.log(values.json ? JSON.stringify(report, null, 2) : describe(report));
  if (report.problemCount) process.exitCode = 2;
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
