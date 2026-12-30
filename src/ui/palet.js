// Ctrl+K: notlarda, kararlarda, hafızada ve komutlarda tek yerden arama.
import { cagir, cozucu, durum, turu, yay } from './durum.js';
import { h, simge } from './yardim.js';
import { anahtar, sadelestir } from '../ortak/metin.js';
import { kaynakYap } from './hareket.js';

let acik = null;

function vurgula(metin, kelimeler) {
  const n = metin.normalize('NFC'), s = sadelestir(n), parcalar = [];
  let i = 0;
  while (i < s.length) {
    let en = null;
    for (const k of kelimeler) { const j = s.indexOf(k, i); if (j >= 0 && (!en || j < en[0])) en = [j, k.length]; }
    if (!en) break;
    parcalar.push(n.slice(i, en[0]), h('mark', n.slice(en[0], en[0] + en[1])));
    i = en[0] + en[1];
  }
  return [...parcalar, n.slice(i)];
}

export function paletAc({ komutlar, sonlar, ilk = '' }) {
  if (acik) { const a = acik; acik = null; a.close(); a.remove(); return; }
  let ogeler = [], secili = 0, sira = 0;
  const g = h('input', { value: ilk, placeholder: 'Not, karar, hafıza ya da komut ara', 'aria-label': 'Ara', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'palet-liste' });
  const liste = h('div.palet-liste', { id: 'palet-liste', role: 'listbox' });
  const d = h('dialog.palet', { onclose: () => { d.remove(); if (acik === d) acik = null; }, onclick: (e) => { if (e.target === d) d.close(); } }, h('div.palet-ara', simge('ara'), g), liste);
  const calistir = (o) => { if (!o) return; kaynakYap(liste.children[secili]); acik = null; d.close(); d.remove(); o.is(); }; // 'close' olayı sonra gelir; hemen yeniden açılabilsin

  const yeri = (k) => (k.kokTur === 'hafiza' ? `Hafıza, ${durum.kokler.find((x) => x.yol === k.kok)?.ad ?? ''}` : turu(k) === 'karar' ? 'Karar' : turu(k) === 'isaret' ? 'İşaret' : k.bag.includes('/') ? k.bag.replace(/\/[^/]*$/, '') : '');
  const dosya = (k, kel = [], parca = '', konum) => ({ ikon: turu(k) === 'karar' ? 'karar' : turu(k) === 'isaret' ? 'isaret' : k.kokTur === 'hafiza' ? 'hafiza' : k.tur, ad: vurgula(turu(k) === 'karar' ? k.ad.replace(/^\d{4}-\d\d-\d\d /, '') : k.ad, kel), sag: yeri(k), alt: parca && vurgula(parca.replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\*\*|`|^#+ |^[>|] ?|\|$/g, '').replace(/ \| /g, ', '), kel), is: () => yay('git', { g: k.tur === 'not' ? 'not' : 'dosya', yol: k.yol, konum: konum > 0 ? konum : undefined }) });

  function ciz() {
    liste.replaceChildren(...ogeler.map((o, i) => h('button', { type: 'button', role: 'option', id: `p${i}`, 'aria-selected': String(i === secili), onclick: () => calistir(o), onpointermove: () => { if (secili !== i) { secili = i; isaretle(); } } },
      simge(o.ikon), h('span.p-ad', o.ad), o.sag && h('span.soluk', o.sag), o.alt && h('span.p-alt', o.alt))));
    if (!ogeler.length) liste.append(h('p.bos-satir', 'Bu galakside öyle bir şey yok.'));
    g.setAttribute('aria-activedescendant', `p${secili}`);
  }
  function isaretle() { [...liste.children].forEach((c, i) => c.setAttribute('aria-selected', String(i === secili))); liste.children[secili]?.scrollIntoView({ block: 'nearest' }); g.setAttribute('aria-activedescendant', `p${secili}`); }

  async function ara() {
    const s = g.value.trim(), no = ++sira;
    secili = 0;
    if (!s) {
      ogeler = [...sonlar().map((y) => cozucu.al(y)).filter(Boolean).slice(0, 7).map((k) => dosya(k)), ...komutlar];
      return ciz();
    }
    const kel = sadelestir(s).split(/\s+/).filter((k) => k && !k.startsWith('#'));
    const sonuc = await cagir('ara', s);
    if (no !== sira) return;
    const kom = komutlar.filter((k) => kel.length && kel.every((x) => sadelestir(k.ad).includes(x)));
    const tam = sonuc.some((r) => anahtar(cozucu.al(r.yol)?.ad ?? '') === anahtar(s));
    ogeler = [...sonuc.map((r) => [r, cozucu.al(r.yol)]).filter(([, k]) => k).map(([r, k]) => dosya(k, kel, r.parca, r.konum)), ...kom,
      ...(!tam && !s.startsWith('#') ? [{ ikon: 'arti', ad: `"${s}" adında not oluştur`, is: () => yay('olustur', s) }] : [])];
    ciz();
  }
  g.addEventListener('input', ara);
  d.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); secili = (secili + (e.key === 'ArrowDown' ? 1 : -1) + ogeler.length) % Math.max(1, ogeler.length); isaretle(); }
    if (e.key === 'Enter') { e.preventDefault(); calistir(ogeler[secili]); }
  });
  document.body.append(d);
  acik = d;
  d.showModal();
  g.focus(); g.select();
  ara();
}
