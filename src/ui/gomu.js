// Notun içinde açılan dosyalar: ![[resim.png]], ![[kapı.glb]], ![[ses.mp3]], ![[Başka not]]
import { cagir, cozucu, dosyaninIsaretleri, evre, medyaUrl, yay } from './durum.js';
import { dugme, h, simge } from './yardim.js';
import { markdownCiz } from './editor.js';
import { onBilgiAyir } from '../ortak/metin.js';

let canli = null; // aynı anda tek bir model döndürülebilir

export function gomuOlustur(hedef, { kaynak, ek, olctur, duzenle }) {
  const k = cozucu.coz(hedef, kaynak), temizlik = [];
  const git = () => yay('git', { g: k.tur === 'not' ? 'not' : 'dosya', yol: k.yol });
  const dom = h('div.gomu', { class: k?.tur ?? 'yok' });
  const sonuc = { dom, yokEt: () => temizlik.forEach((f) => f()) };
  const kalem = duzenle && dugme('', duzenle, { ikon: 'kalem', sinif: 'simgeli', baslik: 'Bu satırı düzenle' });
  if (!k) {
    dom.append(h('div.gomu-yok', simge('uyari'), h('span', `"${hedef}" bulunamadı.`), kalem));
    return sonuc;
  }
  const sahne = h('div.gomu-sahne');
  const acik = k.tur === 'not' ? 0 : dosyaninIsaretleri(k.yol).filter((i) => !['bitti', 'ders'].includes(evre(i))).length;
  const alt = h('div.gomu-alt', simge(k.tur), h('button.gomu-ad', { type: 'button', onclick: git, title: k.yol }, k.ad), acik > 0 && h('span.sayi-isaret', `${acik} açık işaret`),
    h('span.bosluk'), kalem, k.tur !== 'not' && dugme('İşaretle', git, { ikon: 'isaret', sinif: 'kucuk' }));
  dom.append(sahne, alt);
  const bozuk = (m) => { sahne.replaceChildren(h('div.gomu-yok', simge('uyari'), m)); olctur?.(); };

  if (k.tur === 'resim') {
    const en = /^\d+$/.test(ek) ? { width: ek + 'px' } : {};
    sahne.append(h('img', { src: medyaUrl(k.yol, k.degisti), alt: k.ad, style: en, onclick: git, onload: () => olctur?.(), onerror: () => bozuk('Resim açılamadı.') }));
  } else if (k.tur === 'ses') {
    sahne.append(h('audio', { controls: true, preload: 'metadata', src: medyaUrl(k.yol, k.degisti), onerror: () => bozuk('Ses açılamadı.') }));
  } else if (k.tur === 'video') {
    const v = h('video', { controls: true, preload: 'metadata', src: medyaUrl(k.yol, k.degisti), onloadedmetadata: () => olctur?.(), onerror: () => bozuk('Bu video biçimi burada oynatılamıyor.') });
    sahne.append(v);
    temizlik.push(() => { v.pause(); v.removeAttribute('src'); v.load(); });
  } else if (k.tur === 'model') {
    sahne.append(h('div.gomu-bekle', 'Model hazırlanıyor…'));
    let bitti = false, gorunum = null;
    const kapat = () => { gorunum?.yokEt(); gorunum = null; };
    temizlik.push(() => { bitti = true; kapat(); if (canli === durdurucu) canli = null; });
    const resimGoster = async () => {
      try {
        const [{ kucukResim }, bilgi] = await Promise.all([import('./uc.js'), k.degisti ? k : cagir('medyaBilgi', k.yol)]);
        if (!bilgi) return bozuk('Dosya yerinde değil.');
        const src = await kucukResim(k.yol, bilgi.degisti);
        if (bitti || gorunum) return;
        sahne.replaceChildren(h('button.gomu-model', { type: 'button', title: 'Döndürmek için tıkla', onclick: dondur }, h('img', { src, alt: k.ad }), h('span.dondur', simge('don'), 'Döndür')));
      } catch (e) { if (!bitti) bozuk(`Model açılamadı: ${e.message}`); }
    };
    const durdurucu = () => { kapat(); if (!bitti) resimGoster(); };
    const dondur = async () => {
      canli?.(); canli = durdurucu;
      const { UcGorunum } = await import('./uc.js');
      if (bitti) return;
      const kap = h('div.gomu-canli');
      sahne.replaceChildren(kap);
      gorunum = new UcGorunum(kap);
      try { await gorunum.yukle(k.yol, k.degisti); } catch (e) { kapat(); bozuk(`Model açılamadı: ${e.message}`); }
    };
    resimGoster();
  } else {
    cagir('oku', k.yol).then(({ metin }) => {
      const g = h('div.gomu-not');
      g.innerHTML = markdownCiz(onBilgiAyir(metin).govde.slice(0, 6000), k.yol);
      sahne.replaceChildren(g);
      olctur?.();
    }, () => bozuk('Not okunamadı.'));
  }
  return sonuc;
}
