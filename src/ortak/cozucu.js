// [[bağlantı]] metninin hangi dosyayı gösterdiğini bulur. Ana süreç ve arayüz aynı kodu kullanır.
import { anahtar, sadelestir, dosyaTuru, NOT_UZANTILARI, uzanti } from './metin.js';

const uzantisiz = (bag) => (NOT_UZANTILARI.has(uzanti(bag)) ? bag.slice(0, -uzanti(bag).length) : bag);
const klasor = (yol) => anahtar(yol).replace(/\/[^/]*$/, '');
export const mutlakMi = (h) => /^[a-z]:[\\/]/i.test(h);

export class Cozucu {
  constructor() {
    this.dosyalar = new Map(); // anahtar(yol) -> kayıt
    this.adlar = new Map(); // sade ad -> Set(anahtar)
  }

  al(yol) { return this.dosyalar.get(anahtar(yol)); }

  #adlari(k) {
    const son = k.bag.split('/').pop();
    return new Set([sadelestir(son), sadelestir(uzantisiz(son))]);
  }

  koy(k) {
    this.sil(k.yol);
    const a = anahtar(k.yol);
    this.dosyalar.set(a, k);
    for (const ad of this.#adlari(k)) {
      if (!this.adlar.has(ad)) this.adlar.set(ad, new Set());
      this.adlar.get(ad).add(a);
    }
  }

  sil(yol) {
    const a = anahtar(yol), k = this.dosyalar.get(a);
    if (!k) return null;
    this.dosyalar.delete(a);
    for (const ad of this.#adlari(k)) {
      const s = this.adlar.get(ad);
      s?.delete(a);
      if (s && !s.size) this.adlar.delete(ad);
    }
    return k;
  }

  /** Bulamazsa null. Kasa dışındaki mutlak yollar için `disarida: true` olan bir kayıt döner. */
  coz(hedef, kaynakYol) {
    const h = hedef.trim();
    if (!h) return kaynakYol ? this.al(kaynakYol) ?? null : null;
    if (mutlakMi(h)) {
      const k = this.al(h);
      if (k) return k;
      const tur = dosyaTuru(h);
      return tur && tur !== 'not' ? { yol: h.replace(/\\/g, '/'), ad: h.split(/[\\/]/).pop(), tur, disarida: true } : null;
    }
    const kaynak = kaynakYol ? this.al(kaynakYol) : null;
    const parca = sadelestir(h.replace(/\\/g, '/').replace(/^(\.?\/)+/, ''));
    const kume = this.adlar.get(parca.split('/').pop());
    if (!kume) return null;
    let adaylar = [...kume].map((a) => this.dosyalar.get(a)).filter((k) => {
      // Her projenin hafızası kendi içine kapalıdır: başka projenin notuna bağlanamaz.
      if (k.kokTur === 'hafiza' || kaynak?.kokTur === 'hafiza') return kaynak && kaynak.kok === k.kok;
      return true;
    });
    if (parca.includes('/')) {
      adaylar = adaylar.filter((k) => [sadelestir(k.bag), sadelestir(uzantisiz(k.bag))].some((b) => b === parca || b.endsWith('/' + parca)));
    }
    if (!adaylar.length) return null;
    const kk = kaynakYol ? klasor(kaynakYol) : '';
    const puan = (k) => (klasor(k.yol) === kk ? 0 : 4) + (kaynak && k.kok === kaynak.kok ? 0 : 2) + (k.tur === 'not' ? 0 : 1);
    return adaylar.sort((x, y) => puan(x) - puan(y) || x.bag.length - y.bag.length || x.bag.localeCompare(y.bag, 'tr'))[0];
  }

  /** Bu dosyaya giden en kısa ve şaşmaz bağlantı metni. */
  kisaAd(yol, kaynakYol) {
    const k = this.al(yol);
    if (!k) return yol.replace(/\\/g, '/');
    const a = anahtar(k.yol);
    const son = k.bag.split('/').pop();
    for (const aday of [uzantisiz(son), son, uzantisiz(k.bag), k.bag]) {
      const c = this.coz(aday, kaynakYol);
      if (c && anahtar(c.yol) === a) return aday;
    }
    return k.yol.replace(/\\/g, '/');
  }
}
