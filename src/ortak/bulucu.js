// Not içinde bulma ve değiştirme: hangi yazının eşleştiğine burada karar verilir, ekranı src/ui/bul.js çizer.

const HARF = '[\\p{L}\\p{N}_]';
/** Bir harfin büyüğü ve küçüğü, Türkçe kuralla da: i → i, I, İ · ı → ı, I. Uzunluğu değişenler (ß → SS) alınmaz. */
const esler = (h) => [...new Set([h, h.toLowerCase(), h.toUpperCase(), h.toLocaleLowerCase('tr'), h.toLocaleUpperCase('tr')])].filter((x) => [...x].length === 1);

/** Yazılan sözden arama deseni. kalip: söz düzenli ifadedir; hatalıysa SyntaxError fırlatır. */
export function desen(sorgu, { harf = false, kelime = false, kalip = false } = {}) {
  if (!sorgu) return null;
  let d = sorgu;
  if (!kalip) d = [...sorgu.normalize('NFC')].map((h) => { const l = harf ? [h] : esler(h); return l.length > 1 ? `[${l.join('')}]` : h.replace(/[\\^$.*+?()[\]{}|/]/, '\\$&'); }).join('');
  else new RegExp(d, 'u'); // kelime sınırıyla sarılınca hatası gizlenmesin
  if (kelime) d = `(?<!${HARF})(?:${d})(?!${HARF})`;
  return new RegExp(d, kalip && !harf ? 'gmui' : 'gmu');
}

/** Metindeki eşleşmeler: [{ bas, son }]. Boş eşleşme (örneğin x*) sayılmaz. */
export function eslesmeler(metin, re, sinir = Infinity) {
  const l = [];
  if (re) for (const m of metin.matchAll(re)) { if (m[0]) l.push({ bas: m.index, son: m.index + m[0].length }); if (l.length >= sinir) break; }
  return l;
}

/** Eşleşmenin yerine yazılacak söz. Yalnızca kalıpla aramada $1, $& ve $$ anlam taşır. */
export function yerineYaz(metin, e, re, yerine, kalip) {
  if (!kalip) return yerine;
  const tek = new RegExp(re.source, re.flags.replace('g', 'y')); tek.lastIndex = e.bas;
  const m = tek.exec(metin);
  return m ? yerine.replace(/\$(\$|&|\d)/g, (_t, k) => (k === '$' ? '$' : k === '&' ? m[0] : m[k] ?? '')) : yerine;
}
