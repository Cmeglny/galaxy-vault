// Not metniyle ilgili saf işlevler: dosya sistemine dokunmaz, bu yüzden kolay test edilir.
import YAML from 'yaml';

export const NOT_UZANTILARI = new Set(['.md', '.txt']);
export const RESIM = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.avif']);
export const MODEL = new Set(['.glb', '.gltf', '.obj', '.fbx', '.stl']);
export const SES = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.opus']);
export const VIDEO = new Set(['.mp4', '.webm', '.mov', '.mkv', '.m4v']);

export function uzanti(yol) {
  const m = /\.[^.\\/]+$/.exec(yol);
  return m ? m[0].toLowerCase() : '';
}

export function dosyaTuru(yol) {
  const u = uzanti(yol);
  if (NOT_UZANTILARI.has(u)) return 'not';
  if (RESIM.has(u)) return 'resim';
  if (MODEL.has(u)) return 'model';
  if (SES.has(u)) return 'ses';
  if (VIDEO.has(u)) return 'video';
  return null;
}

/** Baştaki `---` bloğunu ayırır. Bozuk YAML notu açılmaz yapmaz: ham haliyle bırakılır. */
export function onBilgiAyir(metin) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(metin);
  if (!m) return { veri: {}, govde: metin, ham: '', bozuk: false };
  try {
    const veri = YAML.parse(m[1]);
    const duz = veri && typeof veri === 'object' && !Array.isArray(veri);
    return { veri: duz ? veri : {}, govde: metin.slice(m[0].length), ham: m[0], bozuk: false };
  } catch {
    return { veri: {}, govde: metin.slice(m[0].length), ham: m[0], bozuk: true };
  }
}

export function onBilgiYaz(veri, govde) {
  const temiz = Object.fromEntries(Object.entries(veri).filter(([, d]) => d !== undefined && d !== null));
  return `---\n${YAML.stringify(temiz, { lineWidth: 0 })}---\n${govde}`;
}

/** Yalnızca verilen alanları değiştirir; diğer satırlara (sıra, tırnak, yorum) dokunmaz. */
export function onBilgiGuncelle(metin, degisen) {
  const { ham, govde, bozuk } = onBilgiAyir(metin);
  if (bozuk) throw new Error('Notun başındaki bilgi bölümü bozuk, elle düzeltilmesi gerekiyor.');
  if (!ham) return onBilgiYaz(degisen, '\n' + govde);
  const belge = YAML.parseDocument(ham.replace(/^---\r?\n/, '').replace(/\r?\n---[ \t]*(\r?\n)?$/, ''));
  for (const [ad, deger] of Object.entries(degisen)) {
    if (deger === undefined || deger === null) belge.delete(ad);
    else belge.set(ad, deger);
  }
  return `---\n${belge.toString({ lineWidth: 0 })}---\n${govde}`;
}

/** Kod bloklarını aynı uzunlukta boşlukla örter: konumlar kaymaz, içindeki [[...]] bağlantı sayılmaz. */
export function koduOrt(metin) {
  const bosluk = (s) => s.replace(/[^\n]/g, ' ');
  return metin
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?(?:^\1[^\n]*$|(?![\s\S]))/gm, bosluk)
    .replace(/`[^`\n]+`/g, bosluk);
}

const BAGLANTI = /(!?)\[\[([^\[\]\n|#]*)(#[^\[\]\n|]*)?(?:\|([^\[\]\n]*))?\]\]/g;

export function baglantilariBul(metin) {
  const sonuc = [];
  for (const m of koduOrt(metin).matchAll(BAGLANTI)) {
    const hedef = m[2].trim();
    if (!hedef && !m[3]) continue;
    sonuc.push({ bas: m.index, son: m.index + m[0].length, gomulu: m[1] === '!', hedef, baslik: (m[3] || '').slice(1).trim(), gorunen: m[4]?.trim() || '' });
  }
  return sonuc;
}

export function etiketleriBul(govde, veri = {}) {
  const kume = new Set();
  const ekle = (e) => { const t = String(e).trim().replace(/^#/, ''); if (t) kume.add(t.toLocaleLowerCase('tr')); };
  const alan = veri.etiketler ?? veri.tags;
  if (Array.isArray(alan)) alan.forEach(ekle);
  else if (typeof alan === 'string') alan.split(/[,\s]+/).forEach(ekle);
  // Renk kodları (#1b2321) etiket değildir: en az bir harfle başlamalı ve salt onaltılık olmamalı.
  for (const m of koduOrt(govde).matchAll(/(?:^|[\s(])#([\p{L}][\p{L}\p{N}_/-]*)/gmu)) {
    if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(m[1])) ekle(m[1]);
  }
  return [...kume];
}

export function basliklariBul(metin) {
  const sonuc = [];
  const ortulu = koduOrt(metin);
  for (const m of ortulu.matchAll(/^(#{1,6})[ \t]+(.+?)[ \t]*#*$/gm)) {
    sonuc.push({ seviye: m[1].length, metin: metin.slice(m.index + m[1].length, m.index + m[0].length).trim().replace(/\s+#+$/, ''), konum: m.index });
  }
  return sonuc;
}

export function adBul(yol) {
  const son = yol.split(/[\\/]/).pop();
  return NOT_UZANTILARI.has(uzanti(son)) ? son.slice(0, -uzanti(son).length) : son;
}

/** Dosya yolu karşılaştırması. Windows gibi davranır: I ile i aynı, ı ile i farklıdır. */
export const anahtar = (s) => s.normalize('NFC').replace(/\\/g, '/').replace(/İ/g, 'i\u0307').toLowerCase();

/** Arama için: büyük/küçük harf ve Türkçe harf farkını yok sayar (İşaret = isaret). Uzunluğu korur. */
export function sadelestir(s) {
  let c = '';
  for (const h of s.normalize('NFC')) {
    const k = h.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace('ı', 'i');
    c += k.length === h.length ? k : h;
  }
  return c;
}

/** Bir not taşınınca ona giden bağlantıların yeni halini yazar. `eslesir(hedef)` hangi bağlantının değişeceğine karar verir. */
export function baglantilariDegistir(metin, eslesir, yeniHedef) {
  let cikti = '', son = 0, sayi = 0;
  for (const b of baglantilariBul(metin)) {
    if (!b.hedef || !eslesir(b.hedef)) continue;
    cikti += metin.slice(son, b.bas) + `${b.gomulu ? '!' : ''}[[${yeniHedef}${b.baslik ? '#' + b.baslik : ''}${b.gorunen ? '|' + b.gorunen : ''}]]`;
    son = b.son; sayi++;
  }
  return { metin: cikti + metin.slice(son), sayi };
}

const YASAK = /[<>:"/\\|?*\u0000-\u001f#^[\]]/g;
export function guvenliAd(ad, bos = 'Adsız') {
  let t = ad.normalize('NFC').replace(YASAK, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 80).trim();
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(t)) t += '_';
  return t || bos;
}

export function yerelTarih(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return { gun: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, saat: `${p(d.getHours())}:${p(d.getMinutes())}` };
}
