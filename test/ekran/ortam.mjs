// Programı geçici bir kasa klasörüyle, gizli pencerede açar. Gerçek notlara ve hafızaya dokunmaz.
import { _electron } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const CIKTI = path.resolve('test/cikti');
export const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

export function dunya(dosyalar = {}) {
  const kok = fs.mkdtempSync(path.join(process.env.KASA_DENEME ?? os.tmpdir(), 'kasa-ekran-'));
  const w = { kok, notlar: path.join(kok, 'Notlar'), hafiza: path.join(kok, 'projeler') };
  fs.mkdirSync(w.notlar); fs.mkdirSync(w.hafiza); fs.mkdirSync(CIKTI, { recursive: true });
  Object.assign(w, {
    yol: (ad) => path.join(w.notlar, ad),
    koy(ad, icerik) { const y = path.join(w.notlar, ad); fs.mkdirSync(path.dirname(y), { recursive: true }); fs.writeFileSync(y, icerik); return y; },
    kopyala(kaynak, ad) { const y = path.join(w.notlar, ad); fs.mkdirSync(path.dirname(y), { recursive: true }); fs.copyFileSync(kaynak, y); return y; },
    oku: (ad) => fs.readFileSync(path.join(w.notlar, ad), 'utf8'),
    temizle: () => { try { fs.rmSync(kok, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }); } catch { /* Windows kilidi: geçici klasörde kalır */ } },
  });
  for (const [ad, icerik] of Object.entries(dosyalar)) w.koy(ad, icerik);
  return w;
}

export async function ac(w, { exe, en = 1380, boy = 860, tema = 'dark' } = {}) {
  const app = await _electron.launch({
    executablePath: exe ?? path.resolve('node_modules/electron/dist/electron.exe'), args: exe ? [] : ['.'], colorScheme: null,
    env: { ...process.env, KASA_KOK: w.kok, KASA_HAFIZA: w.hafiza, KASA_TEST: '1' },
  });
  const s = await app.firstWindow();
  s.setDefaultTimeout(8000);
  const hatalar = [];
  s.on('pageerror', (e) => hatalar.push(`sayfa: ${e.message}\n${e.stack}`));
  s.on('console', (m) => { if (['error', 'warning'].includes(m.type())) hatalar.push(`${m.type()}: ${m.text()}`); });
  await app.evaluate(({ BrowserWindow }, [g, y]) => BrowserWindow.getAllWindows()[0].setContentSize(g, y), [en, boy]);
  await s.waitForFunction(() => document.body.dataset.hazir === '1', null, { timeout: 20000 });
  if (tema === 'okyanus' || tema === 'alev') await s.evaluate((g) => { document.documentElement.dataset.galaksi = g; window.__kasa.uzay.palet(g); }, tema);
  return {
    app, s, hatalar,
    cek: (ad) => s.screenshot({ path: path.join(CIKTI, `${ad}.png`) }),
    git: (r) => s.evaluate((x) => window.__kasa.git(x), r),
    hazir: () => s.waitForFunction(() => document.getElementById('govde').dataset.hazir === '1', null, { timeout: 30000 }),
    kapat: () => Promise.race([app.close(), bekle(5000).then(() => app.process().kill())]),
  };
}
