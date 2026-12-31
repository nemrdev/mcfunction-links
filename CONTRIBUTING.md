# Reproduce a broken link

A useful report can be tiny. Please include the Node version, command, folder layout, actual diagnostic and expected result. Show only the lines needed to explain the issue. Replace private namespaces, paths, coordinates and player names. Please keep worlds, credentials and private server files out of the report.

For example, a call in `data/test/function/boot.mcfunction` could be missed when a scoreboard objective is named `run`.

```mcfunction
execute if score @s run matches 1 run function test:absent
```

If `test:absent` does not exist, the expected finding is `missing-function` at line 1.

## Make a change

1. Reproduce the issue on the current branch. Check existing issues and pull requests.
2. Add a small regression in `tests/commands.test.js` for parsing, `tests/check.test.js` for graph resolution or `tests/cli.test.js` for command-line behavior.
3. Confirm it fails before your change and passes afterward. Run `node --test --test-concurrency=1` with Node.js 22 or newer.
4. Explain the user-visible effect and any unsupported cases. Keep the checker offline and use built-in Node modules.

## Türkçe

Sorunu gösteren en küçük komutu, klasör yapısını, Node sürümünü ve beklenen sonucu yaz. Özel harita veya sunucu dosyası paylaşma. Yukarıdaki örnekte skor hedefinin adı `run` olsa da birinci satırdaki eksik fonksiyon bulunmalı. Düzeltmeyi küçük bir testle doğrula. `node --test --test-concurrency=1` yeterli.
