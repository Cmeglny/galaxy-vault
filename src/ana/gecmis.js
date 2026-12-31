// Değişiklik geçmişi: her sürümün içeriği özetiyle (sha1) saklanır, olaylar satır satır eklenir.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { anahtar } from '../ortak/metin.js';

const BIRLESTIRME_SURESI = 10 * 60 * 1000;

export const ozetle = (metin) => crypto.createHash('sha1').update(metin, 'utf8').digest('hex');

export class Gecmis {
  constructor(dizin, { simdi = Date.now } = {}) {
    this.dizin = dizin;
    this.simdi = simdi;
    this.kayitlar = new Map(); // id -> kayıt, eklenme sırasıyla
    this.sonlar = new Map(); // anahtar(yol) -> { hash, id }
    this.bilinenKokler = new Set();
    this.sayac = 0;
    fs.mkdirSync(path.join(dizin, 'nesneler'), { recursive: true });
    this.dosya = path.join(dizin, 'kayit.jsonl');
    this.#yukle();
  }

  #yukle() {
    let ham = '';
    try { ham = fs.readFileSync(this.dosya, 'utf8'); } catch (h) { if (h.code !== 'ENOENT') throw h; }
    for (const satir of ham.split('\n')) {
      if (!satir) continue;
      let k;
      try { k = JSON.parse(satir); } catch { continue; } // elektrik kesintisinde yarım kalan satır
      if (k.kok) this.bilinenKokler.add(anahtar(k.kok));
      else this.#isle(k);
    }
    if (ham && !ham.endsWith('\n')) fs.appendFileSync(this.dosya, '\n');
  }

  #isle(k) {
    this.kayitlar.set(k.id, k);
    const n = Number(String(k.id).split('-')[1]);
    if (n > this.sayac) this.sayac = n;
    if (k.islem === 'tasindi') this.sonlar.delete(anahtar(k.eski));
    this.sonlar.set(anahtar(k.yol), { hash: k.sonra, id: k.id });
  }

  #ekle(nesne) { fs.appendFileSync(this.dosya, JSON.stringify(nesne) + '\n'); }

  #nesneYolu(hash) { return path.join(this.dizin, 'nesneler', hash.slice(0, 2), hash.slice(2) + '.gz'); }

  sakla(metin) {
    const hash = ozetle(metin), yol = this.#nesneYolu(hash);
    if (!fs.existsSync(yol)) {
      fs.mkdirSync(path.dirname(yol), { recursive: true });
      const gecici = yol + '.yeni';
      fs.writeFileSync(gecici, zlib.gzipSync(Buffer.from(metin, 'utf8')));
      fs.renameSync(gecici, yol);
    }
    return hash;
  }

  icerik(hash) {
    if (!hash) return null;
    try { return zlib.gunzipSync(fs.readFileSync(this.#nesneYolu(hash))).toString('utf8'); } catch { return null; }
  }

  sonHash(yol) { return this.sonlar.get(anahtar(yol))?.hash ?? null; }
  biliniyor(yol) { return this.sonlar.has(anahtar(yol)); }

  kokBiliniyor(kok) { return this.bilinenKokler.has(anahtar(kok)); }
  kokEkle(kok) {
    if (this.kokBiliniyor(kok)) return;
    this.bilinenKokler.add(anahtar(kok));
    this.#ekle({ kok });
  }

  /**
   * metin === null ise dosya silinmiştir. Senin art arda yaptığın küçük kayıtlar tek değişiklik sayılır,
   * yoksa her duraklamada yeni bir satır oluşurdu.
   */
  kaydet({ yol, metin, kim, islem, eski, not, birlestir = false, zaman }) {
    const t = zaman ?? this.simdi();
    const sonra = metin === null ? null : this.sakla(metin);
    const son = this.sonlar.get(anahtar(eski ?? yol));
    const once = son?.hash ?? null;
    if (islem !== 'tasindi' && son && once === sonra) return null;
    const onceki = son && this.kayitlar.get(son.id);
    let k;
    if (birlestir && onceki && onceki.kim === kim && ['degisti', 'olustu'].includes(onceki.islem) && !onceki.not && !not && sonra && t - (onceki.t2 ?? onceki.t) < BIRLESTIRME_SURESI) {
      k = { ...onceki, sonra, t2: t };
    } else {
      k = { id: `d-${this.sayac + 1}`, t, yol, kim, islem: islem ?? (sonra === null ? 'silindi' : once === null ? 'olustu' : 'degisti'), once, sonra, ...(eski && { eski }), ...(not && { not }) };
    }
    this.#ekle(k);
    this.#isle(k);
    return k;
  }

  al(id) { return this.kayitlar.get(id) ?? null; }

  /** En yeniden eskiye. "ilk" kayıtlar yalnızca tek dosyanın geçmişinde görünür. */
  liste({ kim, yol, sinir = 300 } = {}) {
    if (yol) return this.#dosyaninki(yol).filter((k) => !kim || k.kim === kim).slice(0, sinir);
    return [...this.kayitlar.values()].filter((k) => k.islem !== 'ilk' && (!kim || k.kim === kim))
      .sort((a, b) => (b.t2 ?? b.t) - (a.t2 ?? a.t)).slice(0, sinir);
  }

  /** Hangi dosyaya kimin yazı yazdığı: { anahtar(yol): ['sen', 'dis'] }. Taşıma, geri alma ve programın kendi düzeltmeleri sayılmaz. */
  kimler() {
    const m = new Map();
    for (const k of this.kayitlar.values()) {
      const a = anahtar(k.yol);
      if (k.islem === 'tasindi') { const e = anahtar(k.eski), s = m.get(e); if (s) { m.delete(e); m.set(a, new Set([...(m.get(a) ?? []), ...s])); } continue; }
      if (k.not || !['olustu', 'degisti'].includes(k.islem)) continue;
      if (!m.has(a)) m.set(a, new Set()); m.get(a).add(k.kim);
    }
    return Object.fromEntries([...m].map(([a, s]) => [a, [...s]]));
  }

  /** Dosyanın adı değişmişse eski adındaki geçmişi de izler. */
  #dosyaninki(yol) {
    const hepsi = [...this.kayitlar.values()].reverse();
    const sonuc = [];
    let a = anahtar(yol);
    for (const k of hepsi) {
      if (anahtar(k.yol) !== a) continue;
      sonuc.push(k);
      if (k.islem === 'tasindi') a = anahtar(k.eski);
    }
    return sonuc;
  }

  /** Kökün altında en son var olduğu bilinen dosyalar (kapalıyken silinenleri bulmak için). */
  varOlanlar(kok) {
    const on = anahtar(kok).replace(/\/$/, '') + '/';
    return [...this.sonlar.entries()].filter(([a, s]) => s.hash && a.startsWith(on)).map(([, s]) => this.kayitlar.get(s.id).yol);
  }
}
