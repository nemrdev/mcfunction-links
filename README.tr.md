# mcfunction-links

[English](README.md) · [Türkçe](README.tr.md) · [MIT](LICENSE)

Minecraft Java veri paketindeki kopuk fonksiyon çağrılarını dünyayı yeniden yüklemeden bul. Araç hatanın dosyasını, satırını ve uygunsa olası doğru adı gösterir. Bir fonksiyona `load` veya `tick` etiketinden nasıl ulaşıldığını da izleyebilirsin. Node.js 22 veya üzeri yeterli. Paket kurulumu, internet veya Minecraft sunucusu gerekmez.

## Yazım hatasını bul

Depo klasöründe aşağıdaki iki komutu dene. [İlk örnekte](examples/broken/data/beacon/function/boot.mcfunction) dosyanın adı `start.mcfunction`, ancak zamanlanan çağrıda `strat` yazıyor. Komut 2 koduyla sonlanır.

```sh
node cli.js examples/broken
```

```text
data/beacon/function/boot.mcfunction:2  missing-function beacon:lights/strat
  via #minecraft:load -> beacon:boot
  Did you mean beacon:lights/start?
modern | 2 functions | 1 tag | 2 links | 1 finding
```

[İkinci örnekte](examples/fixed/data/beacon/function/boot.mcfunction) çağrı düzeltildi. Yükleme etiketinden zamanlanan fonksiyona giden yolu gösteren komut 0 koduyla sonlanır.

```sh
node cli.js examples/fixed --trace beacon:lights/start
```

```text
#minecraft:load -> beacon:boot -> beacon:lights/start
modern | 2 functions | 1 tag | 2 links | 0 findings
```

## Kendi paketini denetle

`data/` klasörünü içeren açılmış veri paketinin yolunu ver. Araç fonksiyonları ve fonksiyon etiketlerini okur. Minecraft komutlarını çalıştırmaz, paket dosyalarını değiştirmez. Sunucunu veya dünyanı paylaşman gerekmez.

```sh
node cli.js "./benim paketim"
node cli.js "./benim paketim" --json > report.json
node cli.js "./benim paketim" --layout modern --external shared
node cli.js "./benim paketim" --trace "#minecraft:tick"
```

| Seçenek | İşlev |
| --- | --- |
| `--layout auto` | `function` ve `tags/function` klasörlerini veya eski çoğul adlarını algılar. İki düzen bir aradaysa `--layout modern` veya `--layout legacy` ile birini seç. |
| `--external shared` | `shared` ad alanındaki eksik bağlantıları dış bağımlılık sayar. Birden fazla ad alanı için tekrarlanabilir. O alandaki yazım hatalarını da gizleyebileceğinden yalnızca gerektiğinde kullan. |
| `--trace ID` | Mevcut bir fonksiyona veya etikete `#minecraft:load` ya da `#minecraft:tick` üzerinden giden en kısa bağlantı zincirlerinden birini gösterir. `#` ile başlayan adları tırnak içine al. Elle çağrılan fonksiyonlara bu yolla ulaşılamayabilir. |
| `--json` | Standart çıktıya JSON yazar. Rapordaki yollar paket klasörüne göredir. Paylaşmadan önce adları kontrol et. |

**0** bulgu olmadığını, **2** bulgu olduğunu gösterir. **1** geçersiz parametre, okunamayan paket veya sınır aşımı anlamına gelir. Açıklama standart hata çıktısına yazılır.

## Kapsam

- `function`, `schedule function`, `return run`, `execute … run` ve `execute if/unless function` içindeki sabit çağrılar incelenir. Birkaç satıra yayılan komutun ilk satırı gösterilir.
- İç içe etiketler ve isteğe bağlı girdiler desteklenir. `"required": false` taşıyan eksik girdiler ayrı sayılır. Ad alanı yazılmamışsa `minecraft` kullanılır. `#/values/1` dizideki ikinci girdiyi gösterir.
- Eksik hedefler, bozuk etiket JSON'u, geçersiz girdiler, bazı ad ve dosya yolu hataları bildirilir. Öneri için aynı türde ve ad alanında tek düzenlemeyle ulaşılabilecek tek bir aday gerekir.
- `$` ile başlayan makro satırları sayılır ve atlanır. Koşulların sonucu, zamanlama, komutların tüm dil bilgisi, diğer paketler, üst katmanlar ve oyun sürümü uyumu doğrulanmaz. Zincir olası bağlantıyı gösterir. Oyunda çalıştığını kanıtlamaz.

Araç taradığı dizinde sembolik bağlantı görürse durur. Sınırlar 4.096 dosya, dosya başına 1 MiB, toplam 16 MiB, 20.000 dizin girdisi, 40 iç içe klasör ve 50.000 bağlantıdır. En fazla 100 bulgunun ayrıntısı gösterilir. Toplam sayı korunur. Hata çıktısındaki uzun yollar kısaltılır. Tam yol için `--trace` kullan.

## Koddan kullanım ve test

```js
const { checkPack } = require('./lib/check');
const report = checkPack('examples/fixed', { trace: 'beacon:lights/start' });
console.log(report.problemCount, report.trace.path);
```

```sh
node --test --test-concurrency=1
```

Örnek paketler bu proje için üretildi. Testler komut satırını ve dosya denetimini sınar. Minecraft başlatılmaz. [Katkı rehberi](CONTRIBUTING.md) ve [Minecraft sürüm notları](README.md#tests-and-contributions) ek bilgi içerir.
