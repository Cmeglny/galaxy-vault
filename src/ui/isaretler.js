import { cagir, cozucu, dinle, dosyaAdi, durum, evre, isaretler, medyaUrl, yay } from './durum.js';
import { bildir, dugme, guvenli, h, simge, sor, sure, yazdir } from './yardim.js';
import { dosyaTuru, onBilgiAyir, sadelestir } from '../ortak/metin.js';
import { astronot, ogedePatlat, yut } from './hareket.js';

const EVRE_ADI = { acik: 'Açık', bekliyor: 'Onayını bekliyor', bitti: 'Bitti', ders: 'Ders' };

/** İşaret notunu konuşma gibi böler: ilk metin senin, "Yanıt" Claude'un, "Olmadı" yine senin. */
function bolumler(metin) {
  const govde = onBilgiAyir(metin).govde.replace(/^!\[\[[^\]]*\]\][ \t]*$/gm, '').trim();
  return govde.split(/^(?=## )/m).map((p) => {
    const m = /^## (.*)\n?/.exec(p), baslik = m?.[1].trim() ?? '';
    return { baslik, claude: sadelestir(baslik).startsWith('yanit'), metin: (m ? p.slice(m[0].length) : p).trim() };
  }).filter((b) => b.metin);
}

const durumYaz = guvenli(async (d, yeni, ek) => { await cagir('isaretDurum', d.yol, yeni, ek); yay('isaret'); });

const dersYap = async (d) => { await durumYaz(d, 'ders'); bildir('Ders oldu. Claude bunu her projede, işe başlamadan önce görecek.'); };

async function olmadi(d) {
  const ek = await yazdir({ baslik: 'Neyi eksik kaldı?', metin: 'Yazdığın, işaretin altına eklenir. Claude bir sonraki denemede önce bunu okur.', cokSatir: true, tamam: 'Geri gönder', yer: 'Örnek: Hâlâ parlıyor, daha mat olsun' });
  if (ek?.trim()) await durumYaz(d, 'açık', ek);
}

export function isaretKarti(d, { no, kucuk, secili, sec }) {
  const e = evre(d), konusma = h('div.konusma', h('p.sen-yazi', d.giris));
  cagir('oku', d.yol).then(({ metin }) => konusma.replaceChildren(...bolumler(metin).map((b) => h('p', { class: b.claude ? 'claude-yazi' : 'sen-yazi' }, b.baslik && h('span.kim', b.claude ? 'Claude: ' : 'Olmadı: '), b.metin))), () => {});
  const yer = d.veri.yer?.saniye !== undefined ? sure(d.veri.yer.saniye) : d.veri.yer?.parca;
  const resim = !kucuk && d.veri.goruntu && cozucu.coz(String(d.veri.goruntu), d.yol);
  const ac = sec ?? (() => yay('git', { g: 'dosya', yol: String(d.veri.dosya), isaret: d.yol }));
  const kart = h('article.isaret', { class: `${e}${secili ? ' secili' : ''}${kucuk ? ' kucuk' : ''}` },
    !kucuk && h('button.isaret-resim', { type: 'button', onclick: ac, title: 'Dosyada göster' }, resim ? h('img', { src: medyaUrl(resim.yol, resim.degisti), alt: '', loading: 'lazy' }) : simge(dosyaTuru(String(d.veri.dosya)) ?? 'not')),
    h('div.isaret-govde',
      h('button.isaret-bas', { type: 'button', onclick: ac }, no && h('span.no', String(no)), !kucuk && h('strong', dosyaAdi(String(d.veri.dosya ?? 'dosya yok'))), yer && h('span.soluk', yer), kucuk && h('span.evre', EVRE_ADI[e])),
      konusma, e === 'ders' && d.veri.kural && h('p.ders-kural', simge('ders'), h('span', String(d.veri.kural))),
      h('div.isaret-is',
        e === 'bekliyor' && [dugme('Oldu', (ev) => { ogedePatlat(ev.currentTarget, 22, 90); durumYaz(d, 'onaylandı'); }, { ikon: 'tamam', sinif: 'kucuk ana' }), dugme('Olmadı', () => olmadi(d), { ikon: 'geriAl', sinif: 'kucuk' })],
        e === 'bitti' && dugme('Yeniden aç', () => olmadi(d), { ikon: 'geriAl', sinif: 'kucuk' }),
        e === 'ders' ? dugme('Dersten çıkar', () => durumYaz(d, 'onaylandı'), { ikon: 'geriAl', sinif: 'kucuk', baslik: 'Claude artık buna bakmaz, işaret Bitenler\'e geçer' }) : dugme('Ders yap', () => dersYap(d), { ikon: 'ders', sinif: 'kucuk', baslik: 'Burası düzeltilmesin, ama hiçbir projede tekrarlanmasın' }),
        dugme('Notu aç', () => yay('git', { g: 'not', yol: d.yol }), { sinif: 'kucuk sessiz' }),
        dugme('Sil', guvenli(async () => { if (await sor({ baslik: 'İşaret silinsin mi?', metin: 'Geri dönüşüm kutusuna gider, Geçmiş ekranından da geri getirebilirsin.', tamam: 'Sil', tehlikeli: true })) { await yut(kart); await cagir('sil', d.yol); yay('isaret'); } }), { sinif: 'kucuk sessiz' }))));
  return kart;
}

const kopyala = guvenli(async (acik) => {
  const satirlar = acik.map((d, i) => `${i + 1}. ${dosyaAdi(String(d.veri.dosya))}: "${d.giris}"\n   ${d.yol}`);
  await cagir('panoya', `Galaxy Vault'ta ${acik.length} açık işaretim var. Önce ${durum.notlar}\\CLAUDE.md içindeki kuralları oku, sonra her işaret dosyasını ve içindeki görüntüyü açıp işi yap. Bitirdiklerinde durumu "yapıldı" yap ve altına kısa bir Yanıt yaz.\n\n${satirlar.join('\n')}`);
  bildir('Kopyalandı. Claude\'un sohbetine yapıştır.');
});

export function isaretlerGorunumu(kap) {
  const govde = h('div.gorunum-ic');
  const sec = guvenli(async () => { const y = await cagir('dosyaSec'); if (y) yay('git', { g: 'dosya', yol: y }); });
  const bas = h('header.gorunum-bas', h('h1', 'İşaretler'), h('span.bosluk'));
  kap.append(bas, h('div.kaydir', govde));
  const ciz = () => {
    const l = isaretler().reverse(), grup = (e) => l.filter((d) => evre(d) === e), acik = grup('acik'), bekleyen = grup('bekliyor'), bitti = grup('bitti'), ders = grup('ders');
    bas.replaceChildren(bas.children[0], bas.children[1], dugme('Dosya aç', sec, { ikon: 'arti', sinif: acik.length ? '' : 'ana' }), ...(acik.length ? [dugme('Claude için kopyala', () => kopyala([...acik].reverse()), { ikon: 'kopya', sinif: 'ana' })] : []));
    if (!l.length) {
      govde.replaceChildren(h('div.bos', astronot('bayrak'), h('h2', 'Göstererek anlat'), h('p', 'Bir 3D modeli, resmi, videoyu ya da sesi aç. Sorunlu yere tıkla ve ne istediğini yaz. Claude hem yazdığını hem de tam olarak nereye tıkladığını görür. İstersen düzelttirir, istersen her projede geçerli bir ders yaparsın.'), dugme('Dosya aç', sec, { ikon: 'arti', sinif: 'ana' }), h('p.soluk', 'Dosyayı bu pencerenin üstüne de bırakabilirsin.')));
      return;
    }
    const bolum = (ad, x) => x.length > 0 && h('section', h('h2.bolum', `${ad} `, h('span.soluk', String(x.length))), x.map((d) => isaretKarti(d, {})));
    const eskiAcik = govde.querySelector('details')?.open;
    govde.replaceChildren(...[bolum('Onayını bekliyor', bekleyen), bolum('Açık', acik), ders.length > 0 && h('section.dersler', h('h2.bolum', 'Dersler ', h('span.soluk', String(ders.length))), h('p.aciklama', 'Her projede geçerli. Claude yeni bir sohbete başlarken önce bunları görür.'), ders.map((d) => isaretKarti(d, {}))), bitti.length > 0 && h('details', { open: eskiAcik }, h('summary', `Bitenler (${bitti.length})`), bitti.map((d) => isaretKarti(d, {})))].filter(Boolean));
  };
  ciz();
  const birak = [dinle('degisti', ciz), dinle('isaret', ciz)];
  return { yokEt: () => birak.forEach((f) => f()) };
}
