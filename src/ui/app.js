import './gorunum.css';
import { ayarla, ayniYol, basla, cagir, cozucu, dinle, durum, evre, isaretler, otoTazele, yay } from './durum.js';
import { bildir, dugme, guvenli, h, hataBildir, simge, sor } from './yardim.js';
import { agac } from './agac.js';
import { paletAc } from './palet.js';
import { notGorunumu } from './notGorunumu.js';
import { dosyaGorunumu } from './izleyici.js';
import { isaretlerGorunumu } from './isaretler.js';
import { kararlarGorunumu } from './kararlar.js';
import { hafizaGorunumu } from './hafizaGorunumu.js';
import { gecmisGorunumu } from './gecmisGorunumu.js';
import { haritaGorunumu } from './harita.js';
import { anahtar, dosyaTuru, uzanti } from '../ortak/metin.js';
import { acilis, hareketAyarla, isinKur, kayanYildizlar, sirayla, yoldas } from './hareket.js';
import { GEZEGENLER, Uzay } from './uzay.js';
import { canliKur } from './canliGosterge.js';
import { bekleyenler, birakAc } from './birak.js';
import { cizimi, TEMALAR, temaAdi } from './temalar.js';

function ayarlarGorunumu(kap) {
  const ic = h('div.gorunum-ic.ayarlar');
  kap.append(h('header.gorunum-bas', h('h1', 'Ayarlar')), h('div.kaydir', ic));
  const ekle = guvenli(async () => { bildir('Büyük klasörlerin okunması biraz sürebilir.', { ms: 2500 }); const k = await cagir('klasorBagla'); if (k) { bildir(`"${k.ad}" eklendi, sol listede görünüyor.`); ciz(); } });
  const ciz = () => {
    const bagli = durum.kokler.filter((k) => k.tur === 'bagli');
    ic.replaceChildren(
      h('section', h('h2', 'Görünüm'),
        h('div.galaksiler', { role: 'group', 'aria-label': 'Tema' }, Object.entries(TEMALAR).map(([a, T]) => h('button', { type: 'button', dataset: { tema: a }, 'aria-pressed': String(temaAdi(durum.ayar.galaksi) === a), onclick: async (e) => { for (const d of e.currentTarget.parentElement.children) d.setAttribute('aria-pressed', String(d === e.currentTarget)); galaksiSec(a, true); await ayarla({ galaksi: a }); } }, h('img', { src: `cizim/onizleme/${a}.webp`, alt: '', loading: 'lazy' }), h('span', h('strong', T.ad), h('span.soluk', T.soz))))),
        h('label.ayar', h('span', 'Hareketli gökyüzü'), h('input', { type: 'checkbox', checked: durum.ayar.hareket, onchange: (e) => { hareketSec(e.target.checked); ayarla({ hareket: e.target.checked }); } }), h('span.soluk', 'Kapatınca gezegenler ve yıldızlar durur, bilgisayar daha az yorulur.')),
        h('label.ayar', h('span', 'Not yazısının boyu'), h('input', { type: 'range', min: 13, max: 22, step: 1, value: durum.ayar.yaziBoyu, oninput: (e) => { yaziBoyu(e.target.value); e.target.nextSibling.textContent = `${e.target.value} px`; }, onchange: (e) => ayarla({ yaziBoyu: Number(e.target.value) }) }), h('output', `${durum.ayar.yaziBoyu} px`))),
      h('section', h('h2', 'Bağlar'), h('label.ayar', h('span', 'Notları kendiliğinden bağla'), h('input', { type: 'checkbox', checked: durum.ayar.oto, onchange: async (e) => { await ayarla({ oto: e.target.checked }); otoTazele(0); } }), h('span.soluk', 'Bir notta başka bir notun adı geçince ya da iki not aynı konudan söz edince bağ kurulur. Yazdıklarına dokunulmaz.'))),
      h('section', h('h2', 'Claude'), h('label.ayar', h('span', 'Kullandığı notları göster'), h('input', { type: 'checkbox', checked: durum.ayar.canli, onchange: (e) => ayarla({ canli: e.target.checked }) }), h('span.soluk', 'Claude bir notu okurken ya da yazarken o not ışıldar. Bunun için Claude\'un bu bilgisayardaki oturum kayıtlarına bakılır, hiçbir yere gönderilmez.'))),
      h('section', h('h2', 'Bağlı klasörler'), h('p.soluk', 'Başka bir klasörün (örneğin bir projenin) notlarını, modellerini ve seslerini de burada görmek istersen bağla. Dosyalar yerinden oynamaz.'),
        bagli.map((k) => h('div.ayar', h('span', h('strong', k.ad), h('span.soluk.yol', k.yol)), dugme('Çıkar', guvenli(async () => { await cagir('klasorCikar', k.yol); ciz(); }), { sinif: 'kucuk' }))), dugme('Klasör bağla', ekle, { ikon: 'klasorEkle' })),
      h('section', h('h2', 'Yerler'), h('div.ayar', h('span', h('strong', 'Notların'), h('span.soluk.yol', durum.notlar)), dugme('Klasörü aç', () => cagir('klasordeGoster', durum.notlar), { sinif: 'kucuk' })),
        h('p.soluk', 'Yedek almak için bu klasörü kopyalaman yeter. Notlar düz metin dosyasıdır, başka programlarla da açılır.')),
      h('p.soluk', `Galaxy Vault ${durum.surum}`));
  };
  ciz();
  return { yokEt: dinle('degisti', () => { if (!ic.contains(document.activeElement)) ciz(); }) };
}

const GORUNUMLER = { not: notGorunumu, dosya: dosyaGorunumu, isaretler: isaretlerGorunumu, kararlar: kararlarGorunumu, hafiza: hafizaGorunumu, gecmis: gecmisGorunumu, harita: haritaGorunumu, ayarlar: ayarlarGorunumu };
const GEZINTI = [['isaretler', 'İşaretler', 'isaret'], ['kararlar', 'Kararlar', 'karar'], ['hafiza', 'Hafıza', 'hafiza'], ['gecmis', 'Geçmiş', 'gecmis'], ['harita', 'Harita', 'harita']];

const yaziBoyu = (b) => document.documentElement.style.setProperty('--not-boyu', `${b}px`);

const govde = h('main', { id: 'govde' }), agacKap = h('div.agac', { role: 'navigation', 'aria-label': 'Notlar' });
const geriD = dugme('', () => gez(-1), { ikon: 'geri', sinif: 'simgeli', baslik: 'Geri (Alt+Sol)' }), ileriD = dugme('', () => gez(1), { ikon: 'ileri', sinif: 'simgeli', baslik: 'İleri (Alt+Sağ)' });
const yanD = dugme('', () => { ayarla({ yanPanel: !durum.ayar.yanPanel }); yay('yanPanel'); }, { ikon: 'panel', sinif: 'simgeli', baslik: 'Yan paneli aç ya da kapat' });
const gezinti = h('nav.gezinti', { 'aria-label': 'Ekranlar' }, GEZINTI.map(([g, ad, ikon]) => h('button', { type: 'button', dataset: { g }, onclick: () => git({ g }) }, h('i.gz', { dataset: { gezegen: g } }), h('span', ad), h('span.sayi', { hidden: true }))));
// Gezegenlerin üstünde durduğu yörünge: sıra yüksekliği 46, yay sağa doğru.
gezinti.insertAdjacentHTML('afterbegin', '<svg class="yorunge" viewBox="0 0 90 230" width="90" height="230"><path d="M29 23Q67 115 29 207"/><path d="M10 -14Q92 115 10 244"/></svg>');

let yigin = [], yerim = -1, aktif = null, agacim = null, degisim = Promise.resolve();
const rota = () => yigin[yerim] ?? { g: '' };

let sonlar = [];
try { sonlar = JSON.parse(localStorage.getItem('sonlar')) ?? []; } catch { /* bozuk kayıt: boş başla */ }

let uzay = null, arkadas = null;
function galaksiSec(a, atla) {
  a = temaAdi(a); document.documentElement.dataset.galaksi = a; document.querySelector('.amblem')?.setAttribute('src', `cizim/${cizimi(a, 'amblem')}.webp`);
  uzay?.palet(a).catch(hataBildir); if (atla) uzay?.atla(0.8); arkadas?.giyin();
}
const hareketSec = (a) => { hareketAyarla(a); uzay?.hareket(a); };

/** Her klasörün kendi gezegeni vardır: aynı klasördeki notlarda hep aynı gezegen doğar. */
function notGezegeni(yol) {
  const k = cozucu.al(yol), ad = k?.bag.includes('/') ? k.bag.split('/')[0] : ''; let t = 7;
  for (const c of ad) t = (t * 31 + c.codePointAt(0)) >>> 0;
  return ad ? Object.keys(GEZEGENLER)[t % 6] : 'hafiza';
}

/** Açılan ekrana göre gökyüzünü düzenler: hangi gezegen, ne kadar karanlık, galaksi görünsün mü. */
function gokyuzu(r, degisti) {
  if (!uzay) return;
  const not = r.g === 'not', yer = GEZEGENLER[r.g] && !(r.g === 'hafiza' && r.yol);
  const slot = (yer || not) && h('i.kahraman', { class: not ? 'dogan' : `k-${r.g}`, 'aria-hidden': 'true' });
  if (slot) govde.append(slot);
  uzay.kahraman(slot ? (not ? notGezegeni(r.yol) : r.g) : null, slot, { isik: not ? 0.62 : 1 });
  uzay.karart(r.g === 'harita' ? govde : govde.querySelector('.not-sayfa, .gorunum-ic, .gecmis, .hafiza, .izleyici, .hafiza-ic') ?? govde, r.g === 'harita' ? 0.3 : r.g === 'dosya' ? 0.5 : 0.68);
  uzay.galaksi(r.g === 'harita' ? govde.querySelector('.harita') : null);
  if (degisti) uzay.atla(not || r.g === 'dosya' ? 0.5 : 1);
}

function duzelt(r) {
  if (r.yol && ['not', 'dosya', 'hafiza'].includes(r.g)) {
    const k = cozucu.al(r.yol);
    if (k?.kokTur === 'hafiza') return { ...r, g: 'hafiza', kok: k.kok };
    if (r.g !== 'hafiza') return { ...r, g: dosyaTuru(r.yol) === 'not' ? 'not' : 'dosya' };
  }
  return r;
}

function git(r, { yerinde = false } = {}) {
  r = duzelt(r);
  if (!yerinde && !r.tazele) {
    const s = rota();
    if (s.g === r.g && ayniYol(s.yol ?? '-', r.yol ?? '-') && r.konum === undefined && !r.baslik && !r.id && !r.kok && !r.isaret) return degisim;
    yigin = [...yigin.slice(0, yerim + 1), r].slice(-60);
    yerim = yigin.length - 1;
  }
  return goster();
}
function gez(yon) { if (yigin[yerim + yon]) { yerim += yon; goster(); } }

let oncekiG;
/** Ekran değişimleri sıraya girer: önceki notun kaydı bitmeden yenisi açılmaz. */
function goster() {
  degisim = degisim.then(async () => {
    const r = rota();
    if (aktif?.cakismaVar?.() && !await sor({ baslik: 'Bu notta karar vermediğin bir çakışma var', metin: 'Şimdi çıkarsan son yazdıkların kaybolur.', tamam: 'Yine de çık', tehlikeli: true })) return;
    try { await aktif?.yokEt?.(); } catch (e) { hataBildir(e); }
    aktif = null;
    govde.replaceChildren();
    delete govde.dataset.hazir;
    govde.dataset.g = r.g;
    aktif = await GORUNUMLER[r.g](govde, r.g === 'harita' ? { ...r, isikli: sonlar[0] } : r);
    gokyuzu(r, !r.tazele && oncekiG !== undefined); oncekiG = r.g;
    acilis(govde, govde.querySelector('.not-ad, .gorunum-bas h1'));
    sirayla(govde.querySelectorAll('.karar, .hafiza-not, .isaret:not(.kucuk)'));
    // Bir kez kullanılan yönlendirmeler: geri gelince imleç yeniden zıplamasın, ad alanı seçilmesin.
    delete r.odakAd; delete r.tazele;
    if (r.g === 'not' || r.g === 'dosya') {
      sonlar = [r.yol, ...sonlar.filter((y) => !ayniYol(y, r.yol))].slice(0, 20);
      localStorage.setItem('sonlar', JSON.stringify(sonlar));
      agacim.goster(r.yol);
    } else agacim.ciz();
    durum.ayar.son = r;
    cagir('ayarYaz', { son: { g: r.g, yol: r.yol, kok: r.kok } }).catch(() => {});
    for (const b of gezinti.querySelectorAll('button')) { if (b.dataset.g === r.g) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    isinTazele(); yay('ekranAcildi');
    yanD.hidden = r.g !== 'not';
    geriD.disabled = yerim <= 0; ileriD.disabled = yerim >= yigin.length - 1;
  }).catch(hataBildir);
  return degisim;
}

let isin = null, birakGoster = () => {};
const gezi = h('div.gezi');
function isinTazele() {
  const g = rota().g;
  isin?.yerlestir(g === 'not' || g === 'dosya' ? agacKap.querySelector('.dal[aria-current]') : null); // gezintide seçimi gezegenin kendisi gösterir
}

function sayilar() {
  const s = gezinti.querySelector('[data-g="isaretler"] .sayi'), l = isaretler(), bekleyen = l.filter((d) => evre(d) === 'bekliyor').length, acik = l.filter((d) => evre(d) === 'acik').length;
  s.hidden = !(bekleyen + acik);
  s.textContent = bekleyen || acik;
  s.classList.toggle('bekliyor', bekleyen > 0);
  s.title = [bekleyen && `${bekleyen} işaret onayını bekliyor`, acik && `${acik} açık işaret`].filter(Boolean).join(', ');
}

const KOMUTLAR = [
  { ikon: 'arti', ad: 'Yeni not', sag: 'Ctrl+N', is: () => agacim.yeniNot() },
  ...GEZINTI.map(([g, ad, ikon], i) => ({ ikon, ad, sag: `Ctrl+${i + 1}`, is: () => git({ g }) })),
  { ikon: 'arti', ad: 'İşaretlenecek dosya aç', is: guvenli(async () => { const y = await cagir('dosyaSec'); if (y) git({ g: 'dosya', yol: y }); }) },
  { ikon: 'birak', ad: 'Claude\'a bırak', sag: 'Ctrl+Shift+N', is: () => birakGoster() },
  { ikon: 'klasorEkle', ad: 'Yeni klasör', is: () => agacim.yeniKlasor(durum.notlar) },
  { ikon: 'ayarlar', ad: 'Ayarlar', is: () => git({ g: 'ayarlar' }) },
];
const ara = (ilk) => paletAc({ komutlar: KOMUTLAR, sonlar: () => sonlar, ilk });

async function calis() {
  await basla();
  document.documentElement.dataset.galaksi = temaAdi(durum.ayar.galaksi);
  const gok = h('div.gok', { 'aria-hidden': 'true' }), dost = arkadas = yoldas(() => birakAc({ dost }));
  const bekleyen = h('span.sayi', { hidden: true }), bekleyenSay = () => { const n = bekleyenler().length; bekleyen.hidden = !n; bekleyen.textContent = n; bekleyen.title = `${n} not Claude'u bekliyor`; };
  birakGoster = (s) => birakAc({ dost, ...s });
  document.body.prepend(gok);
  hareketAyarla(durum.ayar.hareket);
  yaziBoyu(durum.ayar.yaziBoyu);
  document.getElementById('uygulama').append(
    h('div.sol', h('div.marka', h('img.amblem', { src: `cizim/${cizimi(temaAdi(durum.ayar.galaksi), 'amblem')}.webp`, alt: '' }), h('span', 'Galaxy', h('br'), 'Vault'), dugme('', () => agacim.yeniNot(), { ikon: 'arti', sinif: 'simgeli', baslik: 'Yeni not (Ctrl+N)' })), gezi, h('div.sol-alt', h('button.ayar-dugme.birak-dugme', { type: 'button', title: 'Ctrl+Shift+N', onclick: () => birakAc({ dost }) }, simge('birak'), 'Claude\'a bırak', bekleyen), h('button.ayar-dugme', { type: 'button', onclick: () => git({ g: 'ayarlar' }) }, h('i.gz.ufak', { dataset: { gezegen: 'ayarlar' } }), 'Ayarlar'), dost)),
    h('header.ust', geriD, ileriD, h('span.bosluk'), yanD), govde);
  gezi.append(h('button.ara', { type: 'button', onclick: () => ara() }, simge('ara'), h('span', 'Ara'), h('kbd', 'Ctrl K')), gezinti, agacKap);
  isin = isinKur(gezi);
  dinle('agacCizildi', isinTazele);
  dinle('kaydedildi', () => { isin.kaydedildi(); dost.sevin(); });
  addEventListener('resize', isinTazele);
  document.fonts.ready.then(isinTazele);
  try {
    uzay = new Uzay(gok); uzay.hareket(durum.ayar.hareket);
    uzay.hazirla(durum.ayar.galaksi).then(() => { gok.classList.add('hazir'); uzay.baglaKucuk(document.querySelectorAll('[data-gezegen]')); gokyuzu(rota(), false); }).catch(hataBildir);
  } catch (e) { uzay = null; console.warn('Gökyüzü çizilemedi, durgun resim kullanılıyor:', e.message); }
  kayanYildizlar(gok);
  agacim = agac(agacKap, { simdiki: () => rota().yol });

  dinle('git', (r) => git(r));
  dinle('ara', (s) => ara(s));
  dinle('hata', (m) => hataBildir(m));
  dinle('degisti', sayilar);
  dinle('kaydet', () => aktif?.kaydet?.().catch(() => {}));
  dinle('olustur', guvenli(async (ad) => { const k = await cagir('olustur', null, ad, ''); cozucu.koy(k); git({ g: 'not', yol: k.yol }); }));
  dinle('yolDegisti', ({ eski, yeni }) => {
    const a = anahtar(eski), cevir = (y) => (y && (anahtar(y) === a || anahtar(y).startsWith(a + '/')) ? yeni + y.slice(eski.length) : y);
    for (const r of yigin) r.yol = cevir(r.yol);
    sonlar = sonlar.map(cevir);
    agacim.ciz();
    if (rota().g === 'dosya') goster();
  });
  dinle('silindi', (yol) => {
    const a = anahtar(yol), icinde = (y) => y && (anahtar(y) === a || anahtar(y).startsWith(a + '/'));
    if (icinde(rota().yol)) { yigin = yigin.filter((r) => !icinde(r.yol)); yerim = yigin.length - 1; if (yerim < 0) git({ g: 'harita' }); else goster(); }
  });
  sayilar(); bekleyenSay(); dinle('degisti', bekleyenSay); dinle('gelen', bekleyenSay);
  canliKur({ kap: document.body, agac: agacKap, gezinti, dost });

  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') && !(e.ctrlKey && e.key.toLowerCase() === 'k')) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey && !e.altKey && (k === 'k' || k === 'p')) ara();
    else if (e.ctrlKey && e.shiftKey && k === 'n') birakGoster();
    else if (e.ctrlKey && k === 'n') agacim.yeniNot();
    else if (e.ctrlKey && !e.altKey && !e.shiftKey && (k === 'f' || k === 'h') && aktif?.bul) aktif.bul(k === 'h');
    else if (e.ctrlKey && k === 's') aktif?.kaydet?.().then(() => bildir('Kaydedildi. Galaxy Vault zaten yazdıkça kaydeder.'), () => {});
    else if (e.ctrlKey && /^[1-5]$/.test(k)) git({ g: GEZINTI[k - 1][0] });
    else if (e.altKey && k === 'arrowleft') gez(-1);
    else if (e.altKey && k === 'arrowright') gez(1);
    else return;
    e.preventDefault();
  }, true);
  addEventListener('mouseup', (e) => { if (e.button === 3) gez(-1); if (e.button === 4) gez(1); });
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => {
    e.preventDefault();
    const d = e.dataTransfer?.files?.[0];
    if (!d) return;
    const y = window.kasa.dosyaYolu(d), tur = y && dosyaTuru(y);
    if (tur && (tur !== 'not' || cozucu.al(y))) git({ g: 'dosya', yol: y });
    else bildir(tur === 'not' ? 'Bu not Galaxy Vault\'ta değil. Klasörünü Ayarlar\'dan bağla ya da dosyayı Notlar klasörüne taşı.' : `Bu tür dosya gösterilemiyor: ${uzanti(y ?? '') || d.name}`, { tur: 'hatali' });
  });
  addEventListener('blur', () => aktif?.kaydet?.().catch(() => {}));
  window.kasa.dinle('kapaniyor', async () => {
    try {
      if (aktif?.cakismaVar?.()) throw new Error('Açık notta karar vermediğin bir çakışma var.');
      await aktif?.kaydet?.();
      window.kasa.kapanmaCevabi(null);
    } catch (e) { window.kasa.kapanmaCevabi(e.message); }
  });

  const son = durum.ayar.son, ilk = cozucu.al(`${durum.notlar}\\Buradan başla.md`);
  if (son && GORUNUMLER[son.g] && (!son.yol || cozucu.al(son.yol))) await git(son);
  else if (ilk) await git({ g: 'not', yol: ilk.yol });
  else await git({ g: 'harita' });
  document.body.dataset.hazir = '1';
  window.__kasa = { git, durum, cozucu, get aktif() { return aktif; }, get uzay() { return uzay; } };
}
calis().catch((e) => { document.body.replaceChildren(h('p.bekle', `Galaxy Vault açılamadı: ${e.message}`)); });
