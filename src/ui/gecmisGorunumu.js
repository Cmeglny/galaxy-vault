import { diffLines, diffWordsWithSpace } from 'diff';
import { cagir, cozucu, dinle, dosyaAdi, durum, klasoru, yay } from './durum.js';
import { bildir, dugme, geciktir, guvenli, gunAdi, h, saat, sor } from './yardim.js';

export const KIM = { sen: 'Sen', dis: 'Dışarıdan (Claude ya da başka bir program)', ilk: 'İlk hali' };
const ISLEM = { sen: { degisti: 'Sen değiştirdin', olustu: 'Sen oluşturdun', silindi: 'Sen sildin', tasindi: 'Adını ya da yerini değiştirdin' }, dis: { degisti: 'Dışarıdan değişti', olustu: 'Dışarıdan geldi', silindi: 'Dışarıdan silindi', tasindi: 'Dışarıdan taşındı' }, ilk: { ilk: 'Galaxy Vault\'a eklendi' } };
const ad = (yol) => dosyaAdi(yol).replace(/\.(md|txt)$/i, '').replace(/^\d{4}-\d\d-\d\d (?=.)/, '');
const kokAdi = (yol) => { const k = durum.kokler.find((x) => yol.toLowerCase().startsWith(x.yol.toLowerCase())); return !k || k.tur === 'kasa' ? '' : k.tur === 'hafiza' ? `Hafıza, ${k.ad}` : k.ad; };

/** Eski ve yeni metnin farkı; değişmeyen uzun bölümler katlanır. */
export function farkCiz(once, sonra) {
  const p = diffLines(once ?? '', sonra ?? ''), kok = h('div.fark');
  const satirlar = (s) => { const l = s.split('\n'); if (l.at(-1) === '') l.pop(); return l; };
  const yaz = (sinif, ic) => kok.append(h('div', { class: sinif }, ic));
  for (let i = 0; i < p.length; i++) {
    const b = p[i];
    if (b.removed && p[i + 1]?.added) {
      const kelime = diffWordsWithSpace(b.value.replace(/\n$/, ''), p[i + 1].value.replace(/\n$/, ''));
      // Neredeyse hiçbir ortak kelime yoksa kelime kelime göstermek okunmaz olur.
      const ortak = kelime.filter((k) => !k.added && !k.removed).reduce((t, k) => t + k.value.trim().length, 0), iyi = ortak * 3 > b.value.length;
      yaz('eksi', iyi ? kelime.filter((k) => !k.added).map((k) => (k.removed ? h('mark', k.value) : k.value)) : b.value.replace(/\n$/, ''));
      yaz('arti', iyi ? kelime.filter((k) => !k.removed).map((k) => (k.added ? h('mark', k.value) : k.value)) : p[i + 1].value.replace(/\n$/, ''));
      i++;
    } else if (b.added || b.removed) yaz(b.added ? 'arti' : 'eksi', b.value.replace(/\n$/, '') || ' ');
    else {
      const l = satirlar(b.value), bas = i === 0 ? 0 : 2, son = i === p.length - 1 ? 0 : 2;
      if (l.length <= bas + son + 2) yaz('ayni', l.join('\n'));
      else {
        if (bas) yaz('ayni', l.slice(0, bas).join('\n'));
        const gizli = l.slice(bas, l.length - son);
        const d = h('button.kat', { type: 'button', onclick: () => d.replaceWith(h('div.ayni', gizli.join('\n'))) }, `${gizli.length} satır aynı, göster`);
        kok.append(d);
        if (son) yaz('ayni', l.slice(-son).join('\n'));
      }
    }
  }
  if (!kok.children.length) kok.append(h('div.ayni.soluk', 'İçerik aynı.'));
  return kok;
}

export const geriAl = guvenli(async (id) => {
  const r = await cagir('geriAl', id);
  if (r.durum !== 'cakisma') { bildir(r.durum === 'silindi' ? 'Not silindi (oluşturulması geri alındı).' : 'Geri alındı.'); return true; }
  const k = await cagir('gecmisIcerik', id);
  if (k.islem === 'olustu') {
    if (await sor({ baslik: 'Bu not sonradan değişmiş', metin: 'Oluşturulmasını geri almak notu bütünüyle siler. Geçmişten yine getirebilirsin.', tamam: 'Yine de sil', tehlikeli: true })) await cagir('sil', k.yol);
    return true;
  }
  if (await sor({ baslik: 'Aynı satırlar sonradan yine değişmiş', metin: 'Yalnızca bu değişikliği ayıklayamıyorum. Notun tamamını bu değişiklikten önceki haline döndürebilirim; sonraki değişiklikler de gider ama geçmişte kalır.', tamam: 'Önceki hale döndür' })) { await cagir('haleDon', id, 'once'); bildir('Not önceki haline döndü.'); }
  return true;
});

export function gecmisGorunumu(kap, { yol, id }) {
  let kim = null, secili = id ?? null, kayitlar = [];
  const liste = h('div.gecmis-liste'), ayrinti = h('div.gecmis-ayrinti');
  const suz = h('div.sekmeler', { role: 'group', 'aria-label': 'Kimin değişiklikleri' }, [[null, 'Hepsi'], ['sen', 'Sen'], ['dis', 'Dışarıdan']].map(([k, a]) => h('button', { type: 'button', class: k ? `renk-${k}` : '', onclick: () => { kim = k; yukle(); } }, a)));
  kap.append(h('header.gorunum-bas', h('h1', yol ? `Geçmiş: ${ad(yol)}` : 'Geçmiş'), yol && dugme('Bütün geçmiş', () => yay('git', { g: 'gecmis' }), { sinif: 'kucuk sessiz' }), h('span.bosluk'), suz), h('div.gecmis', liste, ayrinti));

  const yukle = guvenli(async () => {
    kayitlar = await cagir('gecmisListe', { kim: kim ?? undefined, yol });
    [null, 'sen', 'dis'].forEach((k, i) => suz.children[i].setAttribute('aria-pressed', k === kim));
    if (!kayitlar.length) { liste.replaceChildren(h('p.bos-satir', 'Henüz değişiklik yok. Senin ve Claude\'un notlarda yaptığı her değişiklik burada görünür.')); ayrinti.replaceChildren(); return; }
    if (!kayitlar.some((k) => k.id === secili)) secili = kayitlar[0].id;
    const gunler = Map.groupBy(kayitlar, (k) => gunAdi(k.t2 ?? k.t));
    liste.replaceChildren(...[...gunler].map(([g, l]) => h('section', h('h2.bolum', g), l.map((k) => h('button.degisiklik', { type: 'button', class: k.kim, dataset: { id: k.id }, 'aria-current': k.id === secili ? 'true' : null, onclick: () => { secili = k.id; goster(); } },
      h('span.degisiklik-ad', ad(k.yol)), h('time', saat(k.t2 ?? k.t)), h('span.soluk', [ISLEM[k.kim]?.[k.islem], kokAdi(k.yol)].filter(Boolean).join(' · ')))))));
    await goster();
  });

  const goster = guvenli(async () => {
    for (const b of liste.querySelectorAll('.degisiklik')) { if (b.dataset.id === secili) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    const k = await cagir('gecmisIcerik', secili);
    if (!k || k.id !== secili) return;
    const varMi = !!cozucu.al(k.yol);
    ayrinti.replaceChildren(
      h('div.ayrinti-bas', h('div', h('h2', ad(k.yol)), h('p', { class: `renk-${k.kim}` }, `${KIM[k.kim]}, ${gunAdi(k.t2 ?? k.t).toLocaleLowerCase('tr')} ${saat(k.t2 ?? k.t)}`), k.islem === 'tasindi' && h('p.soluk', `Eski yeri: ${k.eski}`), k.not && h('p.soluk', k.not)),
        varMi && dugme('Notu aç', () => yay('git', { g: 'not', yol: k.yol }), { sinif: 'kucuk' }),
        k.islem !== 'ilk' && dugme('Geri al', async () => { if (await geriAl(k.id)) yukle(); }, { ikon: 'geriAl', sinif: 'kucuk ana', baslik: 'Yalnızca bu değişikliği geri alır' }),
        k.sonraMetin !== null && k.islem !== 'tasindi' && dugme('Bu hale döndür', guvenli(async () => { await cagir('haleDon', k.id, 'sonra'); bildir('Not bu haline döndü.'); yukle(); }), { sinif: 'kucuk', baslik: 'Notun tamamını bu andaki haline getirir' })),
      k.islem === 'tasindi' ? h('p.bos-satir', `Yeni yeri: ${klasoru(k.yol)}`) : farkCiz(k.islem === 'ilk' ? k.sonraMetin : k.onceMetin, k.sonraMetin));
    ayrinti.scrollTop = 0;
  });
  yukle();
  const tazele = geciktir(yukle, 250), birak = dinle('gecmis', tazele);
  return { yokEt: () => { birak(); tazele.iptal(); } };
}
