// Ctrl+F ve Ctrl+H: açık notun içinde bulma ve değiştirme çubuğu.
import { EditorSelection, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';
import { isolateHistory, undo } from '@codemirror/commands';
import { bildir, dugme, h, simge } from './yardim.js';
import { desen, eslesmeler, yerineYaz } from '../ortak/bulucu.js';

const GOSTERILEN = 5000; // daha çoğu ekranda işaretlenmez, "hepsini değiştir" yine de hepsini değiştirir
const ESLESME = Decoration.mark({ class: 'bul-eslesme' }), SECILI = Decoration.mark({ class: 'bul-eslesme bul-secili' });
const koy = StateEffect.define();

/** Aramanın durumu. Metin ya da seçim değişince eşleşmeler ve sıradaki kendiliğinden yenilenir. */
export const bulAlani = StateField.define({
  create: () => ({ acik: false, sorgu: '', harf: false, kelime: false, kalip: false, re: null, hatali: false, liste: [], sira: -1, deko: Decoration.none }),
  update(d, i) {
    let y = d, ara = i.docChanged;
    for (const e of i.effects) if (e.is(koy)) { y = { ...y, ...e.value }; ara = true; }
    if (!y.acik) return y === d ? d : { ...y, liste: [], sira: -1, deko: Decoration.none };
    if (!ara && !i.selection) return y;
    let { re, hatali, liste } = y;
    if (ara) { hatali = false; try { re = desen(y.sorgu, y); } catch { re = null; hatali = true; } liste = eslesmeler(i.newDoc.toString(), re, GOSTERILEN); }
    const s = i.newSelection.main, sira = liste.findIndex((e) => e.bas === s.from && e.son === s.to);
    return { ...y, re, hatali, liste, sira, deko: Decoration.set(liste.map((e, n) => (n === sira ? SECILI : ESLESME).range(e.bas, e.son))) };
  },
  provide: (a) => EditorView.decorations.from(a, (d) => d.deko),
});

class Cubuk {
  constructor(view, kap) {
    this.view = view; this.kap = kap; this.capa = 0; // capa: yazdıkça aramanın başladığı yer
    this.girdi = h('input.bul-girdi', { type: 'text', placeholder: 'Bu notta bul', 'aria-label': 'Bu notta bul', spellcheck: false, oninput: () => this.ara({ sorgu: this.girdi.value }) });
    this.yerine = h('input.bul-girdi', { type: 'text', placeholder: 'Yerine ne yazılsın?', 'aria-label': 'Yerine yazılacak söz', spellcheck: false });
    this.sayac = h('span.bul-sayac', { role: 'status' });
    const oku = (ikon, baslik, yon) => dugme('', () => this.gez(yon), { ikon, sinif: 'simgeli', baslik });
    const secim = (ad, baslik) => { const d = dugme('', () => { this.ara({ [ad]: !this.durum[ad] }); this.girdi.focus(); }, { ikon: ad, sinif: 'simgeli', baslik, 'aria-pressed': 'false' }); d.dataset.secim = ad; return d; };
    this.secimler = [secim('harf', 'Büyük küçük harfe dikkat et'), secim('kelime', 'Yalnızca tam kelimeyi bul'), secim('kalip', 'Kalıpla ara (düzenli ifade)')];
    this.oklar = [oku('yukari', 'Önceki (Shift+Enter)', -1), oku('asagi', 'Sonraki (Enter)', 1)];
    this.degistirAc = dugme('', () => this.satirAc(this.alt.hidden), { ikon: 'degistir', sinif: 'simgeli', baslik: 'Bul ve değiştir (Ctrl+H)', 'aria-pressed': 'false' });
    this.islemler = [dugme('Değiştir', () => this.degistir(), { sinif: 'kucuk' }), dugme('Hepsini değiştir', () => this.hepsi(), { sinif: 'kucuk' })];
    this.alt = h('div.bul-satir', { hidden: true }, simge('degistir'), this.yerine, ...this.islemler);
    this.dom = h('div.bul', { role: 'search', 'aria-label': 'Bu notta ara', onkeydown: (e) => this.tus(e) },
      h('div.bul-satir', simge('ara'), this.girdi, this.sayac, ...this.oklar, h('span.bul-ayrac'), ...this.secimler, this.degistirAc, dugme('', () => this.kapat(), { ikon: 'carpi', sinif: 'simgeli', baslik: 'Kapat (Esc)' })), this.alt);
  }
  get durum() { return this.view.state.field(bulAlani); }

  /** Çubuk yer açınca ya da kapanınca okunan satır ekranda yerinden oynamaz. */
  yerTut(is) {
    const k = this.kap.parentElement?.querySelector('.not-kaydir'), once = k?.getBoundingClientRect().top; is();
    if (k && k.scrollTop > 0) k.scrollTop += k.getBoundingClientRect().top - once;
  }
  satirAc(acik) {
    if (this.view.state.readOnly) acik = false;
    this.yerTut(() => { this.alt.hidden = !acik; }); this.degistirAc.setAttribute('aria-pressed', String(acik));
    (acik && this.girdi.value ? this.yerine : this.girdi).focus();
  }
  ac(degistir) {
    const s = this.view.state.selection.main, secili = this.view.state.sliceDoc(s.from, Math.min(s.to, s.from + 200));
    if (!this.dom.isConnected) this.yerTut(() => this.kap.append(this.dom));
    this.capa = s.from; this.degistirAc.hidden = this.view.state.readOnly;
    if (secili && secili.length <= 100 && !secili.includes('\n') && !this.dom.contains(document.activeElement)) this.girdi.value = secili;
    this.view.dispatch({ effects: koy.of({ acik: true, sorgu: this.girdi.value }) });
    if (degistir) this.satirAc(true); else this.girdi.focus();
    if (document.activeElement === this.girdi) this.girdi.select();
  }
  kapat() {
    if (!this.durum.acik) return false;
    this.yerTut(() => this.dom.remove()); this.view.dispatch({ effects: koy.of({ acik: false }) }); this.view.focus(); return true;
  }

  ara(degisen) {
    this.view.dispatch({ effects: koy.of(degisen) });
    const l = this.durum.liste; if (l.length) this.git(l.find((e) => e.bas >= this.capa) ?? l[0], true);
  }
  git(e, capaKalsin) {
    if (!capaKalsin) this.capa = e.bas;
    this.view.dispatch({ selection: { anchor: e.bas, head: e.son }, effects: EditorView.scrollIntoView(e.bas, { y: 'nearest', yMargin: 90 }), userEvent: 'select.search' });
  }
  gez(yon) {
    const { liste: l, sira } = this.durum, k = this.view.state.selection.main.from; if (!l.length) return;
    this.git(sira >= 0 ? l[(sira + yon + l.length) % l.length] : yon > 0 ? l.find((e) => e.bas >= k) ?? l[0] : l.findLast((e) => e.son <= k) ?? l.at(-1));
  }
  degistir() {
    const { liste, sira, re, kalip } = this.durum, e = liste[sira]; if (this.view.state.readOnly) return;
    if (!e) return this.gez(1);
    const yeni = yerineYaz(this.view.state.doc.toString(), e, re, this.yerine.value, kalip);
    this.view.dispatch({ changes: { from: e.bas, to: e.son, insert: yeni }, selection: { anchor: e.bas + yeni.length }, userEvent: 'input.replace', annotations: isolateHistory.of('full') });
    this.gez(1);
  }
  hepsi() {
    const { view } = this, { re, kalip } = this.durum, metin = view.state.doc.toString(), l = eslesmeler(metin, re); if (!l.length || view.state.readOnly) return;
    view.dispatch({ changes: l.map((e) => ({ from: e.bas, to: e.son, insert: yerineYaz(metin, e, re, this.yerine.value, kalip) })), userEvent: 'input.replace.all', annotations: isolateHistory.of('full') });
    const sonra = view.state.doc;
    bildir(`${l.length} yerde değiştirildi.`, { eylem: 'Geri al', is: () => { if (view.state.doc.eq(sonra)) undo(view); else bildir('Not sonradan değişti. Geçmiş ekranından geri alabilirsin.'); } });
  }
  hepsiniSec() {
    const l = this.durum.liste; if (!l.length) return;
    this.yerTut(() => this.dom.remove());
    this.view.dispatch({ selection: EditorSelection.create(l.map((e) => EditorSelection.range(e.bas, e.son))), effects: koy.of({ acik: false }) }); this.view.focus();
  }

  tus(e) {
    const is = e.key === 'Escape' ? () => this.kapat()
      : e.key === 'F3' || (e.ctrlKey && e.key.toLowerCase() === 'g') ? () => this.gez(e.shiftKey ? -1 : 1)
      : e.key !== 'Enter' ? null
      : e.altKey ? () => this.hepsiniSec()
      : e.target === this.girdi ? () => this.gez(e.shiftKey ? -1 : 1)
      : e.target === this.yerine ? () => this.degistir() : null;
    if (is) { e.preventDefault(); e.stopPropagation(); is(); }
  }
  update(g) { if (g.startState.field(bulAlani) !== g.state.field(bulAlani)) this.ciz(); }
  ciz() {
    const d = this.durum, n = d.liste.length, yok = !!d.sorgu && !n;
    this.sayac.textContent = !d.sorgu ? '' : d.hatali ? 'Kalıp hatalı' : yok ? 'Bulunamadı' : `${d.sira >= 0 ? d.sira + 1 : '–'} / ${n}${n === GOSTERILEN ? '+' : ''}`;
    this.dom.classList.toggle('yok', yok);
    for (const b of [...this.oklar, ...this.islemler]) b.disabled = !n;
    for (const b of this.secimler) b.setAttribute('aria-pressed', String(d[b.dataset.secim]));
  }
  destroy() { this.dom.remove(); }
}

/** kap: çubuğun konacağı kutu. Dönen: { eklenti, ac(view, degistir), tuslar } */
export function bulKur(kap) {
  const cubuk = ViewPlugin.define((v) => new Cubuk(v, kap)), al = (v) => v.plugin(cubuk);
  const gez = (yon) => (v) => { if (al(v).durum.acik) al(v).gez(yon); else al(v).ac(); return true; };
  return {
    eklenti: [bulAlani, cubuk, EditorView.editorAttributes.compute([bulAlani], (s) => (s.field(bulAlani).acik ? { class: 'bul-acik' } : {}))],
    ac: (v, degistir) => al(v).ac(degistir),
    tuslar: [{ key: 'F3', run: gez(1), shift: gez(-1), preventDefault: true }, { key: 'Mod-g', run: gez(1), shift: gez(-1), preventDefault: true }, { key: 'Escape', run: (v) => al(v).kapat() }],
  };
}
