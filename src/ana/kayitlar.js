// İşaret, karar ve hafıza kayıtları. Hepsi sıradan .md dosyasıdır; Claude da aynı dosyaları okuyup yazar.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { anahtar, guvenliAd, onBilgiAyir, onBilgiGuncelle, onBilgiYaz, sadelestir, yerelTarih, adBul } from '../ortak/metin.js';

export const ISARET_KLASORU = 'İşaretler';
export const KARAR_KLASORU = 'Kararlar';
export const GELEN_KLASORU = 'Gelen';

const kisalt = (s, n) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, ''); };

export class Kayitlar {
  constructor(depo, notlar) { this.depo = depo; this.notlar = notlar; }

  // ---- işaretler ----

  /** ders: burası düzeltilmesin, ama hiçbir projede tekrarlanmasın (bkz. dersler.js). */
  async isaretEkle({ dosya, yer, metin, goruntu, ders }) {
    if (!metin?.trim()) throw new Error(ders ? 'Neyin tekrarlanmayacağını yaz.' : 'İşarete ne istediğini yaz.');
    const { gun, saat } = yerelTarih();
    const dizin = path.join(this.notlar, ISARET_KLASORU);
    await fsp.mkdir(path.join(dizin, 'görüntüler'), { recursive: true });
    const ad = guvenliAd(`${adBul(dosya)} - ${kisalt(metin, 40)}`);
    let govde = `\n${metin.trim()}\n`, goruntuYolu;
    if (goruntu) {
      const m = /^data:image\/(jpeg|png);base64,(.+)$/s.exec(goruntu);
      if (m) {
        const k = await this.depo.ekKoy(path.join(dizin, 'görüntüler'), `${gun} ${ad}.${m[1] === 'png' ? 'png' : 'jpg'}`, Buffer.from(m[2], 'base64'));
        goruntuYolu = path.basename(k.yol);
        govde += `\n![[${goruntuYolu}]]\n`;
      }
    }
    return this.depo.olustur(dizin, ad, onBilgiYaz({
      tur: 'işaret', durum: ders ? 'ders' : 'açık', dosya: dosya.replace(/\\/g, '/'), yer, goruntu: goruntuYolu, tarih: `${gun} ${saat}`,
    }, govde));
  }

  /** ek: "olmadı" derken yazdığın açıklama; notun sonuna eklenir ki Claude neyin eksik kaldığını görsün. */
  async isaretDurum(yol, durum, ek) {
    const c = await this.depo.oku(yol);
    let metin = onBilgiGuncelle(c.metin, { durum });
    if (ek?.trim()) metin = metin.replace(/\s*$/, '') + `\n\n## Olmadı (${yerelTarih().gun})\n\n${ek.trim()}\n`;
    return this.depo.yaz(yol, metin, { temelHash: c.hash, birlestir: false });
  }

  // ---- Claude'a bırakılan ham notlar ----

  /** ekler: [{ ad, veri }] kopyalanır, [{ ad, yol }] yerinde bırakılıp yoluyla gösterilir (büyük video ve modeller). */
  async gelenEkle({ metin = '', ekler = [] }) {
    if (!metin.trim() && !ekler.length) throw new Error('Bırakacak bir şey yaz ya da görüntü yapıştır.');
    const { gun, saat } = yerelTarih(), dizin = path.join(this.notlar, GELEN_KLASORU);
    await fsp.mkdir(path.join(dizin, 'görüntüler'), { recursive: true });
    const ad = guvenliAd(`${gun} ${saat.replace(':', '.')} ${kisalt(metin, 36) || 'görüntü'}`);
    let govde = metin.trim() ? `\n${metin.trim()}\n` : '\n';
    for (const e of ekler) {
      if (e.yol) { govde += `\n![[${e.yol.replace(/\\/g, '/')}]]\n`; continue; }
      const k = await this.depo.ekKoy(path.join(dizin, 'görüntüler'), `${ad}${path.extname(e.ad) || '.png'}`, Buffer.from(e.veri));
      govde += `\n![[${path.basename(k.yol)}]]\n`;
    }
    return this.depo.olustur(dizin, ad, onBilgiYaz({ tur: 'gelen', durum: 'bekliyor', tarih: `${gun} ${saat}` }, govde));
  }

  // ---- kararlar ----

  async kararEkle({ karar, neden, durum = 'kabul', konu, yerine }) {
    if (!karar?.trim()) throw new Error('Kararı yaz.');
    const { gun, saat } = yerelTarih();
    const dizin = path.join(this.notlar, KARAR_KLASORU);
    await fsp.mkdir(dizin, { recursive: true });
    let govde = `\n${karar.trim()}\n`;
    if (neden?.trim()) govde += `\n**Neden:** ${neden.trim()}\n`;
    if (yerine) govde += `\nÖnceki karar: [[${this.depo.cozucu.kisaAd(yerine, null)}]]\n`;
    const k = await this.depo.olustur(dizin, `${gun} ${kisalt(karar, 60)}`, onBilgiYaz({ tur: 'karar', durum, konu: konu?.trim() || undefined, tarih: `${gun} ${saat}` }, govde));
    if (yerine) await this.kararDurum(yerine, 'geçersiz');
    return k;
  }

  async kararDurum(yol, durum) {
    const c = await this.depo.oku(yol);
    return this.depo.yaz(yol, onBilgiGuncelle(c.metin, { durum }), { temelHash: c.hash, birlestir: false });
  }
}

// ---- hafıza ----

/** Claude proje klasörlerini "C--Users-..." diye adlandırır; gerçek yol oturum kayıtlarının içinde yazar. */
async function gercekYol(projeDizini) {
  let dosyalar;
  try { dosyalar = (await fsp.readdir(projeDizini)).filter((d) => d.endsWith('.jsonl')); } catch { return null; }
  for (const d of dosyalar.slice(0, 5)) {
    let f;
    try {
      f = await fsp.open(path.join(projeDizini, d));
      const { buffer, bytesRead } = await f.read(Buffer.alloc(131072), 0, 131072, 0);
      const m = /"cwd":("(?:[^"\\]|\\.)*")/.exec(buffer.toString('utf8', 0, bytesRead));
      if (m) return JSON.parse(m[1]);
    } catch { /* okunamayan oturum kaydı: sıradakine bak */ } finally { await f?.close(); }
  }
  return null;
}

export async function hafizaProjeleri(dizin) {
  let girdiler;
  try { girdiler = await fsp.readdir(dizin, { withFileTypes: true }); } catch { return []; }
  const sonuc = [];
  await Promise.all(girdiler.filter((g) => g.isDirectory()).map(async (g) => {
    const hafiza = path.join(dizin, g.name, 'memory');
    let notlar;
    try { notlar = (await fsp.readdir(hafiza)).filter((d) => d.endsWith('.md')); } catch { return; }
    if (!notlar.length) return;
    const yol = await gercekYol(path.join(dizin, g.name));
    sonuc.push({ yol: hafiza, proje: yol, ad: yol ? path.basename(yol) : g.name.split('-').filter(Boolean).pop() });
  }));
  return sonuc.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}

const DIZIN = 'MEMORY.md';
const satirDosyasi = (satir) => /\]\(([^)]+\.md)\)/.exec(satir)?.[1] ?? null;

export class Hafiza {
  constructor(depo) { this.depo = depo; }

  #dizinYolu(yol) { return path.join(path.dirname(yol), DIZIN); }

  async #dizinDegistir(yol, degistir) {
    const dizin = this.#dizinYolu(yol);
    if (!fs.existsSync(dizin)) return;
    const c = await this.depo.oku(dizin), ad = path.basename(yol);
    const satirlar = c.metin.split('\n');
    const i = satirlar.findIndex((s) => { const d = satirDosyasi(s); return d && anahtar(d) === anahtar(ad); });
    const yeni = degistir(satirlar, i);
    if (yeni) await this.depo.yaz(dizin, yeni.join('\n'), { temelHash: c.hash, birlestir: false });
  }

  /** MEMORY.md içindeki satır: Claude'un her oturumun başında gördüğü tek cümle. */
  async satir(yol) {
    let bulunan = '';
    await this.#dizinDegistir(yol, (s, i) => { bulunan = i < 0 ? '' : s[i]; return null; });
    const m = /\]\([^)]+\)\s*(?:[—–-]+|:)?\s*(.*)$/.exec(bulunan);
    return m ? m[1] : '';
  }

  async satirYaz(yol, metin) {
    const tek = metin.replace(/\s+/g, ' ').trim();
    await this.#dizinDegistir(yol, (s, i) => {
      if (i < 0) return [...s.join('\n').replace(/\s*$/, '').split('\n'), `- [${adBul(yol)}](${path.basename(yol)}) — ${tek}`, ''];
      const kopya = [...s];
      kopya[i] = s[i].replace(/(\]\([^)]+\)).*$/, (_, bas) => `${bas} — ${tek}`);
      return kopya;
    });
  }

  /** İngilizce notu düzenlemeden Türkçe düzeltme bırakmak için: hem nota hem her oturumda görülen satıra işlenir. */
  async duzeltme(yol, metin) {
    if (!metin?.trim()) throw new Error('Neyin yanlış olduğunu yaz.');
    const c = await this.depo.oku(yol), { gun } = yerelTarih();
    const { ham, govde } = onBilgiAyir(c.metin);
    const satirlar = metin.trim().split('\n').map((s) => `> ${s}`.trimEnd()).join('\n');
    await this.depo.yaz(yol, `${ham}\n> **USER CORRECTION (${gun})** — this overrides the text below; rewrite the note to match:\n${satirlar}\n\n${govde.replace(/^\s+/, '')}`, { temelHash: c.hash, birlestir: false, not: 'düzeltme yazıldı' });
    const eski = await this.satir(yol);
    if (!sadelestir(eski).includes('user correction')) await this.satirYaz(yol, `${eski} (USER CORRECTION inside, ${gun})`.trim());
  }

  /** Silinen not geri gelince listedeki satırı da geri konur, yoksa Claude notun varlığını bilmez. */
  async satiriGeriKoy(yol) {
    const ad = path.basename(yol);
    if (ad === DIZIN || (await this.satir(yol))) return;
    const bul = (metin) => metin?.split('\n').find((s) => { const d = satirDosyasi(s); return d && anahtar(d) === anahtar(ad); });
    for (const k of this.depo.gecmis.liste({ yol: this.#dizinYolu(yol) })) {
      const satir = bul(this.depo.gecmis.icerik(k.once));
      if (satir) return this.#dizinDegistir(yol, (s, i) => (i < 0 ? [...s.join('\n').replace(/\s*$/, '').split('\n'), satir, ''] : null));
    }
  }

  async sil(yol) {
    await this.#dizinDegistir(yol, (s, i) => (i < 0 ? null : s.filter((_, j) => j !== i)));
    return this.depo.sil(yol);
  }
}
