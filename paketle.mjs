// GalaxyVault.exe'yi üretir ve ..\Uygulama klasörüne koyar. Kullanım: npm run exe
// Program açıksa: `node paketle.mjs hazirla` paketi hazırlar, `node paketle.mjs bekle` program kapanınca hemen kurar.
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const is = process.argv[2];
const hedef = path.resolve('..', 'Uygulama'), exe = path.join(hedef, 'GalaxyVault.exe'), surumDosyasi = path.join(hedef, 'version');
const electron = JSON.parse(fs.readFileSync('node_modules/electron/package.json', 'utf8')).version;

let cikti = path.resolve('cikti/GalaxyVault-win32-x64');
if (is !== 'bekle') {
  execFileSync(process.execPath, ['derle.mjs'], { stdio: 'inherit' });
  [cikti] = await packager({
  dir: '.', out: 'cikti', name: 'GalaxyVault', platform: 'win32', arch: 'x64', asar: true, overwrite: true, quiet: true, icon: 'src/ui/simge.ico', electronVersion: electron,
  ignore: (y) => !!y && !/^\/(dist(\/|$)|package\.json$)/.test(y.replace(/\\/g, '/')),
  win32metadata: { ProductName: 'Galaxy Vault', FileDescription: 'Galaxy Vault', CompanyName: 'Galaxy Vault' },
});
for (const d of fs.readdirSync(path.join(cikti, 'locales'))) if (!/^(tr|en-US)\.pak$/.test(d)) fs.rmSync(path.join(cikti, 'locales', d));
}
if (is === 'hazirla') { console.log('Paket hazır, kurulmayı bekliyor.'); process.exit(0); }
if (is === 'bekle') while (/GalaxyVault\.exe/i.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq GalaxyVault.exe', '/NH'], { encoding: 'latin1' }))) await new Promise((r) => setTimeout(r, 400));

// Program açıkken dosyaları değiştirilemez: yarım kalmış bir kurulum bırakmamak için önce denenir.
if (fs.existsSync(exe)) { try { fs.closeSync(fs.openSync(exe, 'r+')); } catch { console.error('Galaxy Vault şu an açık. Kapatıp yeniden çalıştır.'); process.exit(1); } }
const ayniMotor = fs.existsSync(exe) && fs.existsSync(surumDosyasi) && fs.readFileSync(surumDosyasi, 'utf8').trim() === electron;
if (ayniMotor) fs.copyFileSync(path.join(cikti, 'resources/app.asar'), path.join(hedef, 'resources/app.asar'));
else {
  // Yenisi yanına tamamen kopyalanmadan eskisi kaldırılmaz. (fs.cpSync, yolda Türkçe harf varsa Node'u sessizce çökertiyor; bu yüzden fsp.cp ve düz harfli ad.)
  const yeni = `${hedef}.yeni`, eski = `${hedef}.eski`;
  await fsp.rm(yeni, { recursive: true, force: true }); await fsp.rm(eski, { recursive: true, force: true });
  await fsp.cp(cikti, yeni, { recursive: true });
  if (!fs.existsSync(path.join(yeni, 'GalaxyVault.exe')) || !fs.existsSync(path.join(yeni, 'resources/app.asar'))) throw new Error('Paket eksik çıktı, kurulu program değiştirilmedi.');
  if (fs.existsSync(hedef)) await fsp.rename(hedef, eski);
  await fsp.rename(yeni, hedef);
  await fsp.rm(eski, { recursive: true, force: true });
}
fs.rmSync('cikti', { recursive: true, force: true });
fs.mkdirSync(path.resolve('..', 'Notlar'), { recursive: true }); // notlar programın yanında dursun
console.log(`${ayniMotor ? 'Güncellendi' : 'Kuruldu'}: ${exe}`);
