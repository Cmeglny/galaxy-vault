// Testlerin ve tanıtım görüntülerinin kullandığı 3D modeli üretir: node test/ornekUret.mjs
import fs from 'node:fs';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// GLTFExporter tarayıcı için yazılmış; Node'da yalnızca bu parça eksik.
globalThis.FileReader = class {
  readAsArrayBuffer(b) { b.arrayBuffer().then((s) => { this.result = s; this.onloadend?.(); }); }
  readAsDataURL(b) { b.arrayBuffer().then((s) => { this.result = `data:${b.type};base64,${Buffer.from(s).toString('base64')}`; this.onloadend?.(); }); }
};

const mal = (ad, renk, r, m = 0, ek = {}) => Object.assign(new T.MeshStandardMaterial({ color: renk, roughness: r, metalness: m, ...ek }), { name: ad });
const krem = mal('Boya krem', 0xf4e9d8, 0.42), kirmizi = mal('Boya mercan', 0xe8452f, 0.38), celik = mal('Çelik', 0xaeb6c2, 0.28, 0.95), koyu = mal('Yanık metal', 0x3a3d47, 0.5, 0.85);
const cam = mal('Cam', 0x1d5fd6, 0.06, 0.1, { emissive: 0x0b2f86, emissiveIntensity: 0.55 }), alev = mal('Alev', 0xff9a2e, 0.6, 0, { emissive: 0xff7a1a, emissiveIntensity: 1.4 });
const roket = new T.Group(); roket.name = 'Roket';
const ekle = (ad, geo, m, yer = [0, 0, 0], don = [0, 0, 0]) => { const x = new T.Mesh(geo, m); x.name = ad; x.position.set(...yer); x.rotation.set(...don); roket.add(x); return x; };

// Gövde tek bir eğriden döndürülür: altta dar, ortada geniş, burunda sivri.
const yaricap = (y) => 0.98 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.17 + 0.83 * y)), 0.62) * (y > 0.98 ? 0.6 : 1);
const dilim = (a, b, n) => new T.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => { const y = a + (b - a) * (i / n); return new T.Vector2(Math.max(0.001, y >= 1 ? 0.001 : yaricap(y)), y * 4 - 1.6); }), 96);
ekle('Gövde', dilim(0, 0.7, 60), krem);
ekle('Burun', dilim(0.7, 1, 48), kirmizi);
for (const [ad, y] of [['Alt kuşak', 0.1], ['Üst kuşak', 0.7]]) ekle(ad, new T.TorusGeometry(yaricap(y) + 0.005, 0.045, 20, 96), celik, [0, y * 4 - 1.6, 0], [Math.PI / 2, 0, 0]);
for (const [ad, y] of [['Pencere', 0.52], ['Lomboz', 0.3]]) {
  const r = yaricap(y), b = ad === 'Pencere' ? 0.36 : 0.23;
  ekle(`${ad} çerçevesi`, new T.TorusGeometry(b, 0.07, 24, 64), celik, [0, y * 4 - 1.6, r - 0.03]);
  const c = ekle(ad, new T.SphereGeometry(b, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), cam, [0, y * 4 - 1.6, r - 0.05], [Math.PI / 2, 0, 0]); c.scale.y = 0.38;
}
const bicim = new T.Shape(); bicim.moveTo(0, 0.95); bicim.bezierCurveTo(0.55, 0.75, 0.95, 0.2, 0.98, -0.75); bicim.bezierCurveTo(0.75, -0.42, 0.4, -0.3, 0, -0.28); bicim.closePath();
const kanat = new T.ExtrudeGeometry(bicim, { depth: 0.09, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 6, curveSegments: 32 }); kanat.translate(0.72, 0, -0.045);
for (let i = 0; i < 3; i++) ekle(['Arka kanat', 'Sol kanat', 'Sağ kanat'][i], kanat, kirmizi, [0, -1.35, 0], [0, Math.PI / 2 + i * Math.PI * 2 / 3, 0]);
ekle('Motor', new T.LatheGeometry([[0.36, 0.1], [0.42, 0], [0.46, -0.12], [0.58, -0.38], [0.64, -0.5], [0.56, -0.5], [0.4, -0.16], [0.001, -0.1]].map(([x, y]) => new T.Vector2(x, y)), 72), koyu, [0, -1.58, 0]);
ekle('Alev', new T.LatheGeometry(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return new T.Vector2(Math.max(0.001, 0.44 * Math.pow(1 - t, 0.75) * (1 + 0.35 * Math.sin(t * 3.1))), -t * 1.25); }), 48), alev, [0, -1.95, 0]);
roket.rotation.z = -0.3;

const sahne = new T.Scene(); sahne.add(roket);
const veri = await new Promise((tamam, hata) => new GLTFExporter().parse(sahne, tamam, hata, { binary: true }));
fs.mkdirSync('test/ornek', { recursive: true });
fs.writeFileSync('test/ornek/roket.glb', Buffer.from(veri)); console.log('roket.glb', Math.round(veri.byteLength / 1024), 'KB');
