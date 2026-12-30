import { cagir, dinle, durumu, kararlar, yay } from './durum.js';
import { bildir, dugme, geciktir, guvenli, h, menu, simge, sor } from './yardim.js';
import { sadelestir } from '../ortak/metin.js';
import { astronot, ogedePatlat, yut } from './hareket.js';

const AY = new Intl.DateTimeFormat('tr', { month: 'long', year: 'numeric' });
const GUN = new Intl.DateTimeFormat('tr', { day: 'numeric', month: 'short' });
const DURUM = { kabul: 'Kabul', ret: 'Ret', gecersiz: 'Geçersiz' };
const tarihi = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d.veri.tarih ?? '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(d.degisti); };

export function kararlarGorunumu(kap) {
  let yerine = null, suzgec = 'hepsi', aranan = '';
  const karar = h('textarea', { rows: 2, placeholder: 'Fikri yaz, sonra kabul et ya da reddet. Örnek: Her sabah liste yapayım', 'aria-label': 'Fikir', required: true });
  const neden = h('input', { placeholder: 'Neden? Örnek: güne dağınık başlıyorum', 'aria-label': 'Neden' });
  const konu = h('input.konu', { placeholder: 'Konu', 'aria-label': 'Konu', list: 'konular' }), konular = h('datalist', { id: 'konular' });
  konu.setAttribute('list', 'konular');
  const eski = h('div.yerine', { hidden: true });
  const ekle = guvenli(async (durum) => {
    if (!karar.value.trim()) { karar.focus(); return; }
    if (durum === 'ret') yut(karar, karar.value); else ogedePatlat(form.querySelector('.ana'), 22, 90);
    await cagir('kararEkle', { karar: karar.value, neden: neden.value, konu: konu.value, durum, yerine: yerine?.yol });
    karar.value = ''; neden.value = ''; yerineSec(null);
    bildir(durum === 'ret' ? 'Ret yazıldı, tekrar önerilmeyecek.' : 'Karar yazıldı.');
  });
  const yerineSec = (d) => {
    yerine = d; eski.hidden = !d;
    eski.replaceChildren(...(d ? [h('span', `Bunun yerine geçecek: "${d.giris.split(' Neden:')[0]}"`), dugme('Vazgeç', () => yerineSec(null), { sinif: 'kucuk sessiz' })] : []));
    if (d) { konu.value = d.veri.konu ?? ''; karar.focus(); kap.querySelector('.kaydir').scrollTop = 0; }
  };
  const form = h('form.karar-yaz', { onsubmit: (e) => { e.preventDefault(); ekle('kabul'); } }, eski, karar, h('div.yan-yana', neden, konu, konular),
    h('div.kutu-alt', dugme('Reddet', () => ekle('ret'), { ikon: 'carpi' }), h('button.dugme.ana', { type: 'submit' }, simge('tamam'), 'Kabul et')));
  karar.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); neden.focus(); } });

  const liste = h('div.karar-liste');
  const suz = h('div.sekmeler', { role: 'group', 'aria-label': 'Süz' }, [['hepsi', 'Hepsi'], ['kabul', 'Kabul'], ['ret', 'Ret'], ['gecersiz', 'Geçersiz']].map(([a, ad]) => h('button', { type: 'button', dataset: { a }, onclick: () => { suzgec = a; ciz(); } }, ad)));
  const ara = h('input', { type: 'search', placeholder: 'Kararlarda ara', 'aria-label': 'Kararlarda ara', oninput: geciktir((e) => { aranan = sadelestir(e.target.value); ciz(); }, 120) });
  kap.append(h('header.gorunum-bas', h('h1', 'Kararlar')), h('div.kaydir', h('div.gorunum-ic', form, h('div.suz', suz, ara), liste)));

  const satir = (d) => {
    const s = DURUM[durumu(d)] ? durumu(d) : 'kabul', [ne, ...sebep] = d.giris.replace(/ ?Önceki karar:.*$/, '').split(/ ?Neden: ?/);
    const secenek = (e) => { const r = e.currentTarget.getBoundingClientRect(); menu(r.right - 190, r.bottom + 4, [
      { ad: 'Fikrimi değiştirdim', ikon: 'geriAl', is: () => yerineSec(d) },
      s !== 'gecersiz' && { ad: s === 'ret' ? 'Kabul yap' : 'Ret yap', ikon: 'karar', is: () => cagir('kararDurum', d.yol, s === 'ret' ? 'kabul' : 'ret') },
      { ad: s === 'gecersiz' ? 'Yeniden geçerli yap' : 'Geçersiz yap', ikon: 'carpi', is: () => cagir('kararDurum', d.yol, s === 'gecersiz' ? 'kabul' : 'geçersiz') },
      { ad: 'Notu aç', ikon: 'not', is: () => yay('git', { g: 'not', yol: d.yol }) },
      { ad: 'Sil', ikon: 'cop', tehlikeli: true, is: async () => { if (await sor({ baslik: 'Karar silinsin mi?', metin: 'Silmek yerine "geçersiz" yaparsan Claude eskiden ne düşündüğünü de bilir.', tamam: 'Sil', tehlikeli: true })) { await yut(kart); await cagir('sil', d.yol); } } },
    ]); };
    const kart = h('article.karar', { class: s }, h('time', GUN.format(tarihi(d))), h('span.karar-durum', DURUM[s]), h('div', h('p.karar-ne', ne), sebep.length > 0 && h('p.soluk', sebep.join(' '))), d.veri.konu ? h('button.konu-ad', { type: 'button', onclick: () => { ara.value = d.veri.konu; aranan = sadelestir(String(d.veri.konu)); ciz(); } }, String(d.veri.konu)) : h('span'), dugme('', secenek, { ikon: 'uc', sinif: 'simgeli', baslik: 'Seçenekler' }));
    return kart;
  };

  function ciz() {
    const hepsi = kararlar(), l = hepsi.filter((d) => (suzgec === 'hepsi' || (DURUM[durumu(d)] ? durumu(d) : 'kabul') === suzgec) && (!aranan || sadelestir(`${d.giris} ${d.veri.konu ?? ''}`).includes(aranan)));
    for (const b of suz.children) b.setAttribute('aria-pressed', b.dataset.a === suzgec);
    konular.replaceChildren(...[...new Set(hepsi.map((d) => d.veri.konu).filter(Boolean).map(String))].map((k) => h('option', { value: k })));
    if (!l.length) return liste.replaceChildren(...(hepsi.length ? [] : [astronot('okuyan', 'orta')]), h('p.bos-satir', hepsi.length ? 'Bu süzgece uyan karar yok.' : 'Henüz karar yok. İlkini yukarıya yaz; sebebini de eklersen Claude aynı fikri tekrar önermez.'));
    const aylar = Map.groupBy(l, (d) => AY.format(tarihi(d)));
    liste.replaceChildren(...[...aylar].map(([ay, x]) => h('section', h('h2.bolum', ay), x.map(satir))));
  }
  ciz();
  return { yokEt: dinle('degisti', ciz) };
}
