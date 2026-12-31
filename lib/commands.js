'use strict';

// Keep selectors, quoted text and SNBT together. A "run" inside a selector
// is data, even when that selector contains spaces or embedded JSON.
function* tokens(command) {
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '[' || c === '{') {
      depth++;
    } else if (c === ']' || c === '}') {
      if (depth > 0) depth--;
    } else if (depth === 0 && /\s/.test(c)) {
      if (start < i) yield command.slice(start, i);
      start = i + 1;
    }
  }
  if (start < command.length) yield command.slice(start);
}

function* targets(command) {
  const words = tokens(command);
  const read = () => words.next().value;
  const skip = count => { for (let i = 0; i < count; i++) read(); };
  // Only follow command positions. In particular, stop at "say", "tellraw"
  // and arbitrary user text instead of trying to match the rest of the line.
  for (let verb = read(); verb; verb = read()) {
    switch (verb.replace(/^minecraft:/, '')) {
      case 'function':
        yield read();
        return;
      case 'schedule':
        if (read() === 'function') yield read();
        return;
      case 'return':
        if (read() !== 'run') return;
        break;
      case 'execute': {
        for (let part = read(); part && part !== 'run'; part = read()) {
          // Consume names that can legally be "run", "if" or "unless".
          if (['as', 'at', 'in', 'align', 'anchored', 'on', 'summon'].includes(part)) {
            skip(1);
          } else if (part === 'store') {
            read(); // result or success
            const destination = read();
            if (destination === 'score' || destination === 'bossbar') skip(2);
            if (destination === 'entity' || destination === 'storage') skip(4);
            if (destination === 'block') skip(6);
          } else if (part === 'if' || part === 'unless') {
            const condition = read();
            if (condition === 'function') yield read();
            if (['entity', 'predicate', 'dimension'].includes(condition)) skip(1);
            if (condition === 'score') {
              skip(2);
              skip(read() === 'matches' ? 1 : 2);
            }
          }
        }
        break;
      }
      default:
        return;
    }
  }
}

// Report the physical line where the command starts, including continuations.
function* calls(text) {
  const lines = text.split(/\r\n?|\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = i + 1;
    let command = lines[i].trim();
    if (!command || command.startsWith('#')) continue;
    while (command.endsWith('\\') && i + 1 < lines.length) {
      command = command.slice(0, -1) + lines[++i].trim();
    }
    if (command.startsWith('$')) {
      yield { line, macro: true };
      continue;
    }
    for (const target of targets(command)) yield { line, target };
  }
}

module.exports = { calls };
