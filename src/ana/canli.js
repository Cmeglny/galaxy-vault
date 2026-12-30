// Claude'un o an hangi notu kullandığını bulur. Claude Code her oturumun kaydını bu bilgisayarda bir .jsonl dosyasına
// anında yazar; burada yalnızca o dosyaların yeni eklenen satırları okunur ve içindeki not yolları aranır.
// Hiçbir şey saklanmaz, hiçbir yere gönderilmez, kayıtlara dokunulmaz.
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { anahtar } from '../ortak/metin.js';

const YAZAN = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']), ARAYAN = new Set(['Grep', 'Glob']);
const ILK_PENCERE = 256 * 1024, EN_COK = 4 * 1024 * 1024, TAZE = 15000;

export class Canli extends EventEmitter {
  /** notlar(): { yol, ad }[] · klasorler(): yol[] */
  constructor(dizin, { notlar, klasorler, simdi = Date.now }) {
    super(); Object.assign(this, { dizin, notlar, klasorler, simdi }); this.yerler = new Map(); this.isler = new Map(); this.sonEtkinlik = 0;
  }

  basla() {
    try {
      this.izleyici = fs.watch(this.dizin, { recursive: true }, (_o, ad) => { if (ad && String(ad).endsWith('.jsonl')) this.#planla(path.join(this.dizin, String(ad))); });
      this.izleyici.on('error', () => this.kapat());
    } catch { /* Claude Code kurulu değil: bu özellik sessizce kapalı kalır */ }
  }
  kapat() { this.izleyici?.close(); this.izleyici = null; for (const z of this.isler.values()) clearTimeout(z); this.isler.clear(); }

  #planla(yol) { if (!this.isler.has(yol)) this.isler.set(yol, setTimeout(() => { this.isler.delete(yol); this.#oku(yol).catch(() => {}); }, 60)); }

  async #oku(yol) {
    const y = this.yerler.get(yol) ?? { bas: null, kalan: '', sira: Promise.resolve() }; this.yerler.set(yol, y);
    y.sira = y.sira.then(async () => {
      const f = await fsp.open(yol, 'r');
      try {
        const { size } = await f.stat(), ilk = y.bas === null;
        let bas = ilk ? Math.max(0, size - ILK_PENCERE) : y.bas;
        if (size < bas) { bas = 0; y.kalan = ''; } // dosya yeniden yazılmış
        if (size - bas > EN_COK) { bas = size - ILK_PENCERE; y.kalan = ''; }
        if (size === bas) return;
        const t = Buffer.alloc(size - bas), { bytesRead } = await f.read(t, 0, t.length, bas);
        y.bas = bas + bytesRead;
        const satirlar = (y.kalan + t.toString('utf8', 0, bytesRead)).split('\n'); y.kalan = satirlar.pop();
        if (y.kalan.length > EN_COK) y.kalan = '';
        for (const s of satirlar) this.#satir(s);
      } finally { await f.close(); }
    });
    return y.sira;
  }

  #satir(s) {
    if (!s.includes('"tool_use"')) return;
    let d; try { d = JSON.parse(s); } catch { return; }
    if (d.type !== 'assistant' || !Array.isArray(d.message?.content) || this.simdi() - Date.parse(d.timestamp) > TAZE) return;
    this.sonEtkinlik = this.simdi();
    for (const c of d.message.content) if (c.type === 'tool_use') for (const k of this.bul(c.name, c.input ?? {}, d.cwd)) this.emit('kullanim', { ...k, proje: d.cwd ? path.basename(d.cwd) : '', t: this.simdi() });
  }

  /** Bir araç çağrısının dokunduğu notlar: [{ yol, is: 'okuyor' | 'yaziyor' | 'ariyor' }] */
  bul(arac, girdi, cwd) {
    const notlar = this.notlar(), dizin = new Map(notlar.map((n) => [anahtar(n.yol), n.yol])), sonuc = new Map();
    const tam = (y) => anahtar(path.isAbsolute(y) ? path.normalize(y) : path.resolve(cwd ?? '.', y));
    for (const y of [girdi.file_path, girdi.notebook_path, girdi.path].filter((x) => typeof x === 'string' && x)) {
      const n = dizin.get(tam(y));
      if (n) sonuc.set(n, YAZAN.has(arac) ? 'yaziyor' : 'okuyor');
      else if (ARAYAN.has(arac)) { const k = this.klasorler().find((x) => anahtar(x) === tam(y).replace(/\/$/, '')); if (k) sonuc.set(k, 'ariyor'); }
    }
    const komut = typeof girdi.command === 'string' && girdi.command.length < 200000 ? girdi.command.normalize('NFC').replace(/\\/g, '/').toLowerCase() : '';
    if (/\.(md|txt)\b/.test(komut)) {
      const aday = new Map();
      for (const n of notlar) {
        const d = anahtar(n.yol).split('/').pop(), i = komut.indexOf(d);
        if (i < 0 || (i > 0 && !/[/"'\s=(]/.test(komut[i - 1]))) continue;
        if (!aday.has(d)) aday.set(d, []); aday.get(d).push(n.yol);
      }
      // Aynı adlı dosyalar birden çok yerdeyse (her projede MEMORY.md) yolu da komutta geçen alınır; belirsizse hiçbiri.
      for (const l of aday.values()) { const s = l.length === 1 ? l : l.filter((y) => komut.includes(anahtar(y).split('/').slice(-3).join('/')) || komut.includes(anahtar(y))); if (s.length === 1 && !sonuc.has(s[0])) sonuc.set(s[0], 'okuyor'); }
    }
    return [...sonuc].map(([yol, is]) => ({ yol, is }));
  }

  /** Claude az önce çalışıyorsa, dışarıdan gelen değişiklik onundur. */
  degisti(yol) { if (this.simdi() - this.sonEtkinlik < 20000) this.emit('kullanim', { yol, is: 'yaziyor', proje: '', t: this.simdi() }); }
}
