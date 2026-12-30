// Soldaki dosya ağacı.
import { ayniYol, cagir, cozucu, dinle, dosyaAdi, durum, klasoru, yay } from './durum.js';
import { bildir, geciktir, guvenli, h, menu, simge, sor, yazdir } from './yardim.js';
import { adBul, anahtar, guvenliAd, uzanti } from '../ortak/metin.js';
import { ac, kapa, yut } from './hareket.js';

const sirala = (a, b) => a.localeCompare(b, 'tr', { numeric: true, sensitivity: 'base' });

export function agac(kap, { simdiki }) {
  let acik;
  try { acik = new Set(JSON.parse(localStorage.getItem('acikKlasorler')) ?? []); } catch { acik = new Set(); }
  const sakla = () => localStorage.setItem('acikKlasorler', JSON.stringify([...acik]));

  const yeniNot = guvenli(async (dizin) => { const k = await cagir('olustur', dizin, 'Adsız', ''); cozucu.koy(k); if (dizin && !acik.has(anahtar(dizin))) { acik.add(anahtar(dizin)); sakla(); } yay('git', { g: 'not', yol: k.yol, odakAd: true }); });
  const yeniKlasor = guvenli(async (dizin) => { const ad = await yazdir({ baslik: 'Yeni klasör', yer: 'Klasörün adı', tamam: 'Oluştur' }); if (ad?.trim()) { acik.add(anahtar(await cagir('klasorOlustur', dizin, ad))); sakla(); ciz(); } });
  const adDegistir = guvenli(async (yol, klasorMu) => {
    const uz = klasorMu ? '' : uzanti(yol), eskiAd = dosyaAdi(yol).slice(0, uz ? -uz.length : undefined);
    const ad = await yazdir({ baslik: 'Yeni adı', deger: eskiAd, tamam: 'Değiştir' });
    if (!ad?.trim() || ad === eskiAd) return;
    await tasi(yol, `${klasoru(yol)}\\${guvenliAd(ad)}${uz}`);
  });
  const tasi = guvenli(async (yol, yeni) => {
    if (ayniYol(yol, yeni) && yol === yeni) return;
    await yay('kaydet');
    const r = await cagir('tasi', yol, yeni);
    yay('yolDegisti', { eski: yol, yeni: r.yol });
    if (r.sayi) bildir(`${r.sayi} bağlantı yeni yere göre düzeltildi.`);
  });
  const sil = guvenli(async (yol, klasorMu) => {
    const n = klasorMu ? [...cozucu.dosyalar.values()].filter((d) => anahtar(d.yol).startsWith(anahtar(yol) + '/')).length : 0;
    if (!await sor({ baslik: `"${klasorMu ? dosyaAdi(yol) : adBul(yol)}" silinsin mi?`, metin: `${n ? `İçindeki ${n} dosyayla birlikte ` : ''}Geri Dönüşüm Kutusu'na gider.`, tamam: 'Sil', tehlikeli: true })) return;
    await yut([...kap.querySelectorAll('.dal')].find((x) => x.dataset.yol === yol));
    await cagir('sil', yol);
    yay('silindi', yol);
  });

  const cocuklari = (yol) => [...kap.querySelectorAll('.cocuk')].find((c) => c.dataset.k === anahtar(yol));
  function acKapa(yol, dugme) {
    const a = anahtar(yol);
    if (!acik.has(a)) { acik.add(a); sakla(); ciz(); ac(cocuklari(yol)); return; }
    acik.delete(a); sakla(); dugme.setAttribute('aria-expanded', 'false'); kapa(cocuklari(yol), ciz);
  }

  function menuAc(e, yol, tur, kok) {
    e.preventDefault(); e.stopPropagation();
    const dizin = tur === 'dosya' ? klasoru(yol) : yol;
    menu(e.clientX, e.clientY, [
      { ad: 'Yeni not', ikon: 'arti', is: () => yeniNot(dizin) },
      { ad: 'Yeni klasör', ikon: 'klasorEkle', is: () => yeniKlasor(dizin) },
      tur !== 'kok' && { ad: 'Adını değiştir', ikon: 'kalem', is: () => adDegistir(yol, tur === 'klasor') },
      { ad: 'Klasörde göster', ikon: 'klasor', is: () => cagir('klasordeGoster', yol) },
      tur === 'kok' && kok.tur === 'bagli' && { ad: 'Galaxy Vault\'tan çıkar', ikon: 'carpi', is: async () => { if (await sor({ baslik: `"${kok.ad}" Galaxy Vault'tan çıkarılsın mı?`, metin: 'Dosyalarına dokunulmaz, yalnızca burada görünmez.', tamam: 'Çıkar' })) await cagir('klasorCikar', yol); } },
      tur !== 'kok' && { ad: 'Sil', ikon: 'cop', tehlikeli: true, is: () => sil(yol, tur === 'klasor') },
    ]);
  }

  const birakilir = (o, dizin) => {
    o.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('kasa/yol')) { e.preventDefault(); e.stopPropagation(); o.classList.add('hedef'); } });
    o.addEventListener('dragleave', () => o.classList.remove('hedef'));
    o.addEventListener('drop', (e) => { const y = e.dataTransfer.getData('kasa/yol'); o.classList.remove('hedef'); if (!y) return; e.preventDefault(); e.stopPropagation(); if (!ayniYol(klasoru(y), dizin) && !ayniYol(y, dizin)) tasi(y, `${dizin}\\${dosyaAdi(y)}`); });
  };
  const tuslar = (e, yol, klasorMu) => { if (e.key === 'F2') { e.preventDefault(); adDegistir(yol, klasorMu); } if (e.key === 'Delete') { e.preventDefault(); sil(yol, klasorMu); } };

  function ciz() {
    const odak = document.activeElement?.dataset?.yol, simdi = simdiki();
    // Ana kasadaki İşaretler, Kararlar ve Gelen klasörlerinin kendi ekranı var, ağaçta tekrar edilmez.
    const gizli = (k, bag) => k.tur === 'kasa' && /^(İşaretler|Kararlar|Gelen)(\/|$)/.test(bag);
    const altlar = new Map(), koy = (k, bag, oge) => { const a = `${k}|${bag.includes('/') ? bag.replace(/\/[^/]*$/, '') : ''}`; if (!altlar.has(a)) altlar.set(a, { klasor: [], dosya: [] }); altlar.get(a)[oge.tur ? 'dosya' : 'klasor'].push(oge); };
    const kokler = durum.kokler.filter((k) => k.tur !== 'hafiza'), kokBul = new Map(kokler.map((k) => [k.yol, k]));
    for (const k of durum.klasorler) { const r = kokBul.get(k.kok); if (r && !gizli(r, k.bag)) koy(k.kok, k.bag, k); }
    for (const d of cozucu.dosyalar.values()) { const r = kokBul.get(d.kok); if (r && !gizli(r, d.bag)) koy(d.kok, d.bag, d); }

    const dal = (kok, bag, derinlik) => {
      const a = altlar.get(`${kok.yol}|${bag}`);
      if (!a) return [];
      return [
        ...a.klasor.sort((x, y) => sirala(x.bag, y.bag)).map((k) => {
          const acikMi = acik.has(anahtar(k.yol));
          const d = h('button.dal.klasor', { type: 'button', 'aria-expanded': String(acikMi), draggable: true, dataset: { yol: k.yol }, style: { paddingLeft: derinlik * 18 + 15 + 'px' }, onclick: (e) => acKapa(k.yol, e.currentTarget), oncontextmenu: (e) => menuAc(e, k.yol, 'klasor', kok), ondragstart: (e) => e.dataTransfer.setData('kasa/yol', k.yol), onkeydown: (e) => tuslar(e, k.yol, true) }, simge('ok'), simge('klasor'), h('span', dosyaAdi(k.yol)));
          birakilir(d, k.yol);
          return [d, acikMi && h('div.cocuk', { dataset: { k: anahtar(k.yol) } }, dal(kok, k.bag, derinlik + 1))];
        }),
        ...a.dosya.sort((x, y) => sirala(x.ad, y.ad)).map((d) => h('button.dal', { type: 'button', draggable: true, title: d.ad, dataset: { yol: d.yol }, 'aria-current': ayniYol(d.yol, simdi) ? 'true' : null, style: { paddingLeft: derinlik * 18 + (derinlik || d.tur !== 'not' ? 29 : 15) + 'px' }, onclick: () => yay('git', { g: d.tur === 'not' ? 'not' : 'dosya', yol: d.yol }), oncontextmenu: (e) => menuAc(e, d.yol, 'dosya', kok), ondragstart: (e) => e.dataTransfer.setData('kasa/yol', d.yol), onkeydown: (e) => tuslar(e, d.yol, false) }, (derinlik === 0 || d.tur !== 'not') && simge(d.tur), h('span', d.ad))),
      ];
    };
    kap.replaceChildren(...kokler.map((k) => {
      const kapali = acik.has('kapali:' + anahtar(k.yol));
      const bas = h('div.kok', { oncontextmenu: (e) => menuAc(e, k.yol, 'kok', k) },
        h('button.kok-ad', { type: 'button', 'aria-expanded': String(!kapali), title: k.yol, onclick: () => { const a = 'kapali:' + anahtar(k.yol); if (kapali) acik.delete(a); else acik.add(a); sakla(); ciz(); } }, simge('ok'), h('span', k.ad)),
        h('button.dugme.simgeli', { type: 'button', title: 'Yeni klasör', 'aria-label': `${k.ad} içinde yeni klasör`, onclick: () => yeniKlasor(k.yol) }, simge('klasorEkle')),
        h('button.dugme.simgeli', { type: 'button', title: 'Yeni not', 'aria-label': `${k.ad} içinde yeni not`, onclick: () => yeniNot(k.yol) }, simge('arti')));
      birakilir(bas, k.yol);
      return h('section', kokler.length > 1 && bas, !(kapali && kokler.length > 1) && dal(k, '', 0), k.dolu && h('p.soluk.kok-uyari', 'Bu klasör çok büyük, ilk 20.000 dosya gösteriliyor.'));
    }));
    if (odak) [...kap.querySelectorAll('.dal')].find((x) => x.dataset.yol === odak)?.focus();
    yay('agacCizildi');
  }

  // Boş yere sağ tıklama ve bırakma ana klasöre gider.
  kap.addEventListener('contextmenu', (e) => menuAc(e, durum.notlar, 'kok', durum.kokler.find((k) => k.tur === 'kasa')));
  birakilir(kap, durum.notlar);
  const tazele = geciktir(ciz, 50);
  dinle('degisti', tazele);
  ciz();
  return {
    ciz, yeniNot, yeniKlasor,
    /** Açılan notu ağaçta görünür yapar. */
    goster(yol) {
      const k = cozucu.al(yol);
      if (k && k.kokTur !== 'hafiza') { let y = klasoru(k.yol); while (anahtar(y).length > anahtar(k.kok).length) { acik.add(anahtar(y)); y = klasoru(y); } }
      ciz();
      kap.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    },
  };
}
