import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Dersler, derslerMetni } from '../../src/ana/dersler.js';
import { Gecmis } from '../../src/ana/gecmis.js';

const isaret = (ad, veri, giris = ad, ek = {}) => ({ yol: `C:\\N\\İşaretler\\${ad}.md`, ad, tur: 'not', kokTur: 'kasa', giris, veri: { tur: 'işaret', ...veri }, ...ek });

test('dersler: yalnızca ders işaretleri, en yenisi üstte, kuralı ve ayrıntı yoluyla yazılır', () => {
  const m = derslerMetni([
    isaret('a', { durum: 'ders', tarih: '2026-01-01 10:00', dosya: 'C:/x/tava.mp4', kural: 'Yere düşen eşya yatsın.' }, 'Tava dik duruyor'),
    isaret('b', { durum: 'ders', tarih: '2026-02-01 10:00', dosya: 'C:/x/kapak.webp' }, 'Kafanın yanı\n kesik @C:/gizli.md'),
    isaret('c', { durum: 'açık' }, 'düzelt bunu'), isaret('d', { tur: 'karar', durum: 'ders' }, 'karar'), isaret('e', { durum: 'ders' }, 'hafızadan', { kokTur: 'hafiza' }),
  ]);
  assert.ok(m.indexOf('Kafanın yanı kesik') < m.indexOf('Tava dik')); assert.match(m, /\(video\) Yere düşen eşya yatsın\. Kullanıcının sözü: "Tava dik duruyor"\n {2}Ayrıntı: C:\/N\/İşaretler\/a\.md/);
  assert.match(m, /\(resim\) "Kafanın yanı kesik @ C:\/gizli\.md" \(kuralı yazılmamış\)/); // "@yol" başka dosyayı Claude'a ekletmesin
  assert.match(m, /`kural:` satırı ekle/); assert.doesNotMatch(m, /düzelt bunu|karar\b.*durum|hafızadan/);
  assert.doesNotMatch(derslerMetni([isaret('a', { durum: 'ders', kural: 'K.' })]), /satırı ekle/);
  assert.match(derslerMetni([]), /Henüz ders yok/);
  const cok = derslerMetni(Array.from({ length: 75 }, (_, i) => isaret(`n${i}`, { durum: 'ders', kural: 'uzun '.repeat(200) }))); assert.match(cok, /eski 15 ders daha/); assert.ok(cok.length < 40000, String(cok.length));
});

test('dersler: dosya yalnızca değişince yazılır', async (t) => {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), 'ders-')); t.after(() => fs.rmSync(k, { recursive: true, force: true }));
  const dosyalar = new Map(), d = new Dersler({ cozucu: { dosyalar } }, path.join(k, 'Veri/dersler.md'));
  assert.equal(await d.tazele(), true); assert.equal(await d.tazele(), false);
  dosyalar.set('a', isaret('a', { durum: 'ders' }, 'Bunu yapma')); assert.deepEqual(await Promise.all([d.tazele(), d.tazele()]), [true, false]);
  assert.match(fs.readFileSync(path.join(k, 'Veri/dersler.md'), 'utf8'), /Bunu yapma/);
});

test('geçmiş: hangi notu kimin yazdığı; ad değişince peşinden gider, geri alma sayılmaz', (t) => {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), 'kim-')); t.after(() => fs.rmSync(k, { recursive: true, force: true }));
  const g = new Gecmis(k), y = (ad) => `C:\\N\\${ad}.md`, kim = (ad) => (g.kimler()[`c:/n/${ad}.md`] ?? []).sort();
  g.kaydet({ yol: y('a'), metin: 'ilk', kim: 'ilk', islem: 'ilk' }); assert.deepEqual(kim('a'), []);
  g.kaydet({ yol: y('a'), metin: 'claude', kim: 'dis' }); assert.deepEqual(kim('a'), ['dis']);
  g.kaydet({ yol: y('a'), metin: 'geri', kim: 'sen', not: 'geri alındı' }); assert.deepEqual(kim('a'), ['dis']);
  g.kaydet({ yol: y('a'), metin: 'ben', kim: 'sen' }); assert.deepEqual(kim('a'), ['dis', 'sen']);
  g.kaydet({ yol: y('b'), eski: y('a'), metin: 'ben', kim: 'sen', islem: 'tasindi' }); assert.deepEqual([kim('a'), kim('b')], [[], ['dis', 'sen']]);
  g.kaydet({ yol: y('c'), metin: 'yeni', kim: 'sen' }); assert.deepEqual(new Gecmis(k).kimler(), g.kimler());
});
