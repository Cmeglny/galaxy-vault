// Notları kendiliğinden bağlar. Dosyalara dokunmaz: bağlar her seferinde metinden hesaplanır.
// 1) Bir notta başka bir notun adı geçiyorsa (Türkçe ekleriyle birlikte). 2) İki not aynı seyrek kelimeleri paylaşıyorsa.
import { koduOrt, onBilgiAyir, sadelestir } from './metin.js';

const KELIME = /[\p{L}\p{N}]+/gu;

// Sadeleşmiş harflerle (ı=i, ü=u, ğ=g) sık kullanılan ekler.
const EK = 'l[ae]r|[iu]m[iu]z|[iu]n[iu]z|s[iu]n?|y?[iu]m|n?[iu]n|y?[iu]|y?[ae]|n[iu]|n[ae]|n?d[ae]n?|t[ae]n?|yl[ae]|l[ae]|l[iu]k?|s[iu]z|c[iu]|c[ae]|ki|d[iu]r|t[iu]r|m|n';
const EKLER = { 4: new RegExp(`^(?:${EK}){1,2}$`), 5: new RegExp(`^(?:${EK}){1,4}$`) };
const YUMUSAK = { k: 'g', p: 'b', t: 'd' };

/** "alisverisin" kelimesi "alisveris" adının ekli hali mi? Kısa adlarda ek aranmaz: "kar" her "kara"ya bağlanmasın. */
export function ekliMi(kelime, ad) {
  if (kelime === ad) return true;
  if (ad.length < 4 || kelime.length <= ad.length || /^\d+$/.test(ad)) return false;
  const kural = EKLER[Math.min(5, ad.length)];
  if (kelime.startsWith(ad)) return kural.test(kelime.slice(ad.length));
  const y = YUMUSAK[ad.at(-1)];
  if (y && kelime.startsWith(ad.slice(0, -1) + y)) { const ek = kelime.slice(ad.length); return /^[aeiu]/.test(ek) && kural.test(ek); }
  return false;
}

// Bu adlar cümle içinde sıradan kelime olarak geçer, bağ sayılmaz.
const SIRADAN = /^(?:adsiz(?: \d+)?|claude|readme|memory|buradan basla|notlar?|not|liste|plan|todo|yeni not|genel|diger|[\d\s.:-]+)$/;

/** adlar: not adları. Dönen dizin adGecisleri() içindir. */
export function adDizini(adlar) {
  const dizin = new Map();
  for (const ad of new Set(adlar)) {
    const sade = sadelestir(ad).trim(), k = sade.match(KELIME);
    if (!k || SIRADAN.test(sade) || (k.length === 1 && k[0].length < 3)) continue;
    const a = k[0].slice(0, 3);
    if (!dizin.has(a)) dizin.set(a, []);
    dizin.get(a).push({ ad, k });
  }
  for (const l of dizin.values()) l.sort((x, y) => y.k.length - x.k.length || y.k.at(-1).length - x.k.at(-1).length); // önce en uzun ad
  return dizin;
}

/** Metinde geçen not adları: [{ bas, son, ad }]. Zaten [[bağlantı]] olan yerler, kod ve adresler atlanır. */
export function adGecisleri(metin, dizin) {
  if (!dizin.size || metin.normalize('NFC').length !== metin.length) return [];
  const bosluk = (s) => ' '.repeat(s.length);
  const sade = sadelestir(koduOrt(metin).replace(/!?\[\[[^\]\n]*\]\]/g, bosluk).replace(/https?:\/\/\S+/g, bosluk));
  const t = [...sade.matchAll(KELIME)].map((m) => ({ k: m[0], b: m.index, s: m.index + m[0].length })), sonuc = [];
  for (let i = 0; i < t.length; i++) {
    for (const { ad, k } of dizin.get(t[i].k.slice(0, 3)) ?? []) {
      let uyar = true;
      for (let j = 0; j < k.length && uyar; j++) {
        const x = t[i + j];
        uyar = !!x && (j === k.length - 1 ? ekliMi(x.k, k[j]) : x.k === k[j]) && (j === 0 || /^[ \t'’-]{1,2}$/.test(sade.slice(t[i + j - 1].s, x.b)));
      }
      if (!uyar) continue;
      sonuc.push({ bas: t[i].b, son: t[i + k.length - 1].s, ad });
      i += k.length - 1;
      break;
    }
  }
  return sonuc;
}

const DUR = new Set(('ancak artik asagi ayni ayrica bana bazen bazi belki beni benim beri biraz birbi birca biri birin birka birla birli boyle buna bunda bundan bunla bunlar bunu bunun burad butun cunku daha defa degil diger diye dolay dogru ederi eden edere ediyo edili elbet eger fakat falan filan gerek geri gibi gore haline halde hangi hatta hemen hepsi herha herke hicbi icere icin icind icine iki ilgil ilk ise iste iyice kadar karsi kendi kere kez kisa kucuk mesel mumku nasil neden nedenl nerede nereye niye olan olara olarak oldu oldug olma olmad olmal olmas olmay olsun olup olur olursa oluyo onceki onceli once onlar onu onun orada oyle oysa ozell pek rahat sadec sana sanki sekil sekild seni senin sey seyle sonra sonrak suan suna sunla sunu tabii tamam tane tekra tekrar tum tumu uzere uzeri var vardi varsa veya yalni yani yapac yapan yapar yapil yapma yapti yaptim yapiyo yeni yerin yerine yine yoksa yuzde yuzden zaman zaten about after also because been before from have into more only other same some such than that their them then there these they this were what when where which while will with would your').split(' '));

const kok = (k) => k.slice(0, 5);

/** Notun konusunu anlatan kökler ve ağırlıkları. Türkçede ilk beş harf iyi bir kök yerine geçer. */
export function konuKokleri(ad, metin, etiketler = []) {
  const { govde } = onBilgiAyir(metin), say = new Map(), ornek = new Map();
  const temiz = koduOrt(govde).replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, ' $1 ').replace(/https?:\/\/\S+/g, ' ').replace(/\*\*Neden:\*\*/g, ' ');
  const ekle = (yazi, kat) => {
    for (const m of yazi.normalize('NFC').matchAll(KELIME)) {
      const k = sadelestir(m[0]);
      if (k.length < 4 || /\d/.test(k) || DUR.has(k) || DUR.has(kok(k))) continue;
      const r = kok(k); say.set(r, (say.get(r) ?? 0) + kat);
      const puan = (x) => x.length + (/^\p{Lu}/u.test(x) ? 20 : 0); // gösterirken cümle ortasındaki kısa hali yeğlenir
      if (!ornek.has(r) || puan(m[0]) < puan(ornek.get(r))) ornek.set(r, m[0]);
    }
  };
  ekle(temiz, 1); ekle(ad, 3);
  for (const e of etiketler) { const r = `#${sadelestir(e)}`; say.set(r, 4); ornek.set(r, `#${e}`); }
  return { say, ornek };
}

const EN_COK = 3; // bir nottan konu benzerliğiyle çıkan en çok bağ

/** notlar: [{ id, kokler }]. Dönen: [{ a, b, neden: [kelime…] }] */
export function konuBaglari(notlar) {
  const N = notlar.length;
  if (N < 2) return [];
  const df = new Map();
  for (const n of notlar) for (const r of n.kokler.say.keys()) df.set(r, (df.get(r) ?? 0) + 1);
  const sinir = Math.max(3, N * 0.2), idf = (r) => Math.log((N + 1.5) / (df.get(r) + 0.5));
  const ters = new Map();
  const v = notlar.map((n, i) => {
    let boy = 0; const w = new Map();
    for (const [r, c] of n.kokler.say) {
      const x = (1 + Math.log(c)) * idf(r); boy += x * x;
      if (df.get(r) < 2 || df.get(r) > sinir) continue; // her yerde geçen kelime konu anlatmaz
      w.set(r, x);
      if (!ters.has(r)) ters.set(r, []);
      ters.get(r).push(i);
    }
    return { w, boy: Math.sqrt(boy) || 1 };
  });
  const aday = [];
  for (let i = 0; i < N; i++) {
    const puan = new Map();
    for (const [r, x] of v[i].w) for (const j of ters.get(r)) if (j > i) { const p = puan.get(j) ?? { t: 0, k: [] }; const g = x * v[j].w.get(r); p.t += g; p.k.push([r, g]); puan.set(j, p); }
    for (const [j, p] of puan) {
      const benzer = p.t / (v[i].boy * v[j].boy), etiketli = p.k.some(([r]) => r[0] === '#');
      if (p.k.length + (etiketli ? 2 : 0) < 3 || benzer < (p.k.length >= 6 ? 0.1 : 0.16)) continue;
      aday.push({ i, j, benzer, neden: p.k.sort((x, y) => y[1] - x[1]).slice(0, 3).map(([r]) => notlar[i].kokler.ornek.get(r)) });
    }
  }
  const dolu = new Array(N).fill(0), sonuc = [];
  for (const { i, j, benzer, neden } of aday.sort((x, y) => y.benzer - x.benzer)) {
    if (dolu[i] >= EN_COK || dolu[j] >= EN_COK) continue;
    dolu[i]++; dolu[j]++; sonuc.push({ a: notlar[i].id, b: notlar[j].id, benzer, neden });
  }
  return sonuc;
}
