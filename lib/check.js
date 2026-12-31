'use strict';

const { calls } = require('./commands');
const { findFiles, readSources } = require('./files');

const namespacePattern = /^[a-z0-9_.-]+$/;

function normalize(value) {
  if (typeof value !== 'string' || !value) return;
  const tag = value[0] === '#';
  const raw = tag ? value.slice(1) : value;
  const colon = raw.indexOf(':');
  const namespace = colon <= 0 ? 'minecraft' : raw.slice(0, colon);
  const name = raw.slice(colon + 1);
  if (!namespacePattern.test(namespace) || !/^[a-z0-9_./-]+$/.test(name)) return;
  if (name.split('/').some(part => !part || part === '.' || part === '..')) return;
  return (tag ? '#' : '') + namespace + ':' + name;
}

function* tagEntries(text) {
  let tag;
  try {
    tag = JSON.parse(text);
  } catch {
    yield { code: 'invalid-json' };
    return;
  }
  if (!Array.isArray(tag?.values)) {
    yield { code: 'invalid-values', pointer: '/values' };
    return;
  }
  for (const [i, value] of tag.values.entries()) {
    const pointer = '/values/' + i;
    if (typeof value === 'string') {
      yield { target: value, pointer };
    } else if (typeof value?.id === 'string' &&
               (!Object.hasOwn(value, 'required') || typeof value.required === 'boolean')) {
      yield { target: value.id, optional: value.required === false, pointer };
    } else {
      yield { code: 'invalid-entry', pointer };
    }
  }
}

// Suggest only a unique one-character edit or swap within the same namespace.
function closeName(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < b.length) return closeName(b, a);
  let i = 0;
  while (i < b.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && b[i] === a[i + 1] && a.slice(i + 2) === b.slice(i + 2));
}

function suggest(target, definitions) {
  const prefix = target.slice(0, target.indexOf(':') + 1);
  let match;
  for (const id of definitions) {
    if (!id.startsWith(prefix) || !closeName(id, target)) continue;
    if (match) return;
    match = id;
  }
  return match;
}

// Record a single shortest static call chain. Loops in tick functions are normal.
function parentsFromEntrypoints(graph) {
  const queue = ['#minecraft:load', '#minecraft:tick'].filter(id => graph.has(id));
  const parents = new Map(queue.map(id => [id, null]));
  for (const id of queue) {
    for (const next of graph.get(id)) {
      if (!parents.has(next)) {
        parents.set(next, id);
        queue.push(next);
      }
    }
  }
  return parents;
}

function pathTo(id, parents) {
  if (!parents.has(id)) return;
  const path = [];
  for (let step = id; step; step = parents.get(step)) path.push(step);
  return path.reverse();
}

function checkPack(root, { layout, external = [], trace } = {}) {
  if (!Array.isArray(external)) throw Error('Expected an array of external namespaces.');
  const allowed = new Set(external);
  for (const ns of allowed) {
    if (typeof ns !== 'string' || !namespacePattern.test(ns)) throw Error('Expected a namespace for --external.');
  }
  const pack = findFiles(root, layout);
  const graph = new Map();
  const tags = pack.files.filter(file => file.tag).length;
  const result = {
    layout: pack.layout, functions: pack.files.length - tags, tags, links: 0,
    skipped: { macros: 0, optional: 0, external: 0 },
    problemCount: 0, problems: []
  };
  function problem(info) {
    result.problemCount++;
    if (result.problems.length < 100) result.problems.push(info);
  }
  for (const { file, id } of pack.files) {
    if (normalize(id) !== id) problem({ code: 'invalid-path', file });
    else graph.set(id, []);
  }
  for (const { file, id, text, tag } of readSources(root, pack.files)) {
    if (!graph.has(id)) continue;
    for (const ref of tag ? tagEntries(text) : calls(text)) {
      if (ref.macro) {
        result.skipped.macros++;
        continue;
      }
      const location = { file, from: id };
      if (ref.line) location.line = ref.line;
      if (ref.pointer) location.pointer = ref.pointer;
      if (ref.code) {
        problem({ ...location, code: ref.code });
        continue;
      }
      const target = normalize(ref.target);
      if (!target) {
        problem({ ...location, code: 'invalid-id' });
        continue;
      }
      if (++result.links > 50000) throw Error('More than 50000 function or tag references.');
      if (graph.has(target)) {
        graph.get(id).push(target);
      } else if (ref.optional) {
        result.skipped.optional++;
      } else if (allowed.has(target.replace(/^#/, '').split(':')[0])) {
        result.skipped.external++;
      } else {
        problem({ ...location, target, code: target.startsWith('#') ? 'missing-tag' : 'missing-function' });
      }
    }
  }
  const parents = parentsFromEntrypoints(graph);
  for (const item of result.problems) {
    if (item.target) {
      const hint = suggest(item.target, graph.keys());
      if (hint) item.suggestion = hint;
    }
    const path = pathTo(item.from, parents);
    if (path) item.via = path.length > 12 ? [...path.slice(0, 2), '…', ...path.slice(-9)] : path;
  }
  if (trace !== undefined) {
    const target = normalize(trace);
    if (!target || !graph.has(target)) throw Error('Expected an existing function or tag for --trace.');
    result.trace = { target, path: pathTo(target, parents) ?? null };
  }
  result.truncated = result.problemCount > result.problems.length;
  return result;
}

module.exports = { checkPack };
