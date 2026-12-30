// İndirilip açılan paketi hazırlar: npm run zip → cikti/GalaxyVault-<sürüm>-windows.zip
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

execFileSync(process.execPath, ['paketle.mjs', 'hazirla'], { stdio: 'inherit' });
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8')), kok = path.resolve('cikti/GalaxyVault');
fs.rmSync(kok, { recursive: true, force: true }); fs.mkdirSync(path.join(kok, 'Notlar'), { recursive: true }); // yanında Notlar olunca program bu klasörü kullanır
fs.renameSync('cikti/GalaxyVault-win32-x64', path.join(kok, 'Uygulama'));

// Programın içine giren kütüphanelerin lisans metinleri. Electron ile Chromium'unkiler zaten Uygulama klasöründe.
const { metafile } = await build({ entryPoints: ['src/ana/ana.js', 'src/ui/app.js'], outdir: 'cikti/yok', bundle: true, write: false, metafile: true, splitting: false, format: 'esm', platform: 'node', external: ['electron', 'cizim/*'], loader: { '.svg': 'text', '.woff2': 'file' }, logLevel: 'error' });
const paketler = [...new Set(Object.keys(metafile.inputs).map((y) => /^node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(y)?.[1]).filter(Boolean))].sort();
const metin = paketler.map((p) => {
  const d = path.join('node_modules', p), b = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')), l = fs.readdirSync(d).find((x) => /^(licen[sc]e|copying|ofl)/i.test(x));
  return `${p} ${b.version} (${b.license ?? 'lisansı paketinde'})\n\n${l ? fs.readFileSync(path.join(d, l), 'utf8').trim() : `Lisans metni: ${b.homepage ?? b.repository?.url ?? ''}`}`;
});
fs.writeFileSync(path.join(kok, 'Uygulama/KULLANILAN-KUTUPHANELER.txt'), metin.join(`\n\n${'-'.repeat(80)}\n\n`) + '\n');
fs.copyFileSync('LICENSE', path.join(kok, 'LISANS.txt'));
fs.writeFileSync(path.join(kok, 'OKU.txt'), ['Galaxy Vault ' + version, '', 'Açmak için: Uygulama\\GalaxyVault.exe', 'Notların: Notlar klasöründe, düz .md dosyaları.', 'Ayarlar ve değişiklik geçmişi: Veri klasöründe, ilk açılışta oluşur.', '', 'Klasörü istediğin yere koy, sonra içindeki klasörleri birbirinden ayırma.', 'Güncellemek için programı kapat, yalnızca Uygulama klasörünü yenisiyle değiştir.', ''].join('\r\n'));

const zip = path.resolve(`cikti/GalaxyVault-${version}-windows.zip`); fs.rmSync(zip, { force: true });
execFileSync(path.join(process.env.SystemRoot, 'System32/tar.exe'), ['-a', '-cf', zip, '-C', path.dirname(kok), 'GalaxyVault'], { stdio: 'inherit' });
console.log(`${zip} ${Math.round(fs.statSync(zip).size / 1048576)} MB, ${paketler.length} kütüphanenin lisansı eklendi`);
