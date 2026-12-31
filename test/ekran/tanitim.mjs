// README görüntülerini uydurma notlarla çeker; gerçek notlara ve hafızaya bakmaz.
// Kullanım: node test/ekran/tanitim.mjs 1|2|3 [tema]   → test/cikti/tanitim-*.png, 3: canlı harita kareleri
import fs from 'node:fs';
import path from 'node:path';
import { ac, bekle, CIKTI, dunya } from './ortam.mjs';
const [parca = '1', galaksi = 'andromeda'] = process.argv.slice(2), w = dunya();

for (const d of ['roket.glb', 'afis.png', 'yorunge.mp4', 'sinyal.wav']) w.kopyala(`test/ornek/${d}`, `Ekler/${d}`);
const N = {
  'Gökyüzü/Teleskop seçimi.md': 'Balkondan gezegenlere bakmak için ilk teleskop.\n\n| Model | Çap | Not |\n|---|---|---|\n| Aynalı | 130 mm | Satürn\'ün halkası seçiliyor |\n| Mercekli | 70 mm | Hafif, çantaya sığıyor |\n\n- [x] Ay haritası ile dene\n- [ ] Ayak için ağırlık al\n',
  'Gökyüzü/Ay haritası.md': 'Dolunaydan üç gün önce kraterler en net hâlinde. Teleskop seçimi bitince Tycho ile başla.\n',
  'Gökyüzü/Meteor gecesi.md': 'Ağustosun on ikisi, gece yarısından sonra kuzeydoğu. Kamp listesi hazır, Gözlem defteri çantada.\n',
  'Gökyüzü/Gözlem defteri.md': '## Ağustos\n\n- Meteor gecesi: bir saatte kırk iki kayan yıldız\n- Satürn, 22.10, hava durgun\n\n## Eylül\n\n- Ay haritası üzerinde Kopernik işaretlendi\n',
  'Gökyüzü/Satürn.md': 'Halkası bu yıl ince görünüyor. Gözlem defteri notlarına çizimini ekle.\n',
  'Roket/Model roket.md': 'Bahçeden atılacak, kırk santimlik karton roket.\n\n![[roket.glb]]\n\n## Yapılacaklar\n\n- [x] Gövdeyi yapıştır\n- [x] Kanatları mercan rengine boya\n- [ ] Paraşütü katla, Fırlatma günü gelmeden dene\n\n> Pencereler gerçekten cam gibi parlasın.\n\nRenkleri [[Afiş fikirleri]] notundan aldım.\n',
  'Roket/Afiş fikirleri.md': 'Atölyenin duvarına asılacak gezi afişi.\n\n![[afis.png]]\n\nYazı büyük kalsın, alttaki satır okunmuyor.\n',
  'Roket/Fırlatma günü.md': 'Rüzgâr 10 km/s altındaysa Model roket hazır. Yanında Kamp listesi, akşamında Meteor gecesi.\n\n![[yorunge.mp4]]\n',
  'Roket/Motor denemesi.md': 'Üç denemenin ikisinde Model roket düz çıktı.\n',
  'Gezi/Kamp listesi.md': '- [x] Uyku tulumu\n- [x] Kırmızı fener\n- [ ] Termos\n',
  'Gezi/Yayla rotası.md': 'Işık kirliliği en az olan yer. Meteor gecesi için ideal, Kamp listesi yeterli.\n',
  'Kitaplık.md': 'Sırada: gökyüzü atlası. Satürn bölümünü Gözlem defteri ile birlikte oku.\n',
};
for (const [ad, m] of Object.entries(N)) w.koy(ad, m);
w.koy('Buradan başla.md', 'Deneme notları.\n');

const hafiza = (proje, notlar) => {
  const pr = path.join(w.hafiza, `C--Projeler-${proje.replace(/ /g, '-')}`), hf = path.join(pr, 'memory'); fs.mkdirSync(hf, { recursive: true });
  fs.writeFileSync(path.join(pr, 'oturum.jsonl'), JSON.stringify({ cwd: `C:\\Projeler\\${proje}` }) + '\n');
  fs.writeFileSync(path.join(hf, 'MEMORY.md'), notlar.map(([a, t, b]) => `- [${b}](${a}.md)`).join('\n') + '\n');
  for (const [a, t, b, m] of notlar) fs.writeFileSync(path.join(hf, `${a}.md`), `---\nname: ${a}\ndescription: ${b}\nmetadata:\n  type: ${t}\n---\n\n${m}\n`);
  return path.join(pr, 'oturum.jsonl');
};
const oturum = hafiza('Gözlem sitesi', [
  ['yayin-adimlari', 'project', 'Site nasıl yayına alınır, önce hangi denetim çalışır', 'Önce `npm test`, sonra yayın. Cuma akşamı yayın yok.'],
  ['sade-anlatim', 'feedback', 'Açıklamaları kısa tut, teknik kelime kullanma', '**Neden:** siteyi çocuklar da okuyor. Bkz. [[yayin-adimlari]].'],
  ['harita-verisi', 'reference', 'Yıldız kataloğu hangi adresten geliyor', 'Katalog her ayın ilk günü yenilenir.'],
  ['kullanici', 'user', 'Amatör gökbilimci, akşamları çalışıyor', 'Geceleri koyu tema ister.'],
]);
hafiza('Roket hesabı', [['birimler', 'feedback', 'Bütün uzunluklar santimetre, ağırlıklar gram', 'Karıştırılınca paraşüt küçük geldi.'], ['motor-tablosu', 'reference', 'Motor itki tablosu ve kaynağı', 'C6-5 motoru.']]);

const p = await ac(w), s = p.s;
if (galaksi !== 'andromeda') { await p.git({ g: 'ayarlar' }); await s.locator(`.galaksiler [data-tema="${galaksi}"]`).click(); await s.waitForFunction((g) => window.__kasa.uzay.tema === g, galaksi); }
const cek = (ad) => p.cek(`tanitim-${ad}`), git = async (r, ms = 900) => { await p.git(r); await bekle(ms); };
const arac = (name, input) => fs.appendFileSync(oturum, JSON.stringify({ type: 'assistant', timestamp: new Date().toISOString(), cwd: 'C:\\Projeler\\Gözlem sitesi', message: { content: [{ type: 'tool_use', name, input }] } }) + '\n');
const not = async (ad, ms = 900) => { await p.git({ g: 'not', yol: w.yol(ad) }); await p.hazir(); await bekle(ms); };
const yapistir = (kutu, dosya) => s.evaluate(async ([k, d]) => { const t = new DataTransfer(); t.items.add(new File([await (await fetch(d)).blob()], 'image.png', { type: 'image/png' })); document.querySelector(k).dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); }, [kutu, 'data:image/png;base64,' + fs.readFileSync(dosya).toString('base64')]);

try {
  await s.waitForFunction(() => window.__kasa.durum.hazir, null, { timeout: 20000 }); await bekle(700);
  if (parca === '1') {
    await not('Roket/Model roket.md', 2600); await cek('not');
    await git({ g: 'dosya', yol: w.yol('Ekler/roket.glb') }, 200); await p.hazir(); await bekle(900);
    const t = await s.locator('.uc-tuval').boundingBox(); await s.mouse.click(t.x + t.width * 0.472, t.y + t.height * 0.446); await bekle(400);
    await s.locator('.isaret-yaz textarea').fill('Pencere daha büyük olsun, kenarı parlasın'); await bekle(300); await cek('isaretle');
    await s.locator('.isaret-yaz textarea').press('Enter'); await s.waitForSelector('.isaret-liste .isaret');
    await git({ g: 'dosya', yol: w.yol('Ekler/afis.png') }, 200); await p.hazir(); await bekle(500);
    const r = await s.locator('.duzlem').boundingBox(); await s.mouse.click(r.x + r.width * 0.3, r.y + r.height * 0.945); await s.locator('.isaret-yaz textarea').fill('Bu satır okunmuyor, iki kat büyüt'); await s.keyboard.press('Enter'); await s.waitForSelector('.isaret-liste .isaret'); await bekle(500);
    await s.mouse.click(r.x + r.width * 0.62, r.y + r.height * 0.6); await s.locator('.isaret-tur', { hasText: 'Ders olsun' }).click(); await s.locator('.isaret-yaz textarea').fill('Astronotun ayağı gezegene değmiyor, havada duruyor'); await bekle(500); await cek('ders'); await s.locator('.isaret-yaz textarea').press('Enter'); await s.waitForFunction(() => document.querySelectorAll('.isaret-liste .isaret').length === 2); await bekle(400);
    const dn = fs.readdirSync(w.yol('İşaretler')).find((d) => /Astronot/.test(d)); fs.writeFileSync(w.yol(`İşaretler/${dn}`), w.oku(`İşaretler/${dn}`).replace('durum: ders', 'durum: ders\nkural: Bir yere basan ya da duran her şey yüzeye değsin, gölgesi de altında olsun.'));
    const i = fs.readdirSync(w.yol('İşaretler')).find((d) => d.startsWith('roket')); fs.writeFileSync(w.yol(`İşaretler/${i}`), w.oku(`İşaretler/${i}`).replace('durum: açık', 'durum: yapıldı') + '\n## Yanıt\n\nPencereyi bir buçuk katına çıkardım, çerçevesini parlak çelik yaptım.\n');
    await bekle(800); await git({ g: 'isaretler' }, 6000); await cek('isaretler');
    await git({ g: 'dosya', yol: w.yol('Ekler/yorunge.mp4') }, 200); await p.hazir(); const z = await s.locator('.zc').boundingBox(); await s.mouse.click(z.x + z.width * 0.3, z.y + 20); await bekle(900); await cek('video');
    await not('Roket/Afiş fikirleri.md'); await s.locator('.birak-dugme').click(); await s.locator('.birak textarea').fill('cumartesi hava açık, roketi yaylada atalım\ntermos almayı unutma, afişteki alt yazı da küçük kalmış');
    await yapistir('.birak textarea', 'test/ornek/afis.png'); await s.locator('.birak-resimler img').waitFor(); await bekle(700); await cek('birak'); await s.keyboard.press('Escape');
  } else if (parca === '2') {
    await git({ g: 'kararlar' }, 300);
    for (const [k, n, d, konu] of [['Roket siyaha boyansın', 'gece fotoğrafta kayboluyor', 'ret', 'roket'], ['Fırlatma yaylada yapılsın', 'çevrede ağaç ve ev yok', 'kabul', 'gezi'], ['Teleskop aynalı olsun', 'aynı paraya daha çok ışık topluyor', 'kabul', 'gökyüzü'], ['Defteri telefona taşıyalım', 'ekran ışığı göz alışkanlığını bozuyor', 'ret', 'gökyüzü']]) await s.evaluate((x) => window.kasa.cagir('kararEkle', x), { karar: k, neden: n, durum: d, konu });
    await bekle(1600); await cek('kararlar');
    await git({ g: 'hafiza' }, 500); await s.locator('.projeler button', { hasText: 'Gözlem sitesi' }).click(); await bekle(1300); await cek('hafiza');
    await not('Gezi/Kamp listesi.md', 500); await s.locator('.cm-content').click(); await s.keyboard.press('Control+End'); await s.keyboard.type('- [ ] Yedek pil'); await bekle(900);
    w.koy('Gökyüzü/Gözlem defteri.md', N['Gökyüzü/Gözlem defteri.md'].replace('kırk iki kayan yıldız', 'kırk yedi kayan yıldız').replace('hava durgun', 'hava durgun, halka çok net') + '- Mars yükseldi, 23.40\n'); await bekle(900);
    await git({ g: 'gecmis' }, 900); await s.locator('.degisiklik.dis').first().click(); await bekle(900); await cek('gecmis');
    await not('Gökyüzü/Meteor gecesi.md', 2400); arac('Read', { file_path: w.yol('Gökyüzü/Meteor gecesi.md') }); await s.locator('.canli-serit').waitFor(); await bekle(900); await cek('canli-not'); await bekle(7500);
    await not('Gökyüzü/Meteor gecesi.md', 300); await s.keyboard.press('Control+k'); await s.keyboard.type('satur'); await bekle(900); await cek('ara'); await s.keyboard.press('Escape');
    w.koy('Roket/Fırlatma günü.md', 'Rüzgâr düşükse Roket hazır. Yanında [[Kamp listesi]], akşamında Meteor gecesi.\n\n## Roket için yapılacaklar\n\n- [x] roketin kanatlarını boya\n- [ ] Paraşütü katla, roketi tart\n\n> ROKET sabah erkenden yaylaya gidecek.\n\nGövdedeki #roket yazısı büyüsün.\n\n| Parça | Durum |\n|---|---|\n| Roket burnu | hazır |\n'); await bekle(600);
    await not('Roket/Fırlatma günü.md', 1200); await s.keyboard.press('Control+h'); await s.locator('.bul-girdi').first().fill('roket'); await s.locator('.bul-girdi').nth(1).fill('füze'); await s.locator('.bul-girdi').first().press('Enter'); await s.locator('.bul-girdi').nth(1).focus(); await bekle(900); await cek('bul'); await s.keyboard.press('Escape');
    await git({ g: 'ayarlar' }, 1800); await cek('ayarlar');
  } else {
    for (const [k, n, d] of [['Roket siyaha boyansın', 'gece fotoğrafta kayboluyor', 'ret'], ['Fırlatma yaylada yapılsın', 'çevrede ev yok', 'kabul']]) await s.evaluate((x) => window.kasa.cagir('kararEkle', x), { karar: k, neden: n, durum: d, konu: 'roket' });
    await s.evaluate((x) => window.kasa.cagir('isaretEkle', x), { dosya: w.yol('Ekler/afis.png'), metin: 'Astronotun ayağı havada', yer: { tip: 'resim', x: 0.6, y: 0.6 }, ders: true });
    for (const [ad, ek] of [['Gezi/Kamp listesi.md', '- [ ] Yedek pil'], ['Gökyüzü/Satürn.md', 'Bu gece hava açık.'], ['Roket/Motor denemesi.md', 'Dördüncü deneme cumartesi.'], ['Kitaplık.md', 'İkinci cilt geldi.']]) { await not(ad, 200); await s.locator('.cm-content').click(); await s.keyboard.press('Control+End'); await s.keyboard.type(`\n${ek}`); await bekle(700); }
    await git({ g: 'harita' }, 3500); await cek(`harita-${galaksi}`);
    if (galaksi === 'andromeda') { await s.locator('.gosterge button', { hasText: 'Senin yazdıkların' }).click(); await s.mouse.move(900, 40); await bekle(1500); await cek('suzgec'); await s.locator('.gosterge .temizle').click(); await bekle(1500); }
    if (galaksi === 'andromeda') {
      const kare = path.join(CIKTI, 'kareler'); fs.rmSync(kare, { recursive: true, force: true }); fs.mkdirSync(kare, { recursive: true });
      const cdp = await p.app.context().newCDPSession(s), liste = [];
      cdp.on('Page.screencastFrame', (f) => { liste.push([f.metadata.timestamp, Buffer.from(f.data, 'base64')]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, everyNthFrame: 2 });
      await bekle(500);
      for (const [a, y] of [['Read', 'Gökyüzü/Meteor gecesi.md'], ['Read', 'Gezi/Kamp listesi.md'], ['Read', 'Roket/Fırlatma günü.md'], ['Edit', 'Roket/Model roket.md']]) { arac(a, { file_path: w.yol(y) }); await bekle(1500); }
      await bekle(700); await cdp.send('Page.stopScreencast');
      const t0 = liste[0][0]; fs.writeFileSync(path.join(kare, 'liste.txt'), liste.map(([t, b], i) => { const ad = `${String(i).padStart(4, '0')}.jpg`; fs.writeFileSync(path.join(kare, ad), b); return `file '${ad}'\nduration ${((liste[i + 1]?.[0] ?? t + 0.05) - t).toFixed(4)}`; }).join('\n') + '\n'); console.log(liste.length, 'kare', (liste.at(-1)[0] - t0).toFixed(1), 'sn');
    }
  }
} catch (e) { console.log('KIRILDI', e.message); process.exitCode = 1; await cek(`kirik-${parca}`).catch(() => {}); }
console.log('hatalar:', p.hatalar.length ? p.hatalar.join('\n') : 'yok');
await p.kapat(); w.temizle();
