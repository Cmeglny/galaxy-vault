// Not haritası: noktalar notlar, çizgiler bağlantılar.
import { cozucu, dinle, durum, turu, yay } from './durum.js';
import { geciktir, h } from './yardim.js';
import { Cizge } from './cizge.js';
import { astronot } from './hareket.js';
import { kullanilan } from './canliGosterge.js';
import { anahtar, sadelestir } from '../ortak/metin.js';

const TURLER = [['not', 'Not'], ['karar', 'Karar'], ['isaret', 'İşaret'], ['medya', 'Model, resim, ses'], ['hafiza', 'Hafıza'], ['yok', 'Henüz yok']];
export const turRengi = (t) => ({ not: '--dugum', karar: '--iyi', isaret: '--sen', medya: '--pembe', hafiza: '--claude', yok: '--soluk' })[t];

/** Notları ve bağlarını çizge verisine çevirir. merkez verilirse yalnızca onun bir adım çevresi. */
export function cizgeVerisi({ hafizali = false, merkez } = {}) {
  const m = new Map(), l = new Set(), mk = merkez && anahtar(merkez);
  const dugum = (k) => {
    const id = anahtar(k.yol);
    if (!m.has(id)) m.set(id, { id, yol: k.yol, ad: turu(k) === 'karar' ? k.ad.replace(/^\d{4}-\d\d-\d\d /, '') : k.ad.replace(/\.md$/i, ''), tur: k.kokTur === 'hafiza' ? 'hafiza' : k.tur !== 'not' ? 'medya' : ['karar', 'isaret'].includes(turu(k)) ? turu(k) : 'not', k: 0 });
    return m.get(id);
  };
  const kaynaklar = [...cozucu.dosyalar.values()].filter((d) => d.tur === 'not' && (d.kokTur !== 'hafiza' ? d.ad !== 'CLAUDE' : hafizali && d.ad !== 'MEMORY') && turu(d) !== 'gelen');
  for (const d of kaynaklar) dugum(d);
  for (const d of kaynaklar) {
    const a = m.get(anahtar(d.yol));
    const ekle = (hedef, gorunen) => {
      let v;
      if (hedef) v = dugum(hedef);
      else { const id = `yok:${sadelestir(gorunen)}`; if (!m.has(id)) m.set(id, { id, ad: gorunen, tur: 'yok', k: 0 }); v = m.get(id); }
      if (a === v || l.has(`${a.id}|${v.id}`) || l.has(`${v.id}|${a.id}`)) return;
      l.add(`${a.id}|${v.id}`); a.k++; v.k++;
    };
    if (turu(d) !== 'isaret') for (const b of d.baglantilar ?? []) ekle(cozucu.coz(b.hedef, d.yol), b.hedef);
    else if (d.veri.dosya) ekle(cozucu.coz(String(d.veri.dosya)) ?? { yol: String(d.veri.dosya), ad: String(d.veri.dosya).split('/').pop(), tur: 'medya' });
  }
  let cizgiler = [...l].map((e) => e.split('|'));
  for (const o of durum.oto) { // kendiliğinden kurulan bağlar: elle bağlanmış olanı tekrar etmez
    const a = m.get(anahtar(o.a)), b = m.get(anahtar(o.b));
    if (!a || !b || l.has(`${a.id}|${b.id}`) || l.has(`${b.id}|${a.id}`)) continue;
    cizgiler.push([a.id, b.id, true]); a.k++; b.k++;
  }
  let dugumler = [...m.values()];
  if (mk) {
    cizgiler = cizgiler.filter((c) => c.includes(mk));
    const kume = new Set([mk, ...cizgiler.flatMap((c) => c.slice(0, 2))]);
    dugumler = dugumler.filter((d) => kume.has(d.id));
  }
  return { dugumler, cizgiler };
}

export const dugumeGit = (d) => (d.yol ? yay('git', { g: d.tur === 'medya' ? 'dosya' : d.tur === 'hafiza' ? 'hafiza' : 'not', yol: d.yol }) : yay('olustur', d.ad));

export function haritaGorunumu(kap, { isikli } = {}) {
  let hafizali = false;
  const alan = h('div.harita'), gosterge = h('div.gosterge');
  const ara = h('input', { type: 'search', placeholder: 'Haritada bul', 'aria-label': 'Haritada bul', oninput: (e) => { const s = sadelestir(e.target.value.trim()); cizge.ara(s ? (d) => sadelestir(d.ad).includes(s) : null); } });
  const kutu = h('label.secim', h('input', { type: 'checkbox', onchange: (e) => { hafizali = e.target.checked; cizge.b.elle = false; kur(); } }), 'Hafızayı da göster');
  const bos = h('div.harita-bos', { hidden: true }, astronot('teleskop'), h('p', h('strong', 'Henüz bağ yok. '), 'Notların birbirinden söz ettikçe aralarındaki çizgiler kendiliğinden çekilir.'));
  kap.append(h('header.gorunum-bas', h('h1', 'Harita'), h('span.bosluk'), kutu, ara), alan);
  const cizge = new Cizge(alan, { sec: dugumeGit, renk: turRengi });
  alan.append(gosterge, bos);
  function kur() {
    const { dugumler, cizgiler } = cizgeVerisi({ hafizali });
    bos.hidden = cizgiler.length > 0;
    const varOlan = new Set(dugumler.map((d) => d.tur));
    gosterge.replaceChildren(...TURLER.filter(([t]) => varOlan.has(t)).map(([t, ad]) => h('span', h('i', { class: `nokta n-${t}` }), ad)), ...(cizgiler.some((c) => c[2]) ? [h('span', h('i.kesik'), 'Kendiliğinden bağ')] : []));
    cizge.veri(dugumler, cizgiler, undefined, isikli && anahtar(isikli)); cizge.kullan(kullanilan);
  }
  kur();
  const tazele = geciktir(kur, 400), birak = [dinle('degisti', tazele), dinle('oto', tazele), dinle('canli', (o) => cizge.kullan(kullanilan, o))];
  return { yokEt: () => { birak.forEach((f) => f()); tazele.iptal(); cizge.yokEt(); } };
}
