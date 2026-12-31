# mcfunction-links

[**v0.1.0 source ZIP**](https://github.com/mertobabapiro/mcfunction-links/archive/refs/tags/v0.1.0.zip) · [Examples](#see-the-typo) · [Diagnostics](#diagnostic-reference) · [Node API](#use-from-another-node-project) · [Contributing](CONTRIBUTING.md)

[English](README.md) · [Türkçe](README.tr.md) · [MIT](LICENSE)

Catch broken function calls in a Minecraft Java data pack before you reload it. Get the file, line, a possible spelling correction and the chain of calls from a load or tick tag. Works offline with Node.js 22 or newer. No package install or Minecraft server needed.

## See the typo

Run these two commands from the repository directory. The [first example](examples/broken/data/beacon/function/boot.mcfunction) schedules `strat` even though the file is named `start.mcfunction`. The command exits with code 2.

```sh
node cli.js examples/broken
```

```text
data/beacon/function/boot.mcfunction:2  missing-function beacon:lights/strat
  via #minecraft:load -> beacon:boot
  Did you mean beacon:lights/start?
modern | 2 functions | 1 tag | 2 links | 1 finding
```

The [second example](examples/fixed/data/beacon/function/boot.mcfunction) corrects the link. Trace the call from the load tag to the scheduled function. This command exits with code 0.

```sh
node cli.js examples/fixed --trace beacon:lights/start
```

```text
#minecraft:load -> beacon:boot -> beacon:lights/start
modern | 2 functions | 1 tag | 2 links | 0 findings
```

## Check your pack

Point the CLI at the unpacked directory that contains `data/`. It reads function and function-tag files and does not execute Minecraft commands or edit the pack. You can keep unreleased maps and server files on your computer.

```sh
node cli.js "./my pack"
node cli.js "./my pack" --json > report.json
node cli.js "./my pack" --layout modern --external shared
node cli.js "./my pack" --trace "#minecraft:tick"
```

| Option | Behavior |
| --- | --- |
| `--layout auto` | Detects `function` and `tags/function`, or their older plural forms. A mixed pack needs `--layout modern` or `--layout legacy` to prevent cross-version matches. |
| `--external shared` | Allows missing functions and tags in the `shared` namespace. Repeat for other dependencies. Use narrowly, since it also hides typos in that namespace. |
| `--trace ID` | Shows one shortest static chain from `#minecraft:load` or `#minecraft:tick` to an existing function or tag. Quote IDs starting with `#`. No path may simply mean the function is called manually. |
| `--json` | Writes the report to standard output. Paths inside the report are relative to the pack. Review names and paths before sharing. |

A completed check returns **0** when there are no findings and **2** when there are findings. A usage error, an unreadable pack or a limit violation returns **1** with a message on standard error. A check without `--json` prints a short text report.

## How paths map to IDs

```text
my-pack/
  data/
    minecraft/tags/function/load.json   #minecraft:load
    beacon/function/boot.mcfunction     beacon:boot
    beacon/function/lights/start.mcfunction
                                         beacon:lights/start
```

For example, a load tag containing `{"values":["beacon:boot"]}` starts the chain. A scheduled call in `boot.mcfunction` links to `beacon:lights/start`. In a legacy pack both directory names end in `functions`. A namespace is part of the ID even if both files live in the same folder.

## Diagnostic reference

| Code | Next step |
| --- | --- |
| `missing-function` | Match the namespace and path to a local `.mcfunction` file. Check for a stale name after a move. |
| `missing-tag` | Look for a JSON file under the function tags directory. A leading `#` selects a tag. |
| `invalid-json` | Check the tag for a missing quote, trailing comma or comment. |
| `invalid-values` / `invalid-entry` | Supply a `values` array of strings or objects with a string `id` and optional boolean `required`. |
| `invalid-id` / `invalid-path` | Check capitalization, path components and the target after the command. |

For automation, read `problemCount` before inspecting `problems`. Each detail includes a pack-relative file and a code. Command diagnostics can include a line, tag entries a JSON pointer. A missing link may include a suggestion and a chain in `via`. The tool never applies a suggestion automatically.

## What is checked

- Static calls in `function`, `schedule function`, `return run`, `execute … run` and `execute if/unless function`. Continued commands point to their first physical line.
- Function tags, nested tags and optional entries. Missing entries with `"required": false` are counted separately. Unqualified IDs default to `minecraft`. Tag locations such as `#/values/1` refer to the second array element.
- Missing targets, malformed tag JSON, invalid entries, selected resource ID errors and invalid paths. A spelling hint appears only for a unique one-edit match of the same kind and namespace.
- Macro lines starting with `$` are counted and skipped. The analyzer does not model execution order, conditions, timing, complete command grammar, other packs, overlays or game-version compatibility. A static path shows a possible dependency. It cannot confirm the function actually runs.

The tool reads a single layout, skips unrelated pack content and refuses symbolic links encountered in the scanned tree. Limits are 4,096 files, 1 MiB per file, 16 MiB total, 20,000 directory entries, 40 nested levels and 50,000 references. The full finding count is retained with up to 100 details. Diagnostic paths longer than 12 nodes are abbreviated. Use `--trace` to see the full path.

## Use from another Node project

The checker uses only built-in Node modules. From this checkout you can call it directly.

```js
const { checkPack } = require('./lib/check');
const report = checkPack('examples/fixed', { trace: 'beacon:lights/start' });
console.log(report.problemCount, report.trace.path);
```

## Tests and contributions

```sh
node --test --test-concurrency=1
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for small, shareable reproductions. The bundled packs are original test fixtures. These tests cover static analysis and CLI behavior. They do not launch Minecraft.

Reference behavior comes from the [Java 1.21 directory changes](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-21), [1.20.2 command lines and macros](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-20-2), [1.20.3 function conditions](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-20-3) and [optional tag entries](https://www.minecraft.net/en-us/article/minecraft-snapshot-20w30a).
