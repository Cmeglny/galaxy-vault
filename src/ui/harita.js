// Not haritası: noktalar notlar, çizgiler bağlantılar.
import { cagir, cozucu, dinle, dosyaVar, durum, turu, yay } from './durum.js';
import { geciktir, h, hataBildir, simge } from './yardim.js';
import { Cizge } from './cizge.js';
import { astronot } from './hareket.js';
import { kullanilan } from './canliGosterge.js';
import { anahtar, dosyaTuru, sadelestir } from '../ortak/metin.js';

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
      // Silinen resim, ses, video ve modeller çizilmez; "Henüz yok" yalnızca yazılmamış notlar içindir.
      if (hedef ? hedef.tur !== 'not' && !dosyaVar(hedef.yol) : !['not', null, undefined].includes(dosyaTuru(gorunen))) return;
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

/** Haritanın altındaki süzgeçler. Nottan haritaya dönünce kaldığı gibi durur, program kapanınca sıfırlanır. */
const suzgec = { turler: new Set(), kim: new Set(), oto: false };
const KIMLER = [['sen', 'Senin yazdıkların', 'Senin yazdığın ya da içini değiştirdiğin notlar'], ['dis', 'Claude\'un yazdıkları', 'Claude\'un ya da başka bir programın yazdığı notlar']];

export function haritaGorunumu(kap, { isikli } = {}) {
  let hafizali = false, kimler = {}, veri = { dugumler: [], cizgiler: [] }, bitti = false;
  const alan = h('div.harita'), gosterge = h('div.gosterge', { role: 'group', 'aria-label': 'Haritayı süz' }), liste = h('aside.suz-liste', { hidden: true, 'aria-label': 'Süzülen notlar' });
  const ara = h('input', { type: 'search', placeholder: 'Haritada bul', 'aria-label': 'Haritada bul', oninput: (e) => { const s = sadelestir(e.target.value.trim()); cizge.ara(s ? (d) => sadelestir(d.ad).includes(s) : null); } });
  const kutu = h('label.secim', h('input', { type: 'checkbox', onchange: (e) => { hafizali = e.target.checked; cizge.b.elle = false; kur(); } }), 'Hafızayı da göster');
  const bos = h('div.harita-bos', { hidden: true }, astronot('teleskop'), h('p', h('strong', 'Henüz bağ yok. '), 'Notların birbirinden söz ettikçe aralarındaki çizgiler kendiliğinden çekilir.'));
  kap.append(h('header.gorunum-bas', h('h1', 'Harita'), h('span.bosluk'), kutu, ara), alan);
  const cizge = new Cizge(alan, { sec: dugumeGit, renk: turRengi });
  alan.append(gosterge, bos, liste);
  const boy = new ResizeObserver(() => { alan.style.setProperty('--gosterge', `${gosterge.offsetHeight}px`); cizge.altPay = gosterge.offsetHeight + 14; if (!cizge.b.elle) cizge.sigdir(cizge.b.kuruldu); }); boy.observe(gosterge);

  const yazdi = (d, kim) => !!kimler[d.id]?.includes(kim), degisti = (d) => (d.yol && cozucu.al(d.yol)?.degisti) || 0;
  /** Süzgeç düğmelerini, sağdaki listeyi ve haritayı seçime göre yeniler. */
  function suz(yeniden = false) {
    const { dugumler, cizgiler } = veri, say = (f) => dugumler.filter(f).length, otolu = new Set(cizgiler.filter((c) => c[2]).flatMap((c) => c.slice(0, 2)));
    const turler = TURLER.map(([t, ad]) => ({ kume: suzgec.turler, deger: t, ad, n: say((d) => d.tur === t), isaret: h('i', { class: `nokta n-${t}` }) }));
    const yazan = KIMLER.map(([k, ad, baslik]) => ({ kume: suzgec.kim, deger: k, ad, baslik, n: say((d) => yazdi(d, k)), isaret: h('i', { class: `yazan y-${k}` }, simge('kalem')) }));
    const varOlan = [...turler, ...yazan].filter((s) => s.n), secili = varOlan.filter((s) => s.kume.has(s.deger)), oto = suzgec.oto && otolu.size > 0;
    const T = secili.filter((s) => s.kume === suzgec.turler).map((s) => s.deger), K = secili.filter((s) => s.kume === suzgec.kim).map((s) => s.deger), etkin = secili.length > 0 || oto;
    const uyar = (d) => (!T.length || T.includes(d.tur)) && (!K.length || K.some((k) => yazdi(d, k))) && (!oto || otolu.has(d.id));
    const dugmesi = (acik, isaret, ad, n, baslik, degistir) => h('button', { type: 'button', 'aria-pressed': String(acik), title: baslik ?? `Yalnızca bunları göster: ${ad}`, onclick: () => { degistir(); suz(true); } }, isaret, ad, n > 0 && h('span.soluk', String(n)));
    const odakli = [...gosterge.children].indexOf(document.activeElement);
    gosterge.replaceChildren(...varOlan.map((s) => dugmesi(s.kume.has(s.deger), s.isaret, s.ad, s.n, s.baslik, () => { if (!s.kume.delete(s.deger)) s.kume.add(s.deger); })),
      ...(otolu.size ? [dugmesi(oto, h('i.kesik'), 'Kendiliğinden bağ', 0, 'Yalnızca programın kendi kurduğu bağları göster', () => { suzgec.oto = !oto; })] : []),
      ...(etkin ? [h('button.temizle', { type: 'button', onclick: () => { suzgec.turler.clear(); suzgec.kim.clear(); suzgec.oto = false; suz(true); } }, simge('carpi'), 'Hepsini göster')] : []));
    gosterge.children[Math.min(odakli, gosterge.children.length - 1)]?.focus();
    const l = etkin ? dugumler.filter(uyar).sort((a, b) => degisti(b) - degisti(a) || a.ad.localeCompare(b.ad, 'tr')) : [];
    liste.hidden = !etkin;
    if (etkin) liste.replaceChildren(h('h2', [...secili.map((s) => s.ad), oto && 'Kendiliğinden bağ'].filter(Boolean).join(', '), h('span.soluk', ` ${l.length}`)), l.length
      ? h('ul', l.slice(0, 300).map((d) => h('li', h('button', { type: 'button', title: d.ad, onclick: () => dugumeGit(d), onpointerenter: () => cizge.goster(d.id), onpointerleave: () => cizge.goster(null) }, h('i', { class: `nokta n-${d.tur}` }), h('span', d.ad)))))
      : h('p.soluk', 'İkisine birden uyan not yok.'));
    const kume = new Set(l.map((d) => d.id));
    cizge.suz(etkin ? (d) => kume.has(d.id) : null, { yalnizOto: oto, sagPay: etkin && alan.clientWidth > 760 ? 290 : 0, yeniden });
  }
  function kur() {
    veri = cizgeVerisi({ hafizali });
    bos.hidden = veri.cizgiler.length > 0;
    cizge.veri(veri.dugumler, veri.cizgiler, undefined, isikli && anahtar(isikli)); cizge.kullan(kullanilan); suz();
  }
  const kimTazele = geciktir(() => cagir('kimler').then((k) => { if (!bitti) { kimler = k; suz(); } }, hataBildir), 300);
  kur(); cagir('kimler').then((k) => { if (!bitti) { kimler = k; suz(); } }, hataBildir);
  const tazele = geciktir(kur, 400), birak = [dinle('degisti', tazele), dinle('oto', tazele), dinle('diskte', tazele), dinle('gecmis', kimTazele), dinle('canli', (o) => cizge.kullan(kullanilan, o))];
  return { yokEt: () => { bitti = true; birak.forEach((f) => f()); tazele.iptal(); kimTazele.iptal(); boy.disconnect(); cizge.yokEt(); } };
}
