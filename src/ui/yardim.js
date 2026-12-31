import notlar from 'lucide-static/icons/notebook-pen.svg';
import isaret from 'lucide-static/icons/bookmark.svg';
import karar from 'lucide-static/icons/split.svg';
import hafiza from 'lucide-static/icons/layers.svg';
import gecmis from 'lucide-static/icons/history.svg';
import harita from 'lucide-static/icons/waypoints.svg';
import ara from 'lucide-static/icons/search.svg';
import arti from 'lucide-static/icons/plus.svg';
import klasorEkle from 'lucide-static/icons/folder-plus.svg';
import klasor from 'lucide-static/icons/orbit.svg';
import not from 'lucide-static/icons/moon.svg';
import model from 'lucide-static/icons/box.svg';
import resim from 'lucide-static/icons/image.svg';
import ses from 'lucide-static/icons/volume-2.svg';
import video from 'lucide-static/icons/film.svg';
import geri from 'lucide-static/icons/arrow-left.svg';
import ileri from 'lucide-static/icons/arrow-right.svg';
import ayarlar from 'lucide-static/icons/settings.svg';
import ok from 'lucide-static/icons/chevron-right.svg';
import cop from 'lucide-static/icons/trash-2.svg';
import kalem from 'lucide-static/icons/pencil.svg';
import kopya from 'lucide-static/icons/copy.svg';
import tamam from 'lucide-static/icons/check.svg';
import carpi from 'lucide-static/icons/x.svg';
import geriAl from 'lucide-static/icons/undo-2.svg';
import panel from 'lucide-static/icons/panel-right.svg';
import oynat from 'lucide-static/icons/play.svg';
import durdur from 'lucide-static/icons/pause.svg';
import don from 'lucide-static/icons/rotate-3d.svg';
import uyari from 'lucide-static/icons/triangle-alert.svg';
import izgara from 'lucide-static/icons/grid-3x3.svg';
import uc from 'lucide-static/icons/ellipsis.svg';
import birak from 'lucide-static/icons/send.svg';
import donus from 'lucide-static/icons/corner-down-right.svg';
import yukari from 'lucide-static/icons/chevron-up.svg';
import asagi from 'lucide-static/icons/chevron-down.svg';
import harf from 'lucide-static/icons/case-sensitive.svg';
import kelime from 'lucide-static/icons/whole-word.svg';
import kalip from 'lucide-static/icons/regex.svg';
import degistir from 'lucide-static/icons/replace.svg';
import ders from 'lucide-static/icons/graduation-cap.svg';

const SIMGELER = { notlar, isaret, karar, hafiza, gecmis, harita, ara, arti, klasorEkle, klasor, not, model, resim, ses, video, geri, ileri, ayarlar, ok, cop, kalem, kopya, tamam, carpi, geriAl, panel, oynat, durdur, don, uyari, izgara, uc, donus, birak, yukari, asagi, harf, kelime, kalip, degistir, ders };

export function simge(ad) {
  const k = document.createElement('span');
  k.className = 'simge';
  k.setAttribute('aria-hidden', 'true');
  k.innerHTML = SIMGELER[ad].replace(/<!--[\s\S]*?-->/, ''); // program içindeki sabit çizimler
  return k;
}

/** h('button.dugme', { onclick }, 'Metin', altOge) */
export function h(secici, ozellik, ...cocuk) {
  const [etiket, ...sinif] = secici.split('.');
  const o = document.createElement(etiket || 'div');
  if (sinif.length) o.className = sinif.join(' ');
  if (ozellik && (typeof ozellik !== 'object' || ozellik instanceof Node || Array.isArray(ozellik))) { cocuk.unshift(ozellik); ozellik = null; }
  for (const [ad, d] of Object.entries(ozellik ?? {})) {
    if (d === undefined || d === null || d === false) continue;
    if (ad.startsWith('on')) o.addEventListener(ad.slice(2), d);
    else if (ad === 'class') o.className = [o.className, d].filter(Boolean).join(' ');
    else if (ad === 'style') Object.assign(o.style, d);
    else if (ad === 'dataset') Object.assign(o.dataset, d);
    else if (ad in o && !['list', 'form', 'role'].includes(ad)) o[ad] = d;
    else o.setAttribute(ad, d === true ? '' : d);
  }
  o.append(...cocuk.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return o;
}

export const dugme = (metin, onclick, { ikon, sinif = '', baslik, ...diger } = {}) =>
  h('button', { type: 'button', class: `dugme ${sinif}`, onclick, title: baslik, 'aria-label': metin ? null : baslik, ...diger }, ikon && simge(ikon), metin && h('span', metin));

// ---- zaman ----

const SAAT = new Intl.DateTimeFormat('tr', { hour: '2-digit', minute: '2-digit' });
const GUN = new Intl.DateTimeFormat('tr', { day: 'numeric', month: 'long' });
const GUN_YIL = new Intl.DateTimeFormat('tr', { day: 'numeric', month: 'long', year: 'numeric' });
const gunNo = (t) => { const d = new Date(t); return Math.floor((d - d.getTimezoneOffset() * 60000) / 864e5); };

export function gunAdi(t) {
  const fark = gunNo(Date.now()) - gunNo(t);
  if (fark === 0) return 'Bugün';
  if (fark === 1) return 'Dün';
  return (new Date(t).getFullYear() === new Date().getFullYear() ? GUN : GUN_YIL).format(t);
}
export const saat = (t) => SAAT.format(t);
export const zaman = (t) => `${gunAdi(t)} ${saat(t)}`;
export function sure(sn) {
  const s = Math.max(0, sn), d = Math.floor(s / 60);
  return `${d}:${(s - d * 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
}

// ---- bildirim, soru, menü ----

let bildirimKutusu;
export function bildir(metin, { tur = '', eylem, is, ms = 5000 } = {}) {
  bildirimKutusu ??= document.body.appendChild(h('div.bildirimler', { role: 'status', 'aria-live': 'polite' }));
  const k = h('div.bildirim', { class: tur }, h('span', metin), eylem && h('button.metin-dugme', { type: 'button', onclick: () => { k.remove(); is(); } }, eylem));
  bildirimKutusu.append(k);
  while (bildirimKutusu.children.length > 2) bildirimKutusu.firstChild.remove();
  setTimeout(() => k.remove(), ms);
}
export const hataBildir = (e) => bildir(e?.message ?? String(e), { tur: 'hatali', ms: 9000 });

/** Düğme işleri için: hata olursa sessizce yutmaz, ekranda söyler. */
export const guvenli = (is) => async (...v) => { try { return await is(...v); } catch (e) { hataBildir(e); } };

function kutu(icerik, sonuc) {
  return new Promise((coz) => {
    const d = h('dialog.kutu', { onclose: () => { d.remove(); coz(d.deger ?? sonuc); }, onclick: (e) => { if (e.target === d) d.close(); } });
    d.bitir = (v) => { d.deger = v; d.close(); };
    d.append(icerik(d));
    document.body.append(d);
    d.showModal();
  });
}

export const sor = ({ baslik, metin, tamam: t, tehlikeli }) => kutu((d) => h('form', { method: 'dialog', onsubmit: () => { d.deger = true; } },
  h('h2', baslik), metin && h('p', metin),
  h('div.kutu-alt', dugme('Vazgeç', () => d.close()), h('button.dugme', { type: 'submit', class: tehlikeli ? 'tehlikeli' : 'ana', autofocus: true }, t))), false);

export const yazdir = ({ baslik, metin, deger = '', tamam: t, cokSatir, yer }) => kutu((d) => {
  const g = h(cokSatir ? 'textarea' : 'input', { value: deger, rows: 4, placeholder: yer ?? '', 'aria-label': baslik, autofocus: true });
  if (cokSatir) g.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); d.bitir(g.value); } });
  setTimeout(() => { g.focus(); g.select(); });
  return h('form', { onsubmit: (e) => { e.preventDefault(); d.bitir(g.value); } }, h('h2', baslik), metin && h('p', metin), g,
    h('div.kutu-alt', dugme('Vazgeç', () => d.close()), h('button.dugme.ana', { type: 'submit' }, t)));
}, null);

let acikMenu;
export function menu(x, y, ogeler) {
  acikMenu?.remove();
  const onceki = document.activeElement;
  const kapat = () => { m.remove(); acikMenu = null; removeEventListener('pointerdown', disari, true); if (onceki?.isConnected) onceki.focus(); };
  const disari = (e) => { if (!m.contains(e.target)) kapat(); };
  const m = h('div.menu', { role: 'menu', onkeydown: (e) => {
    const l = [...m.querySelectorAll('button')], i = l.indexOf(document.activeElement);
    if (e.key === 'Escape') kapat();
    else if (e.key === 'ArrowDown') l[(i + 1) % l.length].focus();
    else if (e.key === 'ArrowUp') l[(i - 1 + l.length) % l.length].focus();
    else return;
    e.preventDefault(); e.stopPropagation();
  } }, ogeler.filter(Boolean).map((o) => h('button', { type: 'button', role: 'menuitem', class: o.tehlikeli ? 'tehlikeli' : '', onclick: () => { kapat(); guvenli(o.is)(); } }, o.ikon && simge(o.ikon), o.ad)));
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 8)) + 'px';
  m.querySelector('button')?.focus();
  addEventListener('pointerdown', disari, true);
  acikMenu = m;
}

export function geciktir(is, ms) {
  let z;
  const f = (...v) => { clearTimeout(z); z = setTimeout(() => is(...v), ms); };
  f.iptal = () => clearTimeout(z);
  return f;
}
