// Yazı alanı. İşaretlemeler (**, #, [[) yalnızca imlecin olduğu yerde görünür, başka yerde biçimli hali gösterilir.
import { Annotation, EditorState, StateEffect, StateField, Transaction, Compartment } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, drawSelection, dropCursor, keymap, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownKeymap, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting, syntaxTree } from '@codemirror/language';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { tags } from '@lezer/highlight';
import MarkdownIt from 'markdown-it';
import { cozucu, dosyaAdi } from './durum.js';
import { h, simge } from './yardim.js';
import { gomuOlustur } from './gomu.js';
import { ogedePatlat } from './hareket.js';
import { onBilgiAyir, sadelestir } from '../ortak/metin.js';
import { adGecisleri } from '../ortak/otobag.js';

// ---- Markdown'a eklenenler: [[bağlantı]] ve #etiket ----

const KasaMarkdown = {
  defineNodes: [{ name: 'WikiBag' }, { name: 'Etiket' }],
  parseInline: [{
    name: 'WikiBag', before: 'Link',
    parse(cx, sira, konum) {
      const gomulu = sira === 33;
      if (!gomulu && sira !== 91) return -1;
      const bas = gomulu ? konum + 1 : konum;
      if (cx.char(bas) !== 91 || cx.char(bas + 1) !== 91) return -1;
      const m = /^\[\[[^[\]\n]+\]\]/.exec(cx.slice(bas, cx.end));
      return m ? cx.addElement(cx.elt('WikiBag', konum, bas + m[0].length)) : -1;
    },
  }, {
    name: 'Etiket', before: 'Link',
    parse(cx, sira, konum) {
      if (sira !== 35 || (konum > cx.offset && !/[\s(]/.test(String.fromCharCode(cx.char(konum - 1))))) return -1;
      const m = /^#[\p{L}][\p{L}\p{N}_/-]*/u.exec(cx.slice(konum, cx.end));
      return m ? cx.addElement(cx.elt('Etiket', konum, konum + m[0].length)) : -1;
    },
  }],
};

const renkler = HighlightStyle.define([
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--soluk)' },
  { tag: tags.monospace, fontFamily: 'var(--mono)', fontSize: '.92em' },
  { tag: tags.link, color: 'var(--baglanti)' },
  { tag: tags.url, color: 'var(--soluk)' },
  { tag: [tags.processingInstruction, tags.contentSeparator], color: 'var(--soluk)' },
]);

// ---- odak: yazı alanı seçili değilken her şey biçimli görünür ----

const odakEtkisi = StateEffect.define();
const odakAlani = StateField.define({
  create: () => false,
  update: (d, i) => { for (const e of i.effects) if (e.is(odakEtkisi)) return e.value; return d; },
});
const degiyor = (state, a, b) => state.field(odakAlani) && state.selection.ranges.some((r) => r.to >= a && r.from <= b);

// ---- satır içi biçimler ----

class Yazi extends WidgetType {
  constructor(metin, sinif) { super(); this.metin = metin; this.sinif = sinif; }
  eq(d) { return d.metin === this.metin && d.sinif === this.sinif; }
  toDOM() { return h('span', { class: this.sinif }, this.metin); }
  ignoreEvent() { return false; }
}
class Baglanti extends WidgetType {
  constructor(metin, hedef, baslik, yok, tur) { super(); Object.assign(this, { metin, hedef, baslik, yok, tur }); }
  eq(d) { return d.metin === this.metin && d.hedef === this.hedef && d.yok === this.yok && d.baslik === this.baslik; }
  toDOM() { return h('span.cm-bag', { class: this.yok ? 'yok' : '', title: this.yok ? `"${this.hedef}" henüz yok, tıklarsan oluşur` : '', dataset: { hedef: this.hedef, baslik: this.baslik } }, this.tur && this.tur !== 'not' && simge(this.tur), this.metin); }
  ignoreEvent() { return false; }
}
let tikZamani = -1e9; // yalnızca az önce tıklanan kutucuk canlanır, kaydırınca görünenler değil
const yeniTik = () => performance.now() - tikZamani < 120;
class Kutucuk extends WidgetType {
  constructor(dolu) { super(); this.dolu = dolu; }
  eq(d) { return d.dolu === this.dolu; }
  toDOM(view) {
    const o = h('button.cm-kutucuk', { type: 'button', role: 'checkbox', 'aria-checked': String(this.dolu), 'aria-label': 'Yapıldı', disabled: view.state.readOnly, class: this.dolu && yeniTik() ? 'yeni' : '', onmousedown: (e) => e.preventDefault(), onclick: () => {
      const k = view.posAtDOM(o); tikZamani = performance.now(); if (!this.dolu) ogedePatlat(o.firstChild, 14, 42);
      view.dispatch({ changes: { from: k + 1, to: k + 2, insert: this.dolu ? ' ' : 'x' }, userEvent: 'input' });
    } });
    o.innerHTML = this.dolu ? '<svg viewBox="0 0 22 22"><path class="yildiz" d="M11 1.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L11 16.4l-6.1 3.4 1.4-6.8L1.2 8.3l6.9-.8z"/></svg>' : '<svg viewBox="0 0 22 22"><circle cx="11" cy="11" r="5"/><ellipse cx="11" cy="11" rx="10" ry="3.7" transform="rotate(-24 11 11)"/></svg>';
    return o;
  }
  ignoreEvent() { return true; }
}
class Cizgi extends WidgetType { eq() { return true; } toDOM() { return h('span.cm-cizgi'); } }

const gizle = Decoration.replace({});
const satir = (sinif) => Decoration.line({ class: sinif });

export function bagCoz(metin) {
  const m = /^!?\[\[([^|#\]]*)(?:#([^|\]]*))?(?:\|([^\]]*))?\]\]$/.exec(metin);
  return m && { hedef: m[1].trim(), baslik: (m[2] ?? '').trim(), gorunen: (m[3] ?? '').trim() };
}

/** Bu düğümlerin içinde geçen adlar bağ sayılmaz. */
const ADSIZ = /^(FencedCode|CodeBlock|InlineCode|WikiBag|Link|URL|Etiket|Image|Autolink)$/;

function satirIci(kaynak, adlar) {
  const kur = (view) => {
    const { state } = view, liste = [], agac = syntaxTree(state), bilgiSonu = onBilgiSonu(state);
    const ekle = (d, a, b = a) => liste.push(d.range(a, b));
    for (const { from, to } of view.visibleRanges) {
      agac.iterate({ from, to, enter: (n) => {
        if (n.from < bilgiSonu) return n.to > bilgiSonu; // baştaki bilgi bölümü Markdown değildir
        const ad = n.name;
        if (/^(ATX|Setext)Heading\d$/.test(ad)) {
          ekle(satir(`cm-b cm-b${ad.slice(-1)}`), state.doc.lineAt(n.from).from);
        } else if (ad === 'HeaderMark') {
          const s = state.doc.lineAt(n.from);
          if (!degiyor(state, s.from, s.to)) ekle(gizle, n.from, Math.min(s.to, n.from === s.from ? n.to + (state.sliceDoc(n.to, n.to + 1) === ' ' ? 1 : 0) : n.to));
        } else if (['EmphasisMark', 'StrikethroughMark'].includes(ad) || (ad === 'CodeMark' && n.node.parent?.name === 'InlineCode')) {
          const u = n.node.parent;
          if (!degiyor(state, u.from, u.to)) ekle(gizle, n.from, n.to);
        } else if (ad === 'InlineCode') {
          ekle(Decoration.mark({ class: 'cm-kod' }), n.from, n.to);
        } else if (ad === 'WikiBag') {
          const b = bagCoz(state.sliceDoc(n.from, n.to));
          if (!b) return false;
          const k = b.hedef ? cozucu.coz(b.hedef, kaynak()) : { tur: 'not' };
          if (degiyor(state, n.from, n.to)) ekle(Decoration.mark({ class: 'cm-bag-acik' }), n.from, n.to);
          else ekle(Decoration.replace({ widget: new Baglanti(b.gorunen || (b.hedef.includes('/') ? dosyaAdi(b.hedef) : b.hedef) + (b.baslik ? (b.hedef ? ' › ' : '') + b.baslik : ''), b.hedef, b.baslik, !k, k?.tur) }), n.from, n.to);
          return false;
        } else if (ad === 'Etiket') {
          ekle(Decoration.mark({ class: 'cm-etiket', attributes: { 'data-etiket': state.sliceDoc(n.from + 1, n.to) } }), n.from, n.to);
        } else if (ad === 'Link') {
          const url = n.node.getChild('URL'), isaretler = n.node.getChildren('LinkMark');
          if (!url || isaretler.length < 2) return;
          if (!degiyor(state, n.from, n.to)) {
            ekle(gizle, isaretler[0].from, isaretler[0].to);
            ekle(gizle, isaretler[1].from, n.to);
            if (isaretler[0].to < isaretler[1].from) ekle(Decoration.mark({ class: 'cm-bag', attributes: { 'data-url': state.sliceDoc(url.from, url.to), title: state.sliceDoc(url.from, url.to) } }), isaretler[0].to, isaretler[1].from);
          }
          return false;
        } else if (ad === 'URL') {
          ekle(Decoration.mark({ class: 'cm-bag', attributes: { 'data-url': state.sliceDoc(n.from, n.to) } }), n.from, n.to);
        } else if (ad === 'ListItem') {
          // Alta saran satırlar madde işaretinin değil, metnin hizasından başlar.
          const s = state.doc.lineAt(n.from);
          let derinlik = 0;
          for (let u = n.node.parent; u; u = u.parent) if (u.name === 'ListItem') derinlik++;
          ekle(Decoration.line({ class: 'cm-oge', attributes: { style: `--der:${derinlik}` } }), s.from);
          if (n.from > s.from && /^\s+$/.test(state.sliceDoc(s.from, n.from)) && !degiyor(state, s.from, n.from - 1)) ekle(gizle, s.from, n.from);
        } else if (ad === 'ListMark') {
          const m = state.sliceDoc(n.from, n.to), gorev = n.node.parent?.getChild('Task');
          const son = Math.min(state.doc.lineAt(n.to).to, n.to + (state.sliceDoc(n.to, n.to + 1) === ' ' ? 1 : 0));
          if (gorev) { if (!degiyor(state, n.from, n.to + 4)) ekle(gizle, n.from, Math.min(son, gorev.from)); }
          else if (/[-*+]/.test(m) && !degiyor(state, n.from, n.to)) ekle(Decoration.replace({ widget: new Yazi('•', 'cm-madde') }), n.from, son);
          else ekle(Decoration.mark({ class: 'cm-madde' }), n.from, son);
        } else if (ad === 'TaskMarker') {
          const dolu = /x/i.test(state.sliceDoc(n.from, n.to)), bosluk = state.sliceDoc(n.to, n.to + 1) === ' ' ? 1 : 0;
          if (!degiyor(state, n.from, n.to)) ekle(Decoration.replace({ widget: new Kutucuk(dolu) }), n.from, n.to + bosluk);
          if (dolu) ekle(Decoration.mark({ class: yeniTik() ? 'cm-bitti yeni' : 'cm-bitti' }), Math.min(n.to + 1, state.doc.lineAt(n.to).to), Math.max(n.to + 1, state.doc.lineAt(n.to).to));
        } else if (ad === 'Blockquote') {
          for (let k = n.from; k <= n.to;) { const s = state.doc.lineAt(k); ekle(satir('cm-alinti'), s.from); k = s.to + 1; }
        } else if (ad === 'QuoteMark') {
          const s = state.doc.lineAt(n.from);
          if (!degiyor(state, s.from, s.to)) ekle(gizle, n.from, Math.min(s.to, n.to + (state.sliceDoc(n.to, n.to + 1) === ' ' ? 1 : 0)));
        } else if (ad === 'FencedCode' || ad === 'CodeBlock') {
          const ilk = state.doc.lineAt(n.from).number, son = state.doc.lineAt(n.to).number;
          for (let i = ilk; i <= son; i++) ekle(satir(`cm-kodblok${i === ilk ? ' ilk' : ''}${i === son ? ' son' : ''}`), state.doc.line(i).from);
          return false;
        } else if (ad === 'HorizontalRule') {
          if (!degiyor(state, n.from, n.to)) ekle(Decoration.replace({ widget: new Cizgi() }), n.from, n.to);
        }
      } });
    }
    const dizin = adlar?.();
    if (dizin?.size) for (const { from, to } of view.visibleRanges) {
      const bas = state.doc.lineAt(from).from;
      for (const g of adGecisleri(state.doc.sliceString(bas, state.doc.lineAt(to).to), dizin)) {
        const a = bas + g.bas, b = bas + g.son, k = a >= bilgiSonu && cozucu.coz(g.ad, kaynak());
        if (!k || k.disarida || k.yol === cozucu.al(kaynak())?.yol) continue;
        let u = agac.resolveInner(a, 1); while (u && !ADSIZ.test(u.name)) u = u.parent;
        if (!u) ekle(Decoration.mark({ class: 'cm-oto', attributes: { 'data-yol': k.yol, title: `${k.ad} notu (açmak için Ctrl ile tıkla)` } }), a, b);
      }
    }
    return Decoration.set(liste.filter((r) => r.from <= r.to && (r.from < r.to || r.value.spec.class || r.value.spec.widget)), true);
  };
  return ViewPlugin.fromClass(class {
    constructor(view) { this.decorations = kur(view); }
    update(g) {
      if (g.docChanged || g.viewportChanged || g.selectionSet || syntaxTree(g.startState) !== syntaxTree(g.state) || g.transactions.some((i) => i.effects.some((e) => e.is(odakEtkisi) || e.is(yenileEtkisi)))) this.decorations = kur(g.view);
    }
  }, { decorations: (p) => p.decorations });
}

// ---- blok biçimler: gömülü dosya, tablo, baştaki bilgi bölümü ----

const yenileEtkisi = StateEffect.define();

function onBilgiSonu(state) {
  if (state.doc.lines < 2 || state.doc.line(1).text !== '---') return 0;
  for (let i = 2; i <= Math.min(state.doc.lines, 200); i++) if (/^---[ \t]*$/.test(state.doc.line(i).text)) return state.doc.line(i).to;
  return 0;
}

class Gomu extends WidgetType {
  constructor(hedef, ek, kaynak, surum) { super(); Object.assign(this, { hedef, ek, kaynak, surum }); }
  eq(d) { return d.hedef === this.hedef && d.ek === this.ek && d.surum === this.surum; }
  get estimatedHeight() { return 260; }
  toDOM(view) {
    const g = gomuOlustur(this.hedef, { kaynak: this.kaynak, ek: this.ek, olctur: () => view.requestMeasure(), duzenle: view.state.readOnly ? null : () => { const k = view.posAtDOM(g.dom); view.focus(); view.dispatch({ selection: { anchor: k } }); } });
    g.dom.yokEt = g.yokEt;
    return g.dom;
  }
  destroy(dom) { dom.yokEt?.(); }
  ignoreEvent() { return true; }
}

const md = new MarkdownIt({ html: false, linkify: true });
md.inline.ruler.before('link', 'wiki', (s, sessiz) => {
  const m = /^!?\[\[[^[\]\n]+\]\]/.exec(s.src.slice(s.pos));
  if (!m) return false;
  if (!sessiz) { const t = s.push('wiki', '', 0); t.content = m[0]; }
  s.pos += m[0].length;
  return true;
});
md.renderer.rules.wiki = (t, i, _s, ortam) => {
  const b = bagCoz(t[i].content), e = md.utils.escapeHtml;
  return `<span class="cm-bag${!b.hedef || cozucu.coz(b.hedef, ortam.kaynak) ? '' : ' yok'}" data-hedef="${e(b.hedef)}" data-baslik="${e(b.baslik)}">${e(b.gorunen || b.hedef || b.baslik)}</span>`;
};
md.renderer.rules.link_open = (t, i) => `<span class="cm-bag" data-url="${md.utils.escapeHtml(t[i].attrGet('href') ?? '')}">`;
md.renderer.rules.link_close = () => '</span>';
md.renderer.rules.image = (t, i) => md.utils.escapeHtml(t[i].content);
/** Kaçışlı HTML üretir: nottaki ham HTML çalışmaz. */
export const markdownCiz = (metin, kaynak) => md.render(metin, { kaynak });

class Tablo extends WidgetType {
  constructor(metin, kaynak) { super(); this.metin = metin; this.kaynak = kaynak; }
  eq(d) { return d.metin === this.metin; }
  toDOM() { const k = h('div.cm-tablo'); k.innerHTML = markdownCiz(this.metin, this.kaynak); return k; }
  ignoreEvent() { return false; }
}

class Bilgi extends WidgetType {
  constructor(metin) { super(); this.metin = metin; }
  eq(d) { return d.metin === this.metin; }
  toDOM() {
    const { veri, bozuk } = onBilgiAyir(this.metin + '\n');
    const yaz = (d) => (Array.isArray(d) ? d.join(', ') : d && typeof d === 'object' ? Object.entries(d).map(([a, b]) => `${a}: ${typeof b === 'object' ? JSON.stringify(b) : b}`).join('  ') : String(d ?? ''));
    return h('div.cm-bilgi', { title: 'Düzenlemek için tıkla' }, bozuk ? h('span.hata-yazi', 'Bu bölümün yazımı bozuk, düzeltmek için tıkla') : Object.entries(veri).map(([a, d]) => [h('span', a), h('span', yaz(d))]));
  }
  ignoreEvent() { return false; }
}

const GOMU = /^\s*!\[\[([^[\]|#\n]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]\s*$/;
const TABLO_CIZGISI = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

function bloklar(kaynak) {
  const kur = (state) => {
    const liste = [], { doc } = state, bilgi = onBilgiSonu(state);
    const koy = (widget, a, b) => liste.push((degiyor(state, a, b)
      ? (widget instanceof Gomu ? Decoration.widget({ widget, block: true, side: 1 }).range(b) : null)
      : Decoration.replace({ widget, block: true }).range(a, b)));
    let i = 1, cit = null;
    if (bilgi) { koy(new Bilgi(doc.sliceString(0, bilgi)), 0, bilgi); i = doc.lineAt(bilgi).number + 1; }
    for (; i <= doc.lines; i++) {
      const s = doc.line(i), c = /^\s*(```|~~~)/.exec(s.text);
      if (c) { cit = cit === null ? c[1] : cit === c[1] ? null : cit; continue; }
      if (cit) continue;
      const g = GOMU.exec(s.text);
      if (g) {
        const k = cozucu.coz(g[1], kaynak());
        koy(new Gomu(g[1].trim(), g[2] ?? '', kaynak(), k ? `${k.yol}:${k.degisti ?? ''}` : ''), s.from, s.to);
      } else if (s.text.includes('|') && i < doc.lines && doc.line(i + 1).text.includes('-') && doc.line(i + 1).text.includes('|') && TABLO_CIZGISI.test(doc.line(i + 1).text)) {
        let son = i + 1;
        while (son < doc.lines && doc.line(son + 1).text.includes('|')) son++;
        koy(new Tablo(doc.sliceString(s.from, doc.line(son).to), kaynak()), s.from, doc.line(son).to);
        i = son;
      }
    }
    return Decoration.set(liste.filter(Boolean), true);
  };
  return StateField.define({
    create: kur,
    update: (d, i) => (i.docChanged || i.selection || i.effects.some((e) => e.is(odakEtkisi) || e.is(yenileEtkisi)) ? kur(i.state) : d),
    provide: (f) => EditorView.decorations.from(f),
  });
}

// ---- dışarıdan gelen değişikliği mavi göster ----

export const disaridan = Annotation.define();
const vurgula = StateEffect.define();
const vurguAlani = StateField.define({
  create: () => Decoration.none,
  update(d, i) {
    d = d.map(i.changes);
    for (const e of i.effects) if (e.is(vurgula)) d = e.value ? Decoration.set(e.value.map((k) => satir('cm-disaridan').range(k)), true) : Decoration.none;
    return d;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const yazarKoy = StateEffect.define();
const yazarAlani = StateField.define({
  create: () => Decoration.none,
  update(d, i) {
    d = d.map(i.changes);
    for (const e of i.effects) if (e.is(yazarKoy)) d = Decoration.set(e.value.map(([k, kim]) => satir(`yazar-${kim}`).range(k)), true);
    return d;
  },
  provide: (f) => EditorView.decorations.from(f),
});
/** yazar: satır satır 'sen' | 'dis' | null. Yalnızca yazarın değiştiği yere nokta konur; tek kişinin yazdığı notta hiç yok. */
function yazarNoktalari(doc, yazar) {
  const l = [], kimler = new Set(); let once;
  for (let i = 1; i <= Math.min(doc.lines, yazar.length); i++) {
    const s = doc.line(i), kim = yazar[i - 1] ?? null;
    if (!s.text.trim()) continue;
    kimler.add(kim);
    if (kim !== once && kim) l.push([s.from, kim]);
    once = kim;
  }
  return kimler.size > 1 ? l : [];
}

/** Belgeyi verilen metne getirir ama yalnızca farklı kısmı değiştirir; imleç ve kaydırma yerinde kalır. */
export function metniGuncelle(view, yeni) {
  const eski = view.state.doc.toString();
  if (eski === yeni) return;
  let a = 0, b = 0;
  const kisa = Math.min(eski.length, yeni.length);
  while (a < kisa && eski[a] === yeni[a]) a++;
  while (b < kisa - a && eski[eski.length - 1 - b] === yeni[yeni.length - 1 - b]) b++;
  view.dispatch({ changes: { from: a, to: eski.length - b, insert: yeni.slice(a, yeni.length - b) }, annotations: [disaridan.of(true), Transaction.addToHistory.of(false)] });
  const { doc } = view.state, satirlar = [];
  for (let k = a; k <= Math.max(a, yeni.length - b) && satirlar.length < 400;) { const s = doc.lineAt(k); satirlar.push(s.from); k = s.to + 1; }
  view.dispatch({ effects: vurgula.of(satirlar) });
  setTimeout(() => { if (view.dom.isConnected) view.dispatch({ effects: vurgula.of(null) }); }, 6000);
}

// ---- tamamlama ----

function tamamla(kaynak) {
  return (b) => {
    const m = b.matchBefore(/!?\[\[[^[\]\n|#]*/);
    if (!m) return null;
    const gomulu = m.text[0] === '!', bas = m.from + (gomulu ? 3 : 2), aranan = sadelestir(b.state.sliceDoc(bas, b.pos)).trim();
    const kk = cozucu.al(kaynak() ?? ''), sonuc = [];
    for (const d of cozucu.dosyalar.values()) {
      if ((d.kokTur === 'hafiza' || kk?.kokTur === 'hafiza') && d.kok !== kk?.kok) continue;
      if (gomulu !== (d.tur !== 'not')) continue;
      const i = sadelestir(d.ad).indexOf(aranan);
      if (i < 0) continue;
      sonuc.push({ d, puan: (i === 0 ? 2 : 1) + d.degisti / 1e14 });
    }
    sonuc.sort((x, y) => y.puan - x.puan);
    return {
      from: bas, filter: false,
      options: sonuc.slice(0, 40).map(({ d }) => ({
        label: d.ad, detail: d.bag.includes('/') ? d.bag.replace(/\/[^/]*$/, '') : '', type: d.tur,
        apply(view, _o, a, z) {
          const ad = cozucu.kisaAd(d.yol, kaynak()), kapali = view.state.sliceDoc(z, z + 2) === ']]';
          view.dispatch({ changes: { from: a, to: z, insert: ad + (kapali ? '' : ']]') }, selection: { anchor: a + ad.length + 2 }, userEvent: 'input.complete' });
        },
      })),
    };
  };
}

function sar(isaret) {
  return (view) => {
    const { from, to } = view.state.selection.main, n = isaret.length, d = view.state;
    if (d.sliceDoc(from - n, from) === isaret && d.sliceDoc(to, to + n) === isaret) view.dispatch({ changes: [{ from: from - n, to: from }, { from: to, to: to + n }], userEvent: 'input' });
    else view.dispatch({ changes: [{ from, insert: isaret }, { from: to, insert: isaret }], selection: { anchor: from + n, head: to + n }, userEvent: 'input' });
    return true;
  };
}

const TURKCE = {
  Find: 'Bul', Replace: 'Yenisi', next: 'sonraki', previous: 'önceki', all: 'tümünü seç', 'match case': 'büyük/küçük harf', regexp: 'düzenli ifade', 'by word': 'tam kelime',
  replace: 'değiştir', 'replace all': 'tümünü değiştir', close: 'kapat', 'current match': 'şu anki eşleşme', 'on line': 'satır', 'replaced match on line $': '$. satırda değiştirildi', 'replaced $ matches': '$ yer değiştirildi',
  'Go to line': 'Satıra git', go: 'git',
};

/**
 * secenek: { metin, saltOkunur, kaynak(): yol, degisti(), baglantiAc(hedef, baslik), urlAc(url), etiketAc(ad), dosyaEkle(view, dosyalar, konum), yer }
 */
export function editorKur(kap, secenek) {
  const { kaynak } = secenek, okunur = new Compartment();
  const view = new EditorView({
    parent: kap,
    state: EditorState.create({
      doc: secenek.metin,
      extensions: [
        odakAlani, EditorView.focusChangeEffect.of((_s, o) => odakEtkisi.of(o)),
        history(), drawSelection(), dropCursor(), EditorView.lineWrapping, EditorState.allowMultipleSelections.of(true), EditorState.phrases.of(TURKCE),
        okunur.of([EditorState.readOnly.of(!!secenek.saltOkunur), EditorView.editable.of(!secenek.saltOkunur)]),
        markdown({ base: markdownLanguage, extensions: [KasaMarkdown], completeHTMLTags: false }), syntaxHighlighting(renkler),
        satirIci(kaynak, secenek.adlar), bloklar(kaynak), vurguAlani, yazarAlani,
        closeBrackets(), autocompletion({ override: [tamamla(kaynak)], icons: false }), highlightSelectionMatches({ minSelectionLength: 3 }),
        placeholder(secenek.yer ?? 'Yazmaya başla. Başka nota bağlanmak için [[ yaz.'),
        keymap.of([{ key: 'Mod-b', run: sar('**') }, { key: 'Mod-i', run: sar('*') }, ...closeBracketsKeymap, ...completionKeymap, ...markdownKeymap, ...searchKeymap, ...historyKeymap, indentWithTab, ...defaultKeymap]),
        EditorView.contentAttributes.of({ 'aria-label': 'Not metni', spellcheck: 'false' }),
        EditorView.updateListener.of((g) => { if (g.docChanged && !g.transactions.some((i) => i.annotation(disaridan))) secenek.degisti(); }),
        EditorView.domEventHandlers({
          mousedown(e) {
            const oto = e.button === 0 && e.ctrlKey && e.target.closest?.('.cm-oto');
            if (oto) { e.preventDefault(); secenek.yolAc(oto.dataset.yol); return true; }
            const b = e.button === 0 && e.target.closest?.('.cm-bag, .cm-etiket');
            if (!b) return false;
            e.preventDefault();
            if (b.dataset.url) secenek.urlAc(b.dataset.url);
            else if (b.dataset.etiket) secenek.etiketAc(b.dataset.etiket);
            else secenek.baglantiAc(b.dataset.hedef, b.dataset.baslik);
            return true;
          },
          paste(e, v) {
            const d = [...(e.clipboardData?.files ?? [])];
            if (!d.length || e.clipboardData.types.includes('text/plain')) return false;
            e.preventDefault(); secenek.dosyaEkle(v, d, v.state.selection.main.head); return true;
          },
          drop(e, v) {
            const d = [...(e.dataTransfer?.files ?? [])], ic = e.dataTransfer?.getData('kasa/yol');
            if (!d.length && !ic) return false;
            e.preventDefault();
            secenek.dosyaEkle(v, ic ? [ic] : d, v.posAtCoords({ x: e.clientX, y: e.clientY }) ?? v.state.doc.length);
            return true;
          },
        }),
      ],
    }),
  });
  return {
    view,
    metin: () => view.state.doc.toString(),
    yenile: () => view.dispatch({ effects: yenileEtkisi.of(null) }),
    yazarlar: (y) => view.dispatch({ effects: yazarKoy.of(yazarNoktalari(view.state.doc, y)) }),
    git(konum) {
      const k = Math.min(konum, view.state.doc.length);
      view.dispatch({ selection: { anchor: k }, effects: EditorView.scrollIntoView(k, { y: 'start', yMargin: 60 }) });
      view.focus();
    },
    yokEt: () => view.destroy(),
  };
}

/** Gömülecek metni kendi satırına koyar. */
export function satiraEkle(view, konum, metin) {
  const s = view.state.doc.lineAt(konum);
  const insert = s.text.trim() ? `\n${metin}\n` : `${metin}\n`;
  const yer = s.text.trim() ? s.to : s.from;
  view.dispatch({ changes: { from: yer, insert }, selection: { anchor: yer + insert.length }, userEvent: 'input.drop' });
}
