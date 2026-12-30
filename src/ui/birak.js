// "Claude'a bırak": dağınık not ve ekran görüntüsü buraya bırakılır, Claude sonra düzenli notlara çevirir.
import { cagir, cozucu, dinle, durumu, turu, yay } from './durum.js';
import { astronot, hareketsiz, ogedePatlat } from './hareket.js';
import { bildir, dugme, guvenli, h, simge, zaman } from './yardim.js';
import { dosyaTuru } from '../ortak/metin.js';

export const gelenler = () => [...cozucu.dosyalar.values()].filter((d) => turu(d) === 'gelen').sort((a, b) => String(b.veri.tarih).localeCompare(String(a.veri.tarih)));
export const bekleyenler = () => gelenler().filter((d) => durumu(d) !== 'islendi');
export const CUMLE = 'Galaxy Vault\'ta sana not bıraktım, notlara bak';

let acik = null;
export function birakAc({ dost, metin = '', dosyalar = [] } = {}) {
  if (acik) return;
  const resimler = []; // { ad, veri | yol, url }
  const alan = h('textarea', { value: metin, rows: 4, 'aria-label': 'Claude için not', placeholder: 'Aklına ne geliyorsa dağınık yaz. Ekran görüntüsünü Ctrl+V ile yapıştır ya da dosyayı üstüne bırak.' });
  const serit = h('div.birak-resimler'), liste = h('div.birak-liste');
  const ciz = () => serit.replaceChildren(...resimler.map((r, i) => h('figure', r.url ? h('img', { src: r.url, alt: r.ad }) : h('span', simge(dosyaTuru(r.ad)), r.ad), h('button', { type: 'button', title: 'Çıkar', 'aria-label': `${r.ad} dosyasını çıkar`, onclick: () => { resimler.splice(i, 1); ciz(); } }, simge('carpi')))));
  const ekle = guvenli(async (l) => {
    for (const f of l) {
      const yol = window.kasa.dosyaYolu(f), ad = f.name || 'ekran görüntüsü.png';
      if (!['resim', 'ses', 'video', 'model'].includes(dosyaTuru(ad))) { bildir(`Bu tür dosya eklenemiyor: ${ad}`, { tur: 'hatali' }); continue; }
      const resim = f.type.startsWith('image/');
      resimler.push(yol && !resim ? { ad, yol } : { ad, veri: new Uint8Array(await f.arrayBuffer()), url: resim ? URL.createObjectURL(f) : null });
    }
    ciz();
  });
  const birak = guvenli(async () => {
    if (!alan.value.trim() && !resimler.length) { alan.focus(); return; }
    d.querySelector('.ana').disabled = true;
    try { cozucu.koy(await cagir('gelenEkle', { metin: alan.value, ekler: resimler.map(({ ad, veri, yol }) => ({ ad, veri, yol })) })); } finally { const b = d.querySelector('.ana'); if (b) b.disabled = false; }
    const r = d.getBoundingClientRect(), a = dost?.getBoundingClientRect();
    if (a && !hareketsiz()) { // yazdıkların küçülüp astronota uçar
      const k = h('div.birak-ucan', { style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } }); document.body.append(k);
      const x = a.left + a.width / 2 - r.left - r.width / 2, y = a.top + a.height / 2 - r.top - r.height / 2;
      k.animate([{ transform: 'none', borderRadius: '22px', opacity: 1 }, { transform: `translate(${x * 0.45}px, ${y * 0.2 - 60}px) scale(.16) rotate(-30deg)`, borderRadius: '50%', opacity: 1, offset: 0.55 }, { transform: `translate(${x}px, ${y}px) scale(.02) rotate(-200deg)`, borderRadius: '50%', opacity: 0.9 }], { duration: 760, easing: 'cubic-bezier(.5,0,.4,1)' }).onfinish = () => { k.remove(); ogedePatlat(dost, 18, 70); dost.sevin(); };
    }
    d.close(); yay('gelen');
    bildir('Astronot aldı. Claude\'a "notlara bak" demen yeter.', { eylem: 'Cümleyi kopyala', is: guvenli(async () => { await cagir('panoya', CUMLE); bildir('Kopyalandı, Claude\'un sohbetine yapıştır.'); }), ms: 9000 });
  });
  const listeCiz = () => {
    const l = gelenler().slice(0, 5);
    liste.replaceChildren(...(l.length ? [h('h3', 'Son bıraktıkların'), ...l.map((x) => { const b = durumu(x) === 'islendi', hedef = b && x.baglantilar?.map((y) => cozucu.coz(y.hedef, x.yol)).find((k) => k?.tur === 'not'); return h('button', { type: 'button', class: b ? 'islendi' : '', onclick: () => { d.close(); yay('git', { g: 'not', yol: (hedef ?? x).yol }); } }, h('span.birak-ozet', x.giris || 'Yalnızca görüntü'), h('span.soluk', b ? (hedef ? `Nota dönüştü: ${hedef.ad}` : 'Nota dönüştü') : `Bekliyor, ${zaman(x.degisti).toLocaleLowerCase('tr')}`)); })] : []));
  };
  const d = h('dialog.kutu.birak', { 'aria-label': 'Claude\'a bırak', onclose: () => { birakma(); resimler.forEach((r) => r.url && URL.revokeObjectURL(r.url)); d.remove(); acik = null; }, onclick: (e) => { if (e.target === d) d.close(); } },
    h('div.birak-ust', astronot('okuyan'), h('div', h('h2', 'Claude\'a bırak'), h('p', 'Düzgün yazmana gerek yok. Claude bunu düzenli, birbirine bağlı notlara çevirir.'))),
    alan, serit, h('div.kutu-alt', dugme('Vazgeç', () => d.close()), dugme('Bırak', birak, { sinif: 'ana' })), liste);
  alan.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length && !e.clipboardData.types.includes('text/plain')) { e.preventDefault(); ekle(f); } });
  alan.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); birak(); } });
  d.addEventListener('dragover', (e) => e.preventDefault());
  d.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); ekle([...(e.dataTransfer?.files ?? [])]); });
  const birakma = dinle('degisti', listeCiz);
  listeCiz(); document.body.append(d); acik = d; d.showModal(); alan.focus();
  if (dosyalar.length) ekle(dosyalar);
}
