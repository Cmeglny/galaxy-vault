// Dosya ekranı: solda model/resim/video/ses, sağda işaretler. Sorunlu yere tıkla, ne istediğini yaz.
import { ayniYol, cagir, cozucu, dinle, dosyaAdi, dosyaninIsaretleri, evre, medyaUrl, yay } from './durum.js';
import { bildir, dugme, guvenli, h, simge, sure } from './yardim.js';
import { dosyaTuru } from '../ortak/metin.js';
import { isaretKarti } from './isaretler.js';

const EN_GENIS = 1280;

/** Ekrandaki kareyi, üstüne iğne çizilmiş bir JPEG olarak verir. kesit: kaynağın gösterilen bölümü. */
function fotografla(kaynak, kesit, igne) {
  const o = Math.min(1, EN_GENIS / kesit.w), t = document.createElement('canvas');
  t.width = Math.max(1, Math.round(kesit.w * o)); t.height = Math.max(1, Math.round(kesit.h * o));
  const c = t.getContext('2d');
  c.fillStyle = '#39443f'; c.fillRect(0, 0, t.width, t.height);
  c.drawImage(kaynak, kesit.x, kesit.y, kesit.w, kesit.h, 0, 0, t.width, t.height);
  if (igne) {
    const x = igne.x * t.width, y = igne.y * t.height, r = Math.max(9, t.width / 70);
    for (const [renk, kal] of [['#1a1400', r / 2.2], ['#f0b93a', r / 4]]) { c.strokeStyle = renk; c.lineWidth = kal; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
  }
  return t.toDataURL('image/jpeg', 0.86);
}

function zamanCizgisi({ sureAl, git, dalga }) {
  const tuval = dalga && h('canvas.dalga'), cubuk = h('div.zc-dolu'), igneler = h('div.zc-igneler'), bas = h('div.zc-bas');
  const kok = h('div.zc', { class: dalga ? 'dalgali' : '', role: 'slider', tabindex: 0, 'aria-label': 'Zaman', 'aria-valuemin': 0 }, tuval, h('div.zc-yol', cubuk), igneler, bas);
  const konum = (e) => { const r = kok.getBoundingClientRect(); git(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * sureAl()); };
  kok.addEventListener('pointerdown', (e) => { if (e.target.closest('.zc-igne')) return; kok.setPointerCapture(e.pointerId); konum(e); });
  kok.addEventListener('pointermove', (e) => { if (kok.hasPointerCapture(e.pointerId)) konum(e); });
  return {
    kok, tuval,
    guncelle(t) { const o = (t / (sureAl() || 1)) * 100 + '%'; cubuk.style.width = o; bas.style.left = o; kok.setAttribute('aria-valuemax', sureAl()); kok.setAttribute('aria-valuenow', t); kok.setAttribute('aria-valuetext', sure(t)); },
    igneler(l, sec) { igneler.replaceChildren(...l.filter((i) => i.yer?.saniye !== undefined).map((i) => h('button.zc-igne', { type: 'button', class: i.sinif, title: i.baslik, style: { left: (i.yer.saniye / (sureAl() || 1)) * 100 + '%' }, onclick: () => sec(i) }, String(i.no)))); },
  };
}

// Her gösterici şunu verir: { dom, araclar, igneler(liste), git(yer), yakala(yer), yokEt }. Yeni yer seçilince `secildi(yer)` çağrılır.

async function modelGosterici(yol, surum, secildi) {
  const { UcGorunum } = await import('./uc.js');
  const kap = h('div.sahne-ic'), ust = h('div.igne-kati'), dom = h('div.sahne', kap, ust);
  const g = new UcGorunum(kap);
  let liste = [], arka;
  const yerlestir = (bak) => {
    for (const { yer, oge } of liste) {
      const p = g.izdusum(yer.nokta, bak);
      oge.style.left = p.x * 100 + '%'; oge.style.top = p.y * 100 + '%';
      oge.hidden = p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1;
      if (bak) oge.classList.toggle('arkada', p.gizli);
    }
  };
  g.cizimde.add(() => { yerlestir(false); clearTimeout(arka); arka = setTimeout(() => { if (!g.bitti) yerlestir(true); }, 140); });
  g.tiklandi = (y) => (y ? secildi(y) : bildir('Modelin üstüne tıkla.'));
  const araclar = h('div.araclar');
  return {
    dom, araclar,
    async hazirla() {
      await g.yukle(yol, surum);
      const ac = (ad, is, ikon) => { let a = false; const d = dugme(ad, () => { a = !a; d.setAttribute('aria-pressed', a); is(a); }, { ikon, sinif: 'kucuk' }); d.setAttribute('aria-pressed', false); return d; };
      const say = new Intl.NumberFormat('tr', { maximumFractionDigits: 0 }), olcu = new Intl.NumberFormat('tr', { maximumSignificantDigits: 3 });
      araclar.append(dugme('Baştan göster', () => g.basaDon(), { ikon: 'don', sinif: 'kucuk' }), ac('Tel kafes', (a) => g.telKafes(a), 'model'), ac('Zemin', (a) => g.zeminIzgarasi(a), 'izgara'));
      if (g.klipler.length) araclar.append(h('select', { 'aria-label': 'Animasyon', onchange: (e) => g.oynat(e.target.value === '' ? null : Number(e.target.value)) }, h('option', { value: '' }, 'Animasyon: durgun'), g.klipler.map((k, i) => h('option', { value: i }, k.name || `Animasyon ${i + 1}`))));
      araclar.append(h('span.bosluk'), h('span.bilgi', `${say.format(g.ucgen)} üçgen, ${say.format(g.parcaSayisi)} parça, ${g.olcu.toArray().map((n) => olcu.format(n)).join(' × ')}`));
    },
    igneler(l, sec) { liste = l.filter((i) => i.yer?.nokta).map((i) => ({ yer: i.yer, oge: h('button.igne', { type: 'button', class: i.sinif, title: i.baslik, onclick: () => sec(i) }, String(i.no)) })); ust.replaceChildren(...liste.map((i) => i.oge)); if (g.model) g.ciz(); },
    git: (yer) => g.kamerayaGit(yer.kamera),
    yakala: (yer) => { const t = g.goruntu(); return fotografla(t, { x: 0, y: 0, w: t.width, h: t.height }, g.izdusum(yer.nokta)); },
    yokEt: () => { clearTimeout(arka); g.yokEt(); },
  };
}

/** Yakınlaştırılıp kaydırılabilen düz yüzey (resim ve video karesi). */
function duzlem(ic, boyut, tikla) {
  const tasiyici = h('div.duzlem', ic), ust = h('div.igne-kati'), dom = h('div.sahne', tasiyici, ust);
  let o = 1, x = 0, y = 0, sigan = 1, liste = [];
  const uygula = () => {
    const { w, h: b } = boyut();
    Object.assign(tasiyici.style, { width: w * o + 'px', height: b * o + 'px', transform: `translate(${x}px, ${y}px)` });
    tasiyici.classList.toggle('iri', o > 3);
    for (const i of liste) { i.oge.style.left = x + i.yer.x * w * o + 'px'; i.oge.style.top = y + i.yer.y * b * o + 'px'; }
  };
  const sigdir = () => {
    const { w, h: b } = boyut(), W = dom.clientWidth, H = dom.clientHeight;
    if (!w || !W) return;
    sigan = o = Math.min(W / w, H / b, 4); x = (W - w * o) / 2; y = (H - b * o) / 2; uygula();
  };
  const gozlem = new ResizeObserver(sigdir);
  gozlem.observe(dom);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = dom.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, yeni = Math.max(sigan * 0.5, Math.min(40, o * Math.exp(-e.deltaY * 0.0015)));
    x = px - (px - x) * (yeni / o); y = py - (py - y) * (yeni / o); o = yeni; uygula();
  }, { passive: false });
  let bas = null;
  dom.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('.igne')) return; bas = { x: e.clientX, y: e.clientY, x0: x, y0: y, oynadi: false }; dom.setPointerCapture(e.pointerId); });
  dom.addEventListener('pointermove', (e) => { if (!bas) return; if (Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 4) bas.oynadi = true; if (bas.oynadi) { x = bas.x0 + e.clientX - bas.x; y = bas.y0 + e.clientY - bas.y; uygula(); } });
  dom.addEventListener('pointerup', (e) => {
    const b = bas; bas = null;
    if (!b || b.oynadi) return;
    const r = dom.getBoundingClientRect(), { w, h: by } = boyut(), u = (e.clientX - r.left - x) / (w * o), v = (e.clientY - r.top - y) / (by * o);
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) tikla({ x: Number(u.toFixed(4)), y: Number(v.toFixed(4)) });
  });
  return {
    dom, sigdir,
    igneler(l, sec) { liste = l.map((i) => ({ yer: i.yer, oge: h('button.igne', { type: 'button', class: i.sinif, title: i.baslik, onclick: () => sec(i) }, String(i.no)) })); ust.replaceChildren(...liste.map((i) => i.oge)); uygula(); },
    /** Ekranda görünen bölüm: yakınlaştırdıysan Claude da yakın halini görür. */
    yakala(kaynak, yer) {
      const { w, h: b } = boyut(), kx = Math.max(0, -x / o), ky = Math.max(0, -y / o);
      const kw = Math.min(w, (dom.clientWidth - x) / o) - kx, kh = Math.min(b, (dom.clientHeight - y) / o) - ky;
      const icinde = kw > 4 && kh > 4 && yer.x * w >= kx && yer.x * w <= kx + kw && yer.y * b >= ky && yer.y * b <= ky + kh;
      const k = icinde ? { x: kx, y: ky, w: kw, h: kh } : { x: 0, y: 0, w, h: b };
      return fotografla(kaynak, k, { x: (yer.x * w - k.x) / k.w, y: (yer.y * b - k.y) / k.h });
    },
    yokEt: () => gozlem.disconnect(),
  };
}

function resimGosterici(yol, surum, secildi) {
  const img = h('img', { src: medyaUrl(yol, surum), alt: dosyaAdi(yol), draggable: false });
  const d = duzlem(img, () => ({ w: img.naturalWidth, h: img.naturalHeight }), (n) => secildi({ tip: 'resim', ...n }));
  return {
    dom: d.dom, araclar: h('div.araclar', dugme('Sığdır', d.sigdir, { ikon: 'don', sinif: 'kucuk' }), h('span.bosluk'), h('span.bilgi')),
    async hazirla() { await img.decode(); d.sigdir(); this.araclar.lastChild.textContent = `${img.naturalWidth} × ${img.naturalHeight} piksel`; },
    igneler: (l, sec) => d.igneler(l.filter((i) => i.yer?.x !== undefined), sec),
    git() {}, yakala: (yer) => d.yakala(img, yer), yokEt: d.yokEt,
  };
}

function oynatici(m, zc) {
  const yazi = h('span.zaman-yazi'), d = dugme('', () => (m.paused ? m.play() : m.pause()), { ikon: 'oynat', sinif: 'simgeli', baslik: 'Oynat ya da durdur (Boşluk)' });
  const guncelle = () => { zc.guncelle(m.currentTime); yazi.textContent = `${sure(m.currentTime)} / ${sure(m.duration || 0)}`; };
  const simgele = () => d.replaceChildren(simge(m.paused ? 'oynat' : 'durdur'));
  let kare;
  const akis = () => { guncelle(); if (!m.paused) kare = requestAnimationFrame(akis); };
  m.addEventListener('play', () => { simgele(); akis(); });
  for (const o of ['pause', 'ended']) m.addEventListener(o, () => { simgele(); guncelle(); });
  for (const o of ['seeked', 'timeupdate', 'durationchange']) m.addEventListener(o, guncelle);
  const tus = (e) => {
    if (e.target.closest?.('input, textarea, select, .cm-editor, dialog')) return;
    if (e.key === ' ' && !e.target.closest?.('button:not(.zc-igne)')) { e.preventDefault(); if (m.paused) m.play(); else m.pause(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (e.altKey) return; e.preventDefault(); m.pause(); m.currentTime = Math.max(0, Math.min(m.duration, m.currentTime + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : m.tagName === 'VIDEO' ? 1 / 30 : 0.1))); }
  };
  addEventListener('keydown', tus);
  return { d, yazi, guncelle, yokEt: () => { removeEventListener('keydown', tus); cancelAnimationFrame(kare); m.pause(); m.removeAttribute('src'); m.load(); } };
}

const yuklendi = (m) => new Promise((coz, red) => { m.addEventListener('loadedmetadata', coz, { once: true }); m.addEventListener('error', () => red(new Error('bu biçim burada oynatılamıyor')), { once: true }); });

function videoGosterici(yol, surum, secildi) {
  const v = h('video', { src: medyaUrl(yol, surum), preload: 'auto' });
  const d = duzlem(v, () => ({ w: v.videoWidth, h: v.videoHeight }), (n) => { v.pause(); secildi({ tip: 'video', saniye: Number(v.currentTime.toFixed(2)), ...n }); });
  const zc = zamanCizgisi({ sureAl: () => v.duration || 0, git: (t) => { v.currentTime = t; } }), o = oynatici(v, zc);
  let hepsi = [], sec;
  // İğne yalnızca konduğu anın çevresinde görünür, yoksa bütün video boyunca ekranda dururdu.
  const goster = () => d.igneler(hepsi.filter((i) => i.yer?.x !== undefined && Math.abs(i.yer.saniye - v.currentTime) < 0.35), sec);
  v.addEventListener('timeupdate', goster); v.addEventListener('seeked', goster);
  const bekle = yuklendi(v);
  return {
    dom: d.dom, araclar: h('div.araclar.oynatma', o.d, zc.kok, o.yazi),
    async hazirla() { await bekle; d.sigdir(); o.guncelle(); },
    igneler(l, s) { hepsi = l; sec = s; zc.igneler(l, s); goster(); },
    git(yer) { v.pause(); v.currentTime = yer.saniye; }, yakala: (yer) => d.yakala(v, yer),
    yokEt() { d.yokEt(); o.yokEt(); },
  };
}

function sesGosterici(yol, surum, secildi) {
  const url = medyaUrl(yol, surum), a = new Audio(url);
  a.preload = 'auto';
  const zc = zamanCizgisi({ sureAl: () => a.duration || 0, git: (t) => { a.currentTime = t; }, dalga: true }), o = oynatici(a, zc);
  const dom = h('div.sahne.ses-sahne', zc.kok);
  let tepe = null;
  const ciz = () => {
    const t = zc.tuval, w = (t.width = t.clientWidth * devicePixelRatio), b = (t.height = t.clientHeight * devicePixelRatio), c = t.getContext('2d');
    if (!tepe || !w) return;
    c.fillStyle = getComputedStyle(t).color;
    const adim = 3 * devicePixelRatio, n = Math.floor(w / adim);
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (let j = Math.floor((i * tepe.length) / n); j < ((i + 1) * tepe.length) / n; j++) m = Math.max(m, tepe[j]);
      const y = Math.max(devicePixelRatio, m * b * 0.94);
      c.fillRect(i * adim, (b - y) / 2, adim - devicePixelRatio, y);
    }
  };
  const gozlem = new ResizeObserver(ciz);
  gozlem.observe(dom);
  const bekle = yuklendi(a);
  return {
    dom, araclar: h('div.araclar.oynatma', o.d, o.yazi, h('span.bosluk'), dugme('Bu ana işaret koy', () => { a.pause(); secildi({ tip: 'ses', saniye: Number(a.currentTime.toFixed(2)) }); }, { ikon: 'isaret', sinif: 'ana' })),
    async hazirla() {
      await bekle; o.guncelle();
      const bilgi = await cagir('medyaBilgi', yol);
      if (bilgi.boyut > 80e6) return; // çok uzun kayıtta dalga çizmek belleği doldurur; çubuk yine çalışır
      const cx = new OfflineAudioContext(1, 1, 22050), t = await cx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const k = t.getChannelData(0), n = 2400, l = new Float32Array(n);
      for (let i = 0; i < n; i++) for (let j = Math.floor((i * k.length) / n); j < ((i + 1) * k.length) / n; j++) l[i] = Math.max(l[i], Math.abs(k[j]));
      const en = Math.max(...l, 1e-4); tepe = l.map((v) => v / en); ciz();
    },
    igneler: (l, sec) => zc.igneler(l, sec),
    git(yer) { a.pause(); a.currentTime = yer.saniye; }, yakala: () => null,
    yokEt() { gozlem.disconnect(); o.yokEt(); },
  };
}

const GOSTERICILER = { model: modelGosterici, resim: resimGosterici, video: videoGosterici, ses: sesGosterici };
const IPUCU = { model: 'Sorunlu yere tıkla, ne istediğini yaz. Sürükleyerek döndür, tekerlekle yaklaş.', resim: 'Sorunlu yere tıkla, ne istediğini yaz. Tekerlekle yaklaş, sürükleyerek kaydır.', video: 'Durdurup sorunlu yere tıkla. Ok tuşları kare kare ilerletir.', ses: 'Dalgada bir ana tıkla, sonra "Bu ana işaret koy" de.' };

export async function dosyaGorunumu(kap, { yol, isaret }) {
  yol = yol.replace(/\\/g, '/');
  const tur = dosyaTuru(yol), k = cozucu.al(yol), bilgi = k ?? (await cagir('medyaBilgi', yol));
  const bas = h('header.gorunum-bas', h('h1', simge(tur), dosyaAdi(yol)), h('span.bosluk'), dugme('Klasörde göster', () => cagir('klasordeGoster', yol), { ikon: 'klasor' }));
  const yan = h('aside.isaret-yani'), orta = h('div.sahne-kap', h('p.bekle', 'Açılıyor…'));
  kap.append(bas, h('div.izleyici', orta, yan));
  if (!bilgi) { orta.replaceChildren(h('p.bekle', 'Bu dosya artık yerinde değil. Taşındıysa yeni yerinden aç.')); return {}; }

  let g = null, bekleyen = null, seciliYol = isaret ?? null, bitti = false, dersMi = false;
  const secildi = (yer) => { if (!bekleyen) dersMi = false; bekleyen = yer; seciliYol = null; tazele(); yan.querySelector('textarea')?.focus(); };
  const kaydet = guvenli(async (metin, d) => {
    d.disabled = true;
    try {
      const goruntu = g.yakala(bekleyen);
      const y = await cagir('isaretEkle', { dosya: yol, yer: bekleyen, metin, goruntu, ders: dersMi });
      if (dersMi) bildir('Ders kaydedildi. Claude bunu her projede, işe başlamadan önce görecek.');
      bekleyen = null; seciliYol = y.yol; cozucu.koy(y); tazele(); yay('isaret');
    } finally { d.disabled = false; }
  });
  const git = (i) => { seciliYol = i.yol; bekleyen = null; tazele(); if (i.yer) g?.git(i.yer); };

  function yazici() {
    const d = h('button.dugme.ana', { type: 'submit' });
    const a = h('textarea', { rows: 4, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); a.form.requestSubmit(); } if (e.key === 'Escape') { bekleyen = null; tazele(); } } });
    const yer = bekleyen.saniye !== undefined ? sure(bekleyen.saniye) : bekleyen.parca;
    const soru = h('span'), secenek = (ders, ikon, ad, aciklama) => h('label.isaret-tur', h('input', { type: 'radio', name: 'isaret-tur', checked: dersMi === ders, onchange: () => { dersMi = ders; yazilar(); a.focus(); } }), simge(ikon), h('span', h('strong', ad), h('span.soluk', aciklama)));
    const yazilar = () => { soru.textContent = dersMi ? 'Neyi bir daha yapmasın?' : 'Burada ne değişsin?'; d.textContent = dersMi ? 'Dersi kaydet' : 'İşareti kaydet'; a.placeholder = dersMi ? 'Örnek: Yere düşen eşya dik durmasın, yatsın' : 'Örnek: Burası fazla parlak, daha mat olsun'; a.setAttribute('aria-label', soru.textContent); };
    yazilar();
    return h('form.isaret-yaz', { onsubmit: (e) => { e.preventDefault(); if (a.value.trim()) kaydet(a.value, d); else a.focus(); } },
      h('div.isaret-soru', soru, yer && h('span.soluk', ` ${yer}`)), a,
      h('div.isaret-turler', { role: 'radiogroup', 'aria-label': 'İşaretin türü' }, secenek(false, 'kalem', 'Düzeltilsin', 'Claude burayı düzeltir.'), secenek(true, 'ders', 'Ders olsun', 'Burası kalır. Hiçbir projede tekrarlanmaz.')), h('div.kutu-alt', dugme('Vazgeç', () => { bekleyen = null; tazele(); }), d));
  }

  function tazele() {
    if (bitti) return;
    const l = dosyaninIsaretleri(yol).map((d, i) => ({ yol: d.yol, yer: d.veri.yer, no: i + 1, d, baslik: d.giris, sinif: `${evre(d)}${ayniYol(d.yol, seciliYol) ? ' secili' : ''}` }));
    const eski = yan.querySelector('textarea')?.value;
    yan.replaceChildren(bekleyen ? yazici() : h('p.ipucu', IPUCU[tur]), h('div.isaret-liste', l.map((i) => isaretKarti(i.d, { no: i.no, kucuk: true, secili: ayniYol(i.yol, seciliYol), sec: () => git(i) })).reverse()));
    if (bekleyen && eski) yan.querySelector('textarea').value = eski;
    g?.igneler(bekleyen ? [...l, { yer: bekleyen, no: '+', baslik: 'Yeni işaret', sinif: 'yeni' }] : l, git);
  }

  const birak = dinle('degisti', (d) => {
    if ([...d.degisen.map((x) => x.yol), ...d.silinen].some((y) => /\.md$/i.test(y))) tazele();
    const yeni = d.degisen.find((x) => ayniYol(x.yol, yol));
    if (yeni && k && yeni.degisti !== k.degisti) bildir('Bu dosyanın yeni hali geldi.', { eylem: 'Yenisini göster', is: () => yay('git', { g: 'dosya', yol, isaret: seciliYol, tazele: true }), ms: 20000 });
  });
  const yokEt = () => { bitti = true; birak(); g?.yokEt(); };
  tazele();

  (async () => {
    try {
      g = await GOSTERICILER[tur](yol, bilgi.degisti, secildi);
      if (bitti) return g.yokEt();
      orta.replaceChildren(g.dom, g.araclar);
      await g.hazirla();
      if (bitti) return;
      tazele();
      const s = seciliYol && dosyaninIsaretleri(yol).find((d) => ayniYol(d.yol, seciliYol));
      if (s?.veri.yer) g.git(s.veri.yer);
      kap.dataset.hazir = '1';
    } catch (e) {
      if (bitti) return;
      orta.replaceChildren(h('p.bekle', `Açılamadı: ${e.message}`));
      g?.yokEt(); g = null;
    }
  })();
  return { yokEt };
}
