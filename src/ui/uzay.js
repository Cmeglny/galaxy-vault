// Arkadaki canlı galaksi. Tek bir tuval bütün pencereyi kaplar: nebula, yıldızlar, gezegenler, sarmal galaksi.
// Gezegenlerin yerini arayüz söyler: `data-gezegen` olan kutucuğun içinde küçük gezegen, `.kahraman` kutusunda büyüğü durur.
// Pencere arkadayken hiç çizmez; hareket kapalıysa yalnızca bir şey değişince tek kare çizer.
import * as THREE from 'three';
import { cizimi, TEMALAR, temaAdi } from './temalar.js';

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

const HAVALAR = ['kar', 'kivilcim', 'kabarcik', 'yaprak', 'cizgi', 'atesbocegi'], PERDELER = ['kutup', 'ufuk', 'mercan', 'neon', 'zumrut']; // sırası gölgelendiricideki tip numarasıdır
const duzlem = new THREE.PlaneGeometry(1, 1), kure = new THREE.SphereGeometry(1, 64, 40), halkaGeo = new THREE.RingGeometry(1.32, 2.3, 128, 1);
const TOPLA = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };

function gezegenMalzemesi() {
  return new THREE.ShaderMaterial({
    transparent: true, uniforms: { d: { value: null }, don: { value: 0 }, h: { value: new THREE.Color() }, a: { value: 1 }, y: { value: 1 }, p: { value: 0.16 } },
    vertexShader: 'varying vec3 n;varying vec2 u;void main(){n=normalize(mat3(modelMatrix)*normal);u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // Dokunun sağ ve sol kenarı birleşmiyorsa, dikiş yeri dokunun ortasıyla yumuşatılır.
    fragmentShader: `uniform sampler2D d;uniform float don,a,y,p;uniform vec3 h;varying vec3 n;varying vec2 u;
    void main(){vec3 N=normalize(n);float x=u.x+don,k=fract(x),w=smoothstep(0.,.14,k)*smoothstep(1.,.86,k);
      vec3 c=mix(texture2D(d,vec2(x+.5,u.y)).rgb,texture2D(d,vec2(x,u.y)).rgb,w);
      vec3 L=normalize(vec3(-.58,.56,.62));float s=dot(N,L),g=smoothstep(-.22,.95,s),f=pow(1.-clamp(N.z,0.,1.),2.4);
      vec3 r=c*(.075+1.28*g);r+=c*vec3(.55,.2,.5)*smoothstep(.34,0.,abs(s-.06))*.22;
      r+=h*f*(.16+1.15*g);r+=vec3(1.,.95,.85)*pow(max(0.,dot(reflect(-L,N),vec3(0,0,1))),18.)*min(p,.3);if(p>.2){vec3 R=reflect(vec3(0,0,-1),N);r+=vec3(1.,.97,.93)*pow(max(0.,dot(R,normalize(vec3(-.5,.62,.6)))),70.)*p*1.1;r+=c*smoothstep(.55,.95,R.y)*p*.3;}
      gl_FragColor=vec4(r*y,a);}`,
  });
}

class Gezegen {
  constructor(sahne, sira) {
    this.grup = new THREE.Group(); this.kure = new THREE.Mesh(kure, gezegenMalzemesi()); this.kure.renderOrder = sira + 2;
    this.hale = new THREE.Mesh(duzlem, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { h: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 h;uniform float a;varying vec2 u;void main(){float r=length(u)*2.1,s=exp(-max(0.,r-.94)*5.2)*smoothstep(2.1,1.35,r);float y=.42+.58*smoothstep(-.7,.8,dot(normalize(u+1e-4),normalize(vec2(-.72,.7))));gl_FragColor=vec4(h*s*y*a*.62,1.);}' }));
    this.hale.renderOrder = sira + 1; this.hale.scale.setScalar(4.2);
    this.halka = new THREE.Mesh(halkaGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 1 }, r1: { value: new THREE.Color(0.95, 0.66, 0.42) }, r2: { value: new THREE.Color(1, 0.92, 0.78) } }, vertexShader: 'varying vec2 p;varying vec3 q;void main(){p=position.xy;vec4 m=modelMatrix*vec4(position,1.);q=(m.xyz-modelMatrix[3].xyz)/length(modelMatrix[0].xyz);gl_Position=projectionMatrix*viewMatrix*m;}',
      fragmentShader: `${GURULTU}uniform float a;uniform vec3 r1,r2;varying vec2 p;varying vec3 q;void main(){float r=length(p),o=(r-1.32)/.98,b=gr(vec2(o*26.,1.))*.65+gr(vec2(o*70.,4.))*.35;float s=smoothstep(0.,.05,o)*smoothstep(1.,.9,o)*smoothstep(.16,.62,b)*(1.-.85*smoothstep(.03,0.,abs(o-.56)));
        vec3 L=normalize(vec3(-.58,.56,.62));float t=dot(q,L);float golge=t<0.&&length(q-L*t)<1.?.16:1.;vec3 c=mix(r1,r2,b);gl_FragColor=vec4(c*golge,s*.86*a);}` }));
    this.halka.renderOrder = sira + 3; this.halka.rotation.x = 1.27; this.halka.visible = false;
    this.uydu = new THREE.Mesh(kure, gezegenMalzemesi()); this.uydu.renderOrder = sira + 2; this.uydu.visible = false;
    this.ic = new THREE.Group(); this.ic.add(this.kure, this.halka); this.grup.add(this.hale, this.ic, this.uydu); this.grup.visible = false; sahne.add(this.grup);
    Object.assign(this, { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, faz: Math.random(), hedef: null, isik: 1 });
  }
  giy(ad, doku, uydu, tema) {
    if ((this.ad === ad && this.tema === tema) || !doku) return; const g = GEZEGENLER[ad], T = TEMALAR[tema], hale = T.hale?.[ad] ?? g.hale; this.ad = ad; this.g = g; this.tema = tema;
    this.kure.material.uniforms.d.value = doku; this.kure.material.uniforms.p.value = T.parlak; this.kure.material.uniforms.h.value.set(hale); this.hale.material.uniforms.h.value.set(hale); this.ic.rotation.z = g.egik; this.halka.visible = !!g.halka;
    const ru = this.halka.material.uniforms; if (T.halka) { ru.r1.value.set(T.halka[0]); ru.r2.value.set(T.halka[1]); } else { ru.r1.value.setRGB(0.95, 0.66, 0.42); ru.r2.value.setRGB(1, 0.92, 0.78); }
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
    this.fare = { x: 0, y: 0, hx: 0, hy: 0 }; this.warp = 0; this.gal = 0; this.galH = 0; this.hareketli = true; this.kucukler = new Map(); this.dokular = {}; this.yukler = new Map(); this.tema = 'andromeda';
    this.#nebula(); this.#yildizlar(); this.#galaksi(); this.#perde(); this.#hava(); this.#canli();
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

  hazirla(tema) { return this.palet(tema, true); }
  #gd(ad) { return this.dokular[cizimi(this.tema, `gezegen-${ad}`)]; }

  #nebula() {
    this.n = new THREE.Mesh(duzlem, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, oran: { value: 1.5 }, cozu: { value: new THREE.Vector2() }, t: { value: 0 }, m: { value: new THREE.Vector2() }, w: { value: 0 }, alan: { value: new THREE.Vector4() }, kr: { value: 0 }, sg: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${GURULTU}uniform sampler2D a,b;uniform float k,oran,t,w,kr,sg;uniform vec2 cozu,m;uniform vec4 alan;varying vec2 u;
      void main(){float e=cozu.x/cozu.y;vec2 p=u-.5;p*=e>oran?vec2(1.,oran/e):vec2(e/oran,1.);p*=.93-.012*sin(t*.07)-w*.13;p+=vec2(m.x,-m.y)*.018;
        vec2 q=p*3.2,ak=vec2(fb(q+vec2(t*.022,3.)),fb(q+vec2(7.,-t*.019)))-.47;p+=ak*.03;
        vec3 c=mix(texture2D(a,p+.5).rgb,texture2D(b,p+.5).rgb,k);
        c*=.93+.2*(fb(q*.6+t*.03)-.4);c*=1.+w*.35;
        vec2 px=vec2(u.x*cozu.x,(1.-u.y)*cozu.y);float ic=smoothstep(alan.x-120.,alan.x+90.,px.x)*smoothstep(alan.z+190.,alan.z-60.,px.x)*smoothstep(alan.y-60.,alan.y+80.,px.y);
        float sol=smoothstep(330.,40.,px.x),sag=smoothstep(alan.z-150.,alan.z+60.,px.x)*min(1.,kr*1.3)*sg;c*=1.-max(max(ic*kr,sag),sol*.5);gl_FragColor=vec4(c,1.);}` }));
    this.n.renderOrder = 0; this.s.add(this.n);
  }

  /** Yazının okunması için içerik alanı karartılır. */
  karart(oge, guc) { this.alan = oge; this.krH = guc; this.uyan(true); }

  /** Temaya geçer: bütün çizimleri yüklenince gökyüzü erir, gezegenler yeni yüzleriyle yeniden doğar. */
  async palet(ad, hemen) {
    ad = temaAdi(ad); const sira = (this.istenen = (this.istenen ?? 0) + 1), T = TEMALAR[ad], u = this.n.material.uniforms;
    const [d, sarmal, canli] = await Promise.all([this.doku(cizimi(ad, 'nebula')), this.doku(cizimi(ad, 'galaksi')), T.canli ? this.doku(cizimi(ad, T.canli)) : null, ...Object.keys(GEZEGENLER).map((g) => this.doku(cizimi(ad, `gezegen-${g}`), true))]);
    if (sira !== this.istenen) return; // bu arada başka tema seçilmiş
    u.oran.value = d.image.width / d.image.height; this.tema = ad; this.g.material.uniforms.d.value = sarmal; if (canli) this.ca.material.uniforms.d.value = canli;
    if (hemen || !u.a.value) { u.a.value = u.b.value = d; u.k.value = 0; } else { u.a.value = u.k.value > 0.5 ? u.b.value : u.a.value; u.b.value = d; u.k.value = 0; this.gecis = performance.now(); }
    this.havaH = { hava: HAVALAR.indexOf(T.hava), perde: PERDELER.indexOf(T.perde), canli: canli ? 1 : 0, yildiz: T.yildiz, sag: T.sag ?? 0, r: T.renk.slice(1, 3) }; if (hemen) this.havaS = 0;
    for (const g of [...this.kucukler.values(), ...this.buyuk]) if (g.ad) { g.giy(g.ad, this.#gd(g.ad), this.#gd('ayarlar'), ad); if (!hemen && g.r > 1) { g.r *= 0.35; g.vr = 0; } }
    this.uyan(true); clearTimeout(this.supur); this.supur = setTimeout(() => this.#supur(), 2500);
  }
  /** Kullanılmayan temaların dokuları ekran kartında tutulmaz. */
  #supur() {
    const u = this.n.material.uniforms; if (this.gecis) { this.supur = setTimeout(() => this.#supur(), 1500); return; } u.a.value = u.b.value; u.k.value = 0;
    const T = TEMALAR[this.tema], kalan = new Set(['nebula', 'galaksi', T.canli, ...Object.keys(GEZEGENLER).map((g) => `gezegen-${g}`)].filter(Boolean).map((n) => cizimi(this.tema, n)));
    for (const [ad, d] of Object.entries(this.dokular)) if (!kalan.has(ad)) { d.dispose(); delete this.dokular[ad]; this.yukler.delete(ad); }
  }

  #yildizlar() {
    const N = 760, g = new THREE.InstancedBufferGeometry(); g.index = duzlem.index; g.attributes.position = duzlem.attributes.position; g.instanceCount = N;
    const a = new Float32Array(N * 4), r = new Float32Array(N * 4), RENK = ['#ffffff', '#cfe3ff', '#ffe3c2', '#ffc9ee', '#bff6ff'].map((x) => new THREE.Color(x));
    for (let i = 0; i < N; i++) { const p = Math.random(), iri = p > 0.965, c = RENK[Math.floor(Math.random() * 5)]; a.set([Math.random(), Math.random(), 0.15 + Math.random() ** 2 * 0.85, iri ? 9 + Math.random() * 11 : 1.5 + Math.random() * 2.6], i * 4); r.set([c.r, c.g, c.b, Math.random() * 6.28 + (iri ? 10 : 0)], i * 4); }
    g.setAttribute('ko', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('re', new THREE.InstancedBufferAttribute(r, 4));
    this.y = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { cozu: { value: new THREE.Vector2() }, t: { value: 0 }, m: { value: new THREE.Vector2() }, w: { value: 0 }, me: { value: new THREE.Vector2() }, alan: { value: new THREE.Vector4() }, kr: { value: 0 }, gu: { value: 1 } },
      vertexShader: `attribute vec4 ko,re;uniform vec2 cozu,m,me;uniform vec4 alan;uniform float t,w,kr,gu;varying vec2 u;varying vec3 r;varying float iri,uz;
      void main(){vec2 p=mod(ko.xy*(cozu+80.)+vec2(t*2.2*ko.z,t*.5*ko.z)-m*vec2(-1.,1.)*ko.z*46.,cozu+80.)-40.;vec2 d=p-me;float L=length(d)+1.;vec2 y=d/L,n=vec2(-y.y,y.x);iri=step(8.,re.w);uz=w*ko.z*L*.75;
        if(w<.004){y=vec2(1,0);n=vec2(0,1);}
        float s=ko.w*(1.-.35*iri*min(1.,w*3.));u=position.xy*2.;vec2 q=y*(position.x*2.*s+max(0.,position.x*2.)*uz)+n*position.y*2.*s*(1.-.3*min(1.,w));
        float g=iri>.5?.72+.28*sin(t*1.6+re.w*3.):.45+.55*abs(sin(t*(.5+ko.z)+re.w*5.));float py=cozu.y-p.y,ic=smoothstep(alan.x-60.,alan.x+40.,p.x)*smoothstep(alan.z+90.,alan.z-40.,p.x)*smoothstep(alan.y-30.,alan.y+50.,py);r=re.rgb*g*gu*(.35+.75*ko.z)*(1.-max(ic*min(1.,kr*1.22),.55*smoothstep(300.,230.,p.x)));gl_Position=projectionMatrix*viewMatrix*vec4(p+q+y*uz*.35,0.,1.);}`,
      fragmentShader: `varying vec2 u;varying vec3 r;varying float iri,uz;void main(){float d=length(u),s=exp(-d*d*(iri>.5?42.:5.5))*1.25;if(iri>.5&&uz<6.){s+=exp(-d*3.4)*.2;s+=max(0.,1.-d)*(exp(-abs(u.x)*46.)+exp(-abs(u.y)*46.))*.55;}gl_FragColor=vec4(r*s*smoothstep(1.,.75,d),1.);}` }));
    this.y.frustumCulled = false; this.y.renderOrder = 1; this.s.add(this.y);
  }

  #galaksi() {
    this.g = new THREE.Mesh(duzlem, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { d: { value: null }, a: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D d;uniform float a;varying vec2 u;void main(){vec3 c=texture2D(d,u).rgb;c=max(vec3(0.),c-.035);gl_FragColor=vec4(c*a*smoothstep(1.,.82,length(u*2.-1.)),1.);}' }));
    this.gg = new THREE.Group(); this.gg.add(this.g); this.gg.rotation.z = -0.32; this.gg.visible = false; this.g.renderOrder = 2; this.s.add(this.gg);
  }
  /** Temaya özgü büyük ışık: kutup ışığı, kara deliğin çektiği iplikler, deniz ışığı, neon ızgara, orman huzmeleri. */
  #perde() {
    this.pe = new THREE.Mesh(duzlem, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { ...this.#ortak(), tip: { value: 0 }, a: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${GURULTU}uniform float t,kr,tip,a;uniform vec2 cozu,m;uniform vec4 alan;varying vec2 u;
      vec3 kutup(vec2 p){vec3 c=vec3(0.);for(int i=0;i<3;i++){float f=float(i),x=p.x*1.25+f*1.9+m.x*(.06+f*.04),e=fb(vec2(x*1.15+t*.035,f*4.3+t*.022)),y=u.y-(.36+.34*e+f*.05),k=gr(vec2(x*24.+e*7.,t*.22+f*9.));float b=smoothstep(-.012,.03,y)*exp(-max(0.,y)*(4.6-2.2*k))*(.28+.72*k)*(.5+.5*gr(vec2(x*1.6-t*.05,f*3.)));c+=mix(vec3(.16,1.,.56),vec3(.52,.28,1.),smoothstep(.02,.34,y))*b*(.5-.1*f);}return c;}
      vec3 ufuk(vec2 p){vec2 q=p-vec2(cozu.x/cozu.y*.97,.98);float r=length(q),g=atan(q.y,q.x)+.55/(r+.22),n=fb(vec2(r*15.-t*.12,t*.04)+vec2(cos(g),sin(g))*2.3),s=pow(smoothstep(.42,.86,n),2.2);return mix(vec3(1.,.5,.13),vec3(1.,.88,.6),n)*s*exp(-r*r*1.9)*.9;}
      vec3 huzme(vec2 p,float egim,vec3 k1,vec3 k2){float x=p.x+(1.-u.y)*egim+m.x*.05,s=0.;s+=pow(gr(vec2(x*4.2,t*.07)),2.6);s+=.6*pow(gr(vec2(x*11.+3.,t*.13+4.)),3.);float y=smoothstep(-.1,1.05,u.y);return mix(k2,k1,y)*s*y*y*.62;}
      vec3 mercan(vec2 p){vec3 c=huzme(p,.34,vec3(.35,.95,1.),vec3(.1,.45,.7))*.62;vec2 q=p*5.5;float w=0.;for(int i=0;i<2;i++){q+=vec2(sin(q.y*1.3+t*.35),cos(q.x*1.2-t*.3))*.55;w+=pow(1.-abs(gr(q)*2.-1.),9.);q*=1.6;}return c+vec3(.35,.9,.95)*w*.075*smoothstep(.2,1.,u.y);}
      vec3 neon(vec2 p){float h=.27,y=h-u.y;vec3 c=vec3(1.,.25,.75)*exp(-abs(y)*46.)*.34;if(y>0.){float z=.07/(y+.012);vec2 q=vec2((p.x-cozu.x/cozu.y*.62)*z*7.5,z*5.2+t*.42),w=fwidth(q)+1e-4,l=1.-smoothstep(vec2(0.),w*1.6,abs(fract(q-.5)-.5)),k=exp(-abs(fract(q-.5)-.5)*9.);float s=smoothstep(0.,.05,y);c+=mix(vec3(1.,.22,.8),vec3(.2,.85,1.),smoothstep(0.,h,y))*(max(l.x,l.y)*.6+max(k.x,k.y)*.11)*s*(1.-.45*smoothstep(.1,h,y));}return c;}
      void main(){vec2 p=vec2(u.x*cozu.x/cozu.y,u.y),px=vec2(u.x*cozu.x,(1.-u.y)*cozu.y);vec3 c=vec3(0.);
        if(tip<.5)c=kutup(p);else if(tip<1.5)c=ufuk(p);else if(tip<2.5)c=mercan(p);else if(tip<3.5)c=neon(p);else c=huzme(p,.62,vec3(1.,.9,.45),vec3(.25,.6,.2));
        float ic=smoothstep(alan.x-120.,alan.x+90.,px.x)*smoothstep(alan.z+190.,alan.z-60.,px.x)*smoothstep(alan.y-60.,alan.y+80.,px.y);gl_FragColor=vec4(c*a*(1.-max(ic*min(1.,kr*1.12),.62*smoothstep(330.,60.,px.x))),1.);}` }));
    this.pe.renderOrder = 1; this.pe.visible = false; this.s.add(this.pe);
  }

  /** Uçuşan parçacıklar: kar, kıvılcım, kabarcık, yaprak, ışık çizgisi, ateşböceği. */
  #hava() {
    const N = 96, g = new THREE.InstancedBufferGeometry(); g.index = duzlem.index; g.attributes.position = duzlem.attributes.position; g.instanceCount = N;
    const a = new Float32Array(N * 4), b = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) { a[i] = Math.random(); b[i] = Math.random(); }
    g.setAttribute('ko', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('se', new THREE.InstancedBufferAttribute(b, 4));
    this.ha = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...this.#ortak(), tip: { value: 0 }, a: { value: 0 }, r1: { value: new THREE.Color() }, r2: { value: new THREE.Color() } },
      vertexShader: `attribute vec4 ko,se;uniform vec2 cozu,m;uniform vec4 alan;uniform float t,kr,tip,a;varying vec2 u;varying float gu,sc,on;
      vec2 sar(vec2 p){return mod(p,cozu+160.)-80.;}
      void main(){float z=.3+.7*ko.z*ko.z,b=1.,ac=0.,en=1.;gu=1.;sc=se.w;on=1.;vec2 p=ko.xy*(cozu+160.),fa=-m*vec2(-1.,1.)*z*70.;
        if(tip<.5){p=sar(p+vec2(sin(t*.5+se.x*6.28)*26.+t*9.*(se.y-.3),-t*(14.+38.*z))+fa);b=2.6+9.*z*z;ac=t*(se.z-.5)*.9;gu=.45+.5*z;on=step(.62,ko.z);}
        else if(tip<1.5){float o=fract(t*(.03+.06*se.x)+se.y);vec2 h=vec2(cozu.x*.97,cozu.y*.97),k=ko.xy*cozu,d=h-k;float s=o*o;p=mix(k,h,s)+vec2(-d.y,d.x)*.34*s*(1.-s)+fa*.4;vec2 y=normalize(d*2.*o+vec2(-d.y,d.x)*.34*(1.-2.*s)*2.*o+1e-3);ac=atan(y.y,y.x);b=1.6+3.*z;en=1.+13.*o;gu=smoothstep(0.,.12,o)*smoothstep(1.,.82,o);}
        else if(tip<2.5){p=sar(p+vec2(sin(t*(.7+se.x)+se.y*6.28)*14.,t*(12.+34.*z))+fa);b=2.5+11.*z*z;gu=.35+.45*z;}
        else if(tip<3.5){p=sar(p+vec2(t*(16.+20.*se.x)+sin(t*.6+se.y*6.28)*34.,-t*(16.+26.*z))+fa);b=5.+10.*z;ac=t*(.3+se.x*.7)*(se.y>.5?1.:-1.)+se.z*6.28;en=.3+.7*abs(cos(t*(.8+se.x)+se.z*6.28));gu=.6+.4*z;on=en;}
        else if(tip<4.5){float yon=se.y>.5?1.:-1.;p=sar(p+vec2(yon*t*(70.+260.*se.x),0.)+fa*.4);b=1.1+1.3*z;en=16.+44.*se.z;gu=(.3+.55*z)*step(.42,se.w);on=yon;}
        else{p=ko.xy*cozu+vec2(sin(t*.21*(1.+se.x)+se.y*6.28)*120.+sin(t*.53+se.z*9.)*38.,cos(t*.17*(1.+se.z)+se.x*6.28)*90.+sin(t*.44+se.y*7.)*30.)+fa;b=7.+11.*z;float k=sin(t*(.9+se.x*1.3)+se.w*6.28);gu=smoothstep(-.25,.95,k)*(.55+.45*z);}
        vec2 q=position.xy*2.*vec2(en,1.)*b;float C=cos(ac),S=sin(ac);u=position.xy*2.;float py=cozu.y-p.y,ic=smoothstep(alan.x-60.,alan.x+40.,p.x)*smoothstep(alan.z+90.,alan.z-40.,p.x)*smoothstep(alan.y-30.,alan.y+50.,py);
        gu*=a*(1.-max(ic*min(.96,kr*1.2),.72*smoothstep(300.,230.,p.x)));gl_Position=projectionMatrix*viewMatrix*vec4(p+mat2(C,S,-S,C)*q,0.,1.);}`,
      fragmentShader: `uniform float tip;uniform vec3 r1,r2;varying vec2 u;varying float gu,sc,on;void main(){float d=length(u),s=0.,k=0.;vec3 c=vec3(1.);if(d>1.)discard;
        if(tip<.5){float g=atan(u.y,u.x),al=abs(fract(g/1.0472+.5)-.5)*1.0472*d;float ko=exp(-al*26.)*smoothstep(1.,.15,d)+exp(-abs(d-.45)*26.)*exp(-al*7.)*.7;s=mix(exp(-d*d*5.),ko+exp(-d*d*22.)*.5,on);c=mix(vec3(.86,.95,1.),vec3(1.),sc);}
        else if(tip<1.5){s=exp(-dot(u*vec2(1.,1.6),u*vec2(1.,1.6))*4.);c=mix(r2,vec3(1.,.93,.75),sc*s);}
        else if(tip<2.5){s=smoothstep(.72,.9,d)*smoothstep(1.,.93,d)*.75+exp(-dot(u-vec2(-.36,.4),u-vec2(-.36,.4))*26.)*.9+.05*smoothstep(1.,.9,d);c=mix(vec3(.75,1.,1.),r1,sc*.35);}
        else if(tip<3.5){vec2 q=u*vec2(1.,1.02);float en=.62*sqrt(max(0.,1.-q.y*q.y))*(1.-.32*q.y),cen=smoothstep(.14,.0,abs(q.x))*smoothstep(.72,1.,q.y);k=smoothstep(en,en-.1,abs(q.x))*(1.-cen);s=k;c=mix(mix(vec3(1.,.93,.95),r1,.35+.5*sc),r1*vec3(.92,.6,.74),smoothstep(.2,-1.,q.y)*.75)*(.62+.5*on);}
        else if(tip<4.5){float y=exp(-u.y*u.y*3.5);s=y*smoothstep(-1.,.85,u.x*on)*smoothstep(1.,.9,abs(u.x));c=mix(sc>.7?r1:r2,vec3(1.),smoothstep(.4,1.,u.x*on)*.7);}
        else{s=exp(-d*d*44.)*1.3+exp(-d*3.6)*.34*(1.-d);c=mix(vec3(1.,.86,.36),vec3(.85,1.,.5),sc);}
        gl_FragColor=vec4(c*s*gu,k*gu);}` }));
    this.ha.frustumCulled = false; this.ha.renderOrder = 3; this.ha.visible = false; this.s.add(this.ha);
  }

  /** Mercan temasında ağır ağır yükselen denizanaları: çan nabız gibi atar, dokunaçlar dalgalanır. */
  #canli() {
    const N = 5, g = new THREE.InstancedBufferGeometry(), yer = [[0.8, 0.05, 0.86, 0], [0.93, 0.5, 0.5, 0.4], [0.62, 0.9, 0.36, 0.75], [0.71, 0.62, 0.42, 0.2], [0.45, 0.3, 0.26, 0.6]]; g.index = duzlem.index; g.attributes.position = duzlem.attributes.position; g.attributes.uv = duzlem.attributes.uv; g.instanceCount = N;
    g.setAttribute('ko', new THREE.InstancedBufferAttribute(new Float32Array(yer.flat()), 4));
    this.ca = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...TOPLA, uniforms: { ...this.#ortak(), d: { value: null }, a: { value: 0 } },
      vertexShader: `attribute vec4 ko;uniform vec2 cozu,m;uniform vec4 alan;uniform float t,kr,a;varying vec2 u;varying float gu,fz;
      void main(){float H=cozu.y+520.,n=t*(.55+ko.z*.35)+ko.w*20.,b=230.*ko.z+60.;vec2 p=vec2(ko.x*cozu.x+sin(t*.13+ko.w*9.)*46.,mod(ko.y*H+t*(7.+9.*ko.z)+sin(n*2.)*5.,H)-260.)+m*vec2(1.,-1.)*-60.*ko.z;fz=n;u=uv;
        float e=.1*sin(t*.23+ko.w*7.),C=cos(e),S=sin(e),py=cozu.y-p.y,ic=smoothstep(alan.x-40.,alan.x+90.,p.x)*smoothstep(alan.z+150.,alan.z-20.,p.x)*smoothstep(alan.y-30.,alan.y+50.,py);
        gu=a*(.3+.22*ko.z)*(1.-max(ic*min(.94,kr*1.15),.9*smoothstep(420.,300.,p.x)));gl_Position=projectionMatrix*viewMatrix*vec4(p+mat2(C,S,-S,C)*(position.xy*vec2(b,b*1.5)),0.,1.);}`,
      fragmentShader: 'uniform sampler2D d;varying vec2 u;varying float gu,fz;void main(){vec2 q=u;float al=smoothstep(.72,0.,q.y),na=sin(fz*2.);q.x+=sin(q.y*9.+fz*1.6)*.035*al;q.x=.5+(q.x-.5)*(1.+.09*na*smoothstep(.45,.85,q.y));vec3 c=max(vec3(0.),texture2D(d,q).rgb-.03);float k=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x)*smoothstep(0.,.05,u.y)*smoothstep(1.,.96,u.y);gl_FragColor=vec4(c*gu*k*(1.+.18*na),1.);}' }));
    this.ca.frustumCulled = false; this.ca.renderOrder = 2; this.ca.visible = false; this.s.add(this.ca);
  }
  /** Bütün hava katmanlarının paylaştığı değerler; aynı nesne olduğu için bir kez yazılır. */
  #ortak() { return (this.or ??= { t: { value: 0 }, cozu: { value: new THREE.Vector2() }, m: { value: new THREE.Vector2() }, alan: { value: new THREE.Vector4() }, kr: { value: 0 } }); }

  galaksi(oge) { this.galOge = oge; this.galH = oge ? 1 : 0; this.uyan(); }

  /** Gezintideki küçük gezegenler. */
  baglaKucuk(ogeler) { for (const o of ogeler) { const ad = o.dataset.gezegen; const g = new Gezegen(this.s, 40); g.oge = o; g.uy = 0; this.kucukler.set(ad, g); } this.uyan(true); }

  /** Büyük gezegen: yeni ekrana geçince küçük yerinden uçup gelir, eskisi kendi yerine döner. */
  kahraman(ad, oge, { isik = 1 } = {}) {
    const eski = this.buyuk[this.sira];
    if (eski.oge && eski.ad === ad && ad) { eski.oge = oge; eski.isikH = isik; return this.uyan(true); }
    if (eski.oge) { const k = this.kucukler.get(eski.ad); eski.oge = null; eski.giden = k ?? 'sol'; }
    if (!ad) return this.uyan(true);
    this.sira ^= 1; const y = this.buyuk[this.sira]; y.ad = null; y.giy(ad, this.#gd(ad), this.#gd('ayarlar'), this.tema);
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
    // Hava: tema değişince eskisi söner, yenisi açılır.
    const hh = this.havaH; if (hh) {
      const o = this.or; o.t.value = t; o.cozu.value.set(W, H); o.m.value.set(f.x, f.y); o.alan.value.copy(u.alan.value); o.kr.value = this.kr;
      if (this.hava !== hh) { this.havaS = canli ? Math.max(0, (this.havaS ?? 0) - dt * 2.6) : 0; if (!this.havaS) { this.hava = hh; this.ha.material.uniforms.r1.value.set(hh.r[0]); this.ha.material.uniforms.r2.value.set(hh.r[1]); this.ha.material.uniforms.tip.value = hh.hava; this.pe.material.uniforms.tip.value = hh.perde; } oynuyor = true; }
      else if (this.havaS < 1) { this.havaS = canli ? Math.min(1, this.havaS + dt * 0.9) : 1; oynuyor = true; }
      const s = this.havaS, h2 = this.hava; this.ha.visible = h2?.hava >= 0 && s > 0; this.pe.visible = h2?.perde >= 0 && s > 0; this.ca.visible = !!h2?.canli && s > 0;
      this.ha.material.uniforms.a.value = s; this.pe.material.uniforms.a.value = s; this.ca.material.uniforms.a.value = s; if (this.pe.visible) { this.pe.scale.set(W, H, 1); this.pe.position.set(W / 2, H / 2, -2000); }
      this.yg = (this.yg ?? hh.yildiz) + (hh.yildiz - (this.yg ?? hh.yildiz)) * (canli ? Math.min(1, dt * 3) : 1); yu.gu.value = this.yg; this.sg = (this.sg ?? hh.sag) + (hh.sag - (this.sg ?? hh.sag)) * (canli ? Math.min(1, dt * 3) : 1); u.sg.value = this.sg;
    }
    this.gg.visible = this.gal > 0.01;
    if (this.gg.visible) { const r = this.galOge?.isConnected ? this.galOge.getBoundingClientRect() : this.galR; if (r) { this.galR = { left: r.left, top: r.top, width: r.width, height: r.height }; const b = Math.max(r.width, r.height * 1.35) * (1.12 - 0.12 * this.gal); this.gg.position.set(r.left + r.width / 2 - f.x * 24, H - r.top - r.height / 2 + f.y * 24, -900); this.gg.scale.set(b, b * 0.62, 1); this.g.rotation.z = -t * 0.018; this.g.material.uniforms.a.value = this.gal * 0.62; } }
    for (const [ad, g] of this.kucukler) {
      if (!g.ad) g.giy(ad, this.#gd(ad), this.#gd('ayarlar'), this.tema);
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
