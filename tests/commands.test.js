'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calls } = require('../lib/commands');

test('direct, scheduled, conditional and nested calls keep line numbers', () => {
  const script = [
    'function town:open {width:4}',
    'schedule function #town:night 1t append',
    'execute as @p if function town:ready unless function #town:blocked run return run function town:go',
    'return run execute as @a run schedule function town:later 5s',
    'minecraft:function town:scoped with storage town:data',
    'execute if function town:predicate'
  ].join('\r\n');
  assert.deepEqual([...calls(script)], [
    { line: 1, target: 'town:open' },
    { line: 2, target: '#town:night' },
    { line: 3, target: 'town:ready' },
    { line: 3, target: '#town:blocked' },
    { line: 3, target: 'town:go' },
    { line: 4, target: 'town:later' },
    { line: 5, target: 'town:scoped' },
    { line: 6, target: 'town:predicate' }
  ]);
});

test('ignores comments, chat, NBT, selectors, schedule clear and dynamic macro lines', () => {
  const script = [
    '  # function fake:one',
    'say execute if function fake:two',
    'execute run tellraw @a {"text":"run function fake:three"}',
    'data merge storage test:root {text:"run function fake:four"}',
    'schedule clear fake:five',
    '  $function town:$(dynamic)',
    'execute as @e[nbt={CustomName:\'{"text":"run function fake:six"}\'}] run function town:ok',
    'execute as @a run say run function fake:seven'
  ].join('\n');
  assert.deepEqual([...calls(script)], [{ line: 6, macro: true }, { line: 7, target: 'town:ok' }]);
});

test('joining a continuation does not add space or lose the following line number', () => {
  const text = '# comment\n  execute as @a run \\  \r\n function town:chi\\\n  mes\nfunction town:end\n';
  assert.deepEqual([...calls(text)], [
    { line: 2, target: 'town:chimes' }, { line: 5, target: 'town:end' }
  ]);
});

test('score objectives and player names may be called run', () => {
  const script = [
    'execute if score @s run matches 1 run function town:match',
    'execute unless score run foo = alice run run function town:compare',
    'execute store result score @s run run function town:store',
    'execute as run at @s run function town:as',
    'execute if entity run run function town:entity'
  ].join('\n');
  assert.deepEqual([...calls(script)].map(ref => ref.target),
    ['town:match', 'town:compare', 'town:store', 'town:as', 'town:entity']);
});
