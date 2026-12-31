// Arayüzün bildiği her şey: dosya özetleri, ayarlar ve ana sürece giden çağrılar.
import { Cozucu } from '../ortak/cozucu.js';
import { anahtar, sadelestir } from '../ortak/metin.js';
import { adDizini } from '../ortak/otobag.js';

export const cozucu = new Cozucu();
export const durum = { kokler: [], klasorler: [], ayar: {}, notlar: '', kasa: '', surum: '', hazir: false, oto: [] };
export const cagir = (ad, ...veri) => window.kasa.cagir(ad, ...veri);

const olaylar = new EventTarget();
/** Aboneliği bitiren işlevi döndürür. */
export function dinle(ad, is) {
  const f = (e) => is(e.detail);
  olaylar.addEventListener(ad, f);
  return () => olaylar.removeEventListener(ad, f);
}
export const yay = (ad, veri) => olaylar.dispatchEvent(new CustomEvent(ad, { detail: veri }));

export async function basla() {
  window.kasa.dinle('degisti', (d) => {
    for (const y of d.silinen) cozucu.sil(y);
    for (const k of d.degisen) cozucu.koy(k);
    if (d.klasorler) durum.klasorler = d.klasorler;
    durum.kokler = d.kokler;
    dizin = null; otoTazele();
    yay('degisti', d);
  });
  window.kasa.dinle('gecmis', (k) => yay('gecmis', k));
  window.kasa.dinle('hata', (m) => yay('hata', m));
  window.kasa.dinle('hazir', () => { durum.hazir = true; yay('hazir'); });
  const b = await cagir('baslangic');
  for (const d of b.dosyalar) cozucu.koy(d);
  Object.assign(durum, { kokler: b.kokler, klasorler: b.klasorler, ayar: b.ayar, notlar: b.notlar, kasa: b.kasa, surum: b.surum, hazir: durum.hazir || b.hazir });
  otoTazele(0);
}

let dizin = null, otoZaman;
/** Yazı alanında geçen not adlarını bulmak için; dosyalar değişince yeniden kurulur. */
export const adlarDizini = () => (durum.ayar.oto ? (dizin ??= adDizini([...cozucu.dosyalar.values()].filter((d) => d.tur === 'not' && d.kokTur !== 'hafiza' && !d.veri?.tur).map((d) => d.ad))) : null);
/** Kendiliğinden kurulan bağları ana süreçten ister. Yazarken her tuşta değil, durulunca. */
export function otoTazele(ms = 450) {
  clearTimeout(otoZaman);
  otoZaman = setTimeout(async () => { try { durum.oto = await cagir('otoBaglar'); yay('oto'); } catch (e) { yay('hata', e.message); } }, ms);
}

export async function ayarla(d) { durum.ayar = { ...durum.ayar, ...d }; yay('ayar'); await cagir('ayarYaz', d); }

export const medyaUrl = (yol, surum) => `kasa://uygulama/dosya/${yol.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')}${surum ? `?v=${Math.round(surum)}` : ''}`;
export const ayniYol = (a, b) => !!a && !!b && anahtar(a) === anahtar(b);
export const dosyaAdi = (yol) => yol.split(/[\\/]/).pop();
export const klasoru = (yol) => yol.replace(/[\\/][^\\/]*$/, '');

const diskte = new Map(); // anahtar(yol) -> { var, t }
/**
 * Listede olmayan bir dosya diskte duruyor mu? Cevap sonradan gelir, değişirse 'diskte' olayı yayılır.
 * O ana kadar bağlı klasörlerin içindeki silinmiş, dışındaki duruyor sayılır.
 */
export function dosyaVar(yol) {
  const a = anahtar(yol); if (cozucu.al(yol)) return true;
  const icinde = durum.kokler.some((k) => a.startsWith(anahtar(k.yol) + '/')), k = diskte.get(a) ?? { var: !icinde, t: 0 }; diskte.set(a, k);
  if (Date.now() - k.t > 5000) { k.t = Date.now(); cagir('medyaBilgi', yol).then((b) => { if (!!b !== k.var) { k.var = !!b; yay('diskte'); } }, () => {}); }
  return k.var;
}

export const turu = (d) => sadelestir(String(d.veri?.tur ?? ''));
export const durumu = (d) => sadelestir(String(d.veri?.durum ?? ''));

const tarih = (d) => String(d.veri?.tarih ?? '');
export const isaretler = () => [...cozucu.dosyalar.values()].filter((d) => turu(d) === 'isaret').sort((a, b) => tarih(a).localeCompare(tarih(b)) || a.degisti - b.degisti);
export const kararlar = () => [...cozucu.dosyalar.values()].filter((d) => turu(d) === 'karar').sort((a, b) => tarih(b).localeCompare(tarih(a)) || b.degisti - a.degisti);
export const dosyaninIsaretleri = (yol) => isaretler().filter((d) => ayniYol(d.veri.dosya, yol));

/** İşaretin evresi. Claude Türkçe harfsiz yazsa da ("yapildi") tanınır. */
export function evre(d) {
  const s = durumu(d);
  if (s === 'yapildi') return 'bekliyor';
  if (s === 'onaylandi') return 'bitti';
  if (s === 'ders') return 'ders';
  return 'acik';
}
