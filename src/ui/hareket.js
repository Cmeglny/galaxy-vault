// Arayüzdeki uzay olayları: kuyruklu yıldız, yıldız patlaması, kara delik, süzülen astronot.
import { h } from './yardim.js';
import { cizimi, simdiki, TEMALAR } from './temalar.js';

export const A = 'cubic-bezier(.2,.75,.25,1)', B = 'cubic-bezier(.4,0,.2,1)', YAY = 'cubic-bezier(.34,1.56,.64,1)';
const sakin = matchMedia('(prefers-reduced-motion: reduce)');
let acik = true;
export const hareketAyarla = (a) => { acik = a; document.documentElement.toggleAttribute('data-sakin', !a); };
export const hareketsiz = () => !acik || sakin.matches || document.hidden;

let kaynak = null; // son tıklanan yer
addEventListener('pointerdown', (e) => {
  const o = e.target.closest?.('.dal, .gezinti button, .cm-bag, .geri-bag, .degisiklik, .hafiza-not, .palet-liste button, .isaret button, canvas');
  if (!o) { kaynak = null; return; }
  const r = o.tagName === 'CANVAS' ? { left: e.clientX, top: e.clientY, width: 0, height: 0 } : o.getBoundingClientRect();
  kaynak = { x: r.left + Math.min(r.width, 60) / 2, y: r.top + r.height / 2, t: performance.now() };
}, true);
/** Klavyeyle açılan şeyler için (arama listesi gibi). */
export function kaynakYap(oge) { const r = oge?.getBoundingClientRect(); if (r) kaynak = { x: r.left + 24, y: r.top + r.height / 2, t: performance.now() }; }

/** Küçük bir süpernova. */
export function patlat(x, y, n = 14, guc = 46) {
  if (hareketsiz()) return;
  const RENKLER = TEMALAR[simdiki()].renk, k = h('div.patlama', { style: { left: x + 'px', top: y + 'px' } });
  document.body.append(k);
  const halka = h('i.dalga-halka'); k.append(halka);
  halka.animate([{ transform: 'scale(.2)', opacity: 0.9 }, { transform: `scale(${guc / 14})`, opacity: 0 }], { duration: 520, easing: A, fill: 'forwards' });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + Math.random() * 0.5, u = guc * (0.55 + Math.random() * 0.8), b = 3 + Math.random() * 6, p = h('i.yildizcik', { style: { width: b + 'px', height: b + 'px', color: RENKLER[i % RENKLER.length] } });
    k.append(p);
    p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(${Math.cos(a) * u}px - 50%), calc(${Math.sin(a) * u}px - 50%)) rotate(${90 + Math.random() * 180}deg) scale(.1)`, opacity: 0 }], { duration: 480 + Math.random() * 380, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' });
  }
  setTimeout(() => k.remove(), 950);
}
export function ogedePatlat(o, n, guc) { const r = o?.getBoundingClientRect(); if (r?.width) patlat(r.left + r.width / 2, r.top + r.height / 2, n, guc); }

/** Öğenin bir kopyası kara deliğe çekilip yutulur. Asıl öğeye dokunmaz; bittiğinde söz tamamlanır. */
export function yut(oge, metin) {
  if (hareketsiz() || !oge?.isConnected) return Promise.resolve();
  const r = oge.getBoundingClientRect(), boy = Math.max(150, Math.min(260, r.width * 0.5)), mx = Math.min(innerWidth - boy / 2 - 10, r.left + Math.min(r.width, 520) * 0.72), my = Math.max(boy / 2 + 10, Math.min(innerHeight - boy / 2 - 10, r.top + r.height / 2));
  const kopya = metin ? h('div.yutulan.metin', metin) : oge.cloneNode(true); kopya.classList.add('yutulan'); kopya.setAttribute('aria-hidden', 'true');
  Object.assign(kopya.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', transformOrigin: `${mx - r.left}px ${my - r.top}px` });
  const delik = h('img.kara-delik', { src: 'cizim/karadelik.webp', alt: '', style: { left: mx + 'px', top: my + 'px', width: boy + 'px' } });
  document.body.append(delik, kopya); oge.style.visibility = 'hidden';
  delik.animate([{ transform: 'translate(-50%,-50%) scale(0) rotate(0)' }, { transform: 'translate(-50%,-50%) scale(1) rotate(-160deg)', offset: 0.3, easing: 'linear' }, { transform: 'translate(-50%,-50%) scale(1.05) rotate(-420deg)', offset: 0.76, easing: 'ease-in' }, { transform: 'translate(-50%,-50%) scale(0) rotate(-620deg)' }], { duration: 980, fill: 'forwards' });
  kopya.animate([{ transform: 'none', opacity: 1, offset: 0 }, { transform: 'none', opacity: 1, offset: 0.2, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'rotate(-220deg) skewX(-24deg) scale(.02)', opacity: 0.6 }], { duration: 760, fill: 'forwards' });
  return new Promise((bitti) => { setTimeout(bitti, 640); setTimeout(() => { delik.remove(); kopya.remove(); oge.style.visibility = ''; }, 1000); });
}

/** Tıklanan yerden başlığa bir kuyruklu yıldız gider; içerik aynı yönden yerine gelir. */
export function acilis(govde, baslik) {
  if (hareketsiz() || !govde.animate) return;
  const k = kaynak && performance.now() - kaynak.t < 1500 ? kaynak : null; kaynak = null;
  const r = (baslik ?? govde).getBoundingClientRect(), hx = r.left - 6, hy = r.top + Math.min(r.height, 52) / 2;
  let dx = 0, dy = 16;
  if (k) {
    const vx = k.x - hx, vy = k.y - hy, u = Math.hypot(vx, vy) || 1; dx = (vx / u) * 16; dy = (vy / u) * 16;
    if (u > 40) {
      const aci = Math.atan2(-vy, -vx), uz = Math.min(260, 60 + u * 0.55), i = h('i.kuyruklu', { style: { width: uz + 'px' } });
      document.body.append(i);
      const yer = (x, y, s) => `translate(${x}px, ${y}px) rotate(${aci}rad) translateX(${-uz}px) scaleX(${s})`;
      i.animate([{ transform: yer(k.x, k.y, 0.1), opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.82 }, { transform: yer(hx, hy, 1), opacity: 0 }], { duration: 430, easing: B }).onfinish = () => { i.remove(); patlat(hx, hy, 9, 30); };
    }
  }
  govde.animate([{ transform: `translate(${dx}px, ${dy}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: A });
}

/** Ağaçta seçili notun yanında duran yıldız. */
export function isinKur(kap) {
  const parca = h('i'), isin = h('div.isin', { 'aria-hidden': 'true' }, parca);
  kap.append(isin);
  let ilk = true;
  return {
    yerlestir(oge) {
      if (!oge) { isin.style.opacity = 0; ilk = true; return; }
      const r = oge.getBoundingClientRect(), k = kap.getBoundingClientRect(), y = r.top - k.top + kap.scrollTop, x = parseFloat(getComputedStyle(oge).paddingLeft) + r.left - k.left - 21;
      if (ilk) isin.style.transition = 'none';
      Object.assign(isin.style, { transform: `translate(${x}px, ${y}px)`, height: r.height + 'px', opacity: 1 });
      if (ilk) { isin.getBoundingClientRect(); isin.style.transition = ''; ilk = false; }
    },
    /** Diske yazılınca yıldız bir an parlar. */
    kaydedildi() { if (!hareketsiz()) parca.animate([{ scale: 1 }, { scale: 1.9, filter: 'brightness(1.6)' }, { scale: 1 }], { duration: 520, easing: A }); },
  };
}

export function ac(oge) {
  if (hareketsiz() || !oge) return;
  const y = oge.scrollHeight;
  oge.animate([{ height: 0, opacity: 0 }, { height: y + 'px', opacity: 1 }], { duration: 280, easing: B });
  [...oge.children].slice(0, 30).forEach((c, i) => c.animate([{ transform: 'translate(-14px,-10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: Math.min(i, 8) * 22, easing: YAY, fill: 'backwards' }));
}
export function kapa(oge, bitince) {
  if (hareketsiz() || !oge) return bitince();
  oge.animate([{ height: oge.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0 }], { duration: 190, easing: B, fill: 'forwards' }).onfinish = bitince;
}

/** Listeler dalga gibi gelir; en fazla on satır gecikir ki bekletmesin. */
export function sirayla(ogeler) {
  if (hareketsiz()) return;
  [...ogeler].slice(0, 14).forEach((o, i) => o.animate([{ transform: 'translateY(26px) scale(.97)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 70 + Math.min(i, 10) * 38, easing: YAY, fill: 'backwards' }));
}

export const astronot = (poz, sinif = '') => h('img.astronot', { src: `cizim/astronot-${poz}.webp`, alt: '', draggable: false, class: sinif });

/** Kenarda süzülen astronot: tıklayınca takla atar. */
export function yoldas(tikla) {
  const i = h('img.astronot', { src: `cizim/${cizimi(simdiki(), 'yoldas')}.webp`, alt: '', draggable: false }), k = h('button.yoldas', { type: 'button', title: 'Claude\'a not bırak', 'aria-label': 'Claude\'a not bırak', onclick: () => { tikla?.(); if (hareketsiz()) return; i.animate([{ rotate: '0deg', scale: 1 }, { rotate: '-200deg', scale: 1.18 }, { rotate: '-360deg', scale: 1 }], { duration: 1100, easing: B }); ogedePatlat(k, 10, 50); } }, i);
  /** Tema değişince arkadaş da kılık değiştirir: dönerek gider, yeni hâliyle gelir. */
  k.giyin = () => { const yeni = `cizim/${cizimi(simdiki(), 'yoldas')}.webp`; if (i.getAttribute('src') === yeni) return; const on = new Image(); on.src = yeni; on.decode().catch(() => {}).then(() => { if (yeni !== `cizim/${cizimi(simdiki(), 'yoldas')}.webp`) return; if (hareketsiz()) { i.src = yeni; return; } i.animate([{ rotate: '0deg', scale: 1 }, { rotate: '-180deg', scale: 0 }], { duration: 260, easing: 'ease-in' }).onfinish = () => { i.src = yeni; ogedePatlat(k, 12, 46); i.animate([{ rotate: '180deg', scale: 0 }, { rotate: '0deg', scale: 1 }], { duration: 520, easing: YAY }); }; }); };
  k.sevin = () => { if (!hareketsiz()) i.animate([{ translate: '0 0' }, { translate: '4px -12px' }, { translate: '0 0' }], { duration: 700, easing: A }); };
  return k;
}

/** Arada bir gökyüzünden yıldız kayar; pencere öndeyken. */
export function kayanYildizlar(kap) {
  const kay = () => {
    if (!hareketsiz() && document.hasFocus()) {
      const i = h('i.kayan'), x = innerWidth * (0.35 + Math.random() * 0.65), y = Math.random() * innerHeight * 0.4, uz = 320 + Math.random() * 420, aci = 148 + Math.random() * 20;
      kap.append(i); i.animate([{ transform: `translate(${x}px,${y}px) rotate(${aci}deg) translateX(0) scaleX(.1)`, opacity: 0 }, { opacity: 0.95, offset: 0.25 }, { transform: `translate(${x}px,${y}px) rotate(${aci}deg) translateX(${uz}px) scaleX(1)`, opacity: 0 }], { duration: 850 + Math.random() * 500, easing: 'ease-in' }).onfinish = () => i.remove();
    }
    setTimeout(kay, 5000 + Math.random() * 9000);
  };
  setTimeout(kay, 2500);
}
