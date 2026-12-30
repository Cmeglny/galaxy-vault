import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { anahtar, baglantilariBul, basliklariBul, etiketleriBul, guvenliAd, koduOrt, onBilgiAyir, onBilgiGuncelle, onBilgiYaz, sadelestir } from '../../src/ortak/metin.js';
import { Cozucu } from '../../src/ortak/cozucu.js';
import { Gecmis } from '../../src/ana/gecmis.js';

test('bağlantılar: kod içindekiler sayılmaz, konumlar doğrudur', () => {
  const m = 'a [[Bir]] `[[kod]]` ![[C:/x/y.glb]]\n```\n[[blok]]\n```\n[[İki#Baş|görünen]]';
  const b = baglantilariBul(m);
  assert.deepEqual(b.map((x) => [x.hedef, x.gomulu, x.baslik, x.gorunen]), [['Bir', false, '', ''], ['C:/x/y.glb', true, '', ''], ['İki', false, 'Baş', 'görünen']]);
  assert.equal(m.slice(b[2].bas, b[2].son), '[[İki#Baş|görünen]]');
  assert.equal(koduOrt(m).length, m.length);
  assert.equal(baglantilariBul('```\n[[kapanmayan]]').length, 0);
});

test('etiketler renk kodlarını ve başlıkları almaz', () => {
  assert.deepEqual(etiketleriBul('# Başlık\n#Fikir ve (#oyun/ses) #fff #1b2321 x#y', { etiketler: ['Ana', '#fikir'] }).sort(), ['ana', 'fikir', 'oyun/ses']);
});

test('ön bilgi: bozuk olan notu açılmaz yapmaz, güncelleme diğer satırlara dokunmaz', () => {
  assert.equal(onBilgiAyir('---\na: [\n---\ngövde').bozuk, true);
  assert.equal(onBilgiAyir('---\na: [\n---\ngövde').govde, 'gövde');
  assert.deepEqual(onBilgiAyir('düz').veri, {});
  const m = '---\n# yorum\nb: "2"\ndurum: açık # not\n---\n\nmetin';
  assert.equal(onBilgiGuncelle(m, { durum: 'yapıldı' }), '---\n# yorum\nb: "2"\ndurum: yapıldı # not\n---\n\nmetin');
  assert.equal(onBilgiAyir(onBilgiYaz({ a: 'x: y', b: undefined }, '\ng')).veri.a, 'x: y');
  assert.equal(onBilgiAyir(onBilgiGuncelle('düz', { a: 1 })).veri.a, 1);
  assert.throws(() => onBilgiGuncelle('---\na: [\n---\n', { a: 1 }));
});

test('başlıklar, adlar, sadeleştirme', () => {
  assert.deepEqual(basliklariBul('# A\n```\n# kod\n```\n## B ##').map((b) => [b.seviye, b.metin]), [[1, 'A'], [2, 'B']]);
  assert.equal(guvenliAd('a/b: "c"?.'), 'a b c');
  assert.equal(guvenliAd('CON'), 'CON_');
  assert.equal(guvenliAd('///'), 'Adsız');
  for (const s of ['IŞIK İĞNE çöğüş', 'Straße', '👻 ığ']) assert.equal(sadelestir(s).length, s.length);
  assert.equal(sadelestir('IŞIK İĞNE'), 'isik igne');
  assert.equal(anahtar('C:\\Index.md'), 'c:/index.md');
  assert.notEqual(anahtar('ısı'), anahtar('isi'));
});

test('çözücü: aynı adlı notlar, klasörlü yol, hafıza yalıtımı', () => {
  const c = new Cozucu();
  const k = (yol, kok, bag, kokTur = 'kasa', tur = 'not') => c.koy({ yol, kok, bag, kokTur, tur });
  k('C:/n/x/not.md', 'C:/n', 'x/not.md'); k('C:/n/y/not.md', 'C:/n', 'y/not.md'); k('C:/n/y/b.md', 'C:/n', 'y/b.md');
  k('C:/h1/bot.md', 'C:/h1', 'bot.md', 'hafiza'); k('C:/h2/bot.md', 'C:/h2', 'bot.md', 'hafiza'); k('C:/h2/a.md', 'C:/h2', 'a.md', 'hafiza');
  assert.equal(c.coz('not', 'C:/n/y/b.md').yol, 'C:/n/y/not.md');
  assert.equal(c.coz('x/not', 'C:/n/y/b.md').yol, 'C:/n/x/not.md');
  assert.equal(c.kisaAd('C:/n/x/not.md', 'C:/n/y/b.md'), 'x/not');
  assert.equal(c.coz('bot', 'C:/n/y/b.md'), null);
  assert.equal(c.coz('bot', 'C:/h2/a.md').yol, 'C:/h2/bot.md');
  assert.equal(c.coz('D:\\m\\a.glb').disarida, true);
  c.sil('C:/n/y/not.md');
  assert.equal(c.coz('not', 'C:/n/y/b.md').yol, 'C:/n/x/not.md');
});

test('geçmiş: yarım kalan satır diğer kayıtları bozmaz', (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kasa-g-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  let g = new Gecmis(d);
  g.kaydet({ yol: 'C:/a.md', metin: '1', kim: 'sen' });
  fs.appendFileSync(path.join(d, 'kayit.jsonl'), '{"id":"d-2","t":');
  g = new Gecmis(d);
  g.kaydet({ yol: 'C:/a.md', metin: '2', kim: 'dis' });
  g = new Gecmis(d);
  assert.deepEqual(g.liste().map((k) => g.icerik(k.sonra)).sort(), ['1', '2']);
  assert.equal(new Set(g.liste().map((k) => k.id)).size, 2);
});

test('kendiliğinden bağ: Türkçe ekler tanınır, benzeyen kelimeler bağlanmaz', async () => {
  const { adDizini, adGecisleri, ekliMi } = await import('../../src/ortak/otobag.js');
  for (const [k, ad] of [['alisverise', 'alisveris'], ['alisverislerimizden', 'alisveris'], ['kitabi', 'kitap'], ['gunlugume', 'gunluk'], ['rengi', 'renk'], ['butcenin', 'butce']]) assert.ok(ekliMi(k, ad), `${k} ~ ${ad}`);
  for (const [k, ad] of [['karar', 'kar'], ['kara', 'kar'], ['masal', 'masa'], ['renkli', 'ren'], ['planet', 'plan'], ['kitapci', 'kita']]) assert.ok(!ekliMi(k, ad), `${k} !~ ${ad}`);
  const d = adDizini(['Tatil fikirleri', 'Tatil', 'Kar', 'Bütçe', 'Not', 'Adsız', '2026']);
  const bul = (m) => adGecisleri(m, d).map((g) => [g.ad, m.slice(g.bas, g.son)]);
  assert.deepEqual(bul("Tatil fikirlerine bak, BÜTÇE'den düş. Tatilde kar yağar."), [['Tatil fikirleri', 'Tatil fikirlerine'], ['Bütçe', 'BÜTÇE'], ['Tatil', 'Tatilde'], ['Kar', 'kar']]);
  assert.deepEqual(bul('[[Bütçe]] `Bütçe` https://x.com/tatil Tatil.\nFikirleri not et 2026'), [['Tatil', 'Tatil']]);
});
