// 3D model gösterici. Yalnızca bir şey değişince çizer; dururken ekran kartını yormaz (oyun açıkken önemli).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { medyaUrl } from './durum.js';
import { uzanti } from '../ortak/metin.js';

const kumas = () => new THREE.MeshStandardMaterial({ color: 0xb9beb9, roughness: 0.75 });
const yuvarla = (v) => v.toArray().map((n) => Number(n.toPrecision(6)));

async function modelYukle(yol, surum) {
  const url = medyaUrl(yol, surum), u = uzanti(yol);
  if (u === '.glb' || u === '.gltf') {
    const draco = new DRACOLoader().setDecoderPath('kasa://uygulama/draco/');
    try {
      const g = await new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
      return { sahne: g.scene, klipler: g.animations };
    } finally { draco.dispose(); }
  }
  if (u === '.stl') {
    const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js');
    return { sahne: new THREE.Mesh(await new STLLoader().loadAsync(url), kumas()), klipler: [] };
  }
  if (u === '.fbx') {
    const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
    const s = await new FBXLoader().loadAsync(url);
    return { sahne: s, klipler: s.animations ?? [] };
  }
  const [{ OBJLoader }, { MTLLoader }] = await Promise.all([import('three/examples/jsm/loaders/OBJLoader.js'), import('three/examples/jsm/loaders/MTLLoader.js')]);
  const metin = await (await fetch(url)).text(), yukleyici = new OBJLoader();
  const mtl = /^mtllib\s+(.+?)\s*$/m.exec(metin)?.[1];
  let renkli = false;
  if (mtl) {
    try {
      const m = await new MTLLoader().loadAsync(medyaUrl(yol.replace(/[^\\/]*$/, '') + mtl));
      m.preload(); yukleyici.setMaterials(m); renkli = true;
    } catch { /* renk dosyası yanında değil: düz gri gösterilir */ }
  }
  const s = yukleyici.parse(metin);
  if (!renkli) { const m = kumas(); s.traverse((o) => { if (o.isMesh) o.material = m; }); }
  return { sahne: s, klipler: [] };
}

function birak(kok) {
  kok.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat()) {
      if (!m) continue;
      for (const d of Object.values(m)) if (d?.isTexture) d.dispose();
      m.dispose();
    }
  });
}

export class UcGorunum {
  constructor(kap) {
    this.kap = kap;
    this.cizer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.cizer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.cizer.toneMapping = THREE.NeutralToneMapping;
    this.tuval = this.cizer.domElement;
    this.tuval.className = 'uc-tuval';
    kap.append(this.tuval);
    this.sahne = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(this.cizer), oda = new RoomEnvironment();
    this.ortam = pm.fromScene(oda, 0.04);
    oda.dispose(); pm.dispose();
    this.sahne.environment = this.ortam.texture;
    this.sahne.environmentIntensity = 0.75;
    const isik = new THREE.DirectionalLight(0xffffff, 1);
    isik.position.set(2, 4, 3);
    this.sahne.add(isik);
    this.kamera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
    this.kontrol = new OrbitControls(this.kamera, this.tuval);
    this.kontrol.enableDamping = false;
    this.kontrol.addEventListener('change', () => this.ciz());
    this.cizimde = new Set(); // her çizimden sonra çağrılır (iğnelerin yeri)
    this.boyut = new ResizeObserver(() => this.#boyutla());
    this.boyut.observe(kap);
    let bas = null;
    this.tuval.addEventListener('pointerdown', (e) => { bas = e.button === 0 ? [e.clientX, e.clientY] : null; });
    this.tuval.addEventListener('pointerup', (e) => {
      if (bas && Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) < 5) this.#tikla(e);
      bas = null;
    });
  }

  async yukle(yol, surum) {
    const { sahne, klipler } = await modelYukle(yol, surum);
    if (this.bitti) return birak(sahne);
    this.model = sahne;
    this.sahne.add(sahne);
    sahne.updateMatrixWorld(true);
    this.kutu = new THREE.Box3().setFromObject(sahne, true);
    if (this.kutu.isEmpty()) throw new Error('Bu dosyada gösterilecek bir model yok.');
    this.orta = this.kutu.getCenter(new THREE.Vector3());
    this.olcu = this.kutu.getSize(new THREE.Vector3());
    this.yaricap = Math.max(this.olcu.length() / 2, 1e-6);
    this.kamera.near = this.yaricap / 200;
    this.kamera.far = this.yaricap * 60;
    this.kontrol.minDistance = this.yaricap / 50;
    this.kontrol.maxDistance = this.yaricap * 20;
    this.ucgen = 0; this.parcaSayisi = 0;
    sahne.traverse((o) => { if (o.isMesh) { this.parcaSayisi++; this.ucgen += (o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0) / 3; } });
    this.klipler = klipler;
    this.#boyutla();
    this.basaDon();
  }

  basaDon() {
    const u = this.yaricap / Math.sin(THREE.MathUtils.degToRad(this.kamera.fov / 2)) / Math.min(1, this.kamera.aspect) * 1.05;
    this.kontrol.target.copy(this.orta);
    this.kamera.position.copy(this.orta).add(new THREE.Vector3(0.62, 0.42, 1).normalize().multiplyScalar(u));
    this.kamera.updateProjectionMatrix();
    this.kontrol.update();
    this.ciz();
  }

  #boyutla() {
    const g = this.kap.clientWidth, y = this.kap.clientHeight;
    if (!g || !y) return;
    this.cizer.setSize(g, y, false);
    this.kamera.aspect = g / y;
    this.kamera.updateProjectionMatrix();
    this.cizHemen();
  }

  ciz() { this.istek ??= requestAnimationFrame(() => { this.istek = undefined; this.cizHemen(); }); }
  cizHemen() {
    if (this.bitti) return;
    this.cizer.render(this.sahne, this.kamera);
    for (const f of this.cizimde) f();
  }

  #isin(x, y) {
    const i = new THREE.Raycaster();
    i.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.kamera);
    return i.intersectObject(this.model, true).filter((v) => v.object.isMesh && v.object.visible)[0] ?? null;
  }

  #tikla(e) {
    if (!this.model || !this.tiklandi) return;
    const r = this.tuval.getBoundingClientRect(), v = this.#isin((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (!v) return this.tiklandi(null);
    const yon = v.normal ? v.normal.clone().transformDirection(v.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    const m = Array.isArray(v.object.material) ? v.object.material[v.face?.materialIndex ?? 0] : v.object.material;
    // Parçanın kendi adı boşsa (dışa aktarma ad vermemişse) üst grubun adı işe yarar.
    let o = v.object;
    while (!o.name && o.parent && o.parent !== this.sahne) o = o.parent;
    this.tiklandi({ tip: '3b', nokta: yuvarla(v.point), yon: yuvarla(yon), parca: o.name || undefined, malzeme: m?.name || undefined, kamera: this.kameraYeri() });
  }

  kameraYeri() { return { konum: yuvarla(this.kamera.position), hedef: yuvarla(this.kontrol.target) }; }

  kamerayaGit(k) {
    if (!k?.konum || !k?.hedef) return;
    const a = this.kamera.position.clone(), b = this.kontrol.target.clone(), a2 = new THREE.Vector3(...k.konum), b2 = new THREE.Vector3(...k.hedef);
    const sureMs = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320, bas = performance.now();
    const adim = () => {
      if (this.bitti) return;
      const t = sureMs ? Math.min(1, (performance.now() - bas) / sureMs) : 1, e = 1 - (1 - t) ** 3;
      this.kamera.position.lerpVectors(a, a2, e);
      this.kontrol.target.lerpVectors(b, b2, e);
      this.kontrol.update();
      this.cizHemen();
      if (t < 1) requestAnimationFrame(adim);
    };
    adim();
  }

  /** Noktanın ekrandaki yeri (0-1). gizli: başka bir yüzeyin arkasında kalıyor. */
  izdusum(nokta, arkayaBak) {
    const p = new THREE.Vector3(...nokta), e = p.clone().project(this.kamera);
    const x = (e.x + 1) / 2, y = (1 - e.y) / 2;
    let gizli = e.z > 1;
    if (!gizli && arkayaBak && x >= 0 && x <= 1 && y >= 0 && y <= 1) {
      const v = this.#isin(x, y);
      gizli = !!v && v.distance < this.kamera.position.distanceTo(p) - this.yaricap * 0.01;
    }
    return { x, y, gizli };
  }

  telKafes(acik) { this.model.traverse((o) => { for (const m of [o.material].flat()) if (m) m.wireframe = acik; }); this.ciz(); }

  zeminIzgarasi(acik) {
    if (!acik) { if (this.izgara) { this.sahne.remove(this.izgara); birak(this.izgara); this.izgara = null; } return this.ciz(); }
    const b = Math.max(this.olcu.x, this.olcu.z, this.yaricap * 0.5) * 2;
    this.izgara = new THREE.GridHelper(b, 20, 0x7d908a, 0x7d908a);
    this.izgara.material.transparent = true; this.izgara.material.opacity = 0.35;
    this.izgara.position.set(this.orta.x, this.kutu.min.y, this.orta.z);
    this.sahne.add(this.izgara);
    this.ciz();
  }

  oynat(sira) {
    cancelAnimationFrame(this.oynatma); this.oynatma = undefined;
    this.karistirici?.stopAllAction();
    if (sira === null || !this.klipler[sira]) { this.karistirici = null; return this.ciz(); }
    this.karistirici = new THREE.AnimationMixer(this.model);
    this.karistirici.clipAction(this.klipler[sira]).play();
    let once = performance.now();
    const adim = () => {
      if (this.bitti || !this.karistirici) return;
      const t = performance.now();
      if (!document.hidden) { this.karistirici.update((t - once) / 1000); this.cizHemen(); }
      once = t;
      this.oynatma = requestAnimationFrame(adim);
    };
    adim();
  }

  /** O an görünen kare. Çizimle aynı anda alınmalı, yoksa tuval boş gelir. */
  goruntu() { this.cizHemen(); return this.tuval; }

  yokEt() {
    this.bitti = true;
    cancelAnimationFrame(this.istek); cancelAnimationFrame(this.oynatma);
    this.boyut.disconnect(); this.kontrol.dispose();
    if (this.model) birak(this.model);
    if (this.izgara) birak(this.izgara);
    this.ortam.dispose(); this.cizer.dispose(); this.cizer.forceContextLoss();
    this.tuval.remove();
  }
}

// ---- not içindeki küçük resimler: tek bir çizer sırayla hepsini üretir ----

const hazir = new Map();
let sira = Promise.resolve();

export function kucukResim(yol, surum) {
  const a = `${yol}:${surum}`;
  if (!hazir.has(a)) {
    const is = sira.then(async () => {
      const kap = document.createElement('div');
      Object.assign(kap.style, { position: 'fixed', left: '-2000px', top: '0', width: '720px', height: '405px' });
      document.body.append(kap);
      const g = new UcGorunum(kap);
      try {
        await g.yukle(yol, surum);
        return g.goruntu().toDataURL('image/webp', 0.9);
      } finally { g.yokEt(); kap.remove(); }
    });
    sira = is.catch(() => {});
    hazir.set(a, is);
    is.catch(() => hazir.delete(a));
  }
  return hazir.get(a);
}
