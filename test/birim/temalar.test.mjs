import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cizimi, TEMALAR, temaAdi } from '../../src/ui/temalar.js';

const css = fs.readFileSync('src/ui/gorunum.css', 'utf8'), GEZEGEN = ['isaretler', 'kararlar', 'hafiza', 'gecmis', 'harita', 'ayarlar'];
const oku = (blok) => Object.fromEntries([...blok.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));
const kok = oku(css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {'))));
const isik = (r) => { const [a, b, c] = [1, 3, 5].map((i) => { const x = parseInt(r.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a + 0.7152 * b + 0.0722 * c; };
const karsitlik = (a, b) => { const [x, y] = [isik(a), isik(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('temalar: her birinin yazısı okunur, vurgusu Claude mavisi ve tehlike rengiyle karışmaz', () => {
  for (const t of Object.keys(TEMALAR)) {
    const m = new RegExp(`\\[data-galaksi='${t}'\\] \\{([^}]*)\\}`).exec(css); assert.ok(m || t === 'andromeda', `${t} renkleri yok`);
    const r = { ...kok, ...oku(m?.[1] ?? '') };
    for (const [on, arka, en] of [['yazi', 'zemin', 7], ['yazi', 'kabarik', 7], ['soluk', 'zemin', 4.5], ['soluk', 'kabarik', 4.5], ['altin', 'kabarik', 4.5], ['altin-ust', 'altin', 7], ['dugum', 'cizge-zemin', 7]]) assert.ok(karsitlik(r[on], r[arka]) >= en, `${t}: ${on} / ${arka} = ${karsitlik(r[on], r[arka]).toFixed(1)}`);
    const fark = (a, b) => Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))); assert.ok(fark(r.altin, r.claude) > 40, `${t}: vurgu Claude mavisine benziyor`);
  }
});

test('temalar: bütün çizimler yerinde, tanınmayan ad ilk temaya döner', () => {
  for (const [t, T] of Object.entries(TEMALAR)) {
    for (const ne of ['nebula', 'galaksi', 'amblem', 'yoldas', ...GEZEGEN.map((g) => `gezegen-${g}`), T.canli].filter(Boolean)) assert.ok(fs.existsSync(`src/ui/cizim/${cizimi(t, ne)}.webp`), cizimi(t, ne));
    assert.ok(fs.existsSync(`src/ui/cizim/onizleme/${t}.webp`), `${t} önizlemesi`); if (T.dunya) assert.deepEqual(Object.keys(T.hale), GEZEGEN);
  }
  assert.equal(temaAdi('eski-bir-tema'), 'andromeda'); assert.equal(temaAdi('neon'), 'neon');
});
