// Büyük klasör ve uzun notla hız ölçer. Bağlanan klasör yalnızca okunur. Kullanım: node test/ekran/hiz.mjs <klasör> <uzun not>
import fs from 'node:fs';
import { ac, bekle, dunya } from './ortam.mjs';
const [klasor, uzun] = process.argv.slice(2), w = dunya();
w.kopyala(uzun, 'uzun.md');
let t = Date.now();
let p = await ac(w); console.log('boş açılış', Date.now() - t, 'ms');
await p.app.evaluate(({ dialog }, y) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [y] }); }, klasor);
t = Date.now(); await p.s.evaluate(() => window.kasa.cagir('klasorBagla')); console.log('klasör bağlama', Date.now() - t, 'ms,', await p.s.evaluate(() => window.__kasa.cozucu.dosyalar.size), 'dosya'); await bekle(500);
await p.kapat(); t = Date.now(); p = await ac(w); console.log('dolu açılış', Date.now() - t, 'ms'); await p.s.waitForFunction(() => window.__kasa.durum.hazir, null, { timeout: 20000 });
t = Date.now(); const n = await p.s.evaluate(async () => (await window.kasa.cagir('ara', 'not')).length); console.log('arama', Date.now() - t, 'ms,', n, 'sonuç');
await p.git({ g: 'not', yol: w.yol('uzun.md') }); await p.hazir(); await p.s.locator('.cm-content').click(); await bekle(300);
const s = await p.s.evaluate(async () => { const v = window.__kasa.aktif.editor.view, l = []; for (let i = 0; i < 60; i++) { const a = performance.now(); v.dispatch({ changes: { from: 500 + i, insert: 'x' }, selection: { anchor: 501 + i }, userEvent: 'input.type' }); l.push(performance.now() - a); await new Promise(requestAnimationFrame); } l.sort((a, b) => a - b); return [l[30], l[57]]; });
console.log(`uzun notta (${Math.round(fs.statSync(w.yol('uzun.md')).size / 1024)} KB) tuş başına ortanca ${s[0].toFixed(1)} ms, en yavaşlar ${s[1].toFixed(1)} ms`);
for (const g of [{ g: 'kararlar' }, { g: 'harita' }]) { await p.git(g); await bekle(300); const k = await p.s.evaluate(() => new Promise((c) => { const l = []; let o = performance.now(); const b = o; const a = (t) => { l.push(t - o); o = t; window.__kasa.uzay.fare.hx = Math.sin(t / 200) / 2; window.__kasa.uzay.uyan(); if (t - b > 2500) { l.sort((x, y) => x - y); c([Math.round(1000 / l[l.length >> 1]), l[Math.floor(l.length * 0.98)].toFixed(1)]); } else requestAnimationFrame(a); }; requestAnimationFrame(a); })); console.log(`${g.g}: saniyede ${k[0]} kare, en yavaş kareler ${k[1]} ms`); }
t = Date.now(); await p.git({ g: 'harita' }); console.log('harita', Date.now() - t, 'ms'); await bekle(300); await p.cek('hiz-harita');
const b = await p.app.evaluate(({ app }) => app.getAppMetrics().reduce((x, m) => x + m.memory.workingSetSize, 0)); console.log('bellek', Math.round(b / 1024), 'MB'); console.log(p.hatalar);
await p.kapat(); w.temizle();
