import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Depo, birlestir, ciftAnahtari } from '../../src/ana/depo.js';
import { Gecmis } from '../../src/ana/gecmis.js';
import { Kayitlar, Hafiza, hafizaProjeleri } from '../../src/ana/kayitlar.js';
import { onBilgiAyir } from '../../src/ortak/metin.js';

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function olana(kosul, sure = 4000) {
  const son = Date.now() + sure;
  while (Date.now() < son) { if (await kosul()) return; await bekle(25); }
  assert.fail('beklenen durum oluşmadı: ' + kosul);
}

async function ortam(t, dosyalar = {}) {
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'kasa-'));
  const notlar = path.join(kok, 'Notlar');
  fs.mkdirSync(notlar);
  for (const [ad, icerik] of Object.entries(dosyalar)) {
    const y = path.join(notlar, ad);
    fs.mkdirSync(path.dirname(y), { recursive: true });
    fs.writeFileSync(y, icerik);
  }
  const acik = [];
  const ac = async () => {
    const gecmis = new Gecmis(path.join(kok, 'gecmis'));
    const depo = new Depo(gecmis);
    depo.on('hata', (h) => { throw h; });
    acik.push(depo);
    await depo.kokAc({ yol: notlar, ad: 'Notlar', tur: 'kasa' });
    return depo;
  };
  t.after(async () => { acik.forEach((d) => d.kapat()); await bekle(60); fs.rmSync(kok, { recursive: true, force: true, maxRetries: 5 }); });
  return { kok, notlar, y: (ad) => path.join(notlar, ad), oku: (ad) => fs.readFileSync(path.join(notlar, ad), 'utf8'), ac };
}

test('yazılan not diske gider, art arda kayıtlar tek değişiklik sayılır', async (t) => {
  const o = await ortam(t), d = await o.ac();
  const n = await d.olustur(o.notlar, 'İlk not', 'bir');
  let { hash } = await d.oku(n.yol);
  for (const m of ['bir iki', 'bir iki üç']) ({ hash } = await d.yaz(n.yol, m, { temelHash: hash }));
  assert.equal(o.oku('İlk not.md'), 'bir iki üç');
  const g = d.gecmis.liste();
  assert.equal(g.length, 1);
  assert.deepEqual([g[0].kim, g[0].islem, d.gecmis.icerik(g[0].sonra)], ['sen', 'olustu', 'bir iki üç']);
});

test('dışarıdan yapılan değişiklik ayrı kişi olarak kaydedilir', async (t) => {
  const o = await ortam(t, { 'a.md': 'eski' }), d = await o.ac();
  assert.equal(d.gecmis.liste().length, 0, 'ilk tarama geçmişi doldurmamalı');
  fs.writeFileSync(o.y('a.md'), 'yeni');
  await olana(() => d.gecmis.liste().length === 1);
  const [k] = d.gecmis.liste();
  assert.deepEqual([k.kim, k.islem, d.gecmis.icerik(k.once), d.gecmis.icerik(k.sonra)], ['dis', 'degisti', 'eski', 'yeni']);
  fs.writeFileSync(o.y('b.md'), 'doğdu');
  await olana(() => d.gecmis.liste().some((x) => x.islem === 'olustu' && x.kim === 'dis'));
  fs.rmSync(o.y('a.md'));
  await olana(() => d.gecmis.liste()[0].islem === 'silindi');
  assert.equal(d.cozucu.al(o.y('a.md')), undefined);
});

test('biz yazar yazmaz başkası da yazarsa değişikliği görülür', async (t) => {
  const o = await ortam(t, { 'a.md': 'bir\n' }), d = await o.ac(), y = path.join(o.notlar, 'a.md'), stat = fs.promises.stat;
  t.after(() => { fs.promises.stat = stat; }); let bir = true;
  // Tam yazmayla saat okumanın arasında araya girer: yarışı şansa bırakmadan kurar.
  fs.promises.stat = async (...x) => { if (bir && x[0] === y && fs.readFileSync(y, 'utf8') === 'ben\n') { bir = false; fs.writeFileSync(y, 'claude\n'); } return stat(...x); };
  await d.yaz(y, 'ben\n'); assert.equal(bir, false, 'araya girildi');
  await olana(() => d.metinler.get(y.replace(/\\/g, '/').toLowerCase())?.metin === 'claude\n'); assert.equal(d.gecmis.liste({ yol: y })[0].kim, 'dis');
});

test('program kapalıyken olan değişiklik ve silme açılışta bulunur', async (t) => {
  const o = await ortam(t, { 'a.md': 'a1', 'b.md': 'b1' });
  (await o.ac()).kapat();
  fs.writeFileSync(o.y('a.md'), 'a2'); fs.rmSync(o.y('b.md')); fs.writeFileSync(o.y('c.md'), 'c1');
  const d = await o.ac();
  const g = d.gecmis.liste().map((k) => `${path.basename(k.yol)} ${k.kim} ${k.islem}`).sort();
  assert.deepEqual(g, ['a.md dis degisti', 'b.md dis silindi', 'c.md dis olustu']);
  await d.geriAl(d.gecmis.liste().find((k) => k.islem === 'silindi').id);
  assert.equal(o.oku('b.md'), 'b1');
});

test('ikimiz aynı anda farklı yerleri değiştirirsek ikisi de korunur', async (t) => {
  const o = await ortam(t, { 'a.md': '1\n2\n3\n4\n5\n' }), d = await o.ac();
  const { hash } = await d.oku(o.y('a.md'));
  fs.writeFileSync(o.y('a.md'), '1\n2\n3\n4\n5 claude\n');
  const r = await d.yaz(o.y('a.md'), '1 ben\n2\n3\n4\n5\n', { temelHash: hash });
  assert.equal(r.durum, 'birlesti');
  assert.equal(o.oku('a.md'), '1 ben\n2\n3\n4\n5 claude\n');
});

test('aynı satır çakışırsa dosyaya dokunulmaz ve iki hali de geçmişte kalır', async (t) => {
  const o = await ortam(t, { 'a.md': 'ortak' }), d = await o.ac();
  const { hash } = await d.oku(o.y('a.md'));
  fs.writeFileSync(o.y('a.md'), 'claude');
  const r = await d.yaz(o.y('a.md'), 'ben', { temelHash: hash });
  assert.deepEqual([r.durum, r.metin, o.oku('a.md')], ['cakisma', 'claude', 'claude']);
  await d.yaz(o.y('a.md'), 'ben', { temelHash: r.hash });
  assert.equal(o.oku('a.md'), 'ben');
  assert.ok(d.gecmis.liste().some((k) => d.gecmis.icerik(k.sonra) === 'claude'));
});

test('geri alma yalnızca seçilen değişikliği siler, sonrakiler kalır', async (t) => {
  const o = await ortam(t, { 'a.md': '1\n2\n3\n4\n5\n' }), d = await o.ac(), y = o.y('a.md');
  let r = await d.oku(y);
  r = await d.yaz(y, '1 X\n2\n3\n4\n5\n', { temelHash: r.hash, birlestir: false });
  const ilk = d.gecmis.liste()[0].id;
  await d.yaz(y, '1 X\n2\n3\n4\n5 Y\n', { temelHash: r.hash, birlestir: false });
  assert.equal((await d.geriAl(ilk)).durum, 'yazildi');
  assert.equal(o.oku('a.md'), '1\n2\n3\n4\n5 Y\n');
  await d.haleDon(ilk, 'sonra');
  assert.equal(o.oku('a.md'), '1 X\n2\n3\n4\n5\n');
});

test('ad değişince bağlantılar düzelir, geçmiş kopmaz, geri alınabilir', async (t) => {
  const o = await ortam(t, { 'Aşçı.md': 'çorba', 'a.md': '[[Aşçı]] ve [[aşçı|usta]] ama `[[Aşçı]]` değil', 'alt/b.md': '[[Aşçı#Bölüm]]' }), d = await o.ac();
  const r = await d.tasi(o.y('Aşçı.md'), o.y('alt/Baş Aşçı.md'));
  assert.equal(r.sayi, 3);
  assert.equal(o.oku('a.md'), '[[Baş Aşçı]] ve [[Baş Aşçı|usta]] ama `[[Aşçı]]` değil');
  assert.equal(o.oku('alt/b.md'), '[[Baş Aşçı#Bölüm]]');
  const g = d.gecmis.liste({ yol: o.y('alt/Baş Aşçı.md') });
  assert.deepEqual(g.map((k) => k.islem), ['tasindi', 'ilk']);
  await d.geriAl(g[0].id);
  assert.equal(o.oku('Aşçı.md'), 'çorba');
  assert.match(o.oku('a.md'), /^\[\[Aşçı\]\]/);
});

test('klasör taşınınca içindeki notlara giden yollu bağlantılar düzelir', async (t) => {
  const o = await ortam(t, { 'x/not.md': '1', 'y/not.md': '2', 'a.md': '[[x/not]] [[y/not]]' }), d = await o.ac();
  await d.tasi(o.y('x'), o.y('z'));
  assert.equal(o.oku('a.md'), '[[z/not]] [[y/not]]');
  assert.ok(d.klasorListesi().some((k) => k.bag === 'z') && !d.klasorListesi().some((k) => k.bag === 'x'));
});

test('Windows satır sonu ve BOM korunur; eski kodlama bozulmaz', async (t) => {
  const o = await ortam(t, { 'w.md': '\ufeffbir\r\niki\r\n' });
  fs.writeFileSync(o.y('eski.txt'), Buffer.from([0xfe, 0x20, 0xf0]));
  const d = await o.ac(), r = await d.oku(o.y('w.md'));
  assert.equal(r.metin, 'bir\niki\n');
  await d.yaz(o.y('w.md'), 'bir\nüç\n', { temelHash: r.hash });
  assert.equal(o.oku('w.md'), '\ufeffbir\r\nüç\r\n');
  const e = await d.oku(o.y('eski.txt'));
  assert.equal(e.metin, 'ş ğ');
  await assert.rejects(d.yaz(o.y('eski.txt'), 'x', { temelHash: e.hash }));
});

test('ekli klasörlerin dışına yazılamaz', async (t) => {
  const o = await ortam(t), d = await o.ac();
  await assert.rejects(d.yaz(path.join(o.kok, 'disari.md'), 'x'), /ekli bir klasörde değil/);
  await assert.rejects(d.yaz(path.join(o.notlar, '..', 'disari.md'), 'x'), /ekli bir klasörde değil/);
  await assert.rejects(d.sil(o.notlar), /silinemez/);
});

test('arama Türkçe harf ve büyüklük farkını yok sayar', async (t) => {
  const o = await ortam(t, { 'İşaretçi.md': 'Kapının ÇIĞLIĞI', 'b.md': 'başka #oyun/ses' }), d = await o.ac();
  assert.equal(d.ara('isaretci')[0].yol, o.y('İşaretçi.md'));
  assert.equal(d.ara('cigligi')[0].parca, 'Kapının ÇIĞLIĞI');
  assert.equal(d.ara('#oyun')[0].yol, o.y('b.md'));
  assert.equal(d.ara('yokböyle').length, 0);
  assert.equal(d.geriBaglantilar(o.y('b.md')).length, 0);
});

test('işaret ve karar dosyaları okunur biçimde yazılır', async (t) => {
  const o = await ortam(t), d = await o.ac(), k = new Kayitlar(d, o.notlar);
  const resim = 'data:image/jpeg;base64,' + Buffer.from('sahte').toString('base64');
  const i = await k.isaretEkle({ dosya: 'C:\\m\\kapı kolu.glb', yer: { tip: '3b', nokta: [1, 2, 3] }, metin: 'Burası plastik: duruyor', goruntu: resim });
  let v = onBilgiAyir((await d.oku(i.yol)).metin);
  assert.deepEqual([v.veri.tur, v.veri.durum, v.veri.dosya, v.veri.yer.nokta], ['işaret', 'açık', 'C:/m/kapı kolu.glb', [1, 2, 3]]);
  assert.ok(fs.existsSync(path.join(o.notlar, 'İşaretler', 'görüntüler', v.veri.goruntu)));
  await k.isaretDurum(i.yol, 'açık', 'hâlâ parlıyor');
  assert.match((await d.oku(i.yol)).metin, /## Olmadı[\s\S]*hâlâ parlıyor/);
  const a = await k.kararEkle({ karar: 'Oylama yok', neden: 'tempo düşüyor', durum: 'ret' });
  const b = await k.kararEkle({ karar: 'Oylama var', yerine: a.yol });
  v = onBilgiAyir((await d.oku(a.yol)).metin);
  assert.equal(v.veri.durum, 'geçersiz');
  assert.equal(d.cozucu.coz(d.cozucu.al(b.yol).baglantilar[0].hedef, b.yol).yol, a.yol);
});

test('işaretli dosya taşınınca işaret peşinden gider', async (t) => {
  const o = await ortam(t, { 'm.png': 'x' }), d = await o.ac(), k = new Kayitlar(d, o.notlar);
  const i = await k.isaretEkle({ dosya: o.y('m.png'), yer: { tip: 'resim', x: 0.5, y: 0.5 }, metin: 'şurası' });
  await d.tasi(o.y('m.png'), o.y('modeller/n.png'));
  assert.equal(onBilgiAyir((await d.oku(i.yol)).metin).veri.dosya, o.y('modeller/n.png').replace(/\\/g, '/'));
});

test('hafıza: proje adı, satır, düzeltme ve silme MEMORY.md ile birlikte yürür', async (t) => {
  const o = await ortam(t), d = await o.ac();
  const p = path.join(o.kok, 'projects', 'C--Users-x-Oyun'), h = path.join(p, 'memory');
  fs.mkdirSync(h, { recursive: true });
  fs.writeFileSync(path.join(p, 's.jsonl'), '{"a":1}\n{"cwd":"C:\\\\Users\\\\x\\\\Oyün"}\n');
  fs.writeFileSync(path.join(h, 'MEMORY.md'), '- [Bot](bot.md) — bots act real\n- [Ses](ses.md) — sounds\n');
  fs.writeFileSync(path.join(h, 'bot.md'), '---\nname: bot\ndescription: d\nmetadata:\n  type: project\n---\n\nBody\n');
  fs.writeFileSync(path.join(h, 'ses.md'), 'x');
  const [pr] = await hafizaProjeleri(path.join(o.kok, 'projects'));
  assert.equal(pr.ad, 'Oyün');
  await d.kokAc({ yol: pr.yol, ad: pr.ad, tur: 'hafiza' });
  const m = new Hafiza(d), bot = path.join(h, 'bot.md');
  assert.equal(await m.satir(bot), 'bots act real');
  await m.duzeltme(bot, 'Botlar yavaş olmalı');
  const metin = fs.readFileSync(bot, 'utf8');
  assert.match(metin, /^---\nname: bot[\s\S]*---\n\n> \*\*USER CORRECTION[\s\S]*> Botlar yavaş olmalı\n\nBody\n$/);
  assert.match(await m.satir(bot), /bots act real \(USER CORRECTION inside/);
  await m.satirYaz(bot, 'yeni satır');
  assert.equal(fs.readFileSync(path.join(h, 'MEMORY.md'), 'utf8'), '- [Bot](bot.md) — yeni satır\n- [Ses](ses.md) — sounds\n');
  await m.sil(bot);
  assert.equal(fs.readFileSync(path.join(h, 'MEMORY.md'), 'utf8'), '- [Ses](ses.md) — sounds\n');
  await d.geriAl(d.gecmis.liste({ yol: bot })[0].id);
  await m.satiriGeriKoy(bot);
  assert.equal(fs.readFileSync(path.join(h, 'MEMORY.md'), 'utf8'), '- [Ses](ses.md) — sounds\n- [Bot](bot.md) — yeni satır\n');
});

test('hangi satırı kimin yazdığı geçmişten doğru çıkar', async (t) => {
  const o = await ortam(t, { 'a.md': 'eski 1\neski 2\n' }), d = await o.ac(), y = o.y('a.md');
  let r = await d.oku(y);
  assert.deepEqual(d.yazarlar(y).yazar, [null, null, null]);
  r = await d.yaz(y, 'eski 1\nben\neski 2\n', { temelHash: r.hash });
  fs.writeFileSync(y, 'eski 1\nben\neski 2\nclaude\n');
  await olana(() => d.gecmis.liste()[0].kim === 'dis');
  assert.deepEqual(d.yazarlar(y).yazar, [null, 'sen', null, 'dis', null]);
  await d.tasi(y, o.y('b.md'));
  assert.deepEqual(d.yazarlar(o.y('b.md')).yazar, [null, 'sen', null, 'dis', null]);
  assert.equal(d.yazarlar(o.y('b.md')).hash, (await d.oku(o.y('b.md'))).hash);
  const n = await d.olustur(o.notlar, 'yeni', 'bir\niki');
  assert.deepEqual(d.yazarlar(n.yol).yazar, ['sen', 'sen']);
});

test('notlar kendiliğinden bağlanır, dosyalara dokunulmaz, istenmeyen bağ kurulmaz', async (t) => {
  const icerik = { 'Alışveriş.md': 'Domates, peynir, makarna al.', 'Makarna tarifi.md': 'Makarnayı haşla, domates ve peynir ekle.', 'Bütçe.md': 'Bu ay alışverişe çok harcadım.', 'Uzak.md': 'Teleskop aynasını parlat.', 'CLAUDE.md': 'Alışveriş Bütçe kuralları' };
  const o = await ortam(t, icerik), d = await o.ac(), ad = (y) => path.basename(y, '.md');
  const l = d.otoBaglar().map((b) => `${[ad(b.a), ad(b.b)].sort().join('~')} ${b.tur}`).sort();
  assert.deepEqual(l, ['Alışveriş~Bütçe ad', 'Alışveriş~Makarna tarifi konu']);
  for (const [k, m] of Object.entries(icerik)) assert.equal(o.oku(k), m);
  assert.equal(d.otoBaglar(new Set([ciftAnahtari(o.y('Bütçe.md'), o.y('Alışveriş.md'))])).length, 1);
  await d.tasi(o.y('Alışveriş.md'), o.y('Pazar listesi.md'));
  assert.ok(!d.otoBaglar().some((b) => b.tur === 'ad'), 'eski adla bağ kalmamalı');
});

test('birlestir: çakışmada null döner', () => {
  assert.equal(birlestir('a\nB', 'a\nb', 'a\nC'), null);
  assert.equal(birlestir('A\n1\n2\nb', 'a\n1\n2\nb', 'a\n1\n2\nB'), 'A\n1\n2\nB');
});
