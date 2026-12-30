import { ayniYol, cagir, cozucu, dinle, durum, yay } from './durum.js';
import { bildir, dugme, geciktir, guvenli, h, sor, yazdir, zaman } from './yardim.js';
import { notGorunumu } from './notGorunumu.js';
import { dosyaAdi } from './durum.js';
import { sadelestir } from '../ortak/metin.js';
import { astronot, yut } from './hareket.js';

const TUR = { user: 'Sen', feedback: 'Nasıl çalışmalı', project: 'Proje', reference: 'Kaynak' };
const DIZIN = 'MEMORY.md';

export function hafizaGorunumu(kap, { kok, yol }) {
  if (yol) return hafizaNotu(kap, yol);
  let aranan = '';
  const projeler = h('nav.projeler', { 'aria-label': 'Projeler' }), liste = h('div.hafiza-liste');
  const ara = h('input', { type: 'search', placeholder: 'Bütün projelerde ara', 'aria-label': 'Hafızada ara', oninput: geciktir((e) => { aranan = sadelestir(e.target.value.trim()); ciz(); }, 150) });
  kap.append(h('header.gorunum-bas', h('h1', 'Hafıza'), h('span.bosluk'), ara), h('div.hafiza', projeler, h('div.kaydir', liste)));

  const notlari = (k) => [...cozucu.dosyalar.values()].filter((d) => d.kokTur === 'hafiza' && d.kok === k && dosyaAdi(d.yol) !== DIZIN);
  function satir(d, projeAdi) {
    const t = d.veri?.metadata?.type ?? d.veri?.type;
    return h('button.hafiza-not', { type: 'button', dataset: { yol: d.yol }, onclick: () => yay('git', { g: 'hafiza', kok: d.kok, yol: d.yol }) },
      h('span.hafiza-ad', String(d.veri?.name ?? d.ad), projeAdi && h('span.soluk', ` ${projeAdi}`)), h('span.hafiza-tur', TUR[t] ?? ''),
      h('span.hafiza-ozet', String(d.veri?.description ?? d.giris)), h('time.soluk', zaman(d.degisti)));
  }
  function ciz() {
    const kokler = durum.kokler.filter((k) => k.tur === 'hafiza').map((k) => ({ ...k, notlar: notlari(k.yol) })).filter((k) => k.notlar.length).sort((a, b) => Math.max(...b.notlar.map((d) => d.degisti)) - Math.max(...a.notlar.map((d) => d.degisti)));
    if (!kokler.length) { projeler.replaceChildren(); liste.replaceChildren(h('div.bos', astronot('okuyan'), h('h2', durum.hazir ? 'Hafıza notu bulunamadı' : 'Hafıza okunuyor…'), durum.hazir && h('p', 'Claude Code bir projede bir şey hatırlamaya başladığında notları burada görünür.'))); return; }
    const secili = kokler.find((k) => ayniYol(k.yol, kok)) ?? kokler[0];
    projeler.replaceChildren(...kokler.map((k) => h('button', { type: 'button', 'aria-current': !aranan && k === secili ? 'true' : null, title: k.yol, onclick: () => { ara.value = ''; aranan = ''; yay('git', { g: 'hafiza', kok: k.yol }); } }, h('span', k.ad), h('span.soluk', String(k.notlar.length)))));
    const kaynak = aranan ? kokler.flatMap((k) => k.notlar.map((d) => [d, k.ad])).filter(([d]) => sadelestir(`${d.ad} ${d.veri?.description ?? ''} ${d.giris}`).includes(aranan)) : secili.notlar.map((d) => [d, null]);
    liste.replaceChildren(h('p.aciklama', aranan ? `${kaynak.length} not bulundu.` : 'Claude bu projede her oturuma bu notların listesiyle başlar. Yanlış bir şey görürsen notu aç, düzeltmesini yaz.'),
      ...kaynak.sort((a, b) => b[0].degisti - a[0].degisti).map(([d, p]) => satir(d, p)));
  }
  ciz();
  cagir('hafizaProjeleri').catch(() => {});
  const birak = [dinle('degisti', ciz), dinle('hazir', ciz)];
  return { yokEt: () => birak.forEach((f) => f()) };
}

function hafizaNotu(kap, yol) {
  const d = cozucu.al(yol), geri = () => yay('git', { g: 'hafiza', kok: d?.kok });
  const satir = h('input', { 'aria-label': 'Her oturumda gördüğü satır' });
  let eski = '';
  const oku = async () => { eski = await cagir('hafizaSatir', yol); if (document.activeElement !== satir) satir.value = eski; };
  const kaydet = guvenli(async () => { if (satir.value.trim() === eski) return; await cagir('hafizaSatirYaz', yol, satir.value); eski = satir.value.trim(); bildir('Satır değişti. Claude yeni oturumda bunu görecek.'); });
  satir.addEventListener('blur', kaydet);
  satir.addEventListener('keydown', (e) => { if (e.key === 'Enter') satir.blur(); });
  const duzelt = guvenli(async () => {
    const m = await yazdir({ baslik: 'Doğrusu ne?', metin: 'Türkçe yaz. Notun en üstüne eklenir ve Claude altındaki yazıdan önce bunu dikkate alır.', cokSatir: true, tamam: 'Düzeltmeyi ekle', yer: 'Örnek: Artık akşamları çalışıyorum, sabah değil' });
    if (m?.trim()) { await cagir('hafizaDuzeltme', yol, m); bildir('Düzeltme eklendi.'); }
  });
  const sil = guvenli(async () => {
    if (!await sor({ baslik: 'Claude bunu unutsun mu?', metin: 'Not ve listedeki satırı silinir. Fikrini değiştirirsen Geçmiş ekranından geri getirebilirsin.', tamam: 'Unut', tehlikeli: true })) return;
    await yut(kap.querySelector('.hafiza-ic .not-ad')); await cagir('hafizaSil', yol); geri();
  });
  const ust = h('div.hafiza-ust', h('div.yan-yana', dugme('Bütün notlar', geri, { ikon: 'geri', sinif: 'kucuk sessiz' }), h('span.bosluk'), dugme('Düzeltme yaz', duzelt, { ikon: 'kalem', sinif: 'ana' }), dugme('Unut', sil, { ikon: 'cop' })),
    h('label', h('span', 'Claude her oturumda yalnızca bu satırı görür, gerekirse notun tamamını açar:'), satir));
  const ic = h('div.hafiza-ic');
  kap.append(ust, ic);
  oku().catch(() => {});
  const alt = notGorunumu(ic, { yol, sade: true });
  const birak = dinle('degisti', () => oku().catch(() => {}));
  return { ...alt, yokEt: () => { birak(); return alt.yokEt?.(); }, kaydet: async () => { await kaydet(); return alt.kaydet?.(); } };
}
