// Notların çizgesi: büyük harita ve notun yanındaki küçük harita aynı motoru kullanır.
// Yerleşimi d3-force hesaplar; ekrandaki noktalar oraya yay gibi gider. Pencere arkadayken hiç çizmez.
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force';
import { h } from './yardim.js';
import { hareketsiz } from './hareket.js';
import { anahtar } from '../ortak/metin.js';

const SAKIN = { get matches() { return hareketsiz(); } };
const YAZI = "'Figtree Variable', 'Segoe UI', sans-serif";

let gecis = null; // kapanan çizgenin noktalarının ekrandaki yeri: yenisi oradan devam eder

/** Yatay çıkıp yatay varan yumuşak eğri; oran < 1 ise yalnızca başlangıçtan o kadarı çizilir. */
function egri(c, a, b, oran = 1) {
  const dx = b.ex - a.ex, dy = b.ey - a.ey, dik = Math.min(1, Math.abs(dy) / (Math.abs(dx) + 1)) * 0.22, x1 = a.ex + dx * 0.5, y1 = a.ey + dy * dik, x2 = b.ex - dx * 0.36, y2 = b.ey - dy * dik * 0.4;
  c.beginPath(); c.moveTo(a.ex, a.ey);
  if (oran >= 0.999) return c.bezierCurveTo(x1, y1, x2, y2, b.ex, b.ey);
  const o = oran, k = (p, q) => p + (q - p) * o, ax = k(a.ex, x1), ay = k(a.ey, y1), mx = k(x1, x2), my = k(y1, y2), bx = k(x2, b.ex), by = k(y2, b.ey), cx = k(ax, mx), cy = k(ay, my), ex = k(mx, bx), ey = k(my, by);
  c.bezierCurveTo(ax, ay, cx, cy, k(cx, ex), k(cy, ey));
}

/** Işıldayan yıldız resmi: çekirdek, hale ve dört ışın. Her renk için bir kez çizilir. */
const yildizlar = new Map();
function yildiz(renk) {
  if (yildizlar.has(renk)) return yildizlar.get(renk);
  const t = document.createElement('canvas'), B = 192, o = B / 2, c = t.getContext('2d'); t.width = t.height = B;
  const [r, g, b] = renk.match(/[\d.]+/g).map(Number), y = (a) => `rgba(${r},${g},${b},${a})`;
  c.globalCompositeOperation = 'lighter';
  let k = c.createRadialGradient(o, o, 0, o, o, o); for (const [m, a] of [[0, 0.75], [0.12, 0.42], [0.32, 0.13], [0.62, 0.035], [1, 0]]) k.addColorStop(m, y(a)); c.fillStyle = k; c.fillRect(0, 0, B, B);
  for (const [ax, ay] of [[1, 0.022], [0.022, 1]]) { c.save(); c.translate(o, o); c.scale(ax, ay); k = c.createRadialGradient(0, 0, 0, 0, 0, o); k.addColorStop(0, 'rgba(255,255,255,.95)'); k.addColorStop(0.35, y(0.5)); k.addColorStop(1, y(0)); c.fillStyle = k; c.beginPath(); c.arc(0, 0, o, 0, 7); c.fill(); c.restore(); }
  k = c.createRadialGradient(o, o, 0, o, o, o * 0.2); k.addColorStop(0, '#fff'); k.addColorStop(0.55, 'rgba(255,255,255,.92)'); k.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = k; c.beginPath(); c.arc(o, o, o * 0.2, 0, 7); c.fill();
  yildizlar.set(renk, t); return t;
}

export class Cizge {
  /** secenek: { kucuk, sec(dugum), renk(tur) -> css rengi, etiket } */
  constructor(kap, secenek) {
    this.s = secenek; this.kap = kap;
    this.t = h('canvas', { tabindex: secenek.kucuk ? -1 : 0, 'aria-label': 'Not haritası' }); this.c = this.t.getContext('2d');
    kap.append(this.t);
    this.d = []; this.l = []; this.eski = new Map(); this.aranan = null; this.suzgec = null; this.uzeri = null; this.sagPay = 0; this.altPay = 0; // sağdaki listenin ve alttaki düğmelerin yeri: yıldızlar oraya girmez
    this.b = { x: 0, y: 0, o: 1, hx: 0, hy: 0, ho: 1, elle: false };
    this.olcek = h('i', { hidden: true }); kap.append(this.olcek);
    this.gozlem = new ResizeObserver(() => { if (!this.b.elle) this.sigdir(true); this.uyan(); }); this.gozlem.observe(this.t);
    this.tema = new MutationObserver(() => { this.renkler = null; this.uyan(); }); this.tema.observe(document.documentElement, { attributeFilter: ['data-galaksi'] });
    this.odak = () => this.uyan(); addEventListener('focus', this.odak);
    this.#fare();
  }

  #renk(ad) {
    this.renkler ??= new Map();
    if (!this.renkler.has(ad)) { this.olcek.style.color = `var(${ad})`; this.renkler.set(ad, getComputedStyle(this.olcek).color); }
    return this.renkler.get(ad);
  }

  /** dugumler: { id, ad, tur, k, yol }, cizgiler: [kaynakId, hedefId, kendiliğinden mi]. merkez: ortada duracak ve ilk doğacak nokta. */
  veri(dugumler, cizgiler, merkez, isikli = merkez) {
    this.isikli = isikli;
    const orta = this.d.length ? null : merkez ?? dugumler.reduce((a, b) => (b.k > (a?.k ?? -1) ? b : a), null)?.id;
    this.merkez = merkez;
    const hedef = dugumler.map((d) => ({ ...d, ...(this.eski.get(d.id) ? { x: this.eski.get(d.id).tx, y: this.eski.get(d.id).ty } : {}), ...(d.id === merkez && { fx: 0, fy: 0 }) }));
    const bag = cizgiler.map(([source, target, oto]) => ({ source, target, oto }));
    const kucuk = this.s.kucuk;
    this.sim?.stop();
    this.sim = forceSimulation(hedef).force('itme', forceManyBody().strength(kucuk ? -190 : -170).distanceMax(560)).force('bag', forceLink(bag).id((d) => d.id).distance(kucuk ? 58 : 74).strength(0.45))
      .force('x', forceX().strength(kucuk ? 0.05 : 0.055)).force('y', forceY().strength(kucuk ? 0.09 : 0.075)).force('carp', forceCollide((d) => this.yari(d) + (kucuk ? 12 : 9))).stop();
    this.sim.tick(Math.min(300, Math.ceil(20000 / Math.max(60, hedef.length))));
    const simdi = performance.now();
    this.d = hedef.map((d) => {
      const e = this.eski.get(d.id), n = e ?? { x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, p: 1, faz: Math.random() * 6.28, dogum: simdi + (d.id === orta ? 0 : 60 + Math.min(420, Math.hypot(d.x, d.y) * 0.9)) };
      return Object.assign(n, { id: d.id, ad: d.ad, tur: d.tur, k: d.k, yol: d.yol, tx: d.x, ty: d.y });
    });
    this.eski = new Map(this.d.map((d) => [d.id, d]));
    if (gecis && simdi - gecis.t < 900 && !this.b.kuruldu && this.t.clientWidth) {
      this.sigdir(); const r = this.t.getBoundingClientRect();
      for (const d of this.d) { const g = gecis.m.get(d.id); if (g) Object.assign(d, { x: (g[0] - r.left - this.b.x) / this.b.o, y: (g[1] - r.top - this.b.y) / this.b.o, r: 1, dogum: 0 }); }
      gecis = null;
    }
    this.l = bag.map((b) => ({ a: this.eski.get(b.source.id), b: this.eski.get(b.target.id), oto: b.oto, g: 0 }));
    for (const l of this.l) if (l.a.x === 0 && l.b.x !== 0) { l.a.x = l.b.x; l.a.y = l.b.y; }
    if (!this.b.elle) this.sigdir(this.b.kuruldu);
    this.b.kuruldu = true;
    if (SAKIN.matches) for (const d of this.d) Object.assign(d, { x: d.tx, y: d.ty, r: 1, dogum: 0 });
    this.uyan();
  }

  yari(d) { return (this.s.kucuk ? 3.5 : 4) + Math.min(this.s.kucuk ? 4 : 9, Math.sqrt(d.k) * (this.s.kucuk ? 1.3 : 2.1)); }

  sigdir(yumusak) {
    const W = this.t.clientWidth, H = this.t.clientHeight;
    if (!this.d.length || !W) return;
    const secili = this.suzgec ? this.d.filter(this.suzgec) : [], g = secili.length ? secili : this.d, G = W - this.sagPay, Y = H - this.altPay;
    const xs = g.map((d) => d.tx), ys = g.map((d) => d.ty), a = Math.min(...xs), b = Math.max(...xs), u = Math.min(...ys), v = Math.max(...ys), k = this.s.kucuk ? 46 : 110;
    const o = Math.min(this.s.kucuk ? 2.1 : 1.9, (G - k * 2) / Math.max(1, b - a), (Y - k * (this.s.kucuk || this.altPay ? 1.5 : 1.6)) / Math.max(1, v - u));
    Object.assign(this.b, { ho: o, hx: G / 2 - ((a + b) / 2) * o, hy: Y / 2 - ((u + v) / 2) * o - (this.s.kucuk ? 5 : 8) });
    if (!yumusak || SAKIN.matches) Object.assign(this.b, { o: this.b.ho, x: this.b.hx, y: this.b.hy });
    this.uyan();
  }

  ara(f) { this.aranan = f; this.uyan(); }

  /** Yalnızca f(dugum) doğru olanlar parlak ve tıklanır kalır, görünüm onlara yaklaşır. yalnizOto: elle kurulan bağlar da söner. */
  suz(f, { yalnizOto = false, sagPay = 0, yeniden = false } = {}) { this.suzgec = f; this.yalnizOto = yalnizOto; this.sagPay = sagPay; if (yeniden) { this.uzeri = null; this.b.elle = false; } if (!this.b.elle) this.sigdir(this.b.kuruldu); this.uyan(); }
  /** Listede üzerine gelinen notu haritada gösterir. */
  goster(id) { this.uzeri = this.eski.get(id) ?? null; this.uyan(); }
  #gecer(d) { return (!this.aranan || this.aranan(d)) && (!this.suzgec || this.suzgec(d)); }

  /** Claude'un kullandığı notlar: üstlerinde halkalar yayılır, sonda son kullanılana uçar. */
  kullan(kullanilan, son) {
    this.canli = kullanilan;
    const y = son && this.eski.get(anahtar(son.yol));
    if (y) { this.sonda ??= { x: null, y: 0, vx: 0, vy: 0, p: 0, iz: [] }; this.sonda.hedef = y; }
    this.uyan();
  }

  uyan() { this.dur = 0; if (!this.istek && !this.bitti) { this.son = performance.now(); this.istek = requestAnimationFrame((t) => this.#adim(t)); } }

  #adim(t) {
    this.istek = null;
    if (this.bitti || !this.t.isConnected) return;
    const dt = Math.min(0.032, (t - this.son) / 1000 || 0.016), b = this.b; this.son = t;
    let hareket = false;
    const yakin = this.uzeri && new Set([this.uzeri, ...this.l.flatMap((l) => (l.a === this.uzeri ? [l.b] : l.b === this.uzeri ? [l.a] : []))]);
    for (const d of this.d) {
      if (t < d.dogum) { hareket = true; continue; }
      if (d !== this.tut?.d) { d.vx += ((d.tx - d.x) * 95 - d.vx * 15) * dt; d.vy += ((d.ty - d.y) * 95 - d.vy * 15) * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
      const hr = d === this.uzeri ? 1.45 : 1; d.vr += ((hr - d.r) * 260 - d.vr * 20) * dt; d.r += d.vr * dt;
      const hp = yakin ? (yakin.has(d) ? 1 : this.#gecer(d) ? 0.3 : 0.08) : this.#gecer(d) ? 1 : this.suzgec ? 0.08 : 0.14; d.p += (hp - d.p) * Math.min(1, dt * 13);
      if (Math.abs(d.vx) + Math.abs(d.vy) > 0.6 || Math.abs(d.vr) > 0.02 || Math.abs(hp - d.p) > 0.01) hareket = true;
    }
    for (const l of this.l) { const hg = this.uzeri && (l.a === this.uzeri || l.b === this.uzeri) ? 1 : 0; l.g += (hg - l.g) * Math.min(1, dt * 12); if (Math.abs(hg - l.g) > 0.01) hareket = true; }
    if (this.sonda) { // sonda: yıldızdan yıldıza yay gibi uçar, iş bitince söner
      const s = this.sonda, h2 = s.hedef, acik = this.canli?.size > 0 && h2?.ex !== undefined && this.eski.has(h2.id);
      if (acik) { if (s.x === null) { s.x = -30; s.y = this.t.clientHeight * 0.8; } const a = t / 420, r = h2.er * 2.4 + 9, hx = h2.ex + Math.cos(a) * r, hy = h2.ey + Math.sin(a) * r * 0.55; s.vx += ((hx - s.x) * 38 - s.vx * 9.5) * dt; s.vy += ((hy - s.y) * 38 - s.vy * 9.5) * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
      s.p += ((acik ? 1 : 0) - s.p) * Math.min(1, dt * 5); s.iz.push([s.x, s.y]); if (s.iz.length > 26) s.iz.shift();
      if (s.p < 0.01 && !acik) this.sonda = null; hareket = true;
    }
    const y = Math.min(1, dt * 11); b.x += (b.hx - b.x) * y; b.y += (b.hy - b.y) * y; b.o += (b.ho - b.o) * y;
    if (Math.abs(b.hx - b.x) + Math.abs(b.hy - b.y) > 0.3 || Math.abs(b.ho - b.o) > 0.002) hareket = true;
    this.#boya(t);
    // Durulunca hafif bir nefes kalır; o da yalnızca pencere öndeyken ve saniyede 30 kareyle.
    if (hareket || this.tut) this.istek = requestAnimationFrame((z) => this.#adim(z));
    else if (document.hasFocus() && !SAKIN.matches) this.istek = requestAnimationFrame(() => { this.istek = requestAnimationFrame((z) => this.#adim(z)); });
  }

  #boya(t) {
    const { c, b } = this, p = Math.min(2, devicePixelRatio), w = this.t.clientWidth, y = this.t.clientHeight, kucuk = this.s.kucuk;
    if (!w) return;
    if (this.t.width !== Math.round(w * p) || this.t.height !== Math.round(y * p)) { this.t.width = Math.round(w * p); this.t.height = Math.round(y * p); }
    c.setTransform(p, 0, 0, p, 0, 0); c.clearRect(0, 0, w, y);
    const nefes = SAKIN.matches ? 0 : kucuk ? 1.3 : 2.2;
    for (const d of this.d) { d.ex = b.x + d.x * b.o + Math.sin(t / 1900 + d.faz) * nefes; d.ey = b.y + d.y * b.o + Math.cos(t / 2300 + d.faz * 1.7) * nefes; d.er = Math.max(0, this.yari(d) * d.r * Math.max(0.7, Math.min(1.5, Math.sqrt(b.o)))); }
    c.lineCap = 'round';
    for (const l of this.l) {
      if (l.a.r < 0.05 || l.b.r < 0.05) continue;
      const g = Math.min(1, l.a.r, l.b.r), s = Math.min(l.a.p, l.b.p);
      if (this.yalnizOto && !l.oto && l.g < 0.01) continue;
      c.globalAlpha = ((this.suzgec ? 0.05 : 0.16) + 0.84 * s) * g; c.strokeStyle = this.#renk('--cizge-bag'); c.lineWidth = kucuk ? 1.1 : 1.3;
      if (l.oto) c.setLineDash([1.5, 6]);
      egri(c, l.a, l.b, g); c.stroke(); c.setLineDash([]);
      if (g > 0.98 && !SAKIN.matches) this.#yolcu(l, t, s);
      if (l.g > 0.01) { // üzerine gelinen notun çizgileri ondan dışarı doğru uzar
        const [k, v] = l.a === this.uzeri ? [l.a, l.b] : [l.b, l.a];
        c.globalAlpha = l.g; c.strokeStyle = this.#renk('--vurgu'); c.lineWidth = 1.8;
        if (k === l.a) { egri(c, k, v, l.g); c.stroke(); } else { c.globalAlpha = l.g; egri(c, v, k); c.stroke(); }
      }
    }
    for (const d of this.d) {
      if (d.er < 0.3) continue;
      const parlak = d.id === this.isikli, renk = this.#renk(parlak ? '--altin' : this.s.renk(d.tur)), kirp = SAKIN.matches ? 1 : 0.9 + 0.1 * Math.sin(t / 420 + d.faz * 5);
      const R = d.er * (parlak ? 7.4 : d.tur === 'yok' ? 3.4 : 5.6) * (d === this.uzeri ? 1.25 : 1) * kirp;
      c.globalAlpha = d.p * (d.tur === 'yok' ? 0.5 : 1); c.globalCompositeOperation = 'lighter'; c.drawImage(yildiz(renk), d.ex - R, d.ey - R, R * 2, R * 2); c.globalCompositeOperation = 'source-over';
      const is = this.canli?.get(d.id)?.is;
      if (is) { // kullanılan not: dışarı yayılan mavi halkalar; yazılıyorsa halkalar içeri toplanır
        const m = this.#renk('--claude'); c.strokeStyle = m;
        for (let i = 0; i < 3; i++) { const o = (t / 1500 + i / 3) % 1, k = is === 'yaziyor' ? 1 - o : o; c.globalAlpha = (1 - k) * 0.85; c.lineWidth = 2.2 * (1 - k) + 0.4; c.beginPath(); c.arc(d.ex, d.ey, d.er * 1.6 + k * (kucuk ? 26 : 46), 0, 7); c.stroke(); }
        const Q = R * 1.25; c.globalAlpha = 0.75 + 0.25 * Math.sin(t / 160); c.globalCompositeOperation = 'lighter'; c.drawImage(yildiz(m), d.ex - Q, d.ey - Q, Q * 2, Q * 2); c.globalCompositeOperation = 'source-over';
      }
      if (d.tur === 'medya' || parlak) { // modeller, resimler ve açık not halkalı görünür
        c.globalAlpha = d.p; c.strokeStyle = renk; c.lineWidth = 1.6; c.save(); c.translate(d.ex, d.ey); c.rotate(-0.42 + (parlak ? t / 5200 : 0)); c.beginPath(); c.ellipse(0, 0, d.er * 2.15, d.er * 0.78, 0, 0, 7); c.stroke(); c.restore();
      }
    }
    if (this.sonda?.x != null && this.sonda.p > 0.01) {
      const s = this.sonda, y2 = yildiz(this.#renk('--claude')); c.globalCompositeOperation = 'lighter';
      s.iz.forEach(([x, y3], i) => { const o = i / s.iz.length, r = 2 + o * (kucuk ? 7 : 11); c.globalAlpha = s.p * o * 0.42; c.drawImage(y2, x - r, y3 - r, r * 2, r * 2); });
      const r = kucuk ? 13 : 20; c.globalAlpha = s.p; c.drawImage(y2, s.x - r, s.y - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over';
    }
    const boy = kucuk ? 12 : 13.5; c.font = `500 ${boy}px ${YAZI}`; c.textAlign = 'center'; c.textBaseline = 'top';
    const kutular = [];
    for (const d of [...this.d].sort((m, n) => (n === this.uzeri) - (m === this.uzeri) || (n.id === this.isikli) - (m.id === this.isikli) || n.k - m.k)) {
      if (d.r < 0.6 || (d.p < 0.5 && (this.uzeri || this.aranan || this.suzgec))) continue;
      const u = kucuk ? 20 : 34, ad = d.ad.length > u ? d.ad.slice(0, u - 1) + '…' : d.ad, g = c.measureText(ad).width, x = kucuk ? Math.max(g / 2 + 4, Math.min(w - g / 2 - 4, d.ex)) : d.ex, k = d.ey + d.er + 9, q = [x - g / 2, k, x + g / 2, k + boy + 2];
      if (d !== this.uzeri && kutular.some((z) => z[0] < q[2] + 6 && z[2] > q[0] - 6 && z[1] < q[3] && z[3] > q[1])) continue; // üst üste binen adlar yazılmaz
      kutular.push(q); c.globalAlpha = Math.min(1, (d.r - 0.6) * 3) * d.p; c.shadowColor = this.#renk('--cizge-zemin'); c.shadowBlur = 7; c.lineWidth = 3.4; c.strokeStyle = this.#renk('--cizge-zemin'); c.lineJoin = 'round'; c.strokeText(ad, x, k); c.shadowBlur = 0;
      c.fillStyle = this.#renk(d === this.uzeri || d.id === this.isikli ? '--odak' : '--yazi'); c.fillText(ad, x, k);
    }
    c.globalAlpha = 1;
  }

  /** Bağlantı boyunca yol alan küçük ışık. */
  #yolcu(l, t, s) {
    l.hiz ??= 0.00008 + Math.random() * 0.00007; l.bas ??= Math.random();
    const { c } = this, o = (t * l.hiz * (1 + l.g * 2.2) + l.bas) % 1, a = l.a, b = l.b, dx = b.ex - a.ex, dy = b.ey - a.ey, dik = Math.min(1, Math.abs(dy) / (Math.abs(dx) + 1)) * 0.22, x1 = a.ex + dx * 0.5, y1 = a.ey + dy * dik, x2 = b.ex - dx * 0.36, y2 = b.ey - dy * dik * 0.4, m = 1 - o;
    const x = m * m * m * a.ex + 3 * m * m * o * x1 + 3 * m * o * o * x2 + o * o * o * b.ex, y = m * m * m * a.ey + 3 * m * m * o * y1 + 3 * m * o * o * y2 + o * o * o * b.ey, r = this.s.kucuk ? 7 : 10;
    c.globalAlpha = s * Math.min(1, o * 8, m * 8); c.globalCompositeOperation = 'lighter'; c.drawImage(yildiz(this.#renk('--isik')), x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over';
  }

  #bul(e) {
    const r = this.t.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let en = null, uz = Infinity;
    for (const d of this.d) { if (this.suzgec && !this.suzgec(d)) continue; const m = Math.hypot(d.ex - x, d.ey - y); if (m < uz && m < d.er + 10) { uz = m; en = d; } }
    return { d: en, x, y };
  }

  #fare() {
    const t = this.t, b = this.b;
    t.addEventListener('pointerdown', (e) => { if (e.button) return; this.tut = { ...this.#bul(e), bx: b.x, by: b.y, oynadi: false }; t.setPointerCapture(e.pointerId); this.uyan(); });
    t.addEventListener('pointermove', (e) => {
      const p = this.#bul(e);
      if (!this.tut) { if (p.d !== this.uzeri) { this.uzeri = p.d; t.style.cursor = p.d ? 'pointer' : ''; this.uyan(); } return; }
      if (Math.hypot(p.x - this.tut.x, p.y - this.tut.y) > 4) this.tut.oynadi = true;
      if (!this.tut.oynadi) return;
      if (this.tut.d) { const d = this.tut.d; d.x = (p.x - b.x) / b.o; d.y = (p.y - b.y) / b.o; d.vx = d.vy = 0; const s = this.sim.nodes().find((n) => n.id === d.id); s.fx = d.x; s.fy = d.y; this.sim.alpha(0.35).tick(1); for (const n of this.sim.nodes()) { const o = this.eski.get(n.id); o.tx = n.x; o.ty = n.y; } } else if (!this.s.kucuk) { b.elle = true; b.x = b.hx = this.tut.bx + p.x - this.tut.x; b.y = b.hy = this.tut.by + p.y - this.tut.y; }
    });
    t.addEventListener('pointerup', () => { const k = this.tut; this.tut = null; if (k?.d) { const s = this.sim.nodes().find((n) => n.id === k.d.id); if (s && k.d.id !== this.merkez) s.fx = s.fy = null; if (!k.oynadi) this.s.sec(k.d); } this.uyan(); });
    t.addEventListener('pointerleave', () => { if (this.uzeri && !this.tut) { this.uzeri = null; this.uyan(); } });
    if (!this.s.kucuk) t.addEventListener('wheel', (e) => { e.preventDefault(); const r = t.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, o = Math.max(0.08, Math.min(5, b.ho * Math.exp(-e.deltaY * 0.0016))); b.hx = x - (x - b.hx) * (o / b.ho); b.hy = y - (y - b.hy) * (o / b.ho); b.ho = o; b.elle = true; this.uyan(); }, { passive: false });
  }

  yokEt() {
    const r = this.t.getBoundingClientRect(); if (this.t.isConnected) gecis = { t: performance.now(), m: new Map(this.d.filter((d) => d.r > 0.5).map((d) => [d.id, [r.left + d.ex, r.top + d.ey]])) };
    this.bitti = true; cancelAnimationFrame(this.istek); this.sim?.stop(); this.gozlem.disconnect(); this.tema.disconnect(); removeEventListener('focus', this.odak); }
}
