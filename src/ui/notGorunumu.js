import { adlarDizini, ayniYol, cagir, cozucu, dinle, durum, klasoru, otoTazele, yay } from './durum.js';
import { bildir, dugme, geciktir, guvenli, h, hataBildir, simge, zaman } from './yardim.js';
import { editorKur, metniGuncelle, satiraEkle } from './editor.js';
import { birlestir } from '../ortak/birlestir.js';
import { Cizge } from './cizge.js';
import { astronot } from './hareket.js';
import { kullanilan } from './canliGosterge.js';
import { cizgeVerisi, dugumeGit, turRengi } from './harita.js';
import { adBul, anahtar, basliklariBul, dosyaTuru, guvenliAd, sadelestir, uzanti, yerelTarih } from '../ortak/metin.js';

const KAYIT_BEKLEME = 500;

export function baglantiAc(hedef, baslik, kaynakYol) {
  const k = cozucu.coz(hedef, kaynakYol);
  if (k) return yay('git', { g: k.tur === 'not' ? 'not' : 'dosya', yol: k.yol, baslik });
  if (cozucu.al(kaynakYol)?.kokTur === 'hafiza') return bildir('Claude bu notu henüz yazmamış.');
  yay('olustur', hedef.split('/').pop());
}

export function notGorunumu(kap, { yol, konum, baslik, sade, odakAd }) {
  let editor = null, temelHash = null, kirli = false, calisan = null, cakisma = null, bitti = false, saltOkunur = null;
  const birak = [];
  const bant = h('div.bant', { hidden: true, role: 'alert' }), bulKabi = h('div.bul-kap');
  const alan = h('div.editor');
  const adAlani = sade ? h('h1.not-ad', String(cozucu.al(yol)?.veri?.name ?? adBul(yol))) : h('textarea.not-ad', { value: adBul(yol), rows: 1, 'aria-label': 'Notun adı', spellcheck: false });
  const yan = h('aside.not-yani');
  const govde = h('div.not', { class: sade ? 'sade' : '' },
    h('div.not-orta', bant, bulKabi, h('div.not-kaydir', h('div.not-sayfa', { dataset: { yol } }, adAlani, alan))), yan);
  kap.append(govde);

  const bantGoster = (metin, ...dugmeler) => { bant.hidden = !metin; bant.replaceChildren(...(metin ? [simge('uyari'), h('span', metin), h('span.bosluk'), ...dugmeler] : [])); };

  // ---- kaydetme ----

  const zamanla = geciktir(() => kaydet().catch(() => {}), KAYIT_BEKLEME);

  /** Aynı anda tek yazma sürer; yazarken gelen değişiklik bir sonraki turda gider. */
  async function kaydet() {
    zamanla.iptal();
    if (calisan) await calisan.catch(() => {});
    if (!kirli || !editor || cakisma || saltOkunur) return;
    calisan = (async () => {
      const giden = editor.metin();
      kirli = false;
      try {
        const r = await cagir('yaz', yol, giden, temelHash);
        if (r.durum === 'cakisma') return cakismaGoster(r);
        if (r.metin !== giden && !bitti) {
          // Claude aynı anda başka satırları değiştirmiş: iki tarafın yazdığı da kalır.
          const simdi = editor.metin(), son = simdi === giden ? r.metin : birlestir(simdi, giden, r.metin);
          if (son === null) { kirli = true; return cakismaGoster(r); }
          metniGuncelle(editor.view, son);
          if (son !== r.metin) { kirli = true; zamanla(); }
        }
        temelHash = r.hash;
        yay('kaydedildi');
      } catch (e) {
        kirli = true;
        bantGoster(`Kaydedilemedi: ${e.message}`, dugme('Yeniden dene', () => { bantGoster(null); kaydet().catch(() => {}); }));
        throw e;
      }
    })();
    try { await calisan; } finally { calisan = null; }
  }

  function cakismaGoster(r) {
    cakisma = r; kirli = true;
    bantGoster('Bu not sen yazarken dışarıdan değişti, aynı satırlara dokunulmuş.',
      dugme('Benim yazdığım kalsın', guvenli(async () => { temelHash = cakisma.hash; cakisma = null; bantGoster(null); await kaydet(); })),
      dugme('Dışarıdaki kalsın', guvenli(async () => {
        // Önce seninki yazılır ki geçmişte kalsın, sonra dışarıdaki geri konur.
        const dis = cakisma, benim = await cagir('yaz', yol, editor.metin(), dis.hash);
        const son = await cagir('yaz', yol, dis.metin, benim.hash);
        cakisma = null; kirli = false; temelHash = son.hash; bantGoster(null); metniGuncelle(editor.view, son.metin);
        bildir('Dışarıdaki hali kaldı. Seninki Geçmiş ekranında duruyor.');
      })));
  }

  async function disaridanDegisti() {
    if (kirli || calisan) return kaydet().catch(() => {});
    const r = await cagir('oku', yol);
    if (bitti || r.hash === temelHash) return;
    if (kirli) return kaydet().catch(() => {});
    temelHash = r.hash;
    metniGuncelle(editor.view, r.metin);
  }

  // ---- ad değiştirme ----

  const adYaz = guvenli(async () => {
    const yeniAd = guvenliAd(adAlani.value, ''), eski = yol;
    if (!yeniAd || yeniAd === adBul(yol)) { adAlani.value = adBul(yol); return; }
    await kaydet();
    const yeni = `${klasoru(yol)}\\${yeniAd}${uzanti(yol)}`;
    let r;
    try { r = await cagir('tasi', yol, yeni); } catch (e) { adAlani.value = adBul(yol); throw e; }
    yay('yolDegisti', { eski, yeni: r.yol });
    if (r.sayi) bildir(`${r.sayi} bağlantı yeni ada göre düzeltildi.`);
  });
  if (!sade) {
    adAlani.addEventListener('blur', adYaz);
    adAlani.addEventListener('input', () => { if (adAlani.value.includes('\n')) adAlani.value = adAlani.value.replace(/\n/g, ' '); });
    adAlani.addEventListener('keydown', (e) => { if (e.key === 'Enter' || (e.key === 'ArrowDown' && adAlani.selectionStart === adAlani.value.length)) { e.preventDefault(); editor?.view.focus(); } if (e.key === 'Escape') { adAlani.value = adBul(yol); adAlani.blur(); } });
  }

  // ---- dosya ekleme ----

  const dosyaEkle = guvenli(async (view, dosyalar, kn) => {
    for (const d of dosyalar) {
      const y = typeof d === 'string' ? d : window.kasa.dosyaYolu(d);
      if (!y) {
        const { gun, saat } = yerelTarih(), uz = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[d.type];
        if (!uz) { bildir('Yapıştırılan bu içerik nota eklenemiyor.'); continue; }
        const k = await cagir('ekKoy', `Yapıştırılan ${gun} ${saat.replace(':', '.')}.${uz}`, new Uint8Array(await d.arrayBuffer()));
        cozucu.koy(k);
        satiraEkle(view, kn, `![[${cozucu.kisaAd(k.yol, yol)}]]`);
        continue;
      }
      const tur = dosyaTuru(y);
      if (!tur) bildir(/\.blend$/i.test(y) ? 'Blender dosyası doğrudan gösterilemiyor. Blender\'dan .glb olarak dışa aktar.' : `Bu tür dosya gösterilemiyor: ${uzanti(y) || y}`, { tur: 'hatali' });
      else if (tur === 'not') view.dispatch({ changes: { from: kn, insert: `[[${cozucu.kisaAd(y, yol)}]]` } });
      else satiraEkle(view, kn, `![[${cozucu.kisaAd(y, yol)}]]`);
    }
    view.focus();
  });

  // ---- yan panel ----

  const cizgeKap = h('div.kucuk-cizge'), yanIc = h('div'); let cizge = null;
  const yalniz = h('div.yalniz', { hidden: true }, astronot('okuyan'), h('p.soluk', 'Bu yıldız henüz yalnız. Başka bir notun adı geçince kendiliğinden bağlanır.'));
  yan.append(cizgeKap, yalniz, yanIc);
  function cizgeTazele() {
    const v = cizgeVerisi({ merkez: yol, hafizali: cozucu.al(yol)?.kokTur === 'hafiza' });
    cizgeKap.hidden = !v.cizgiler.length; yalniz.hidden = !!v.cizgiler.length;
    if (!v.cizgiler.length) return;
    cizge ??= new Cizge(cizgeKap, { kucuk: true, sec: (d) => { if (!ayniYol(d.yol, yol)) dugumeGit(d); }, renk: turRengi });
    const imza = JSON.stringify(v); if (cizge.imza === imza) return; cizge.imza = imza;
    cizge.veri(v.dugumler, v.cizgiler, anahtar(yol)); cizge.kullan(kullanilan);
  }
  /** Bölümlerin başındaki renkli noktalar: hangi satırı kimin yazdığı geçmişten hesaplanır. */
  const yazarTazele = geciktir(guvenli(async () => {
    if (!editor || bitti || kirli) return;
    const r = await cagir('yazarlar', yol);
    if (!bitti && !kirli && r && r.hash === temelHash) editor.yazarlar(r.yazar);
  }), 350);

  function basliklariCiz() {
    const l = basliklariBul(editor.metin());
    return l.length > 2 && h('section', h('h2', 'Bu notta'), h('ul.icindekiler', l.map((b) => h('li', h('button', { type: 'button', style: { paddingLeft: (b.seviye - 1) * 12 + 8 + 'px' }, onclick: () => editor.git(b.konum) }, b.metin)))));
  }
  /** Programın kendi bulduğu bağlar; elle bağlanmış olanlar burada tekrar edilmez. */
  function ilgililer() {
    const bagli = (x, y) => cozucu.al(x)?.baglantilar?.some((b) => ayniYol(cozucu.coz(b.hedef, x)?.yol, y));
    return durum.oto.filter((o) => ayniYol(o.a, yol) || ayniYol(o.b, yol)).map((o) => ({ ...o, diger: ayniYol(o.a, yol) ? o.b : o.a, burada: ayniYol(o.a, yol) })).filter((o) => cozucu.al(o.diger) && !bagli(yol, o.diger) && !bagli(o.diger, yol));
  }
  const ilgiliSatiri = (o) => h('li.ilgili', h('button', { type: 'button', onclick: () => yay('git', { g: 'not', yol: o.diger }) }, h('strong', adBul(o.diger).replace(/^\d{4}-\d\d-\d\d /, '')), h('span.soluk', o.tur === 'konu' ? `Ortak konu: ${o.neden.join(', ')}` : o.burada ? 'Adı bu notta geçiyor' : 'Bu notun adı orada geçiyor')),
    dugme('', guvenli(async () => { await cagir('baglama', o.a, o.b); otoTazele(0); bildir('Bu ikisi artık bağlanmayacak.', { eylem: 'Geri al', is: guvenli(async () => { await cagir('baglama', o.a, o.b, true); otoTazele(0); }) }); }), { ikon: 'carpi', sinif: 'simgeli', baslik: 'Bu bağ yanlış, kaldır' }));

  const yanTazele = geciktir(guvenli(async () => {
    if (sade || !editor || bitti || !durum.ayar.yanPanel) return;
    const [geri, gecmis] = await Promise.all([cagir('geriBaglantilar', yol), cagir('gecmisListe', { yol, sinir: 3 })]);
    if (bitti) return;
    const tekil = [...Map.groupBy(geri, (g) => g.yol).values()].map((l) => l[0]);
    cizgeTazele();
    yanIc.replaceChildren(...[
      tekil.length > 0 && h('section', h('h2', 'Geri bağlantılar'), h('ul', tekil.map((g) => h('li', h('button.geri-bag', { type: 'button', title: g.parca.replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1'), onclick: () => yay('git', { g: 'not', yol: g.yol, konum: g.konum }) }, simge('donus'), h('strong', adBul(g.yol))))))),
      ilgililer().length > 0 && h('section', h('h2', 'İlgili notlar'), h('ul', ilgililer().slice(0, 8).map(ilgiliSatiri))),
      basliklariCiz(),
      h('section', h('h2', 'Son değişiklikler'), h('ul', gecmis.map((k) => h('li', h('button.gecmis-kisa', { type: 'button', class: k.kim, onclick: () => yay('git', { g: 'gecmis', yol, id: k.id }) }, h('span', k.kim === 'sen' ? 'Sen' : k.kim === 'dis' ? 'Dışarıdan' : 'İlk hali'), h('span.soluk', zaman(k.t2 ?? k.t))))))),
    ].filter(Boolean));
  }), 200);
  const yanGoster = () => { govde.classList.toggle('yansiz', !!sade || !durum.ayar.yanPanel); if (durum.ayar.yanPanel) yanTazele(); };

  // ---- açılış ----

  (async () => {
    try {
      const r = await cagir('oku', yol);
      if (bitti) return;
      temelHash = r.hash; saltOkunur = r.saltOkunur;
      if (saltOkunur) bantGoster(saltOkunur);
      editor = editorKur(alan, {
        metin: r.metin, saltOkunur: !!saltOkunur, kaynak: () => yol, dosyaEkle, bulKabi,
        degisti: () => { kirli = true; zamanla(); },
        baglantiAc: (hedef, bsl) => { if (!hedef) return basligaGit(bsl); baglantiAc(hedef, bsl, yol); },
        urlAc: (u) => cagir('disAc', /^[a-z]+:/i.test(u) ? u : `https://${u}`),
        etiketAc: (e) => yay('ara', `#${e}`),
        adlar: () => (cozucu.al(yol)?.kokTur === 'hafiza' ? null : adlarDizini()), yolAc: (y) => yay('git', { g: 'not', yol: y }),
      });
      yanGoster(); yazarTazele();
      if (baslik) basligaGit(baslik);
      else if (konum !== undefined) editor.git(konum);
      else if (odakAd) { adAlani.focus(); adAlani.select(); }
      kap.dataset.hazir = '1';
    } catch (e) { alan.replaceChildren(h('p.bekle', `Not açılamadı: ${e.message}`)); }
  })();
  const basligaGit = (b) => { const x = basliklariBul(editor.metin()).find((l) => sadelestir(l.metin) === sadelestir(b)); if (x) editor.git(x.konum); };

  const tazeleBicim = geciktir(() => editor?.yenile(), 120);
  birak.push(dinle('degisti', (d) => {
    if (!editor || bitti) return;
    const ben = d.degisen.find((k) => ayniYol(k.yol, yol));
    if (ben && ben.hash !== temelHash) disaridanDegisti().catch(hataBildir);
    if (d.silinen.some((y) => ayniYol(y, yol))) setTimeout(() => {
      if (bitti || cozucu.al(yol)) return;
      temelHash = null;
      bantGoster('Bu notun dosyası silindi. Yazdıkların hâlâ burada.', dugme('Geri getir', guvenli(async () => { kirli = true; bantGoster(null); await kaydet(); })));
    }, 500);
    if (d.silinen.length || d.degisen.some((k) => !ayniYol(k.yol, yol))) tazeleBicim(); // bağlantıların var/yok görünümü
    yanTazele();
  }));
  birak.push(dinle('gecmis', (k) => { if (ayniYol(k.yol, yol)) { yanTazele(); yazarTazele(); } }));
  birak.push(dinle('yanPanel', () => yanGoster()));
  birak.push(dinle('canli', (o) => cizge?.kullan(kullanilan, o)));
  birak.push(dinle('oto', () => { yanTazele(); tazeleBicim(); }));
  birak.push(dinle('diskte', () => yanTazele()));
  birak.push(dinle('yolDegisti', ({ eski, yeni }) => {
    const a = anahtar(eski), y = anahtar(yol);
    if (y !== a && !y.startsWith(a + '/')) return;
    yol = yeni + yol.slice(eski.length); govde.querySelector('.not-sayfa').dataset.yol = yol;
    if (!sade) adAlani.value = adBul(yol);
    yanTazele();
  }));

  return {
    kaydet,
    async yokEt() {
      if (!sade && document.activeElement === adAlani) await adYaz();
      try { await kaydet(); } finally {
        bitti = true; zamanla.iptal(); yanTazele.iptal(); tazeleBicim.iptal(); yazarTazele.iptal(); cizge?.yokEt(); birak.forEach((f) => f()); editor?.yokEt();
      }
    },
    cakismaVar: () => !!cakisma,
    bul: (degistir) => editor?.bul(degistir),
    get editor() { return editor; },
  };
}
