// Klasörleri okur, izler ve yazar. Dosyalar her zaman diskteki düz .md dosyalarıdır; burada yalnızca özetleri tutulur.
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { diffIndices } from 'node-diff3';
import { Cozucu } from '../ortak/cozucu.js';
import { birlestir } from '../ortak/birlestir.js';
import { adDizini, adGecisleri, konuBaglari, konuKokleri } from '../ortak/otobag.js';
import { ozetle } from './gecmis.js';
import {
  anahtar, adBul, baglantilariBul, baglantilariDegistir, basliklariBul, dosyaTuru, etiketleriBul,
  guvenliAd, koduOrt, onBilgiAyir, onBilgiGuncelle, sadelestir, uzanti,
} from '../ortak/metin.js';

export { birlestir };

const EN_BUYUK_NOT = 2 * 1024 * 1024;
const DOSYA_SINIRI = 20000;
const ATLANAN = new Set(['node_modules', '__pycache__', '$recycle.bin', 'system volume information']);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

export function tamponuCoz(tampon) {
  if (tampon[0] === 0xff && tampon[1] === 0xfe) {
    return { metin: tampon.subarray(2).toString('utf16le').replace(/\r\n?/g, '\n'), saltOkunur: 'Bu dosya UTF-16 ile kaydedilmiş, bu yüzden yalnızca okunabiliyor.' };
  }
  const bom = tampon[0] === 0xef && tampon[1] === 0xbb && tampon[2] === 0xbf;
  const veri = bom ? tampon.subarray(3) : tampon;
  let ham, saltOkunur = null;
  try { ham = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(veri); } catch {
    ham = new TextDecoder('windows-1254').decode(veri);
    saltOkunur = 'Bu dosya eski Windows harf kodlamasıyla kaydedilmiş, bu yüzden yalnızca okunabiliyor.';
  }
  const crlf = (ham.match(/\r\n/g) || []).length, lf = (ham.match(/\n/g) || []).length - crlf;
  return { metin: ham.replace(/\r\n?/g, '\n'), bom, satirSonu: crlf > lf ? '\r\n' : '\n', saltOkunur };
}

export const ciftAnahtari = (a, b) => [anahtar(a), anahtar(b)].sort().join('|');

export class Depo extends EventEmitter {
  constructor(gecmis, { copeAt = (y) => fsp.rm(y, { recursive: true }) } = {}) {
    super();
    this.gecmis = gecmis;
    this.copeAt = copeAt;
    this.cozucu = new Cozucu();
    this.kokler = [];
    this.metinler = new Map(); // anahtar -> { metin, hash, bom, satirSonu, saltOkunur, sade }
    this.klasorler = new Map(); // anahtar -> yol
    this.kilitler = new Map();
    this.zamanlayicilar = new Map();
    this.izleyiciler = new Map();
    this.yayin = { degisen: new Map(), silinen: new Map(), klasor: false };
  }

  // ---- kökler ----

  /** kok: { yol, ad, tur: 'kasa' | 'bagli' | 'hafiza' } */
  async kokAc(kok) {
    const yol = path.resolve(kok.yol);
    if (this.kokler.some((k) => anahtar(k.yol) === anahtar(yol))) return;
    const kayit = { ...kok, yol, sayi: 0, dolu: false };
    this.kokler.push(kayit);
    const ilkKez = !this.gecmis.kokBiliniyor(yol);
    this.#izle(kayit);
    await this.#tara(kayit, yol, ilkKez);
    if (ilkKez) this.gecmis.kokEkle(yol);
    else {
      for (const eski of this.gecmis.varOlanlar(yol)) {
        if (!this.cozucu.al(eski) && !fs.existsSync(eski)) this.gecmis.kaydet({ yol: eski, metin: null, kim: 'dis' });
      }
    }
  }

  kokKapat(yol) {
    const a = anahtar(path.resolve(yol));
    this.kokler = this.kokler.filter((k) => anahtar(k.yol) !== a);
    this.izleyiciler.get(a)?.close();
    this.izleyiciler.delete(a);
    for (const [k, d] of [...this.cozucu.dosyalar]) if (k.startsWith(a + '/')) this.#cikar(d.yol);
    for (const k of [...this.klasorler.keys()]) if (k.startsWith(a + '/')) this.klasorler.delete(k);
    this.#yayinla({ klasor: true });
  }

  kapat() {
    for (const i of this.izleyiciler.values()) i.close();
    for (const z of this.zamanlayicilar.values()) clearTimeout(z);
    clearTimeout(this.yayinZamani);
  }

  kokBul(yol) {
    const a = anahtar(path.resolve(yol));
    return this.kokler.filter((k) => a === anahtar(k.yol) || a.startsWith(anahtar(k.yol) + '/')).sort((x, y) => y.yol.length - x.yol.length)[0] ?? null;
  }

  #bag(kok, yol) { return path.relative(kok.yol, yol).replace(/\\/g, '/').normalize('NFC'); }

  #atlanir(kok, yol) {
    return this.#bag(kok, yol).split('/').some((p) => p.startsWith('.') || p.startsWith('~$') || ATLANAN.has(p.toLowerCase()));
  }

  #izinli(yol) {
    const tam = path.resolve(yol), kok = this.kokBul(tam);
    if (!kok) throw new Error('Bu dosya Galaxy Vault\'a ekli bir klasörde değil.');
    return { tam, kok };
  }

  #izle(kok) {
    const a = anahtar(kok.yol);
    try {
      const i = fs.watch(kok.yol, { recursive: true }, (_olay, ad) => {
        if (!ad) return this.#planla(kok.yol);
        this.#planla(path.join(kok.yol, ad.toString()));
      });
      i.on('error', () => { i.close(); this.izleyiciler.delete(a); });
      this.izleyiciler.set(a, i);
    } catch { /* izlenemeyen klasör (ağ sürücüsü gibi): yenile() yine de değişiklikleri bulur */ }
  }

  #planla(yol, ms = 120) {
    const a = anahtar(yol);
    clearTimeout(this.zamanlayicilar.get(a));
    this.zamanlayicilar.set(a, setTimeout(() => {
      this.zamanlayicilar.delete(a);
      this.isle(yol).catch((h) => this.emit('hata', h));
    }, ms));
  }

  /** Pencereye dönüldüğünde kaçan değişiklik kaldıysa yakalar. */
  async yenile() {
    for (const kok of [...this.kokler]) {
      if (!fs.existsSync(kok.yol)) continue;
      if (!this.izleyiciler.has(anahtar(kok.yol))) this.#izle(kok);
      await this.#tara(kok, kok.yol, false);
      for (const d of [...this.cozucu.dosyalar.values()]) if (d.kok === kok.yol && !fs.existsSync(d.yol)) await this.isle(d.yol);
    }
  }

  async #tara(kok, dizin, ilkKez) {
    let girdiler;
    try { girdiler = await fsp.readdir(dizin, { withFileTypes: true }); } catch { return; }
    const dosyalar = [];
    for (const g of girdiler) {
      const yol = path.join(dizin, g.name);
      if (this.#atlanir(kok, yol)) continue;
      if (g.isDirectory()) {
        if (!this.klasorler.has(anahtar(yol))) { this.klasorler.set(anahtar(yol), yol); this.#yayinla({ klasor: true }); }
        await this.#tara(kok, yol, ilkKez);
      } else if (g.isFile() && dosyaTuru(yol)) dosyalar.push(yol);
    }
    for (let i = 0; i < dosyalar.length; i += 24) {
      await Promise.all(dosyalar.slice(i, i + 24).map(async (yol) => {
        try { await this.#dosyaIsle(kok, yol, await fsp.stat(yol), ilkKez); } catch (h) { if (h.code !== 'ENOENT') this.emit('hata', h); }
      }));
    }
  }

  async isle(yol) {
    const kok = this.kokBul(yol);
    if (!kok || (anahtar(yol) !== anahtar(kok.yol) && this.#atlanir(kok, yol))) return;
    let st;
    try { st = await fsp.stat(yol); } catch {
      // Bazı programlar kaydederken dosyayı silip yeniden yaratır; hemen silindi deme.
      await bekle(250);
      try { st = await fsp.stat(yol); } catch { return this.#yokOldu(yol); }
    }
    if (st.isDirectory()) {
      if (anahtar(yol) !== anahtar(kok.yol) && !this.klasorler.has(anahtar(yol))) { this.klasorler.set(anahtar(yol), yol); this.#yayinla({ klasor: true }); }
      return this.#tara(kok, yol, false);
    }
    if (dosyaTuru(yol)) await this.#dosyaIsle(kok, yol, st, false);
  }

  #yokOldu(yol) {
    const a = anahtar(yol);
    for (const k of [...this.klasorler.keys()]) if (k === a || k.startsWith(a + '/')) { this.klasorler.delete(k); this.#yayinla({ klasor: true }); }
    for (const [k, d] of [...this.cozucu.dosyalar]) {
      if (k !== a && !k.startsWith(a + '/')) continue;
      this.#cikar(d.yol);
      if (d.tur === 'not' && this.gecmis.sonHash(d.yol)) this.#gecmise({ yol: d.yol, metin: null, kim: 'dis' });
    }
  }

  #gecmise(k) {
    const kayit = this.gecmis.kaydet(k);
    if (kayit) this.emit('gecmis', kayit);
    return kayit;
  }

  async #dosyaIsle(kok, yol, st, ilkKez) {
    return this.#kilitle(yol, async () => {
      const a = anahtar(yol), eski = this.cozucu.dosyalar.get(a), tur = dosyaTuru(yol);
      if (eski && eski.degisti === st.mtimeMs && eski.boyut === st.size) return;
      if (!eski && kok.sayi >= DOSYA_SINIRI) { kok.dolu = true; return; }
      const temel = { yol, st, kok, tur };
      if (tur !== 'not') return this.#koy(temel);
      if (st.size > EN_BUYUK_NOT) return this.#koy({ ...temel, buyuk: true });
      const c = tamponuCoz(await fsp.readFile(yol));
      const hash = ozetle(c.metin);
      if (!c.saltOkunur && this.gecmis.sonHash(yol) !== hash) {
        const ilk = ilkKez || (!this.gecmis.biliniyor(yol) && !this.gecmis.kokBiliniyor(kok.yol));
        this.#gecmise({ yol, metin: c.metin, kim: ilk ? 'ilk' : 'dis', ...(ilk && { islem: 'ilk' }), zaman: Math.min(st.mtimeMs, Date.now()), birlestir: false });
      }
      this.#koy({ ...temel, icerik: { ...c, hash } });
    });
  }

  #koy({ yol, st, kok, tur, icerik, buyuk }) {
    const a = anahtar(yol), bag = this.#bag(kok, yol);
    if (!this.cozucu.dosyalar.has(a)) kok.sayi++;
    const d = { yol, kok: kok.yol, kokTur: kok.tur, bag, ad: adBul(yol).normalize('NFC'), tur, boyut: st.size, degisti: st.mtimeMs };
    if (buyuk) d.buyuk = true;
    if (icerik) {
      const { veri, govde } = onBilgiAyir(icerik.metin), soz = sadelestir(String(veri.tur ?? '')) === 'isaret' ? govde.split(/^## /m)[0] : govde; // işarette ilk başlıktan sonrası yanıtlardır, kullanıcının sözü değil
      Object.assign(d, {
        hash: icerik.hash, veri, etiketler: etiketleriBul(govde, veri), basliklar: basliklariBul(icerik.metin).map((b) => b.metin),
        baglantilar: baglantilariBul(icerik.metin).filter((b) => b.hedef).map((b) => ({ hedef: b.hedef, gomulu: b.gomulu })),
        giris: koduOrt(soz).replace(/!?\[\[[^\]]*\]\]/g, ' ').replace(/^#{1,6} .*$/gm, ' ').replace(/[*_>#`]/g, '').replace(/\s+/g, ' ').trim().slice(0, veri.tur ? 700 : 180),
      });
      this.metinler.set(a, icerik);
    }
    this.cozucu.koy(d);
    this.#yayinla({ degisen: d });
    return d;
  }

  #cikar(yol) {
    const d = this.cozucu.sil(yol);
    this.metinler.delete(anahtar(yol));
    if (!d) return;
    const kok = this.kokler.find((k) => k.yol === d.kok);
    if (kok) kok.sayi--;
    this.#yayinla({ silinen: d.yol });
  }

  #yayinla({ degisen, silinen, klasor }) {
    if (degisen) { this.yayin.degisen.set(degisen.yol, degisen); this.yayin.silinen.delete(degisen.yol); }
    if (silinen) { this.yayin.silinen.set(silinen, silinen); this.yayin.degisen.delete(silinen); }
    if (klasor) this.yayin.klasor = true;
    this.yayinZamani ??= setTimeout(() => {
      const y = this.yayin;
      this.yayin = { degisen: new Map(), silinen: new Map(), klasor: false };
      this.yayinZamani = undefined;
      this.emit('degisti', { degisen: [...y.degisen.values()], silinen: [...y.silinen.values()], ...(y.klasor && { klasorler: this.klasorListesi() }) });
    }, 40);
  }

  klasorListesi() {
    return [...this.klasorler.values()].map((yol) => { const k = this.kokBul(yol); return { yol, kok: k?.yol, bag: k ? this.#bag(k, yol) : '' }; }).filter((k) => k.kok);
  }

  ozet() { return { kokler: this.kokler, dosyalar: [...this.cozucu.dosyalar.values()], klasorler: this.klasorListesi() }; }

  async #kilitle(yol, is) {
    const a = anahtar(yol), onceki = this.kilitler.get(a) ?? Promise.resolve();
    const simdi = onceki.catch(() => {}).then(is);
    this.kilitler.set(a, simdi);
    try { return await simdi; } finally { if (this.kilitler.get(a) === simdi) this.kilitler.delete(a); }
  }

  // ---- okuma ve yazma ----

  async oku(yol) {
    const { tam } = this.#izinli(yol);
    const st = await fsp.stat(tam);
    if (st.size > EN_BUYUK_NOT) return { metin: '', hash: null, saltOkunur: 'Bu dosya 2 MB\'tan büyük, Galaxy Vault içinde açılmıyor.' };
    const c = tamponuCoz(await fsp.readFile(tam));
    return { metin: c.metin, hash: ozetle(c.metin), saltOkunur: c.saltOkunur ?? null };
  }

  /**
   * temelHash: düzenlemeye başladığın sürüm. O arada dosyayı başkası değiştirdiyse iki tarafın emeği birleştirilir;
   * aynı satırlar çakışıyorsa hiçbir şey yazılmaz ve karar sana bırakılır.
   */
  async yaz(yol, metin, { temelHash = null, kim = 'sen', not, birlestir: grupla = true } = {}) {
    const { tam, kok } = this.#izinli(yol);
    return this.#kilitle(tam, async () => {
      let disk = null;
      try { disk = tamponuCoz(await fsp.readFile(tam)); } catch (h) { if (h.code !== 'ENOENT') throw h; }
      if (disk?.saltOkunur) throw new Error(disk.saltOkunur);
      const diskHash = disk ? ozetle(disk.metin) : null;
      let sonuc = { durum: 'yazildi' };
      if (disk && temelHash && diskHash !== temelHash) {
        if (this.gecmis.sonHash(tam) !== diskHash) this.#gecmise({ yol: tam, metin: disk.metin, kim: 'dis' });
        if (ozetle(metin) === diskHash) return { durum: 'yazildi', hash: diskHash, metin };
        const ortak = this.gecmis.icerik(temelHash);
        const b = ortak === null ? null : birlestir(metin, ortak, disk.metin);
        if (b === null) return { durum: 'cakisma', hash: diskHash, metin: disk.metin };
        metin = b;
        sonuc = { durum: 'birlesti' };
      }
      const hash = ozetle(metin);
      if (hash !== diskHash) {
        this.gecmis.sakla(metin); // önce geçmişe: yazma yarıda kesilse bile içerik kaybolmaz
        await fsp.mkdir(path.dirname(tam), { recursive: true });
        const ham = (disk?.satirSonu === '\r\n' ? metin.replace(/\n/g, '\r\n') : metin);
        await this.#inatlaYaz(tam, (disk?.bom ? '\ufeff' : '') + ham);
        this.#gecmise({ yol: tam, metin, kim, not, birlestir: grupla });
      }
      const st = await fsp.stat(tam);
      // Yazdıktan hemen sonra başkası da yazdıysa bu saat onundur: kendi yazımız sayılırsa değişikliği hiç görülmez. Saat bilinmiyor denir, dosya yeniden okunur.
      const son = await fsp.readFile(tam).then((v) => ozetle(tamponuCoz(v).metin), () => hash);
      if (son !== hash) { st.mtimeMs = 0; setTimeout(() => { fsp.stat(tam).then((yeni) => this.#dosyaIsle(kok, tam, yeni)).catch(() => {}); }, 30); }
      this.#koy({ yol: tam, st, kok, tur: 'not', icerik: { metin, hash, bom: disk?.bom, satirSonu: disk?.satirSonu ?? '\n', saltOkunur: null } });
      return { ...sonuc, hash, metin };
    });
  }

  async #inatlaYaz(yol, veri) {
    for (let deneme = 0; ; deneme++) {
      try { return await fsp.writeFile(yol, veri); } catch (h) {
        // OneDrive ya da virüs tarayıcısı dosyayı kısa süre kilitleyebilir.
        if (!['EBUSY', 'EPERM', 'EACCES'].includes(h.code) || deneme >= 5) throw h;
        await bekle(80 * 2 ** deneme);
      }
    }
  }

  bosYol(dizin, ad, uz = '.md') {
    const temiz = guvenliAd(ad);
    for (let i = 1; ; i++) {
      const yol = path.join(dizin, `${temiz}${i > 1 ? ' ' + i : ''}${uz}`);
      if (!fs.existsSync(yol)) return yol;
    }
  }

  async olustur(dizin, ad, metin = '', secenek = {}) {
    const { tam } = this.#izinli(dizin);
    const yol = this.bosYol(tam, ad);
    await this.yaz(yol, metin, { birlestir: false, ...secenek });
    return this.cozucu.al(yol);
  }

  async klasorOlustur(dizin, ad) {
    const { tam } = this.#izinli(dizin);
    const yol = this.bosYol(tam, ad, '');
    await fsp.mkdir(yol, { recursive: true });
    await this.isle(yol);
    return yol;
  }

  async ekKoy(dizin, ad, tampon) {
    const { tam } = this.#izinli(dizin);
    const uz = uzanti(ad);
    if (!dosyaTuru(ad) || dosyaTuru(ad) === 'not') throw new Error(`Bu dosya türü eklenemiyor: ${uz || ad}`);
    await fsp.mkdir(tam, { recursive: true });
    const yol = this.bosYol(tam, ad.slice(0, -uz.length), uz);
    await fsp.writeFile(yol, tampon);
    await this.isle(yol);
    return this.cozucu.al(yol);
  }

  // ---- taşıma, silme ----

  /** Dosyayı ya da klasörü taşır, sonra ona giden bağlantıları yeni yerine göre düzeltir. */
  async tasi(yol, yeniYol, { kim = 'sen' } = {}) {
    const { tam } = this.#izinli(yol), { tam: yeni, kok } = this.#izinli(yeniYol);
    if (tam === yeni) return { sayi: 0, yol: tam };
    const ayni = anahtar(tam) === anahtar(yeni);
    if (!ayni && fs.existsSync(yeni)) throw new Error('Orada bu adda bir dosya zaten var.');
    if (anahtar(yeni).startsWith(anahtar(tam) + '/')) throw new Error('Bir klasör kendi içine taşınamaz.');

    const once = [];
    for (const d of this.cozucu.dosyalar.values()) {
      for (const b of d.baglantilar ?? []) {
        const h = this.cozucu.coz(b.hedef, d.yol);
        if (h && !h.disarida) once.push({ kaynak: d.yol, hedef: b.hedef, varis: h.yol });
      }
    }
    const a = anahtar(tam);
    const tasinan = [...this.cozucu.dosyalar.values()].filter((d) => anahtar(d.yol) === a || anahtar(d.yol).startsWith(a + '/'));
    const yeniYeri = (y) => (anahtar(y) === a || anahtar(y).startsWith(a + '/') ? yeni + y.slice(tam.length) : y);

    await fsp.mkdir(path.dirname(yeni), { recursive: true });
    await fsp.rename(tam, yeni);
    for (const d of tasinan) {
      const icerik = this.metinler.get(anahtar(d.yol)), y = yeniYeri(d.yol);
      this.#cikar(d.yol);
      if (d.tur === 'not' && icerik && !icerik.saltOkunur) this.#gecmise({ yol: y, eski: d.yol, metin: icerik.metin, kim, islem: 'tasindi' });
      this.#koy({ yol: y, st: await fsp.stat(y), kok, tur: d.tur, icerik, buyuk: d.buyuk });
    }
    for (const k of [...this.klasorler.keys()]) if (k === a || k.startsWith(a + '/')) this.klasorler.delete(k);
    if (fs.statSync(yeni).isDirectory()) await this.isle(yeni);
    this.#yayinla({ klasor: true });

    const degisecek = new Map();
    for (const o of once) {
      const kaynak = yeniYeri(o.kaynak), varis = yeniYeri(o.varis);
      const simdi = this.cozucu.coz(o.hedef, kaynak);
      if (simdi && anahtar(simdi.yol) === anahtar(varis)) continue;
      if (!degisecek.has(kaynak)) degisecek.set(kaynak, new Map());
      degisecek.get(kaynak).set(o.hedef, this.cozucu.kisaAd(varis, kaynak));
    }
    let sayi = 0;
    for (const [kaynak, harita] of degisecek) {
      const c = this.metinler.get(anahtar(kaynak));
      if (!c || c.saltOkunur) continue;
      let metin = c.metin;
      for (const [eskiHedef, yeniHedef] of harita) {
        const r = baglantilariDegistir(metin, (h) => h === eskiHedef, yeniHedef);
        metin = r.metin; sayi += r.sayi;
      }
      await this.yaz(kaynak, metin, { temelHash: c.hash, kim, birlestir: false, not: 'bağlantılar yeni ada göre düzeltildi' });
    }
    // İşaretler hangi dosyaya konduğunu mutlak yolla tutar.
    for (const d of [...this.cozucu.dosyalar.values()]) {
      const hedef = d.veri?.dosya;
      if (typeof hedef !== 'string') continue;
      const varis = yeniYeri(path.resolve(hedef));
      if (varis === path.resolve(hedef)) continue;
      const c = this.metinler.get(anahtar(d.yol));
      await this.yaz(d.yol, onBilgiGuncelle(c.metin, { dosya: varis.replace(/\\/g, '/') }), { temelHash: c.hash, kim, birlestir: false, not: 'dosyanın yeni yeri yazıldı' });
    }
    return { sayi, yol: yeni };
  }

  async sil(yol, { kim = 'sen' } = {}) {
    const { tam, kok } = this.#izinli(yol);
    if (anahtar(tam) === anahtar(kok.yol)) throw new Error('Ana klasör buradan silinemez.');
    const a = anahtar(tam);
    const giden = [...this.cozucu.dosyalar.values()].filter((d) => anahtar(d.yol) === a || anahtar(d.yol).startsWith(a + '/'));
    await this.copeAt(tam);
    for (const d of giden) {
      this.#cikar(d.yol);
      if (d.tur === 'not' && this.gecmis.sonHash(d.yol)) this.#gecmise({ yol: d.yol, metin: null, kim });
    }
    for (const k of [...this.klasorler.keys()]) if (k === a || k.startsWith(a + '/')) this.klasorler.delete(k);
    this.#yayinla({ klasor: true });
    return giden.length;
  }

  // ---- geri alma ----

  /** Her satırı en son kimin yazdığı: sürümler eskiden yeniye karşılaştırılır. İlk halinden kalan satırlar null. */
  yazarlar(yol) {
    let satirlar = null, yazar = [], hash = null;
    for (const k of this.gecmis.liste({ yol, sinir: 120 }).reverse()) {
      if (!k.sonra) { satirlar = null; continue; }
      const metin = this.gecmis.icerik(k.sonra);
      if (metin === null) continue;
      const kim = k.kim === 'ilk' ? null : k.kim, yeni = metin.split('\n');
      if (!satirlar) { const once = k.once && k.islem !== 'tasindi' ? this.gecmis.icerik(k.once) : null; satirlar = once === null ? [] : once.split('\n'); yazar = satirlar.map(() => null); if (once === null) { satirlar = yeni; yazar = yeni.map(() => (k.islem === 'tasindi' ? null : kim)); hash = k.sonra; continue; } }
      const y = []; let i = 0;
      for (const f of diffIndices(satirlar, yeni)) {
        while (i < f.buffer1[0]) y.push(yazar[i++]);
        i += f.buffer1[1];
        for (let n = 0; n < f.buffer2[1]; n++) y.push(kim);
      }
      while (i < satirlar.length) y.push(yazar[i++]);
      satirlar = yeni; yazar = y; hash = k.sonra;
    }
    return hash && { hash, yazar };
  }

  /** Tek bir değişikliği geri alır; ondan sonra yapılanlar korunur. */
  async geriAl(id) {
    const k = this.gecmis.al(id);
    if (!k) throw new Error('Bu değişiklik geçmişte bulunamadı.');
    const varMi = fs.existsSync(k.yol);
    if (k.islem === 'tasindi') {
      if (!varMi) throw new Error('Dosya artık bu yerde değil.');
      const r = await this.tasi(k.yol, k.eski);
      return { durum: 'yazildi', yol: r.yol };
    }
    if (k.islem === 'olustu' || k.islem === 'ilk') {
      if (!varMi) throw new Error('Dosya zaten silinmiş.');
      const { hash } = await this.oku(k.yol);
      if (hash !== k.sonra) return { durum: 'cakisma', yol: k.yol };
      await this.sil(k.yol);
      return { durum: 'silindi', yol: k.yol };
    }
    const once = this.gecmis.icerik(k.once);
    if (once === null) throw new Error('Bu değişikliğin önceki hali kayıtlı değil.');
    if (k.islem === 'silindi') {
      if (varMi) return { durum: 'cakisma', yol: k.yol };
      await this.yaz(k.yol, once, { birlestir: false, not: 'silinen not geri getirildi' });
      return { durum: 'yazildi', yol: k.yol };
    }
    if (!varMi) throw new Error('Dosya silinmiş. Önce silmeyi geri al.');
    const simdi = await this.oku(k.yol);
    const metin = simdi.hash === k.sonra ? once : birlestir(simdi.metin, this.gecmis.icerik(k.sonra), once);
    if (metin === null) return { durum: 'cakisma', yol: k.yol };
    await this.yaz(k.yol, metin, { temelHash: simdi.hash, birlestir: false, not: 'bir değişiklik geri alındı' });
    return { durum: 'yazildi', yol: k.yol };
  }

  /** Dosyayı seçilen sürümün içeriğine döndürür (dosya silinmişse yeniden oluşturur). */
  async haleDon(id, hangi) {
    const k = this.gecmis.al(id), metin = k && this.gecmis.icerik(k[hangi]);
    if (metin === null || metin === undefined) throw new Error('Bu sürümün içeriği kayıtlı değil.');
    const temelHash = fs.existsSync(k.yol) ? (await this.oku(k.yol)).hash : null;
    await this.yaz(k.yol, metin, { temelHash, birlestir: false, not: 'eski bir sürüme dönüldü' });
    return { durum: 'yazildi', yol: k.yol };
  }

  // ---- arama ----

  ara(sorgu, { sinir = 60 } = {}) {
    const kelimeler = sadelestir(sorgu).split(/\s+/).filter(Boolean);
    if (!kelimeler.length) return [];
    const etiket = kelimeler.filter((k) => k.startsWith('#') && k.length > 1).map((k) => k.slice(1));
    const duz = kelimeler.filter((k) => !k.startsWith('#'));
    const sonuc = [];
    for (const [a, d] of this.cozucu.dosyalar) {
      const ad = sadelestir(d.ad), c = this.metinler.get(a);
      if (etiket.length && !etiket.every((e) => d.etiketler?.some((t) => sadelestir(t) === e || sadelestir(t).startsWith(e + '/')))) continue;
      const sade = c ? (c.sade ??= sadelestir(c.metin)) : '';
      let puan = 0, uyar = true;
      for (const k of duz) {
        const adda = ad.indexOf(k), govdede = sade.indexOf(k);
        if (adda < 0 && govdede < 0) { uyar = false; break; }
        if (adda === 0) puan += 60; else if (adda > 0) puan += 35;
        if (d.basliklar?.some((b) => sadelestir(b).includes(k))) puan += 12;
        if (govdede >= 0) puan += Math.min(8, sade.split(k).length - 1);
      }
      if (!uyar) continue;
      if (d.kokTur === 'hafiza') puan -= 30; // önce kendi notların
      const ilk = duz.length ? Math.min(...duz.map((k) => sade.indexOf(k)).filter((i) => i >= 0)) : -1;
      sonuc.push({ yol: d.yol, puan, parca: c && Number.isFinite(ilk) && ilk >= 0 ? this.#parca(c.metin.normalize('NFC'), ilk) : '', konum: Number.isFinite(ilk) ? ilk : -1, degisti: d.degisti });
    }
    return sonuc.sort((x, y) => y.puan - x.puan || y.degisti - x.degisti).slice(0, sinir);
  }

  #parca(metin, konum) {
    let bas = Math.max(0, metin.lastIndexOf('\n', konum) + 1);
    if (konum - bas > 60) bas = konum - 50;
    const son = metin.indexOf('\n', konum);
    return (bas > 0 && metin[bas - 1] !== '\n' ? '…' : '') + metin.slice(bas, Math.min(son < 0 ? metin.length : son, bas + 190)).trim();
  }

  /**
   * Kendiliğinden kurulan bağlar: [{ a, b, tur: 'ad' | 'konu', neden }]. Notların metnine dokunulmaz.
   * istenmeyen: kullanıcının "bağlama" dediği çiftler, ciftAnahtari() ile.
   */
  otoBaglar(istenmeyen = new Set()) {
    const tur = (d) => sadelestir(String(d.veri?.tur ?? ''));
    const notlar = [...this.cozucu.dosyalar.values()].filter((d) => d.tur === 'not' && d.hash && d.kokTur !== 'hafiza' && !['isaret', 'gelen'].includes(tur(d)) && !/^(CLAUDE|Buradan başla)$/.test(d.ad));
    const dizin = adDizini(notlar.filter((d) => !tur(d)).map((d) => d.ad)), cift = new Map();
    const ekle = (a, b, t, neden) => { const k = ciftAnahtari(a, b); if (a !== b && !cift.has(k) && !istenmeyen.has(k)) cift.set(k, { a, b, tur: t, neden }); };
    this.kokler_ ??= new Map(); const yeni = new Map();
    for (const d of notlar) {
      const c = this.metinler.get(anahtar(d.yol)); if (!c) continue;
      for (const g of adGecisleri(c.metin, dizin)) { const h = this.cozucu.coz(g.ad, d.yol); if (h && !h.disarida && h.yol !== d.yol) ekle(d.yol, h.yol, 'ad', [c.metin.slice(g.bas, g.son)]); }
      const e = this.kokler_.get(d.yol); yeni.set(d.yol, e?.hash === d.hash && e.ad === d.ad ? e : { hash: d.hash, ad: d.ad, kokler: konuKokleri(tur(d) === 'karar' ? '' : d.ad, c.metin, d.etiketler) });
    }
    this.kokler_ = yeni;
    if (yeni.size <= 3000) for (const b of konuBaglari([...yeni].map(([id, e]) => ({ id, kokler: e.kokler })))) ekle(b.a, b.b, 'konu', b.neden);
    return [...cift.values()];
  }

  /** Bu dosyaya bağlanan notlar ve bağlantının geçtiği satır. */
  geriBaglantilar(yol) {
    const a = anahtar(yol), sonuc = [];
    for (const [k, c] of this.metinler) {
      const d = this.cozucu.dosyalar.get(k);
      if (!d || k === a) continue;
      for (const b of baglantilariBul(c.metin)) {
        const h = b.hedef && this.cozucu.coz(b.hedef, d.yol);
        if (!h || anahtar(h.yol) !== a) continue;
        sonuc.push({ yol: d.yol, parca: this.#parca(c.metin, b.bas), konum: b.bas });
      }
    }
    return sonuc;
  }
}
