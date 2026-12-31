'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MiB = 1024 * 1024;
const limits = { files: 4096, entries: 20000, fileBytes: MiB, packBytes: 16 * MiB, depth: 40 };

function directory(root, name) {
  const info = fs.lstatSync(path.join(root, name), { throwIfNoEntry: false });
  if (info?.isSymbolicLink()) throw Error('Refusing a symbolic link at ' + name);
  return info?.isDirectory();
}

// Only walk data/<namespace>/{function,tags/function} and the legacy spellings.
function findFiles(root, requested = 'auto') {
  if (!['auto', 'modern', 'legacy'].includes(requested)) {
    throw Error('Choose a layout of auto, modern or legacy.');
  }
  if (!directory(root, 'data')) throw Error('Expected a pack directory containing data/.');
  const files = [];
  const layouts = new Set();
  let entries = 0;

  function list(relative) {
    const result = fs.readdirSync(path.join(root, relative), { withFileTypes: true });
    entries += result.length;
    if (entries > limits.entries) throw Error('Too many directory entries in this pack.');
    return result.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  }

  function walk(base, subpath, namespace, tag, layout, depth) {
    if (depth > limits.depth) throw Error('Function path is too deep.');
    const extension = tag ? '.json' : '.mcfunction';
    for (const entry of list(base)) {
      const file = base + '/' + entry.name;
      if (entry.isSymbolicLink()) throw Error('Refusing a symbolic link at ' + file);
      if (entry.isDirectory()) {
        walk(file, subpath + entry.name + '/', namespace, tag, layout, depth + 1);
      } else if (entry.isFile() && entry.name.endsWith(extension)) {
        if (files.length >= limits.files) throw Error('More than 4096 function and tag files.');
        const id = (tag ? '#' : '') + namespace + ':' + subpath + entry.name.slice(0, -extension.length);
        files.push({ id, file, tag });
        layouts.add(layout);
      }
    }
  }

  for (const ns of list('data')) {
    const base = 'data/' + ns.name;
    if (ns.isSymbolicLink()) throw Error('Refusing a symbolic link at ' + base);
    if (!ns.isDirectory()) continue;
    const hasTags = directory(root, base + '/tags');
    for (const [layout, name] of [['modern', 'function'], ['legacy', 'functions']]) {
      if (requested !== 'auto' && layout !== requested) continue;
      const functions = base + '/' + name;
      const tags = base + '/tags/' + name;
      if (directory(root, functions)) walk(functions, '', ns.name, false, layout, 0);
      if (hasTags && directory(root, tags)) walk(tags, '', ns.name, true, layout, 0);
    }
  }
  if (!files.length) throw Error('No functions or function tags found for this layout.');
  if (layouts.size > 1) throw Error('Mixed layouts. Select --layout modern or --layout legacy.');
  return { files, layout: [...layouts][0] };
}

function* readSources(root, files) {
  let bytes = 0;
  for (const file of files) {
    const full = path.join(root, file.file);
    const stat = fs.lstatSync(full);
    if (!stat.isFile()) throw Error('Expected a regular file at ' + file.file);
    if (stat.size > limits.fileBytes) throw Error('File exceeds 1 MiB at ' + file.file);
    bytes += stat.size;
    if (bytes > limits.packBytes) throw Error('Function and tag sources exceed 16 MiB.');
    const text = fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '');
    yield { ...file, text };
  }
}

module.exports = { findFiles, readSources };
