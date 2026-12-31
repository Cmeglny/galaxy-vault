import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeTheme, protocol, screen, shell } from 'electron';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { ciftAnahtari, Depo } from './depo.js';
import { Gecmis } from './gecmis.js';
import { Hafiza, hafizaProjeleri, Kayitlar } from './kayitlar.js';
import { ilkNotlariYaz } from './ilkNotlar.js';
import { Canli } from './canli.js';
import { Dersler } from './dersler.js';
import { anahtar, dosyaTuru, MODEL, SES, RESIM, VIDEO, uzanti } from '../ortak/metin.js';

const TEST = !!process.env.KASA_TEST;
// Testte pencere ekranın dışında açılır; Windows görünmeyen pencereyi çizmeyi bırakmasın.
if (TEST) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

/** Kök klasör: exe'nin bir üstü (GalaxyVault\Uygulama\GalaxyVault.exe). Yanında not klasörü yoksa Belgeler\Galaxy Vault. */
function kasaKoku() {
  if (process.env.KASA_KOK) return path.resolve(process.env.KASA_KOK);
  const aday = app.isPackaged ? path.dirname(path.dirname(process.execPath)) : path.dirname(app.getAppPath());
  if (fs.existsSync(path.join(aday, 'Notlar')) || fs.existsSync(path.join(aday, 'Veri'))) return aday;
  return path.join(app.getPath('documents'), 'Galaxy Vault');
}

const KOK = kasaKoku();
const NOTLAR = path.join(KOK, 'Notlar');
const VERI = path.join(KOK, 'Veri');
const HAFIZA = process.env.KASA_HAFIZA ?? path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(app.getPath('home'), '.claude'), 'projects');
fs.mkdirSync(path.join(VERI, 'tarayici'), { recursive: true });
app.setPath('userData', path.join(VERI, 'tarayici'));
app.setName('Galaxy Vault');
if (process.platform === 'win32') app.setAppUserModelId('galaxy.vault.notlar');

protocol.registerSchemesAsPrivileged([{ scheme: 'kasa', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(baslat).catch((h) => { dialog.showErrorBox('Galaxy Vault açılamadı', String(h?.stack ?? h)); app.exit(1); });

// ---- ayarlar ----

const AYAR_DOSYASI = path.join(VERI, 'ayarlar.json');
const VARSAYILAN = { galaksi: 'andromeda', hareket: true, oto: true, canli: true, baglama: [], yaziBoyu: 18, bagli: [], son: null, yanPanel: true, pencere: null };
let ayar = { ...VARSAYILAN };
try { ayar = { ...VARSAYILAN, ...JSON.parse(fs.readFileSync(AYAR_DOSYASI, 'utf8')) }; if (!ayar.gorunum) ayar.yaziBoyu = VARSAYILAN.yaziBoyu; ayar.gorunum = 2; } catch { /* ilk açılış ya da bozuk ayar dosyası */ }

function ayarYaz(degisen) {
  ayar = { ...ayar, ...degisen };
  fs.writeFileSync(AYAR_DOSYASI + '.yeni', JSON.stringify(ayar, null, 2));
  fs.renameSync(AYAR_DOSYASI + '.yeni', AYAR_DOSYASI);
  return ayar;
}

// ---- kasa:// adresi: arayüz dosyaları ve notlarda gösterilen medya ----

const TURLER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.svg': 'image/svg+xml', '.avif': 'image/avif',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.opus': 'audio/ogg',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/mp4', '.mkv': 'video/x-matroska',
};
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' blob: data:; font-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'";
const MODEL_EKLERI = new Set(['.bin', '.mtl', '.ktx2', '.tga']);
const ARAYUZ = path.join(import.meta.dirname ?? __dirname, 'ui');

async function dosyaYaniti(yol, istek, ek = {}) {
  let st;
  try { st = await fsp.stat(yol); } catch { return new Response('yok', { status: 404 }); }
  if (!st.isFile()) return new Response('yok', { status: 404 });
  const baslik = { 'content-type': TURLER[uzanti(yol)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', ...ek };
  const m = /^bytes=(\d*)-(\d*)$/.exec(istek.headers.get('range') ?? '');
  let bas = 0, son = st.size - 1, durum = 200;
  if (m && (m[1] || m[2])) {
    if (m[1]) { bas = Number(m[1]); if (m[2]) son = Math.min(son, Number(m[2])); } else bas = Math.max(0, st.size - Number(m[2]));
    if (bas > son) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${st.size}` } });
    durum = 206;
    baslik['content-range'] = `bytes ${bas}-${son}/${st.size}`;
  }
  baslik['content-length'] = String(Math.max(0, son - bas + 1));
  if (!st.size) return new Response('', { status: 200, headers: baslik });
  return new Response(Readable.toWeb(fs.createReadStream(yol, { start: bas, end: son })), { status: durum, headers: baslik });
}

function adresiAc(istek) {
  const u = new URL(istek.url);
  if (u.host !== 'uygulama') return new Response('yok', { status: 404 });
  const p = decodeURIComponent(u.pathname);
  if (p.startsWith('/dosya/')) {
    const yol = p.slice('/dosya/'.length);
    // Yalnızca yerel sürücüdeki medya: ağ yolları (\\sunucu) ve diğer dosya türleri verilmez.
    const tur = dosyaTuru(yol);
    if (!/^[a-z]:\//i.test(yol) || !((tur && tur !== 'not') || MODEL_EKLERI.has(uzanti(yol)))) return new Response('yasak', { status: 403 });
    return dosyaYaniti(path.normalize(yol), istek, { 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
  }
  const yol = path.normalize(path.join(ARAYUZ, p === '/' ? 'index.html' : p));
  if (!yol.startsWith(ARAYUZ + path.sep)) return new Response('yasak', { status: 403 });
  return dosyaYaniti(yol, istek, yol.endsWith('.html') ? { 'content-security-policy': CSP } : {});
}

// ---- pencere ----

let pencere = null;
// Gökyüzü pencere düğmelerinin arkasında da sürer: düğme zemini saydam.
const ZEMIN = '#0b0720', DUGME = { color: '#00000000', symbolColor: '#e9e2ff', height: 45 };
const gonder = (kanal, veri) => { if (pencere && !pencere.isDestroyed()) pencere.webContents.send(kanal, veri); };


function pencereAc() {
  // Son yeri artık hiçbir ekranda değilse (ikinci ekran çıkarılmışsa) ortada aç.
  const p = ayar.pencere && screen.getAllDisplays().some(({ workArea: e }) => ayar.pencere.x < e.x + e.width - 80 && ayar.pencere.x + ayar.pencere.width > e.x + 80 && ayar.pencere.y >= e.y - 20 && ayar.pencere.y < e.y + e.height - 60) ? ayar.pencere : null;
  pencere = new BrowserWindow({
    width: p?.width ?? 1380, height: p?.height ?? 860, x: p?.x, y: p?.y, minWidth: 880, minHeight: 540, show: false,
    title: 'Galaxy Vault', backgroundColor: ZEMIN, titleBarStyle: 'hidden', titleBarOverlay: DUGME,
    icon: path.join(ARAYUZ, 'simge.ico'),
    webPreferences: { preload: path.join(import.meta.dirname ?? __dirname, 'onyukleme.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  pencere.removeMenu();
  if (p?.buyuk && !TEST) pencere.maximize();
  pencere.once('ready-to-show', () => {
    if (!TEST) return pencere.show();
    pencere.setSkipTaskbar(true); pencere.setPosition(-6000, 0); pencere.showInactive();
  });
  pencere.webContents.on('will-navigate', (o) => o.preventDefault());
  pencere.webContents.setWindowOpenHandler(({ url }) => { disAc(url); return { action: 'deny' }; });
  pencere.webContents.session.setPermissionRequestHandler((_w, _izin, cevap) => cevap(false));
  pencere.webContents.on('before-input-event', (_o, g) => { if (g.type === 'keyDown' && g.key === 'F12') pencere.webContents.toggleDevTools(); });
  pencere.webContents.on('render-process-gone', (_o, a) => { if (a.reason !== 'clean-exit') pencere.reload(); });

  let kapanabilir = false;
  pencere.on('close', (o) => {
    if (kapanabilir) return;
    o.preventDefault();
    if (!TEST) ayarYaz({ pencere: { ...pencere.getNormalBounds(), buyuk: pencere.isMaximized() } });
    // Son yazdıkların diske gitmeden pencere kapanmaz; arayüz donduysa üç saniye sonra yine de kapanır.
    const bitir = () => { kapanabilir = true; clearTimeout(sure); ipcMain.removeListener('kapanma-cevabi', cevap); pencere?.close(); };
    const cevap = async (_o, hata) => {
      clearTimeout(sure);
      if (!hata) return bitir();
      const s = await dialog.showMessageBox(pencere, { type: 'warning', message: 'Son yazdıkların kaydedilemedi', detail: hata, buttons: ['Geri dön', 'Kaydetmeden kapat'], defaultId: 0, cancelId: 0 });
      if (s.response === 1) bitir(); else ipcMain.removeListener('kapanma-cevabi', cevap);
    };
    const sure = setTimeout(bitir, 3000);
    ipcMain.on('kapanma-cevabi', cevap);
    gonder('kapaniyor');
  });
  pencere.on('closed', () => { pencere = null; });
  pencere.loadURL('kasa://uygulama/');
}

const DISK_HATALARI = {
  ENOENT: 'Dosya artık orada değil. Taşınmış ya da silinmiş olabilir.', EEXIST: 'Orada bu adda bir dosya zaten var.', ENOSPC: 'Diskte yer kalmadı.',
  EPERM: 'Windows bu dosyaya dokunmaya izin vermedi. Başka bir program açık tutuyor olabilir.', EACCES: 'Bu dosyaya erişim izni yok.', EBUSY: 'Dosyayı şu an başka bir program kullanıyor, birazdan yeniden dene.',
};
const hataMetni = (h) => DISK_HATALARI[h?.code] ?? h?.message ?? String(h);

function disAc(url) { if (/^(https?|mailto):/i.test(url)) shell.openExternal(url); }

// ---- başlangıç ----

async function baslat() {
  protocol.handle('kasa', adresiAc);
  await fsp.mkdir(NOTLAR, { recursive: true });
  await ilkNotlariYaz(NOTLAR);
  const gecmis = new Gecmis(path.join(VERI, 'gecmis'));
  const depo = new Depo(gecmis, { copeAt: (y) => (TEST ? fsp.rm(y, { recursive: true }) : shell.trashItem(y)) });
  const kayitlar = new Kayitlar(depo, NOTLAR), hafiza = new Hafiza(depo), dersler = new Dersler(depo, path.join(VERI, 'dersler.md'));
  depo.on('degisti', (d) => gonder('degisti', { ...d, kokler: depo.kokler }));
  const dersleriYaz = () => dersler.tazele().catch((h) => gonder('hata', `Dersler yazılamadı: ${h.message}`));
  depo.on('degisti', dersleriYaz);
  // Bağlı klasörler ve Claude'un kendi kural dosyası gösterilmez: yalnızca notlar ve hafıza.
  const canli = new Canli(HAFIZA, {
    notlar: () => [...depo.cozucu.dosyalar.values()].filter((d) => d.tur === 'not' && !(d.kokTur !== 'hafiza' && d.ad === 'CLAUDE')),
    klasorler: () => [...depo.kokler.map((k) => k.yol), ...depo.klasorler.values()],
  });
  canli.on('kullanim', (k) => gonder('canli', k));
  canli.basla();
  depo.on('gecmis', (k) => { gonder('gecmis', k); if (k.kim === 'dis' && k.sonra) canli.degisti(k.yol); });
  depo.on('hata', (h) => gonder('hata', String(h?.message ?? h)));

  let projeler = [], hazirMi = false; // 'hazir' haberi arayüz dinlemeye başlamadan giderse baslangic cevabı söyler
  const hafizayiAc = async () => {
    projeler = await hafizaProjeleri(HAFIZA);
    for (const p of projeler) await depo.kokAc({ yol: p.yol, ad: p.ad, tur: 'hafiza' });
    return projeler;
  };
  const notlarHazir = depo.kokAc({ yol: NOTLAR, ad: 'Notlar', tur: 'kasa' });
  notlarHazir.then(dersleriYaz, () => {});

  const yollar = {
    baslangic: async () => { await notlarHazir; return { ...depo.ozet(), ayar, hazir: hazirMi, notlar: NOTLAR, kasa: KOK, surum: app.getVersion() }; },
    oku: (y) => depo.oku(y),
    yaz: (y, m, temelHash) => depo.yaz(y, m, { temelHash }),
    olustur: (dizin, ad, m) => depo.olustur(dizin ?? NOTLAR, ad, m),
    klasorOlustur: (dizin, ad) => depo.klasorOlustur(dizin ?? NOTLAR, ad),
    ekKoy: (ad, veri) => depo.ekKoy(path.join(NOTLAR, 'Ekler'), ad, Buffer.from(veri)),
    tasi: async (y, yeni) => {
      const r = await depo.tasi(y, yeni), e = anahtar(y), s = anahtar(r.yol);
      if (ayar.baglama.length) ayarYaz({ baglama: ayar.baglama.map((c) => c.split('|').map((x) => (x === e || x.startsWith(e + '/') ? s + x.slice(e.length) : x)).sort().join('|')) });
      return r;
    },
    otoBaglar: () => (ayar.oto ? depo.otoBaglar(new Set(ayar.baglama)) : []),
    baglama: (a, b, geri) => { const k = ciftAnahtari(a, b); ayarYaz({ baglama: geri ? ayar.baglama.filter((c) => c !== k) : [...new Set([...ayar.baglama, k])] }); },
    sil: (y) => depo.sil(y),
    ara: (s) => depo.ara(s),
    yazarlar: (y) => depo.yazarlar(y),
    geriBaglantilar: (y) => depo.geriBaglantilar(y),
    gecmisListe: (s) => gecmis.liste(s),
    kimler: () => gecmis.kimler(),
    gecmisIcerik: (id) => { const k = gecmis.al(id); return k && { ...k, onceMetin: gecmis.icerik(k.once), sonraMetin: gecmis.icerik(k.sonra) }; },
    geriAl: async (id) => { const r = await depo.geriAl(id); if (r.durum === 'yazildi' && depo.kokBul(r.yol)?.tur === 'hafiza') await hafiza.satiriGeriKoy(r.yol); return r; },
    haleDon: (id, hangi) => depo.haleDon(id, hangi),
    gelenEkle: (g) => kayitlar.gelenEkle(g),
    isaretEkle: (i) => kayitlar.isaretEkle(i),
    isaretDurum: (y, d, ek) => kayitlar.isaretDurum(y, d, ek),
    kararEkle: (k) => kayitlar.kararEkle(k),
    kararDurum: (y, d) => kayitlar.kararDurum(y, d),
    hafizaProjeleri: hafizayiAc,
    hafizaSatir: (y) => hafiza.satir(y),
    hafizaSatirYaz: (y, m) => hafiza.satirYaz(y, m),
    hafizaDuzeltme: (y, m) => hafiza.duzeltme(y, m),
    hafizaSil: (y) => hafiza.sil(y),
    ayarYaz: (d) => { const izinli = Object.fromEntries(Object.entries(d).filter(([k]) => ['galaksi', 'hareket', 'oto', 'canli', 'yaziBoyu', 'son', 'yanPanel'].includes(k))); return ayarYaz(izinli); },
    klasorBagla: async () => {
      const s = await dialog.showOpenDialog(pencere, { title: 'Galaxy Vault\'a bağlanacak klasörü seç', properties: ['openDirectory'] });
      if (s.canceled) return null;
      const yol = s.filePaths[0];
      if (path.parse(yol).root === yol) throw new Error('Bütün bir disk bağlanamaz, içinden bir klasör seç.');
      if (depo.kokler.some((k) => k.tur !== 'hafiza' && (anahtar(k.yol) === anahtar(yol) || anahtar(k.yol).startsWith(anahtar(yol) + '/') || anahtar(yol).startsWith(anahtar(k.yol) + '/')))) throw new Error('Bu klasör (ya da onu kapsayan bir klasör) zaten ekli.');
      await depo.kokAc({ yol, ad: path.basename(yol), tur: 'bagli' });
      ayarYaz({ bagli: [...ayar.bagli, yol] });
      return depo.kokler.find((k) => anahtar(k.yol) === anahtar(yol));
    },
    klasorCikar: (yol) => { depo.kokKapat(yol); ayarYaz({ bagli: ayar.bagli.filter((b) => anahtar(b) !== anahtar(yol)) }); },
    dosyaSec: async () => {
      const uz = (k) => [...k].map((u) => u.slice(1));
      const s = await dialog.showOpenDialog(pencere, { title: 'İşaretlenecek dosyayı seç', properties: ['openFile'], filters: [{ name: '3D model, resim, ses, video', extensions: [...uz(MODEL), ...uz(RESIM), ...uz(SES), ...uz(VIDEO)] }] });
      return s.canceled ? null : s.filePaths[0].replace(/\\/g, '/');
    },
    medyaBilgi: async (y) => { try { const st = await fsp.stat(y); return { boyut: st.size, degisti: st.mtimeMs }; } catch { return null; } },
    panoya: (m) => clipboard.writeText(m),
    klasordeGoster: (y) => shell.showItemInFolder(path.normalize(y)),
    disAc: (u) => disAc(u),
  };
  for (const [ad, is] of Object.entries(yollar)) {
    ipcMain.handle(ad, async (_o, ...veri) => {
      try { return { sonuc: await is(...veri) }; } catch (h) { return { hata: hataMetni(h) }; }
    });
  }

  nativeTheme.themeSource = 'dark'; // uzay hep gecedir
  pencereAc();
  app.on('second-instance', () => { if (pencere?.isMinimized()) pencere.restore(); pencere?.focus(); });
  let sonYenileme = Date.now();
  app.on('browser-window-focus', () => { if (Date.now() - sonYenileme > 60000) { sonYenileme = Date.now(); depo.yenile().catch(() => {}); } });
  app.on('window-all-closed', () => { canli.kapat(); depo.kapat(); app.quit(); });

  await notlarHazir;
  for (const yol of ayar.bagli) if (fs.existsSync(yol)) await depo.kokAc({ yol, ad: path.basename(yol), tur: 'bagli' });
  await hafizayiAc();
  hazirMi = true; gonder('hazir');
}
