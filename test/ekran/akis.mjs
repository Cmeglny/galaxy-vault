// Gerçek kullanım: tıklar, yazar, dışarıdan dosya değiştirir, sonucu diskte arar.
// Kullanım: node test/ekran/akis.mjs yazma|medya|kayit|canli [exe yolu]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ac, bekle, dunya } from './ortam.mjs';

const [grup, exe] = process.argv.slice(2);
const w = dunya();
let p, kirik = 0;
async function adim(ad, is) {
  const bas = Date.now();
  try { await is(); console.log(`  ok  ${ad} (${Date.now() - bas} ms)`); } catch (e) {
    kirik++; console.log(`KIRIK ${ad}\n      ${String(e.message).split('\n').slice(0, 8).join('\n      ')}`);
    await p.cek(`kirik-${grup}-${kirik}`).catch(() => {});
  }
}
async function olana(kosul, ne, sure = 5000) {
  const son = Date.now() + sure; let sonHata;
  while (Date.now() < son) { try { if (await kosul()) return; } catch (e) { sonHata = e; } await bekle(40); }
  throw new Error(`olmadı: ${ne}${sonHata ? ` (${sonHata.message})` : ''}`);
}
const editor = () => p.s.locator('.cm-content');
const doc = () => p.s.evaluate(() => window.__kasa.aktif.editor.metin());
const ac2 = async (ad) => { await p.git({ g: 'not', yol: w.yol(ad) }); await p.hazir(); };
const bildirimVar = (m) => p.s.locator('.bildirim', { hasText: m }).first().waitFor();

const GRUPLAR = {
  async yazma() {
    w.koy('Çorba.md', 'Kazanda pişer.'); w.koy('Aşçı.md', '[[Çorba]] yapar.\n'); w.koy('uzun.md', Array.from({ length: 30 }, (_, i) => `satır ${i}`).join('\n') + '\n'); w.koy('w.md', 'bir\r\niki\r\n');
    p = await ac(w, { exe });
    await adim('Ctrl+N ile not açılır, ad yazılır, yazı kendiliğinden kaydedilir', async () => {
      await p.s.keyboard.press('Control+n'); await p.hazir();
      await olana(() => p.s.evaluate(() => document.activeElement.className === 'not-ad'), 'ad alanı odakta');
      await p.s.keyboard.type('Katil: 1/2'); await p.s.keyboard.press('Enter'); await p.s.keyboard.type('Bıçağı **alır**');
      await olana(() => w.oku('Katil 1 2.md') === 'Bıçağı **alır**', 'dosya yazıldı');
      assert.ok(!fs.existsSync(w.yol('Adsız.md')));
    });
    await adim('[[ yazınca liste çıkar, seçince bağlantı tamamlanır', async () => {
      await p.s.keyboard.type(' ve [[corb'); await p.s.locator('.cm-tooltip-autocomplete li').first().waitFor(); await bekle(120); await p.s.keyboard.press('Enter'); await p.s.keyboard.type(' sonrası');
      await olana(() => w.oku('Katil 1 2.md') === 'Bıçağı **alır** ve [[Çorba]] sonrası', () => 'bağlantı');
    });
    await adim('bağlantıya tıklayınca not açılır, geri tuşu döndürür', async () => {
      await p.s.locator('.not-ad').click(); await p.s.locator('.cm-bag', { hasText: 'Çorba' }).click();
      await olana(() => p.s.evaluate(() => document.querySelector('.not-ad').value === 'Çorba'), 'Çorba açıldı'); await p.hazir();
      await olana(async () => (await p.s.locator('.geri-bag').count()) === 2, 'geri bağlantılar');
      await p.s.keyboard.press('Alt+ArrowLeft'); await olana(() => p.s.evaluate(() => document.querySelector('.not-ad')?.value === 'Katil 1 2'), 'geri döndü');
    });
    await adim('başlıktan ad değişince diğer notlardaki bağlantılar düzelir', async () => {
      await ac2('Çorba.md'); await p.s.locator('.not-ad').fill('Sebze çorbası'); await p.s.keyboard.press('Enter');
      await olana(() => w.oku('Aşçı.md') === '[[Sebze çorbası]] yapar.\n' && w.oku('Katil 1 2.md').includes('[[Sebze çorbası]]'), 'bağlantılar'); await bildirimVar('2 bağlantı');
      await p.s.keyboard.press('Control+End'); await p.s.keyboard.type(' Tuzlu.'); await olana(() => w.oku('Sebze çorbası.md') === 'Kazanda pişer. Tuzlu.', 'yeni ada yazıldı'); assert.ok(!fs.existsSync(w.yol('Çorba.md')));
    });
    await adim('sen yazarken dışarıdan başka satır değişirse ikisi de kalır', async () => {
      await ac2('uzun.md'); await editor().click(); await p.s.keyboard.press('Control+Home');
      await p.s.keyboard.type('BEN '); fs.writeFileSync(w.yol('uzun.md'), w.oku('uzun.md').replace(/^(BEN )?/, '').replace('satır 20', 'satır 20 CLAUDE')); await p.s.keyboard.type('YAZDIM ');
      await olana(() => { const m = w.oku('uzun.md'); return m.startsWith('BEN YAZDIM satır 0\n') && m.includes('satır 20 CLAUDE'); }, 'diskte ikisi de var');
      await olana(async () => (await doc()) === w.oku('uzun.md'), 'ekran diskle aynı'); assert.equal(await p.s.locator('.bant:visible').count(), 0);
    });
    await adim('not dururken dışarıdan değişince ekran yenilenir, mavi görünür, imleç kaymaz', async () => {
      await p.s.keyboard.press('Control+End'); const k = await p.s.evaluate(() => window.__kasa.aktif.editor.view.state.selection.main.head);
      fs.writeFileSync(w.yol('uzun.md'), 'YENİ İLK\n' + w.oku('uzun.md')); await olana(async () => (await doc()).startsWith('YENİ İLK'), 'ekrana geldi');
      assert.ok(await p.s.locator('.cm-disaridan').count() >= 1); assert.equal(await p.s.evaluate(() => window.__kasa.aktif.editor.view.state.selection.main.head), k + 9);
    });
    await adim('yıldız seçili satırın yanında durur, geçiş parçaları ekranda kalmaz', async () => {
      const hizali = () => p.s.evaluate(() => { const i = document.querySelector('.isin').getBoundingClientRect(), s = document.querySelector('.dal[aria-current]').getBoundingClientRect(); return getComputedStyle(document.querySelector('.isin')).opacity === '1' && Math.abs(i.top + i.height / 2 - s.top - s.height / 2) < 2; });
      await p.s.locator('.dal', { hasText: 'Aşçı' }).click(); await p.hazir(); await olana(hizali, 'ağaçta'); await p.s.locator('.gezinti button', { hasText: 'Geçmiş' }).click(); await olana(() => p.s.evaluate(() => getComputedStyle(document.querySelector('.isin')).opacity === '0'), 'başka ekranda yıldız gizlenir');
      await bekle(1500); assert.equal(await p.s.locator('.kuyruklu, .patlama').count(), 0);
    });
    await adim('bölümlerin başında yazanın noktası çıkar', async () => {
      w.koy('kim.md', 'eski\n'); await bekle(350); await ac2('kim.md'); await editor().click(); await p.s.keyboard.press('Control+End'); await p.s.keyboard.type('ben yazdım'); await olana(async () => (await p.s.locator('.yazar-sen').count()) === 1, 'benim noktam');
      fs.writeFileSync(w.yol('kim.md'), w.oku('kim.md') + '\n\nclaude yazdı\n'); await olana(async () => (await p.s.locator('.yazar-dis').count()) === 2, 'dışarıdan gelenin noktası');
    });
    await adim('aynı satır çakışırsa sorar; "benimki" ve "dışarıdaki" doğru çalışır', async () => {
      for (const [sec, son] of [['Benim yazdığım kalsın', 'BENBu ortak satır'], ['Dışarıdaki kalsın', 'DIŞ ortak satır']]) {
        w.koy('c.md', 'Bu ortak satır'); await bekle(350); await ac2('c.md'); await editor().click(); await p.s.keyboard.press('Control+Home');
        fs.writeFileSync(w.yol('c.md'), 'DIŞ ortak satır'); await p.s.keyboard.type('BEN'); await p.s.locator('.bant', { hasText: 'aynı satırlara' }).waitFor();
        assert.equal(w.oku('c.md'), 'DIŞ ortak satır', 'karar verilmeden diske yazılmamalı');
        await p.s.getByRole('button', { name: sec }).click(); await olana(async () => w.oku('c.md') === son && (await doc()) === son, sec);
        await p.git({ g: 'harita' });
      }
    });
    await adim('kutucuk tıklanınca işaretlenir, Windows satır sonu bozulmaz', async () => {
      w.koy('k.md', '- [ ] bir\n- [ ] iki\n'); await bekle(350); await ac2('k.md'); await p.s.locator('.cm-kutucuk').nth(1).click(); await olana(() => w.oku('k.md') === '- [ ] bir\n- [x] iki\n', 'kutucuk');
      await ac2('w.md'); await editor().click(); await p.s.keyboard.press('Control+End'); await p.s.keyboard.type('üç'); await olana(() => w.oku('w.md') === 'bir\r\niki\r\nüç', 'satır sonu');
    });
    await adim('dosya dışarıdan silinirse yazdıkların durur ve geri getirilebilir', async () => {
      fs.rmSync(w.yol('w.md')); await p.s.locator('.bant', { hasText: 'silindi' }).waitFor(); await p.s.getByRole('button', { name: 'Geri getir' }).click(); await olana(() => fs.existsSync(w.yol('w.md')) && w.oku('w.md').includes('üç'), 'geri geldi');
    });
    await adim('Ctrl+F okunur bir çubuk açar, Türkçe büyük harfi de bulur, sayar, gezer; bulamayınca söyler', async () => {
      w.koy('bul.md', 'İstek bir.\n\n' + 'satır\n\n'.repeat(60) + 'ikinci istek\n\n**ISTEK** üç, isteksiz dört.\n'); await bekle(400); await ac2('bul.md'); await editor().click({ position: { x: 5, y: 8 } }); await p.s.keyboard.press('Control+Home');
      await p.s.keyboard.press('Control+f'); await p.s.keyboard.type('istek'); const sayac = () => p.s.locator('.bul-sayac').innerText(), secili = () => p.s.evaluate(() => { const v = window.__kasa.aktif.editor.view, s = v.state.selection.main; return v.state.sliceDoc(s.from, s.to); });
      assert.equal(await sayac(), '1 / 4'); assert.equal(await secili(), 'İstek');
      const [yazi, zemin] = await p.s.evaluate(() => { const isik = (r) => { const [a, b, c] = r.match(/[\d.]+/g).map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a + 0.7152 * b + 0.0722 * c; }, g = document.querySelector('.bul-girdi'), z = getComputedStyle(g).backgroundColor; return [isik(getComputedStyle(g).color), /, 0\)$/.test(z) ? isik(getComputedStyle(document.documentElement).getPropertyValue('--kabarik').replace(/#(..)(..)(..)/, (_t, a, b, c) => `rgb(${[a, b, c].map((x) => parseInt(x, 16))})`)) : isik(z)]; });
      assert.ok((yazi + 0.05) / (zemin + 0.05) > 7, `arama kutusunda yazı okunmuyor: ${yazi} ${zemin}`);
      await p.s.keyboard.press('Enter'); await p.s.keyboard.press('Enter'); assert.equal(await sayac(), '3 / 4'); assert.equal(await secili(), 'ISTEK'); await olana(async () => { const b = await p.s.locator('.bul-secili').first().boundingBox(), k = await p.s.locator('.not-kaydir').boundingBox(); return b.y > k.y && b.y + b.height < k.y + k.height; }, 'bulunan yer ekranda'); await p.cek('bul');
      await p.s.keyboard.press('Shift+Enter'); assert.equal(await sayac(), '2 / 4'); await p.s.getByRole('button', { name: 'Yalnızca tam kelimeyi bul' }).click(); assert.equal(await sayac(), '2 / 3'); await p.s.getByRole('button', { name: 'Yalnızca tam kelimeyi bul' }).click();
      await p.s.locator('.bul-girdi').first().fill('isttek'); assert.equal(await sayac(), 'Bulunamadı'); await p.s.keyboard.press('Escape'); assert.equal(await p.s.locator('.bul').count(), 0); assert.ok(await p.s.evaluate(() => window.__kasa.aktif.editor.view.hasFocus)); assert.equal(await p.s.locator('.bul-eslesme').count(), 0);
    });
    await adim('Ctrl+H değiştirir, hepsini değiştirir, geri alır; dışarıdan değişince sayı yenilenir', async () => {
      w.koy('degis.md', 'elma ve elma\n\n[[Aşçı|elma]] $5\n'); await bekle(400); await ac2('degis.md'); await editor().click(); await p.s.keyboard.press('Control+Home'); await p.s.keyboard.press('Control+h'); await p.s.locator('.bul-girdi').first().fill('elma'); await p.s.locator('.bul-girdi').nth(1).fill('$1 armut');
      await p.s.keyboard.press('Enter'); await olana(() => w.oku('degis.md').startsWith('$1 armut ve elma'), 'ilk değişti'); assert.equal(await p.s.locator('.bul-sayac').innerText(), '1 / 2');
      await p.s.getByRole('button', { name: 'Hepsini değiştir' }).click(); await olana(() => w.oku('degis.md') === '$1 armut ve $1 armut\n\n[[Aşçı|$1 armut]] $5\n', 'hepsi değişti'); await p.s.locator('.bildirim', { hasText: '2 yerde değiştirildi' }).getByRole('button', { name: 'Geri al' }).click(); await olana(() => w.oku('degis.md') === '$1 armut ve elma\n\n[[Aşçı|elma]] $5\n', 'geri alındı');
      w.koy('degis.md', 'elma elma elma\n'); await olana(async () => /\/ 3$/.test(await p.s.locator('.bul-sayac').innerText()), 'sayı yenilendi'); await p.s.keyboard.press('Escape');
    });
    await adim('yazdıktan hemen sonra kapatınca son harfler kaybolmaz', async () => {
      await ac2('Aşçı.md'); await editor().click(); await p.s.keyboard.press('Control+End'); await p.s.keyboard.type('SON'); await p.kapat(); assert.ok(w.oku('Aşçı.md').endsWith('SON'), w.oku('Aşçı.md'));
    });
    const h1 = p.hatalar; p = await ac(w, { exe }); p.hatalar.push(...h1);
    await adim('yeniden açınca kaldığın nottan devam eder', async () => { await p.hazir(); assert.equal(await p.s.locator('.not-ad').inputValue(), 'Aşçı'); });
  },

  async medya() {
    for (const [a, b] of [['roket.glb', 'm/roket.glb'], ['sinyal.wav', 'm/sinyal.wav'], ['yorunge.mp4', 'm/yorunge.mp4'], ['afis.png', 'm/afis.png']]) w.kopyala(`test/ornek/${a}`, b);
    w.koy('m/kup.obj', 'mtllib kup.mtl\no Kup\nv 0 0 0\nv 1 0 0\nv 0 1 0\nv 1 1 0\nusemtl Kirmizi\nf 1 2 4 3\n'); fs.writeFileSync(w.yol('m/kup.mtl'), 'newmtl Kirmizi\nKd 1 0 0\n');
    w.koy('hepsi.md', '![[roket.glb]]\n\n![[sinyal.wav]]\n\n![[yorunge.mp4]]\n\n![[afis.png]]\n\n![[yok.png]]\n'); w.koy('m/bozuk.glb', 'model değil');
    p = await ac(w, { exe });
    const isaretler = () => { try { return fs.readdirSync(w.yol('İşaretler')).filter((d) => d.endsWith('.md')); } catch { return []; } };
    const isaretKoy = async (ad, x, y, metin) => {
      const once = new Set(isaretler()), k = await p.s.locator('.sahne').boundingBox(); await p.s.mouse.click(k.x + k.width * x, k.y + k.height * y);
      await p.s.locator('.isaret-yaz textarea').fill(metin); await p.s.keyboard.press('Enter'); let yeni; await olana(() => (yeni = isaretler().find((d) => !once.has(d))) && w.oku(`İşaretler/${yeni}`), `${ad} işareti`); return w.oku(`İşaretler/${yeni}`);
    };
    await adim('3D modele tıklayınca parça adı, nokta, kamera ve görüntü kaydedilir; iğne tıklanan yerde durur', async () => {
      await p.git({ g: 'dosya', yol: w.yol('m/roket.glb') }); await p.hazir();
      const m = await isaretKoy('3b', 0.52, 0.45, 'Burası plastik: "parlak" duruyor');
      assert.match(m, /tur: işaret\ndurum: açık/); assert.match(m, /tip: 3b[\s\S]*nokta:[\s\S]*parca: \S+[\s\S]*kamera:/); assert.match(m, /Burası plastik: "parlak" duruyor/);
      const g = /goruntu: (.+)/.exec(m)[1].replace(/^["']|["']$/g, ''); assert.ok(fs.statSync(w.yol(`İşaretler/görüntüler/${g}`)).size > 8000); fs.copyFileSync(w.yol(`İşaretler/görüntüler/${g}`), 'test/cikti/isaret-3b.jpg');
      await p.s.locator('.isaret-liste .isaret').waitFor(); await bekle(400);
      const i = await p.s.locator('.igne').boundingBox(), k = await p.s.locator('.sahne').boundingBox();
      assert.ok(Math.hypot(i.x + i.width / 2 - k.x - k.width * 0.52, i.y + i.height / 2 - k.y - k.height * 0.45) < 3, 'iğne tıklanan yerde değil');
    });
    await adim('model döndürülünce iğne yüzeyle birlikte gider; işarete tıklayınca aynı açıya dönülür', async () => {
      const yer = async () => { const b = await p.s.locator('.igne').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, a = await yer(), k = await p.s.locator('.sahne').boundingBox();
      await p.s.mouse.move(k.x + 100, k.y + 100); await p.s.mouse.down(); await p.s.mouse.move(k.x + 260, k.y + 140, { steps: 5 }); await p.s.mouse.up(); await bekle(150);
      const b = await yer(); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 15, 'iğne oynamadı'); assert.equal(await p.s.locator('.isaret-yaz').count(), 0, 'sürüklemek işaret koymamalı');
      await p.s.locator('.isaret-bas').click(); await olana(async () => { const c = await yer(); return Math.hypot(a[0] - c[0], a[1] - c[1]) < 2; }, 'eski açı');
    });
    await adim('resimde yakınlaştırıp koyulan işaret doğru yeri gösterir', async () => {
      await p.git({ g: 'dosya', yol: w.yol('m/afis.png') }); await p.hazir(); await bekle(150);
      const k = await p.s.locator('.sahne').boundingBox(), r = await p.s.locator('.duzlem').boundingBox(), n = [0.4, 0.3], x = (r.x + r.width * n[0] - k.x) / k.width, y = (r.y + r.height * n[1] - k.y) / k.height;
      await p.s.mouse.move(k.x + k.width * x, k.y + k.height * y); await p.s.mouse.wheel(0, -900); await bekle(150);
      const m = await isaretKoy('resim', x, y, 'Yazı küçük'), s = /x: ([\d.]+)\s+y: ([\d.]+)/.exec(m); assert.ok(Math.abs(s[1] - n[0]) < 0.004 && Math.abs(s[2] - n[1]) < 0.004, m);
    });
    await adim('videoda istenen saniyeye, seste istenen ana işaret konur', async () => {
      await p.git({ g: 'dosya', yol: w.yol('m/yorunge.mp4') }); await p.hazir(); const z = await p.s.locator('.zc').boundingBox(); await p.s.mouse.click(z.x + z.width / 2, z.y + 20); await bekle(500);
      const m = await isaretKoy('video', 0.5, 0.5, 'Bu karede titriyor'), sn = Number(/saniye: ([\d.]+)/.exec(m)[1]); assert.ok(Math.abs(sn - 4.8) < 0.2, `saniye ${sn}`);
      const g = /goruntu: (.+)/.exec(m)[1]; fs.copyFileSync(w.yol(`İşaretler/görüntüler/${g}`), 'test/cikti/isaret-video.jpg');
      await p.git({ g: 'dosya', yol: w.yol('m/sinyal.wav') }); await p.hazir(); const d = await p.s.locator('.zc').boundingBox(); await p.s.mouse.click(d.x + d.width * 0.5, d.y + d.height / 2); await p.s.getByRole('button', { name: 'Bu ana işaret koy' }).click();
      await p.s.locator('.isaret-yaz textarea').fill('Ses cızırdıyor'); await p.s.keyboard.press('Enter'); await olana(() => isaretler().some((d2) => /sinyal/.test(d2) && Math.abs(Number(/saniye: ([\d.]+)/.exec(w.oku(`İşaretler/${d2}`))[1]) - 1.15) < 0.1), 'ses işareti');
    });
    await adim('Claude yanıtlayınca onay bekler; Olmadı geri açar, Oldu bitirir; kopyalama çalışır', async () => {
      const ad = isaretler().find((d) => /roket/.test(d)), y = w.yol(`İşaretler/${ad}`);
      fs.writeFileSync(y, w.oku(`İşaretler/${ad}`).replace('durum: açık', 'durum: yapildi') + '\n## Yanıt\n\nMat yaptım.\n');
      await p.git({ g: 'isaretler' }); await p.s.locator('.isaret.bekliyor .claude-yazi', { hasText: 'Mat yaptım.' }).waitFor();
      await p.s.locator('.isaret.bekliyor').getByRole('button', { name: 'Olmadı' }).click(); await p.s.locator('dialog textarea').fill('Hâlâ parlıyor'); await p.s.getByRole('button', { name: 'Geri gönder' }).click();
      await olana(() => /durum: açık/.test(w.oku(`İşaretler/${ad}`)) && /## Olmadı[\s\S]*Hâlâ parlıyor/.test(w.oku(`İşaretler/${ad}`)), 'geri açıldı'); await olana(async () => (await p.s.locator('.isaret.acik').count()) === 4, 'ekran yenilendi');
      const eskiPano = await p.app.evaluate(({ clipboard }) => clipboard.readText()); await p.s.getByRole('button', { name: 'Claude için kopyala' }).click(); await bildirimVar('Kopyalandı'); const pano = await p.app.evaluate(({ clipboard }) => clipboard.readText()); await p.app.evaluate(({ clipboard }, m) => clipboard.writeText(m), eskiPano); assert.ok(pano.includes(y) && pano.includes('CLAUDE.md'), pano);
      fs.writeFileSync(y, w.oku(`İşaretler/${ad}`).replace('durum: açık', 'durum: yapıldı')); await p.s.locator('.isaret.bekliyor').getByRole('button', { name: 'Oldu', exact: true }).click(); await olana(() => /durum: onaylandı/.test(w.oku(`İşaretler/${ad}`)), 'onaylandı');
    });
    await adim('"Ders olsun" seçilince ders kaydedilir ve ortak ders dosyasına girer; işaret sonradan ders yapılır, dersten çıkarılır', async () => {
      const ortak = () => fs.readFileSync(path.join(w.kok, 'Veri/dersler.md'), 'utf8'); assert.match(ortak(), /Henüz ders yok/);
      await p.git({ g: 'dosya', yol: w.yol('m/afis.png') }); await p.hazir(); await bekle(200); const once = new Set(isaretler()), k = await p.s.locator('.sahne').boundingBox(); await p.s.mouse.click(k.x + k.width * 0.5, k.y + k.height * 0.6);
      await p.s.locator('.isaret-yaz textarea').fill('Ayak havada kalmış'); await p.s.locator('.isaret-tur', { hasText: 'Ders olsun' }).click(); assert.match(await p.s.locator('.isaret-yaz').innerText(), /Neyi bir daha yapmasın\?[\s\S]*Dersi kaydet/); assert.equal(await p.s.locator('.isaret-yaz textarea').inputValue(), 'Ayak havada kalmış');
      const acikti = Number(await p.s.locator('[data-g="isaretler"] .sayi').innerText()); await p.s.keyboard.press('Enter'); let ad; await olana(() => (ad = isaretler().find((d) => !once.has(d))) && /durum: ders/.test(w.oku(`İşaretler/${ad}`)), 'ders yazıldı');
      await olana(() => /\(resim\) "Ayak havada kalmış" \(kuralı yazılmamış\)/.test(ortak()), 'ortak dosyada'); await bekle(300); assert.equal(Number(await p.s.locator('[data-g="isaretler"] .sayi').innerText()), acikti, 'ders açık iş sayılmaz');
      fs.writeFileSync(w.yol(`İşaretler/${ad}`), w.oku(`İşaretler/${ad}`).replace('durum: ders', 'durum: ders\nkural: Yere basan her şey yüzeye değsin.') + '\n## Yanıt\n\nDers olarak yazdım.\n'); await olana(() => ortak().includes('Yere basan her şey yüzeye değsin. Kullanıcının sözü: "Ayak havada kalmış"\n'), 'kural geçti, yanıt karışmadı');
      await p.git({ g: 'isaretler' }); await p.s.locator('.dersler .ders-kural', { hasText: 'yüzeye değsin' }).waitFor(); await p.s.locator('.isaret.acik').first().getByRole('button', { name: 'Ders yap' }).click(); await olana(async () => (await p.s.locator('.dersler .isaret').count()) === 2 && ortak().split('Ayrıntı:').length === 3, 'ikinci ders');
      await p.s.locator('.dersler .isaret', { hasText: 'Ayak havada' }).getByRole('button', { name: 'Dersten çıkar' }).click(); await olana(() => /durum: onaylandı/.test(w.oku(`İşaretler/${ad}`)) && !ortak().includes('Ayak havada'), 'çıkarıldı');
    });
    await adim('notta hepsi açılır, olmayan dosya söylenir, model döndürülür', async () => {
      await ac2('hepsi.md'); await p.s.locator('.gomu-model img').waitFor(); await p.s.locator('.gomu-model').click(); await p.s.locator('.gomu-canli canvas').waitFor(); await bekle(300); await p.cek('notta-hepsi');
      await p.s.evaluate(() => { document.querySelector('.not-kaydir').scrollTop = 1e5; }); await p.s.locator('.gomu-yok', { hasText: 'yok.png' }).waitFor();
    });
    await adim('panodaki resim yapıştırılınca Ekler klasörüne kaydedilir', async () => {
      w.koy('yapis.md', 'önce\n'); await bekle(350); await ac2('yapis.md'); await editor().click(); await p.s.keyboard.press('Control+End');
      await p.s.evaluate(async (d) => { const t = new DataTransfer(); t.items.add(new File([await (await fetch(d)).blob()], 'image.png', { type: 'image/png' })); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); }, 'data:image/png;base64,' + fs.readFileSync('test/ornek/afis.png').toString('base64'));
 await olana(() => /!\[\[Yapıştırılan .*\.png\]\]/.test(w.oku('yapis.md')), 'gömüldü'); assert.equal(fs.readdirSync(w.yol('Ekler')).length, 1); await p.s.locator('.gomu.resim img').waitFor();
    });
    await adim('OBJ rengiyle açılır, bozuk model anlaşılır hata verir, 25 kez aç kapa sızdırmaz', async () => {
      await p.git({ g: 'dosya', yol: w.yol('m/kup.obj') }); await p.hazir(); await p.cek('obj');
      await p.git({ g: 'dosya', yol: w.yol('m/bozuk.glb') }); await p.s.locator('.bekle', { hasText: 'Açılamadı' }).waitFor();
      for (let i = 0; i < 25; i++) { await p.git({ g: 'dosya', yol: w.yol(i % 2 ? 'm/kup.obj' : 'm/roket.glb') }); await p.hazir(); }
      assert.deepEqual(p.hatalar.filter((h) => /WebGL|context/i.test(h)), []);
    });
    p.hatalar = p.hatalar.filter((h) => !/yok\.png|bozuk/.test(h));
  },

  async kayit() {
    const pr = path.join(w.hafiza, 'C--x-Oyun'), hf = path.join(pr, 'memory'); fs.mkdirSync(hf, { recursive: true });
    fs.writeFileSync(path.join(pr, 's.jsonl'), '{"cwd":"C:\\\\x\\\\Oyun"}\n'); fs.writeFileSync(path.join(hf, 'MEMORY.md'), '- [Players](players.md) — six players\n- [Ses](ses.md) — loud\n');
    fs.writeFileSync(path.join(hf, 'players.md'), '---\nname: players\ndescription: six players per round\nmetadata:\n  type: project\n---\n\nSix. See [[ses]].\n'); fs.writeFileSync(path.join(hf, 'ses.md'), '---\nname: ses\n---\nx\n');
    w.koy('a/bir.md', 'bir [[iki]]'); w.koy('iki.md', 'iki'); const bagli = path.join(w.kok, 'Baska'); fs.mkdirSync(bagli); fs.writeFileSync(path.join(bagli, 'plan.md'), 'dış plan [[iki]]');
    p = await ac(w, { exe });
    const hoku = (d) => fs.readFileSync(path.join(hf, d), 'utf8');
    await adim('karar yazılır, reddedilir, fikir değişince eskisi geçersiz olur', async () => {
      await p.git({ g: 'kararlar' }); await p.s.locator('.karar-yaz textarea').fill('Oylama ekleyelim'); await p.s.getByLabel('Neden').fill('tempo düşer'); await p.s.getByRole('button', { name: 'Reddet' }).click(); await p.s.locator('.karar.ret', { hasText: 'Oylama ekleyelim' }).waitFor(); await bekle(1100); assert.equal(await p.s.locator('.kara-delik, .yutulan').count(), 0, 'kara delik ekranda kaldı');
      await p.s.locator('.karar').getByRole('button', { name: 'Seçenekler' }).click(); await p.s.getByRole('menuitem', { name: 'Fikrimi değiştirdim' }).click(); await p.s.locator('.karar-yaz textarea').fill('Kısa oylama olsun'); await p.s.getByRole('button', { name: 'Kabul et' }).click();
      await p.s.locator('.karar.kabul', { hasText: 'Kısa oylama' }).waitFor(); await p.s.locator('.karar.gecersiz', { hasText: 'Oylama ekleyelim' }).waitFor(); await p.cek('kararlar'); assert.equal(fs.readdirSync(w.yol('Kararlar')).length, 2);
    });
    await adim('hafıza: satır değişir, düzeltme yazılır, notlar arasında gezilir', async () => {
      await p.git({ g: 'hafiza' }); await p.s.locator('.hafiza-not', { hasText: 'players' }).click(); const s = p.s.getByLabel('Her oturumda gördüğü satır'); await olana(async () => (await s.inputValue()) === 'six players', 'satır okundu');
      await s.fill('altı oyuncu'); await p.s.keyboard.press('Enter'); await olana(() => hoku('MEMORY.md').startsWith('- [Players](players.md) — altı oyuncu\n'), 'satır yazıldı');
      await p.s.getByRole('button', { name: 'Düzeltme yaz' }).click(); await p.s.locator('dialog textarea').fill('Artık 8 kişi'); await p.s.getByRole('button', { name: 'Düzeltmeyi ekle' }).click(); await olana(() => /USER CORRECTION[\s\S]*> Artık 8 kişi/.test(hoku('players.md')), 'düzeltme'); await olana(async () => (await p.s.locator('.hafiza-ic .cm-content').innerText()).includes('Artık 8 kişi'), 'ekranda');
      await p.s.locator('.cm-bag', { hasText: 'ses' }).click(); await p.s.locator('h1.not-ad', { hasText: 'ses' }).waitFor();
    });
    await adim('hafıza notu unutulur, Geçmiş ekranından geri gelir', async () => {
      await p.s.getByRole('button', { name: 'Unut' }).click(); await p.s.locator('dialog').getByRole('button', { name: 'Unut' }).click(); await olana(() => !fs.existsSync(path.join(hf, 'ses.md')) && !hoku('MEMORY.md').includes('ses.md'), 'silindi');
      await p.git({ g: 'gecmis' }); await p.s.locator('.degisiklik', { hasText: 'Sen sildin' }).click(); await p.s.locator('.gecmis-ayrinti h2', { hasText: 'ses' }).waitFor(); await p.s.getByRole('button', { name: 'Geri al', exact: true }).click(); await olana(() => fs.existsSync(path.join(hf, 'ses.md')) && hoku('MEMORY.md').includes('- [Ses](ses.md) — loud'), 'not ve satırı geldi');
    });
    await adim('dışarıdan yapılan değişiklik Geçmiş\'te mavi görünür ve geri alınır', async () => {
      fs.writeFileSync(w.yol('iki.md'), 'iki BOZULDU'); await p.git({ g: 'gecmis' }); await p.s.getByRole('button', { name: 'Dışarıdan' }).click(); await p.s.locator('.degisiklik.dis', { hasText: 'iki' }).first().click(); await p.s.locator('.fark .arti mark', { hasText: 'BOZULDU' }).waitFor(); await p.cek('gecmis');
      await p.s.getByRole('button', { name: 'Geri al', exact: true }).click(); await olana(() => w.oku('iki.md') === 'iki', 'geri alındı');
    });
    await adim('ağaç: klasör açılır, sürükleyip taşınır, F2 ile ad değişir, silinir', async () => {
      await p.s.locator('.dal.klasor', { hasText: 'a' }).first().click(); await bekle(260); await p.s.locator('.dal', { hasText: 'iki' }).dragTo(p.s.locator('.dal.klasor').first()); await olana(() => fs.existsSync(w.yol('a/iki.md')), 'taşındı'); assert.equal(w.oku('a/bir.md'), 'bir [[iki]]'); await olana(() => p.s.evaluate(() => [...document.querySelectorAll('.dal')].some((x) => /a.iki\.md$/.test(x.dataset.yol))), 'ağaç yenilendi');
      await p.s.locator('.dal', { hasText: 'iki' }).focus(); await p.s.keyboard.press('F2'); await p.s.locator('dialog input').fill('üç'); await p.s.keyboard.press('Enter'); await olana(() => w.oku('a/bir.md') === 'bir [[üç]]', 'bağlantı düzeldi');
      await p.s.locator('.dal', { hasText: 'üç' }).click(); await p.hazir(); await p.s.locator('.dal', { hasText: 'üç' }).focus(); await p.s.keyboard.press('Delete'); await p.s.locator('dialog').getByRole('button', { name: 'Sil' }).click(); await olana(() => !fs.existsSync(w.yol('a/üç.md')), 'silindi'); await olana(async () => (await p.s.evaluate(() => document.getElementById('govde').dataset.g)) !== 'not', 'silinen not ekrandan kalktı');
    });
    await adim('notlar kendiliğinden bağlanır: yan panelde, metinde ve haritada görünür; yanlış bağ kaldırılır', async () => {
      w.koy('Bütçe.md', 'Bu ay alışverişe çok harcadım.'); w.koy('Alışveriş.md', 'Domates, peynir, makarna al.'); w.koy('Makarna tarifi.md', 'Makarnayı haşla, domates ve peynir ekle.'); await olana(() => p.s.evaluate(() => window.__kasa.durum.oto.length === 2), 'bağlar hesaplandı');
      await ac2('Bütçe.md'); await p.s.locator('.ilgili', { hasText: 'Alışveriş' }).waitFor(); assert.equal(await p.s.locator('.cm-oto').innerText(), 'alışverişe'); assert.equal(w.oku('Bütçe.md'), 'Bu ay alışverişe çok harcadım.');
      await p.s.locator('.cm-oto').click({ modifiers: ['Control'] }); await olana(() => p.s.evaluate(() => document.querySelector('.not-ad')?.value === 'Alışveriş'), 'Ctrl ile tık açtı'); await p.hazir(); await olana(async () => (await p.s.locator('.ilgili').count()) === 2, 'iki ilgili not'); await bekle(1500); await p.cek('ilgili');
      const s = p.s.locator('.ilgili', { hasText: 'Makarna' }); await s.hover(); await s.locator('.dugme').click(); await olana(async () => (await p.s.locator('.ilgili').count()) === 1, 'kaldırıldı'); await p.s.getByRole('button', { name: 'Geri al' }).click(); await olana(async () => (await p.s.locator('.ilgili').count()) === 2, 'geri geldi');
      await p.git({ g: 'harita' }); await bekle(2200); await p.cek('harita-oto'); assert.equal(await p.s.locator('.gosterge .kesik').count(), 1);
    });
    await adim('Ctrl+K bulur, klavyeyle açar, olmayanı oluşturur', async () => {
      await p.s.keyboard.press('Control+k'); await p.s.keyboard.type('BİR'); await p.s.locator('.palet-liste [aria-selected=true]', { hasText: 'bir' }).waitFor(); await p.s.keyboard.press('Enter'); await olana(() => p.s.evaluate(() => document.querySelector('.not-ad')?.value === 'bir'), 'açıldı');
      await p.s.keyboard.press('Control+k'); await p.s.keyboard.type('Yepyeni fikir'); await p.s.locator('.palet-liste button', { hasText: 'adında not oluştur' }).click(); await olana(() => fs.existsSync(w.yol('Yepyeni fikir.md')), 'oluştu');
    });
    await adim('arama penceresi kapanır kapanmaz yeniden açılabilir', async () => {
      for (let i = 0; i < 4; i++) { await p.s.keyboard.press('Control+k'); await p.s.keyboard.type('bir'); await p.s.locator('.palet-liste [aria-selected=true]', { hasText: 'bir' }).waitFor(); await p.s.keyboard.press('Enter'); }
      await p.s.keyboard.press('Control+k'); assert.equal(await p.s.locator('.palet[open]').count(), 1); await p.s.keyboard.press('Escape');
    });
    await adim('başka klasör bağlanır, notları görünür, çıkarılınca dosyaları kalır', async () => {
      await p.app.evaluate(({ dialog }, y) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [y] }); }, bagli); await p.git({ g: 'ayarlar' }); await p.s.getByRole('button', { name: 'Klasör bağla' }).click(); await p.s.locator('.dal', { hasText: 'plan' }).waitFor(); await p.cek('ayarlar-bagli');
      await p.s.getByRole('button', { name: 'Çıkar' }).click(); await olana(async () => (await p.s.locator('.dal', { hasText: 'plan' }).count()) === 0, 'çıktı'); assert.ok(fs.existsSync(path.join(bagli, 'plan.md')));
    });
    await adim('sol liste kayınca gezegen logonun üstüne binmez', async () => {
      const olc = () => p.s.evaluate(() => { const l = document.querySelector('.gezi'), g = window.__kasa.uzay.kucukler.get('isaretler'); return { r: g.r, pay: g.y - l.getBoundingClientRect().top }; });
      const once = await olc(); assert.ok(once.r > 8, `gezegen görünmeli: ${once.r}`);
      await p.s.evaluate(() => { const l = document.querySelector('.gezi'); l.style.maxHeight = '200px'; l.scrollTop = 60; window.__kasa.uzay.uyan(); }); await olana(async () => { const o = await olc(); return o.pay < 20 && o.r <= Math.max(0.02, o.pay + 0.5); }, 'kenarda küçüldü');
      await p.s.evaluate(() => { const l = document.querySelector('.gezi'); l.style.maxHeight = ''; l.scrollTop = 0; window.__kasa.uzay.uyan(); }); await olana(async () => (await olc()).r > 8, 'geri büyüdü');
    });
    await adim('dokuz temanın hepsine geçilir: gökyüzü, gezegenler, sarmal, hava, amblem ve arkadaş birlikte değişir; hızlı tıklayınca sonuncusu kalır', async () => {
      await p.git({ g: 'ayarlar' }); const kart = (t) => p.s.locator(`.galaksiler [data-tema="${t}"]`), adlar = await p.s.locator('.galaksiler button').evaluateAll((l) => l.map((b) => b.dataset.tema)); assert.equal(adlar.length, 9);
      const hal = () => p.s.evaluate(() => { const u = window.__kasa.uzay; return { tema: u.tema, gez: [...u.kucukler.values()].every((g) => g.tema === u.tema && !!g.kure.material.uniforms.d.value?.image), sarmal: !!u.g.material.uniforms.d.value?.image, hava: u.ha.visible, perde: u.pe.visible, canli: u.ca.visible, amblem: document.querySelector('.amblem').getAttribute('src'), dost: document.querySelector('.yoldas img').getAttribute('src'), yuklu: document.querySelector('.yoldas img').naturalWidth > 0, secili: document.querySelector('.galaksiler [aria-pressed="true"]').dataset.tema }; });
      for (const t of [...adlar.slice(1), adlar[0]]) {
        await kart(t).click(); const yeni = !['andromeda', 'okyanus', 'alev'].includes(t); let h; await olana(async () => { h = await hal(); return h.tema === t && h.gez && h.sarmal && h.yuklu && h.secili === t && h.hava === yeni && h.canli === (t === 'mercan') && h.dost.includes(yeni ? `temalar/${t}/` : 'astronot-yuzen') && h.amblem.includes(yeni ? `temalar/${t}/` : 'galaksi-kucuk'); }, `${t} temasına geçti`, 9000).catch((e) => { throw new Error(`${e.message} ${JSON.stringify(h)}`); });
      }
      for (const t of ['neon', 'kutup', 'kiraz']) await kart(t).click(); await bekle(2500); assert.equal((await hal()).tema, 'kiraz'); await bekle(2600); assert.ok((await p.s.evaluate(() => Object.keys(window.__kasa.uzay.dokular))).every((d) => d.startsWith('temalar/kiraz/')), 'eski temaların dokuları bırakılmadı'); await p.cek('temalar');
    });
    await adim('galaksi değişir, hareket kapanır, ikisi de hatırlanır; arkadayken çizim durur', async () => {
      await p.git({ g: 'ayarlar' }); await p.s.locator('.galaksiler button', { hasText: 'Okyanus' }).click(); await p.s.getByLabel('Hareketli gökyüzü').uncheck();
      const ayar = () => JSON.parse(fs.readFileSync(path.join(w.kok, 'Veri/ayarlar.json'), 'utf8')); await olana(() => ayar().galaksi === 'okyanus' && ayar().hareket === false, 'kaydedildi'); assert.equal(await p.s.evaluate(() => document.documentElement.dataset.galaksi), 'okyanus');
      await p.s.getByLabel('Hareketli gökyüzü').check(); await bekle(2600); const saat = () => p.s.evaluate(() => [window.__kasa.uzay.t, document.hasFocus()]); const [a, odak] = await saat(); await bekle(600); const [b] = await saat(); if (!odak) assert.equal(a, b, 'pencere önde değilken hâlâ çiziyor');
    });
    await adim('harita çizilir ve hafızayı gösterir', async () => { await p.git({ g: 'harita' }); await p.s.getByLabel('Hafızayı da göster').check(); await bekle(500); await p.cek('harita-hafizali'); });
    await adim('soldan silinen resim haritadan da kalkar: notun içindeki, işaretlenmiş ve klasör dışındaki; "Henüz yok" süzer', async () => {
      const dis = path.join(w.kok, 'dis.png'); fs.copyFileSync('test/ornek/afis.png', dis); for (const a of ['gomulu', 'isaretli']) w.kopyala('test/ornek/afis.png', `${a}.png`); w.koy('Resimli.md', '![[gomulu.png]]\n\n[[Yazılacak not]]\n'); await bekle(400);
      for (const y of [w.yol('isaretli.png'), dis]) await p.s.evaluate((x) => window.kasa.cagir('isaretEkle', { dosya: x, metin: 'küçük', yer: { tip: 'resim', x: 0.5, y: 0.5 } }), y);
      await p.git({ g: 'harita' }); const dg = (ad) => p.s.locator('.gosterge button', { hasText: ad }), medya = async () => (await p.s.locator('.suz-liste li').allInnerTexts()).filter((x) => /^(gomulu|isaretli|dis)\.png$/.test(x)).sort().join();
      await dg('Model, resim, ses').click(); await olana(async () => (await medya()) === 'dis.png,gomulu.png,isaretli.png', 'üçü de haritada');
      for (const [a, kalan] of [['gomulu', 'dis.png,isaretli.png'], ['isaretli', 'dis.png']]) { await p.s.locator('.dal', { hasText: `${a}.png` }).last().focus(); await p.s.keyboard.press('Delete'); await p.s.locator('dialog[open]').getByRole('button', { name: 'Sil' }).click(); await olana(async () => (await medya()) === kalan, `${a} haritadan kalktı`); }
      await dg('Model, resim, ses').click().catch(() => {}); if (await dg('Hepsini göster').count()) await dg('Hepsini göster').click(); await dg('Henüz yok').click(); const y = await p.s.locator('.suz-liste li').allInnerTexts(); assert.ok(y.includes('Yazılacak not') && !y.some((x) => /\.png$/.test(x)), y.join()); await dg('Hepsini göster').click();
      const sayi = async () => Number((await dg('Model, resim, ses').locator('.soluk').allInnerTexts())[0] ?? 0), once = await sayi(); assert.ok(once > 0, 'dışarıdaki dosya haritada');
      fs.rmSync(dis); await bekle(5100); await p.git({ g: 'kararlar' }); await p.git({ g: 'harita' }); await dg('Not').first().waitFor(); await olana(async () => (await sayi()) === once - 1, 'dışarıdaki de kalktı');
    });
    await adim('haritanın altındaki yazılar süzer: tür, senin yazdıkların, ikisi birden; dönünce kalır, hepsi geri gelir', async () => {
      w.koy('Süz A.md', 'dışarıdan geldi'); w.koy('Süz B.md', 'dışarıdan geldi'); await bekle(500); await ac2('Süz B.md'); await editor().click(); await p.s.keyboard.press('Control+End'); await p.s.keyboard.type(' ben de yazdım'); await olana(() => /ben de yazdım/.test(w.oku('Süz B.md')), 'yazıldı');
      await p.git({ g: 'harita' }); const dg = (ad) => p.s.locator('.gosterge button', { hasText: ad }), l = () => p.s.locator('.suz-liste li').allInnerTexts();
      assert.equal(await p.s.locator('.suz-liste').isVisible(), false); await dg('Senin yazdıkların').waitFor(); await dg('Senin yazdıkların').click(); assert.equal(await dg('Senin yazdıkların').getAttribute('aria-pressed'), 'true'); let s = await l(); assert.ok(s.includes('Süz B') && !s.includes('Süz A'), s.join()); assert.equal(await dg('Senin yazdıkların').locator('.soluk').innerText(), String(s.length));
      await dg('Karar').click(); s = await l(); assert.ok(s.length > 0 && !s.includes('Süz B'), `senin kararların: ${s.join()}`); await dg('Senin yazdıkların').click(); await dg('Karar').click(); assert.equal(await p.s.locator('.suz-liste').isVisible(), false);
      await dg('Claude\'un yazdıkları').click(); s = await l(); assert.ok(s.includes('Süz A'), s.join()); await p.cek('harita-suz'); await p.s.locator('.suz-liste button', { hasText: 'Süz A' }).click(); await p.hazir(); assert.equal(await p.s.locator('.not-ad').inputValue(), 'Süz A');
      await p.git({ g: 'harita' }); await p.s.locator('.suz-liste button', { hasText: 'Süz A' }).waitFor(); await dg('Hepsini göster').click(); assert.equal(await p.s.locator('.suz-liste').isVisible(), false); assert.equal(await p.s.locator('.gosterge [aria-pressed="true"]').count(), 0);
      const kutu = await dg('Not').first().boundingBox(); assert.ok(kutu.height >= 30, 'tıklanacak kadar büyük');
    });
  },

  async canli() {
    const pr = path.join(w.hafiza, 'C--x-Oyun'); fs.mkdirSync(path.join(pr, 'memory'), { recursive: true }); fs.writeFileSync(path.join(pr, 'memory/MEMORY.md'), '- [Ses](ses.md) — x\n'); fs.writeFileSync(path.join(pr, 'memory/ses.md'), 'ses notu');
    const kayit = path.join(pr, 'oturum.jsonl'), arac = (name, input, geri = 0) => JSON.stringify({ type: 'assistant', timestamp: new Date(Date.now() - geri).toISOString(), cwd: 'C:\\x\\Oyun', message: { content: [{ type: 'tool_use', name, input }] } }) + '\n';
    w.koy('Bütçe.md', 'Alışverişe çok gitti.'); w.koy('Alışveriş.md', 'süt'); w.koy('Ev/Boya.md', 'mavi'); w.koy('CLAUDE.md', 'kurallar'); fs.writeFileSync(kayit, arac('Read', { file_path: w.yol('Alışveriş.md') }, 60000));
    p = await ac(w, { exe }); await p.s.waitForFunction(() => window.__kasa.durum.hazir);
    const yaz = (...x) => fs.appendFileSync(kayit, arac(...x)), dal = (ad) => p.s.locator('.dal', { hasText: ad });
    await adim('Claude bir notu okuyunca ağaçta, şeritte ve açık sayfada ışıldar; eski kayıt ışıldatmaz', async () => {
      await bekle(400); assert.equal(await p.s.locator('.canli-serit:visible').count(), 0); await ac2('Bütçe.md'); yaz('Read', { file_path: w.yol('Bütçe.md') });
      await p.s.locator('.canli-serit.okuyor', { hasText: 'Bütçe' }).waitFor(); assert.match(await p.s.locator('.canli-serit').innerText(), /Claude okuyor · Oyun/); await p.s.locator('.dal.okuyor', { hasText: 'Bütçe' }).waitFor(); await p.s.locator('.not-sayfa.okuyor').waitFor(); assert.equal(await p.s.locator('.dal.kullaniliyor').count(), 1); await bekle(900); await p.cek('canli-not');
    });
    await adim('komutla açılan not, kapalı klasördeki not, hafıza notu ve arama da görülür', async () => {
      yaz('Bash', { command: 'cat "../Notlar/Alışveriş.md" | head' }); await p.s.locator('.dal.okuyor', { hasText: 'Alışveriş' }).waitFor(); yaz('Read', { file_path: w.yol('Ev/Boya.md') }); await p.s.locator('.dal.klasor.okuyor', { hasText: 'Ev' }).waitFor();
      yaz('Edit', { file_path: path.join(pr, 'memory/ses.md') }); await p.s.locator('.gezinti button.yaziyor', { hasText: 'Hafıza' }).waitFor(); yaz('Grep', { pattern: 'x', path: w.notlar }); await p.s.locator('.canli-serit.ariyor').waitFor(); yaz('Read', { file_path: w.yol('CLAUDE.md') }); await bekle(300); assert.ok(!(await p.s.locator('.canli-serit').innerText()).includes('CLAUDE'));
    });
    await adim('haritada sonda nottan nota uçar', async () => {
      await p.git({ g: 'harita' }); await bekle(1500); yaz('Read', { file_path: w.yol('Alışveriş.md') }); await bekle(700); yaz('Write', { file_path: w.yol('Bütçe.md') }); await bekle(330); await p.cek('canli-harita'); await p.s.locator('.canli-serit.yaziyor').waitFor();
    });
    await adim('iş bitince bütün ışıklar söner', async () => { await olana(async () => (await p.s.locator('.kullaniliyor').count()) === 0 && !(await p.s.locator('.canli-serit').isVisible()), 'söndü', 11000); });
    await adim('dağınık not ve ekran görüntüsü astronota bırakılır, Claude işleyince nota bağlanır', async () => {
      await p.s.locator('.birak-dugme').click(); await p.s.locator('.birak textarea').fill('pazar günü boya al, bütçeye bak');
      await p.s.evaluate(async (d) => { const t = new DataTransfer(); t.items.add(new File([await (await fetch(d)).blob()], 'image.png', { type: 'image/png' })); document.querySelector('.birak textarea').dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); }, 'data:image/png;base64,' + fs.readFileSync('test/ornek/afis.png').toString('base64'));
      await p.s.locator('.birak-resimler img').waitFor(); await bekle(400); await p.cek('birak'); await p.s.getByRole('button', { name: 'Bırak', exact: true }).click(); await bildirimVar('Astronot aldı');
      const g = () => fs.readdirSync(w.yol('Gelen')).filter((x) => x.endsWith('.md')); await olana(() => g().length === 1, 'dosya'); const m = w.oku(`Gelen/${g()[0]}`); assert.match(m, /tur: gelen\ndurum: bekliyor/); assert.match(m, /pazar günü boya al, bütçeye bak\n\n!\[\[.+\.png\]\]/); assert.equal(fs.readdirSync(w.yol('Gelen/görüntüler')).length, 1);
      await olana(async () => (await p.s.locator('.birak-dugme .sayi').innerText()) === '1', 'bekleyen sayısı'); assert.equal(await dal('Gelen').count(), 0);
      w.koy('Ev/Pazar işleri.md', '- [ ] Boya al'); fs.writeFileSync(w.yol(`Gelen/${g()[0]}`), m.replace('bekliyor', 'işlendi') + '\nNot: [[Pazar işleri]]\n'); await olana(async () => !(await p.s.locator('.birak-dugme .sayi').isVisible()), 'sayı kalktı');
      await p.s.keyboard.press('Control+Shift+N'); await p.s.locator('.birak-liste .islendi', { hasText: 'Nota dönüştü: Pazar işleri' }).click(); await olana(() => p.s.evaluate(() => document.querySelector('.not-ad')?.value === 'Pazar işleri'), 'dönüşen not açıldı');
    });
    await adim('uzun nottaki bir yere atlamak ekranı kaydırmaz', async () => {
      w.koy('uzun.md', Array.from({ length: 200 }, (_, i) => `satır ${i} [[Boya]]`).join('\n')); await bekle(400); await p.git({ g: 'not', yol: w.yol('uzun.md'), konum: 2500 }); await p.hazir(); await bekle(400); await p.s.locator('.cm-bag').last().scrollIntoViewIfNeeded();
      assert.deepEqual(await p.s.evaluate(() => { const m = document.getElementById('govde'); return [m.scrollLeft, m.scrollTop, document.documentElement.scrollLeft]; }), [0, 0, 0]);
    });
  },
};

try { await GRUPLAR[grup](); } catch (e) { kirik++; console.log('ÇÖKTÜ', e.stack); }
if (p?.hatalar.length) { kirik++; console.log('KONSOL HATALARI:\n' + [...new Set(p.hatalar)].join('\n')); }
await p?.kapat(); w.temizle();
console.log(`${grup}: ${kirik ? kirik + ' sorun' : 'hepsi geçti'}`);
process.exit(kirik ? 1 : 0);
