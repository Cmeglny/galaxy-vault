// Arkadaki canlı galaksi. Tek bir tuval bütün pencereyi kaplar: nebula, yıldızlar, gezegenler, sarmal galaksi.
// Gezegenlerin yerini arayüz söyler: `data-gezegen` olan kutucuğun içinde küçük gezegen, `.kahraman` kutusunda büyüğü durur.
// Pencere arkadayken hiç çizmez; hareket kapalıysa yalnızca bir şey değişince tek kare çizer.
import * as THREE from 'three';

const SAKIN = matchMedia('(prefers-reduced-motion: reduce)');
const GURULTU = `float rs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gr(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rs(i),rs(i+vec2(1,0)),f.x),mix(rs(i+vec2(0,1)),rs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*gr(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;

/** Her gezegenin dokusu, atmosfer rengi, eğikliği ve dönüş hızı. */
export const GEZEGENLER = {
  isaretler: { hale: '#ff9a6b', egik: 0.32, hiz: 0.05 },
  kararlar: { hale: '#7dffcf', egik: -0.25, hiz: 0.042 },
  hafiza: { hale: '#e6a3ff', egik: 0.18, hiz: 0.035 },
  gecmis: { hale: '#ffc878', egik: 0.42, hiz: 0.055, halka: true, guc: 0.76 },
  harita: { hale: '#7fd4ff', egik: -0.38, hiz: 0.045 },
  ayarlar: { hale: '#ff8a5c', egik: 0.12, hiz: 0.03 },
};

const duzlem = new THREE.PlaneGeometry(1, 1), kure = new THREE.SphereGeometry(1, 64, 40), halkaGeo = new THREE.RingGeometry(1.32, 2.3, 128, 1);
const TOPLA = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };

function gezegenMalzemesi() {
  return new THREE.ShaderMaterial({
    transparent: true, uniforms: { d: { value: null }, don: { value: 0 }, h: { value: new THREE.Color() }, a: { value: 1 }, y: { value: 1 } },
    vertexShader: 'varying vec3 n;varying vec2 u;void main(){n=normalize(mat3(modelMatrix)*normal);u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // Dokunun sağ ve sol kenarı birleşmiyorsa, dikiş yeri dokunun ortasıyla yumuşatılır.
    fragmentShader: `uniform sampler2D d;uniform float don,a,y;uniform vec3 h;varying vec3 n;varying vec2 u;
    void main(){vec3 N=normalize(n);float x=u.x+don,k=fract(x),w=smoothstep(0.,.14,k)*smoothstep(1.,.86,k);
      vec3 c=mix(texture2D(d,vec2(x+.5,u.y)).rgb,texture2D(d,vec2(x,u.y)).rgb,w);
      vec3 L=normalize(vec3(-.58,.56,.62));float s=dot(N,L),g=smoothstep(-.22,.95,s),f=pow(1.-clamp(N.z,0.,1.),2.4);
      vec3 r=c*(.075+1.28*g);r+=c*vec3(.55,.2,.5)*smoothstep(.34,0.,abs(s-.06))*.22;
      r+=h*f*(.16+1.15*g);r+=vec3(1.,.95,.85)*pow(max(0.,dot(reflect(-L,N),vec3(0,0,1))),18.)*.16;
      gl_FragColor=vec4(r*y,a);}`,
  });
}

class Gezegen {
  constructor(sahne, sira) {
    this.grup = new THREE.Group(); this.kure = new THREE.Mesh(kure, gezegenMalzemesi()); this.kure.renderOrder = sira + 2;
    this.hale = new THREE.Mesh(duzlem, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { h: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 h;uniform float a;varying vec2 u;void main(){float r=length(u)*2.1,s=exp(-max(0.,r-.94)*5.2)*smoothstep(2.1,1.35,r);float y=.42+.58*smoothstep(-.7,.8,dot(normalize(u+1e-4),normalize(vec2(-.72,.7))));gl_FragColor=vec4(h*s*y*a*.62,1.);}' }));
    this.hale.renderOrder = sira + 1; this.hale.scale.setScalar(4.2);
    this.halka = new THREE.Mesh(halkaGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 1 } }, vertexShader: 'varying vec2 p;varying vec3 q;void main(){p=position.xy;vec4 m=modelMatrix*vec4(position,1.);q=(m.xyz-modelMatrix[3].xyz)/length(modelMatrix[0].xyz);gl_Position=projectionMatrix*viewMatrix*m;}',
      fragmentShader: `${GURULTU}uniform float a;varying vec2 p;varying vec3 q;void main(){float r=length(p),o=(r-1.32)/.98,b=gr(vec2(o*26.,1.))*.65+gr(vec2(o*70.,4.))*.35;float s=smoothstep(0.,.05,o)*smoothstep(1.,.9,o)*smoothstep(.16,.62,b)*(1.-.85*smoothstep(.03,0.,abs(o-.56)));
        vec3 L=normalize(vec3(-.58,.56,.62));float t=dot(q,L);float golge=t<0.&&length(q-L*t)<1.?.16:1.;vec3 c=mix(vec3(.95,.66,.42),vec3(1.,.92,.78),b);gl_FragColor=vec4(c*golge,s*.86*a);}` }));
    this.halka.renderOrder = sira + 3; this.halka.rotation.x = 1.27; this.halka.visible = false;
    this.uydu = new THREE.Mesh(kure, gezegenMalzemesi()); this.uydu.renderOrder = sira + 2; this.uydu.visible = false;
    this.ic = new THREE.Group(); this.ic.add(this.kure, this.halka); this.grup.add(this.hale, this.ic, this.uydu); this.grup.visible = false; sahne.add(this.grup);
    Object.assign(this, { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, faz: Math.random(), hedef: null, isik: 1 });
  }
  giy(ad, doku, uydu) {
    if (this.ad === ad || !doku) return; const g = GEZEGENLER[ad]; this.ad = ad; this.g = g;
    this.kure.material.uniforms.d.value = doku; this.kure.material.uniforms.h.value.set(g.hale); this.hale.material.uniforms.h.value.set(g.hale); this.ic.rotation.z = g.egik; this.halka.visible = !!g.halka;
    this.uydu.material.uniforms.d.value = uydu; this.uydu.material.uniforms.h.value.set('#cfd6ff');
  }
  /** Yay: hedefe hafifçe taşarak oturur. */
  yay(dt, k = 60, s = 11) {
    const t = this.hedef; if (!t) return false;
    this.vx += ((t.x - this.x) * k - this.vx * s) * dt; this.vy += ((t.y - this.y) * k - this.vy * s) * dt; this.vr += ((t.r - this.r) * k - this.vr * s) * dt;
    this.x += this.vx * dt; this.y += this.vy * dt; this.r = Math.max(0, this.r + this.vr * dt);
    return Math.abs(this.vx) + Math.abs(this.vy) + Math.abs(this.vr) > 0.4;
  }
  kon(t, H, derinlik, uydulu) {
    this.grup.visible = this.r > 0.6 && !!this.ad; if (!this.grup.visible) return;
    this.grup.position.set(this.x, H - this.y, derinlik); this.grup.scale.setScalar(this.r);
    this.kure.material.uniforms.don.value = this.faz + t * this.g.hiz; this.kure.material.uniforms.y.value = this.isik * (this.g.guc ?? 1); this.hale.material.uniforms.a.value = this.isik;
    this.uydu.visible = uydulu > 0.02;
    if (this.uydu.visible) { const a = t * 1.15 + this.faz * 6; this.uydu.position.set(Math.cos(a) * 1.78, Math.sin(a) * 0.42 + Math.cos(a) * 0.3, Math.sin(a) * 1.5); this.uydu.scale.setScalar(0.22 * uydulu); this.uydu.material.uniforms.don.value = t * 0.1; }
  }
}

export class Uzay {
  constructor(kap) {
    this.kap = kap; this.c = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    this.c.setPixelRatio(Math.min(1.5, devicePixelRatio)); this.c.outputColorSpace = THREE.LinearSRGBColorSpace; // dokular boyandığı gibi gösterilir
    kap.append(this.c.domElement);
    this.s = new THREE.Scene(); this.k = new THREE.OrthographicCamera(0, 1, 1, 0, -4000, 4000); this.yukleyici = new THREE.TextureLoader();
    this.fare = { x: 0, y: 0, hx: 0, hy: 0 }; this.warp = 0; this.gal = 0; this.galH = 0; this.hareketli = true; this.kucukler = new Map(); this.dokular = {}; this.yukler = new Map();
    this.#nebula(); this.#yildizlar(); this.#galaksi();
    this.buyuk = [new Gezegen(this.s, 10), new Gezegen(this.s, 20)]; this.sira = 0;
    addEventListener('pointermove', (e) => { this.fare.hx = e.clientX / innerWidth - 0.5; this.fare.hy = e.clientY / innerHeight - 0.5; this.uyan(); }, { passive: true });
    for (const o of ['focus', 'resize']) addEventListener(o, () => this.uyan(true));
    document.addEventListener('visibilitychange', () => this.uyan());
  }

  /** Doku bir kez yüklenir; aynı istek ikinci kez gelirse aynı sözü döndürür. */
  doku(ad, tekrar) {
    if (!this.yukler.has(ad)) this.yukler.set(ad, this.yukleyici.loadAsync(`cizim/${ad}.webp`).then((d) => { if (tekrar) d.wrapS = THREE.RepeatWrapping; d.anisotropy = 4; this.dokular[ad] = d; this.uyan(true); return d; }));
    return this.yukler.get(ad);
  }

  async hazirla(palet) {
    await Promise.all([this.palet(palet, true), ...Object.keys(GEZEGENLER).map((g) => this.doku(`gezegen-${g}`, true))]);
    this.doku('galaksi').then((d) => { this.g.material.uniforms.d.value = d; });
  }

  #nebula() {
    this.n = new THREE.Mesh(duzlem, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, oran: { value: 1.5 }, cozu: { value: new THREE.Vector2() }, t: { value: 0 }, m: { value: new THREE.Vector2() }, w: { value: 0 }, alan: { value: new THREE.Vector4() }, kr: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${GURULTU}uniform sampler2D a,b;uniform float k,oran,t,w,kr;uniform vec2 cozu,m;uniform vec4 alan;varying vec2 u;
      void main(){float e=cozu.x/cozu.y;vec2 p=u-.5;p*=e>oran?vec2(1.,oran/e):vec2(e/oran,1.);p*=.93-.012*sin(t*.07)-w*.13;p+=vec2(m.x,-m.y)*.018;
        vec2 q=p*3.2,ak=vec2(fb(q+vec2(t*.022,3.)),fb(q+vec2(7.,-t*.019)))-.47;p+=ak*.03;
        vec3 c=mix(texture2D(a,p+.5).rgb,texture2D(b,p+.5).rgb,k);
        c*=.93+.2*(fb(q*.6+t*.03)-.4);c*=1.+w*.35;
        vec2 px=vec2(u.x*cozu.x,(1.-u.y)*cozu.y);float ic=smoothstep(alan.x-120.,alan.x+90.,px.x)*smoothstep(alan.z+190.,alan.z-60.,px.x)*smoothstep(alan.y-60.,alan.y+80.,px.y);
        float sol=smoothstep(330.,40.,px.x);c*=1.-max(ic*kr,sol*.5);gl_FragColor=vec4(c,1.);}` }));
    this.n.renderOrder = 0; this.s.add(this.n);
  }

  /** Yazının okunması için içerik alanı karartılır. */
  karart(oge, guc) { this.alan = oge; this.krH = guc; this.uyan(true); }

  async palet(ad, hemen) {
    const d = await this.doku(`nebula-${ad}`), u = this.n.material.uniforms; u.oran.value = d.image.width / d.image.height;
    if (hemen || !u.a.value) { u.a.value = u.b.value = d; u.k.value = 0; return; }
    u.a.value = u.k.value > 0.5 ? u.b.value : u.a.value; u.b.value = d; u.k.value = 0; this.gecis = performance.now(); this.uyan();
  }

  #yildizlar() {
    const N = 760, g = new THREE.InstancedBufferGeometry(); g.index = duzlem.index; g.attributes.position = duzlem.attributes.position; g.instanceCount = N;
    const a = new Float32Array(N * 4), r = new Float32Array(N * 4), RENK = ['#ffffff', '#cfe3ff', '#ffe3c2', '#ffc9ee', '#bff6ff'].map((x) => new THREE.Color(x));
    for (let i = 0; i < N; i++) { const p = Math.random(), iri = p > 0.965, c = RENK[Math.floor(Math.random() * 5)]; a.set([Math.random(), Math.random(), 0.15 + Math.random() ** 2 * 0.85, iri ? 9 + Math.random() * 11 : 1.5 + Math.random() * 2.6], i * 4); r.set([c.r, c.g, c.b, Math.random() * 6.28 + (iri ? 10 : 0)], i * 4); }
    g.setAttribute('ko', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('re', new THREE.InstancedBufferAttribute(r, 4));
    this.y = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { cozu: { value: new THREE.Vector2() }, t: { value: 0 }, m: { value: new THREE.Vector2() }, w: { value: 0 }, me: { value: new THREE.Vector2() }, alan: { value: new THREE.Vector4() }, kr: { value: 0 } },
      vertexShader: `attribute vec4 ko,re;uniform vec2 cozu,m,me;uniform vec4 alan;uniform float t,w,kr;varying vec2 u;varying vec3 r;varying float iri,uz;
      void main(){vec2 p=mod(ko.xy*(cozu+80.)+vec2(t*2.2*ko.z,t*.5*ko.z)-m*vec2(-1.,1.)*ko.z*46.,cozu+80.)-40.;vec2 d=p-me;float L=length(d)+1.;vec2 y=d/L,n=vec2(-y.y,y.x);iri=step(8.,re.w);uz=w*ko.z*L*.75;
        if(w<.004){y=vec2(1,0);n=vec2(0,1);}
        float s=ko.w*(1.-.35*iri*min(1.,w*3.));u=position.xy*2.;vec2 q=y*(position.x*2.*s+max(0.,position.x*2.)*uz)+n*position.y*2.*s*(1.-.3*min(1.,w));
        float g=iri>.5?.72+.28*sin(t*1.6+re.w*3.):.45+.55*abs(sin(t*(.5+ko.z)+re.w*5.));float py=cozu.y-p.y,ic=smoothstep(alan.x-60.,alan.x+40.,p.x)*smoothstep(alan.z+90.,alan.z-40.,p.x)*smoothstep(alan.y-30.,alan.y+50.,py);r=re.rgb*g*(.35+.75*ko.z)*(1.-max(ic*min(1.,kr*1.22),.55*smoothstep(300.,230.,p.x)));gl_Position=projectionMatrix*viewMatrix*vec4(p+q+y*uz*.35,0.,1.);}`,
      fragmentShader: `varying vec2 u;varying vec3 r;varying float iri,uz;void main(){float d=length(u),s=exp(-d*d*(iri>.5?42.:5.5))*1.25;if(iri>.5&&uz<6.){s+=exp(-d*3.4)*.2;s+=max(0.,1.-d)*(exp(-abs(u.x)*46.)+exp(-abs(u.y)*46.))*.55;}gl_FragColor=vec4(r*s*smoothstep(1.,.75,d),1.);}` }));
    this.y.frustumCulled = false; this.y.renderOrder = 1; this.s.add(this.y);
  }

  #galaksi() {
    this.g = new THREE.Mesh(duzlem, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { d: { value: null }, a: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D d;uniform float a;varying vec2 u;void main(){vec3 c=texture2D(d,u).rgb;c=max(vec3(0.),c-.035);gl_FragColor=vec4(c*a*smoothstep(1.,.82,length(u*2.-1.)),1.);}' }));
    this.gg = new THREE.Group(); this.gg.add(this.g); this.gg.rotation.z = -0.32; this.gg.visible = false; this.g.renderOrder = 2; this.s.add(this.gg);
  }
  galaksi(oge) { this.galOge = oge; this.galH = oge ? 1 : 0; this.uyan(); }

  /** Gezintideki küçük gezegenler. */
  baglaKucuk(ogeler) { for (const o of ogeler) { const ad = o.dataset.gezegen; const g = new Gezegen(this.s, 40); g.oge = o; g.uy = 0; this.kucukler.set(ad, g); } this.uyan(true); }

  /** Büyük gezegen: yeni ekrana geçince küçük yerinden uçup gelir, eskisi kendi yerine döner. */
  kahraman(ad, oge, { isik = 1 } = {}) {
    const eski = this.buyuk[this.sira];
    if (eski.oge && eski.ad === ad && ad) { eski.oge = oge; eski.isikH = isik; return this.uyan(true); }
    if (eski.oge) { const k = this.kucukler.get(eski.ad); eski.oge = null; eski.giden = k ?? 'sol'; }
    if (!ad) return this.uyan(true);
    this.sira ^= 1; const y = this.buyuk[this.sira]; y.ad = null; y.giy(ad, this.dokular[`gezegen-${ad}`], this.dokular['gezegen-ayarlar']);
    const k = this.kucukler.get(ad); y.oge = oge; y.giden = null; y.isik = y.isikH = isik;
    const r = oge.getBoundingClientRect(); Object.assign(y, k && k.r > 0 ? { x: k.x, y: k.y, r: k.r } : { x: r.left + r.width * 0.8, y: innerHeight + r.width * 0.3, r: r.width * 0.35 }, { vx: 0, vy: 0, vr: 0 });
    this.uyan(true);
  }

  atla(guc = 1) { if (!SAKIN.matches && this.hareketli) this.warp = Math.max(this.warp, guc); this.uyan(); }
  hareket(acik) { this.hareketli = acik; this.uyan(true); }

  uyan(birKare) { if (birKare) this.kirli = true; this.istek ??= requestAnimationFrame((t) => this.#kare(t)); }

  #kare(ms) {
    this.istek = undefined;
    if (document.hidden) return;
    const canli = this.hareketli && !SAKIN.matches, dt = Math.min(0.033, (ms - (this.son ?? ms)) / 1000 || 0.016); this.son = ms;
    if (canli) this.t = (this.t ?? 40) + dt;
    const t = this.t ?? 40, W = innerWidth, H = innerHeight; let oynuyor = false;
    if (this.W !== W || this.H !== H) { this.W = W; this.H = H; this.c.setSize(W, H); Object.assign(this.k, { right: W, top: H }); this.k.updateProjectionMatrix(); this.n.scale.set(W, H, 1); this.n.position.set(W / 2, H / 2, -3000); }
    const f = this.fare, y = canli ? Math.min(1, dt * 4) : 1; if (canli) { f.x += (f.hx - f.x) * y; f.y += (f.hy - f.y) * y; }
    if (Math.abs(f.hx - f.x) + Math.abs(f.hy - f.y) > 0.002 && canli) oynuyor = true;
    this.warp *= Math.exp(-dt * 4.6); if (this.warp < 0.003) this.warp = 0; else oynuyor = true;
    this.gal += (this.galH - this.gal) * Math.min(1, dt * 3.2); if (!canli) this.gal = this.galH; if (Math.abs(this.galH - this.gal) > 0.004) oynuyor = true;
    const u = this.n.material.uniforms; u.t.value = t; u.cozu.value.set(W, H); u.m.value.set(f.x, f.y); u.w.value = this.warp; this.kr = (this.kr ?? this.krH ?? 0) + ((this.krH ?? 0) - (this.kr ?? 0)) * (canli ? Math.min(1, dt * 5) : 1); u.kr.value = this.kr; if (Math.abs(this.krH - this.kr) > 0.004) oynuyor = true;
    if (this.alan?.isConnected) { const r = this.alan.getBoundingClientRect(); u.alan.value.set(r.left, r.top, r.right, r.bottom); }
    if (this.gecis) { const o = Math.min(1, (ms - this.gecis) / 1400); u.k.value = o * o * (3 - 2 * o); oynuyor = true; if (o === 1) this.gecis = 0; }
    const yu = this.y.material.uniforms; yu.t.value = t; yu.cozu.value.set(W, H); yu.m.value.set(f.x, f.y); yu.w.value = this.warp; yu.alan.value.copy(u.alan.value); yu.kr.value = this.kr; yu.me.value.set(W * 0.58, H * 0.5);
    this.gg.visible = this.gal > 0.01;
    if (this.gg.visible) { const r = this.galOge?.isConnected ? this.galOge.getBoundingClientRect() : this.galR; if (r) { this.galR = { left: r.left, top: r.top, width: r.width, height: r.height }; const b = Math.max(r.width, r.height * 1.35) * (1.12 - 0.12 * this.gal); this.gg.position.set(r.left + r.width / 2 - f.x * 24, H - r.top - r.height / 2 + f.y * 24, -900); this.gg.scale.set(b, b * 0.62, 1); this.g.rotation.z = -t * 0.018; this.g.material.uniforms.a.value = this.gal * 0.62; } }
    for (const [ad, g] of this.kucukler) {
      if (!g.ad) g.giy(ad, this.dokular[`gezegen-${ad}`], this.dokular['gezegen-ayarlar']);
      const r = g.oge.getBoundingClientRect(), d = g.oge.parentElement, secili = d.hasAttribute('aria-current'), uz = d.matches(':hover'), hr = (r.width / 2) * (secili ? 1.28 : uz ? 1.16 : 1) * (g.g?.halka ? 0.84 : 1);
      if (!g.r) { g.r = canli ? 0.1 : hr; } g.x = r.left + r.width / 2; g.y = r.top + r.height / 2; // kaydırınca geride kalmasın: yalnızca boyu yaylanır
      const l = g.oge.closest('.gezi')?.getBoundingClientRect(), pay = l ? Math.max(0.01, Math.min(g.y - l.top, l.bottom - g.y) * (g.g?.halka ? 0.7 : 1)) : Infinity; // liste kayınca kenarda küçülür, logonun üstüne binmez
      g.hedef = { x: g.x, y: g.y, r: Math.min(hr, pay) }; if (canli) { if (g.yay(dt, 170, 15)) oynuyor = true; } else g.r = hr; g.r = Math.min(g.r, pay);
      g.uy += ((secili ? 1 : 0) - g.uy) * (canli ? Math.min(1, dt * 6) : 1); g.isik = secili || uz ? 1.12 : 0.94; g.kon(t, H, 100, g.uy);
    }
    for (const g of this.buyuk) {
      if (g.oge?.isConnected) g.kopuk = 0; else if (g.oge) { g.kopuk ||= ms; oynuyor = true; if (ms - g.kopuk > 600) { g.giden = this.kucukler.get(g.ad) ?? 'sol'; g.oge = null; } }
      if (g.oge?.isConnected) { const r = g.oge.getBoundingClientRect(); g.hedef = { x: r.left + r.width / 2 - f.x * 16, y: r.top + r.height / 2 - f.y * 16, r: r.width / 2 }; }
      else if (g.giden === 'sol') g.hedef = { x: g.x + 40, y: H + g.r * 1.6, r: g.r }; else if (g.giden) g.hedef = { x: g.giden.x, y: g.giden.y, r: 0 }; else if (!g.oge) { g.grup.visible = false; continue; }
      if (canli) { if (g.yay(dt, 46, 11.5)) oynuyor = true; } else Object.assign(g, g.oge ? g.hedef : { r: 0 });
      if (!g.oge && (g.r < 1.5 || g.y - g.r > H)) { g.giden = null; g.r = 0; g.grup.visible = false; continue; }
      g.kon(t, H, -400, 0);
    }
    this.c.render(this.s, this.k); this.kirli = false;
    if (!canli) { if (oynuyor) this.uyan(); return; }
    if (oynuyor) this.uyan();
    else if (document.hasFocus()) { clearTimeout(this.z); this.z = setTimeout(() => this.uyan(), 22); } // boştayken saniyede 30 kare yeter
  }
}
