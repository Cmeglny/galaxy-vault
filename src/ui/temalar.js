// Dokuz tema. İlk üçü aynı galaksinin renkleri; diğer altısının kendi gökyüzü, gezegenleri, sarmalı, havası ve yol arkadaşı vardır.
// sag: sağ paneldeki yazı okunsun diye gökyüzü orada ne kadar koyulaşır. Renkleri gorunum.css içindeki [data-galaksi] kurallarında, çizimleri cizim/temalar/<ad> klasöründedir.
const ILK = { renk: ['#fff', '#ffd166', '#ff7ec8', '#6fe6ff', '#ffb36b'], parlak: 0.16, yildiz: 1 };

export const TEMALAR = {
  andromeda: { ...ILK, ad: 'Andromeda', soz: 'Mor bulutsu, mercan ışık' },
  okyanus: { ...ILK, ad: 'Okyanus', soz: 'Lacivert ve deniz yeşili' },
  alev: { ...ILK, ad: 'Alev', soz: 'Şarap kırmızısı, turuncu' },
  kutup: { ad: 'Kutup Işığı', soz: 'Yeşil perdeler, süzülen kar', dunya: true, sag: 0.42, hava: 'kar', perde: 'kutup', parlak: 0.34, yildiz: 0.85, renk: ['#fff', '#8dffc4', '#b9a2ff', '#cfeaff', '#ffd9a0'],
    hale: { isaretler: '#ffb38a', kararlar: '#7dffb8', hafiza: '#d9b3ff', gecmis: '#ffe7b8', harita: '#8fc7ff', ayarlar: '#6ff5e6' }, halka: ['#8fb7d6', '#f2fbff'] },
  ufuk: { ad: 'Olay Ufku', soz: 'Kara delik, altın kıvılcım', dunya: true, sag: 0.5, hava: 'kivilcim', perde: 'ufuk', parlak: 0.42, yildiz: 0.55, renk: ['#fff', '#ffcf6b', '#ff9a3d', '#fff1cf', '#c98a35'],
    hale: { isaretler: '#ff7a3d', kararlar: '#8fd8b0', hafiza: '#f3e6cf', gecmis: '#ffc75e', harita: '#8aa8ff', ayarlar: '#ffe9c4' }, halka: ['#8a5a1f', '#ffe2a0'] },
  mercan: { ad: 'Mercan Derinliği', soz: 'Sedef, mercan, denizanaları', dunya: true, sag: 0.55, hava: 'kabarcik', perde: 'mercan', canli: 'denizanasi', parlak: 0.32, yildiz: 0.45, renk: ['#fff', '#ff9fb2', '#7ff0e0', '#ffd0b0', '#9fd8ff'],
    hale: { isaretler: '#ff9c7a', kararlar: '#7df5c0', hafiza: '#ffd9ec', gecmis: '#ffe0a3', harita: '#7fe6ff', ayarlar: '#63d8ff' }, halka: ['#d99a86', '#fff0e2'] },
  kiraz: { ad: 'Kiraz Çiçeği', soz: 'Porselen gezegenler, yapraklar', dunya: true, sag: 0.58, hava: 'yaprak', parlak: 0.6, yildiz: 0.6, renk: ['#fff', '#ffb7cf', '#ffe0a8', '#ff8fb0', '#f7d6e6'],
    hale: { isaretler: '#ff9a86', kararlar: '#bff0d0', hafiza: '#ffc7dc', gecmis: '#ffe2b0', harita: '#b3ccff', ayarlar: '#ffd98a' }, halka: ['#d8909c', '#fff3e6'] },
  neon: { ad: 'Neon Ufuk', soz: 'Lazer ızgara, krom gezegenler', dunya: true, sag: 0.45, hava: 'cizgi', perde: 'neon', parlak: 0.7, yildiz: 0.8, renk: ['#fff', '#ff5fd2', '#4fe9ff', '#9d6bff', '#ffb45e'],
    hale: { isaretler: '#ff8a5e', kararlar: '#b8ff5e', hafiza: '#ff6fe0', gecmis: '#ffd84f', harita: '#4fdcff', ayarlar: '#ff4f6d' }, halka: ['#ff4fc8', '#7ff3ff'] },
  zumrut: { ad: 'Zümrüt Orman', soz: 'Yosun, sarmaşık, ateşböceği', dunya: true, sag: 0.45, hava: 'atesbocegi', perde: 'zumrut', parlak: 0.14, yildiz: 0.5, renk: ['#fff', '#e3dc6a', '#8fe08a', '#fff2b0', '#c79bff'],
    hale: { isaretler: '#ff9a5e', kararlar: '#86f29a', hafiza: '#d3a6ff', gecmis: '#ffdf8a', harita: '#86e0d6', ayarlar: '#ffb84f' }, halka: ['#8a6a3a', '#f0e2a8'] },
};

export const temaAdi = (t) => (TEMALAR[t] ? t : 'andromeda');
/** Temanın bir çiziminin cizim/ altındaki adı. ne: nebula, galaksi, amblem, yoldas, gezegen-<ad> */
export function cizimi(t, ne) {
  if (TEMALAR[t].dunya) return `temalar/${t}/${ne}`;
  return { nebula: `nebula-${t}`, amblem: 'galaksi-kucuk', yoldas: 'astronot-yuzen' }[ne] ?? ne;
}
export const simdiki = () => temaAdi(document.documentElement.dataset.galaksi);
