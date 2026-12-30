// Claude'un o an kullandığı notları gösterir: altta bir şerit, ağaçta ve gezintide ışık, açık notta tarama, haritada sonda.
import { ayniYol, cozucu, dinle, durum, turu, yay } from './durum.js';
import { astronot, hareketsiz } from './hareket.js';
import { h } from './yardim.js';
import { adBul, anahtar } from '../ortak/metin.js';

const SURE = 7000;
/** anahtar(yol) -> { yol, is, son, proje } */
export const kullanilan = new Map();
export const suAn = (yol) => kullanilan.get(anahtar(yol ?? ''))?.is;

const ekrani = (k) => (!k ? null : k.kokTur === 'hafiza' ? 'hafiza' : turu(k) === 'karar' ? 'kararlar' : turu(k) === 'isaret' ? 'isaretler' : null);
const goster = (yol) => adBul(yol).replace(/^\d{4}-\d\d-\d\d /, '');

export function canliKur({ kap, agac, gezinti, dost }) {
  const yazi = h('span.canli-yazi'), notlar = h('span.canli-notlar'), serit = h('div.canli-serit', { role: 'status', hidden: true }, h('span.canli-yuz', astronot('okuyan')), yazi, notlar);
  kap.append(serit);
  let z;
  function boya() {
    const l = [...kullanilan.values()].sort((a, b) => b.son - a.son), siniflar = ['kullaniliyor', 'okuyor', 'yaziyor', 'ariyor'];
    const isaretle = (o, is) => { o.classList.remove(...siniflar); if (is) o.classList.add('kullaniliyor', is); };
    for (const o of agac.querySelectorAll('.dal')) {
      const y = anahtar(o.dataset.yol);
      // Kapalı klasörün içindeki not kullanılıyorsa klasörün kendisi ışıldar.
      const k = l.find((x) => anahtar(x.yol) === y || (o.classList.contains('klasor') && o.getAttribute('aria-expanded') === 'false' && anahtar(x.yol).startsWith(y + '/')));
      isaretle(o, k?.is);
    }
    for (const o of gezinti.querySelectorAll('button')) isaretle(o, l.find((x) => ekrani(cozucu.al(x.yol)) === o.dataset.g)?.is);
    for (const o of document.querySelectorAll('.hafiza-not')) isaretle(o, l.find((x) => ayniYol(x.yol, o.dataset.yol))?.is);
    const sayfa = document.querySelector('.not-sayfa'); if (sayfa) isaretle(sayfa, suAn(sayfa.dataset.yol));
    dost.classList.toggle('calisiyor', l.length > 0);
    if (!l.length) { if (!serit.hidden && !serit.dataset.gidiyor) { serit.dataset.gidiyor = '1'; const bitir = () => { serit.hidden = true; delete serit.dataset.gidiyor; }; if (hareketsiz()) bitir(); else serit.animate([{ opacity: 1, transform: 'translate(-50%,0)' }, { opacity: 0, transform: 'translate(-50%,40px) scale(.9)' }], { duration: 320, easing: 'ease-in' }).onfinish = () => { if (kullanilan.size) delete serit.dataset.gidiyor; else bitir(); }; } return; }
    const ilk = l[0], FIIL = { okuyor: 'okuyor', yaziyor: 'yazıyor', ariyor: 'notlarda arıyor' };
    serit.hidden = false; serit.className = `canli-serit ${ilk.is}`;
    yazi.replaceChildren(h('strong', 'Claude '), FIIL[ilk.is], ilk.proje && h('span.soluk', ` · ${ilk.proje}`));
    notlar.replaceChildren(...l.filter((x) => x.is !== 'ariyor').slice(0, 3).map((x) => h('button', { type: 'button', class: x.is, onclick: () => yay('git', { g: 'not', yol: x.yol }) }, goster(x.yol))), l.length > 4 ? h('span.soluk', `+${l.length - 3}`) : '');
  }
  function supur() {
    clearTimeout(z); const t = Date.now(); let degisti = false, enYakin = Infinity;
    for (const [k, v] of kullanilan) if (t - v.son > SURE) { kullanilan.delete(k); degisti = true; } else enYakin = Math.min(enYakin, v.son + SURE - t);
    if (degisti) { boya(); yay('canli'); }
    if (kullanilan.size) z = setTimeout(supur, enYakin + 30);
  }
  window.kasa.dinle('canli', (o) => {
    if (!durum.ayar.canli) return;
    const a = anahtar(o.yol), eski = kullanilan.get(a);
    kullanilan.set(a, { yol: o.yol, is: eski?.is === 'yaziyor' && o.is === 'okuyor' && Date.now() - eski.son < 2500 ? 'yaziyor' : o.is, son: Date.now(), proje: o.proje || eski?.proje || '' });
    boya(); yay('canli', o); supur();
  });
  dinle('agacCizildi', boya); dinle('ekranAcildi', boya); dinle('ayar', () => { if (!durum.ayar.canli && kullanilan.size) { kullanilan.clear(); boya(); yay('canli'); } });
}
