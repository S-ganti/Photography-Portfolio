import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/* Four worlds, one per chapter of the portfolio. Everything is procedural:
   stone textures are drawn on canvases, megastructures are instanced kits. */

const TAU = Math.PI * 2;
export const DV = n => String(n).replace(/\d/g, d => '०१२३४५६७८९'[d]);
const pad = n => String(n).padStart(2, '0');
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const near = (a, b, w) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI) < w;

/* ---------- textures ---------- */
function stoneTex({h = 30, s = 20, l = 35, vl = 10, rows = 8, cols = 4, mortar = .45, carve = .3, seed = 1, size = 512} = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed), bh = size / rows, bw = size / cols;
  g.fillStyle = `hsl(${h},${s}%,${l * mortar}%)`; g.fillRect(0, 0, size, size);
  for (let y = 0; y < rows; y++) {
    const off = (y % 2) * bw / 2;
    for (let x = -1; x <= cols; x++) {
      const X = x * bw + off, Y = y * bh, L = l + (r() - .5) * vl;
      g.fillStyle = `hsl(${h + (r() - .5) * 8},${s}%,${L}%)`; g.fillRect(X + 2, Y + 2, bw - 4, bh - 4);
      g.fillStyle = `hsla(${h},${s}%,${L + 9}%,.55)`; g.fillRect(X + 2, Y + 2, bw - 4, 2);
      if (r() < carve) {
        g.strokeStyle = `hsla(${h},${s}%,${L * .45}%,.85)`; g.lineWidth = 2;
        if (r() < .5) g.strokeRect(X + bw * .18, Y + bh * .22, bw * .64, bh * .56);
        else { g.beginPath(); g.arc(X + bw / 2, Y + bh / 2, bh * .28, 0, TAU); g.stroke(); }
      }
    }
  }
  const im = g.getImageData(0, 0, size, size), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * 30; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function gridTex() {
  const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, s); g.moveTo(0, i * 64); g.lineTo(s, i * 64); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
  g.beginPath(); g.moveTo(s / 2 - 14, s / 2); g.lineTo(s / 2 + 14, s / 2); g.moveTo(s / 2, s / 2 - 14); g.lineTo(s / 2, s / 2 + 14); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function blobTex() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s); return new THREE.CanvasTexture(c);
}
function textTex(a, b, {w = 512, h = 128, fg = '#efe9df', acc = '#ffb46b'} = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = fg; g.font = `600 ${h * .38}px Archivo, "Noto Sans Devanagari", sans-serif`; g.fillText(a, w / 2, h * .34);
  if (b) { g.fillStyle = acc; g.font = `400 ${h * .24}px Archivo, "Noto Sans Devanagari", sans-serif`; g.fillText(b, w / 2, h * .76); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- geometry kit ---------- */
const col = (g, v = 1) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
const uvs = (g, su, sv) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su, a.getY(i) * sv); return g; };
const B = (w, h, d, x = 0, y = 0, z = 0, c = 1) => col(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
const C = (rt, rb, h, y = 0, seg = 32, open = false) => col(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(0, y + h / 2, 0));
const annulus = (a, b, y, seg = 128) => col(new THREE.RingGeometry(a, b, seg).rotateX(-Math.PI / 2).translate(0, y, 0));
const V2 = p => p.map(([x, y]) => new THREE.Vector2(x, y));

let KIT = null;
function kit() {
  if (KIT) return KIT;
  const pillar = mergeGeometries([
    col(uvs(new THREE.LatheGeometry(V2([[0, 0], [.16, 0], [.16, .04], [.13, .05], [.13, .07], [.1, .08], [.095, .12], [.1, .14], [.08, .16], [.075, .8], [.09, .82], [.08, .84], [.1, .88], [.13, .92], [.13, .95], [0, .95]]), 10), 2, 5)),
    B(.34, .05, .34, 0, .95, 0, .9)]);
  const shrine = mergeGeometries([
    B(1, .12, .8, 0, 0, 0, .85), B(.78, .46, .56, 0, .12, -.05, 1), B(.36, .34, .03, 0, .14, .235, .16),
    col(new THREE.CylinderGeometry(.045, .045, .46, 6).translate(-.39, .35, .3)), col(new THREE.CylinderGeometry(.045, .045, .46, 6).translate(.39, .35, .3)),
    B(.92, .06, .76, 0, .58, 0, .9), B(.76, .1, .62, 0, .64, 0, 1), B(.58, .1, .48, 0, .74, 0, .92), B(.4, .1, .34, 0, .84, 0, 1), B(.22, .08, .2, 0, .94, 0, .88),
    col(new THREE.SphereGeometry(.07, 8, 6).translate(0, 1.06, 0))]);
  const fig = mergeGeometries([new THREE.CapsuleGeometry(.22, 1, 4, 8).translate(0, .72, 0), new THREE.SphereGeometry(.15, 10, 8).translate(0, 1.62, 0)]);
  const plane = new THREE.PlaneGeometry(1, 1), box = new THREE.BoxGeometry(1, 1, 1);
  for (const g of [pillar, shrine, fig, plane, box]) g.userData.keep = true;
  return KIT = {pillar, shrine, fig, plane, box};
}
function urn(s) { return col(new THREE.LatheGeometry(V2([[0, 0], [.5, 0], [.55, .1], [.35, .2], [.6, .45], [.62, .6], [.45, .8], [.3, .85], [.32, .95], [.15, 1.05], [.18, 1.15], [0, 1.3]].map(([x, y]) => [x * s, y * s])), 32)); }
function domeGeo(R) { const p = []; for (let k = 0; k <= 24; k++) { const f = k / 24 * Math.PI / 2; p.push([R * Math.cos(f) + (k % 2 ? 0 : .35), R * Math.sin(f) * .95]); } p.push([0, R * .95]); return col(new THREE.LatheGeometry(V2(p), 64)); }
function fluted(rt, rb, h, y, fl = 24, amp = .06) {
  const g = new THREE.CylinderGeometry(rt, rb, h, fl * 4, 8); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (Math.hypot(x, z) < .01) continue; const k = 1 - amp * (.5 + .5 * Math.cos(Math.atan2(z, x) * fl)); p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); return col(g.translate(0, y + h / 2, 0));
}
function mats(t, o = {}) {
  const p = {map: t, bumpMap: t, bumpScale: o.bump ?? 1.6, roughness: o.r ?? .93, metalness: 0, color: o.c ?? 0xffffff, fog: o.fog ?? true, side: o.side ?? THREE.FrontSide};
  return {m: new THREE.MeshStandardMaterial(p), vc: new THREE.MeshStandardMaterial({...p, vertexColors: true})};
}
function ring(geo, mat, {n, r, y = 0, s = 1, sy, face = 1, rot = 0, vary = .3, skip, shadow = true}) {
  const A = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + rot; if (!skip || !skip(a)) A.push(a); }
  const m = new THREE.InstancedMesh(geo, mat, A.length), d = new THREE.Object3D(), c = new THREE.Color(), q = rng(n * 13 + r | 0);
  A.forEach((a, i) => {
    d.position.set(Math.cos(a) * r, y, Math.sin(a) * r); d.rotation.set(0, face * Math.PI / 2 - a, 0); d.scale.set(s, sy ?? s, s);
    d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.setScalar(1 - vary / 2 + q() * vary));
  });
  m.castShadow = shadow; m.receiveShadow = true; return m;
}
function solid(parts, mat, shadow = true) { const m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
function ground(tex, size = 1600, tile = 4) { const m = new THREE.Mesh(uvs(new THREE.PlaneGeometry(size, size), size / tile, size / tile), mats(tex, {bump: 1}).m); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; }
function dirLight(S, color = '#fff', map = 2048) {
  const l = new THREE.DirectionalLight(color, 2); l.castShadow = true;
  const c = l.shadow.camera; c.left = c.bottom = -S; c.right = c.top = S; c.near = 1; c.far = 900;
  l.shadow.mapSize.set(map, map); l.shadow.bias = -.0004; l.shadow.normalBias = .05; return l;
}

/* ---------- sky: one shader, every mood ---------- */
const SKYF = `uniform vec3 top,hor,bot,sunDir,sunCol,cloudCol;uniform float sunSize,cloud,cloudDark,t,stars,flash;varying vec3 vDir;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*ns(p);p=p*2.03+17.;a*=.5;}return v;}
void main(){vec3 d=normalize(vDir);float y=d.y;
vec3 c=y>0.?mix(hor,top,pow(clamp(y,0.,1.),.5)):mix(hor,bot,pow(clamp(-y,0.,1.),.35));
float sd=max(dot(d,normalize(sunDir)),0.);
c+=sunCol*(pow(sd,6.)*.25+pow(sd,90.)*.5);
c+=sunCol*smoothstep(1.-sunSize,1.-sunSize*.4,sd)*6.;
if(y>0.){vec2 uv=d.xz/(y+.1)*1.2+vec2(t*.012,t*.005);float n=fbm(uv);
float m=smoothstep(1.-cloud,1.-cloud+.4,n)*smoothstep(0.,.12,y);
vec3 cc=mix(cloudCol,cloudCol*(1.-cloudDark),fbm(uv*2.3+4.));cc+=sunCol*pow(sd,4.)*.35;
c=mix(c,cc,m*.95);
c+=vec3(step(.997,hs(floor(d.xz/(y+.25)*220.)))*stars*(1.-m)*smoothstep(0.,.2,y));}
c+=flash*vec3(.8,.85,1.)*(.4+.6*max(y,0.));
gl_FragColor=vec4(c,1.);}`;
function makeSky(o = {}) {
  const u = {top: {value: new THREE.Color(o.top || '#345')}, hor: {value: new THREE.Color(o.hor || '#9ab')}, bot: {value: new THREE.Color(o.bot || '#222')},
    sunDir: {value: new THREE.Vector3(...(o.sunDir || [0, 1, 0])).normalize()}, sunCol: {value: new THREE.Color(o.sunCol || '#fff')}, cloudCol: {value: new THREE.Color(o.cloudCol || '#ccc')},
    sunSize: {value: o.sunSize ?? .0005}, cloud: {value: o.cloud ?? .4}, cloudDark: {value: o.cloudDark ?? .35}, t: {value: 0}, stars: {value: o.stars ?? 0}, flash: {value: 0}};
  const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`, fragmentShader: SKYF}));
  m.frustumCulled = false; m.renderOrder = -1; m.onBeforeRender = (r, s, cam) => { m.position.copy(cam.position); m.updateMatrixWorld(); };
  return {mesh: m, u};
}
/* additive light volume: shafts, beams, portals */
function glowMat(color, {k = .22, up = 1, portal = 0} = {}) {
  return new THREE.ShaderMaterial({uniforms: {t: {value: 0}, k: {value: k}, up: {value: up}, portal: {value: portal}, c: {value: new THREE.Color(color)}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float t,k,up,portal;uniform vec3 c;varying vec2 vUv;varying vec3 vN,vV;
void main(){float a;
if(portal>.5){float e=smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x)*smoothstep(1.,.86,vUv.y);float w=.5+.5*sin(vUv.y*28.-t*2.4+sin(vUv.x*7.+t)*1.6);a=e*(.25+.55*w)*(1.-vUv.y*.35)*k;}
else{float f=pow(abs(dot(vN,vV)),2.);float s=.65+.35*sin(vUv.x*43.98+t*.3)*sin(vUv.x*18.85-t*.2);float g=mix(1.-vUv.y,vUv.y,up);a=f*s*smoothstep(0.,.3,g)*(.25+.75*g)*k;}
gl_FragColor=vec4(c*a,1.);}`});
}

/* ---------- exhibition pieces ---------- */
function panel(ctx, id, cap, {h = 2.4, y = 1, emi = .5, mat, legs = true} = {}) {
  const K = kit(), g = new THREE.Group(), tex = ctx.tex(id);
  const pm = new THREE.MeshStandardMaterial({map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: emi, roughness: .6});
  const ph = new THREE.Mesh(K.plane, pm); ph.position.set(0, y + h / 2, .07); ph.scale.set(h * 1.5, h, 1); ph.userData = {id, cap, base: emi};
  const bk = new THREE.Mesh(K.box, mat); bk.position.set(0, y + h / 2, 0); bk.scale.set(h * 1.5 + .3, h + .3, .12); bk.castShadow = bk.receiveShadow = true;
  g.add(ph, bk);
  const L = [];
  if (legs && y > 0) for (const sx of [-1, 1]) { const l = new THREE.Mesh(K.box, mat); l.scale.set(.09, y + .1, .09); l.position.set(sx * h * .45, (y + .1) / 2, -.02); l.castShadow = true; g.add(l); L.push(l); }
  tex.userData.onAspect = a => { ph.scale.x = h * a; bk.scale.x = h * a + .3; L.forEach((l, i) => l.position.x = (i ? 1 : -1) * h * a * .3); };
  return {g, ph};
}
function gate(color, label, stoneM, s = 1) {
  const K = kit(), g = new THREE.Group();
  for (const x of [-4.2, 4.2]) { const p = new THREE.Mesh(K.box, stoneM); p.scale.set(1.1, 9, 1.1); p.position.set(x, 4.5, 0); p.castShadow = true; g.add(p); }
  [6.9, 8.1, 9.3].forEach((y, i) => { const b = new THREE.Mesh(K.box, stoneM); b.scale.set(12 - i * .6, .55, .8); b.position.y = y; b.castShadow = true; g.add(b); });
  const pm = glowMat(color, {k: 1, portal: 1}); const p = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 6.6), pm); p.position.y = 3.3; g.add(p);
  const lt = new THREE.Mesh(K.plane, new THREE.MeshBasicMaterial({map: textTex(label, 'walk through', {acc: color}), transparent: true, side: THREE.DoubleSide, fog: false}));
  lt.scale.set(6, 1.5, 1); lt.position.y = 11; g.add(lt);
  g.scale.setScalar(s); return {g, u: pm.uniforms};
}
const ist = () => +new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23'}).format(new Date()) % 24;

/* =================================================================== */
/* ०१ A DAY OF LIGHT — the stupa. 24 photographs filed by the hour.     */
/* =================================================================== */
const TOD = [[0, 'Late night', [809, 811, 876], '#3c5fd6'], [3, 'First light', [659, 255, 424], '#c9b8e0'], [6, 'Morning', [518, 875, 664], '#f2d9a0'], [9, 'High sun', [891, 540, 200], '#fff4d6'],
  [12, 'Afternoon', [874, 254, 198], '#efcf7c'], [15, 'Golden hour', [410, 525, 408], '#ff8a3d'], [18, 'Dusk', [216, 241, 418], '#e0552b'], [21, 'Night', [865, 228, 641], '#ff9a3c']];
// hour, sky top, horizon, light colour, light power, hemi power, fog, sun elevation°, exposure
const SKY1 = [[0, '#070b1a', '#223056', '#9fb6ff', 1.1, .9, '#141c34', -30, 1.55], [3, '#1b1e38', '#857c9e', '#c9b8e0', 1.1, .8, '#3d3a52', -6, 1.3],
  [6, '#3d5f8c', '#f0d29a', '#ffd59a', 2.2, .7, '#b9a27e', 10, 1], [9, '#2d5d98', '#d6e0e6', '#fff4d6', 3.2, .9, '#bfc6c6', 48, .95],
  [12, '#365c8c', '#ecd8a2', '#ffe7b0', 3.1, .9, '#cdbb92', 72, .95], [15, '#34456a', '#ff9f55', '#ff9142', 2.8, .7, '#b0784a', 16, 1],
  [18, '#23193a', '#d9542c', '#ff6a35', 1.5, .5, '#4d2626', 3, 1.08], [21, '#0a0e1e', '#36283a', '#a8bbff', 1.1, .9, '#1a1522', -24, 1.5]];

const W1 = {slug: 'day', num: '०१', name: 'A day of light', acc: '#ffb46b',
  line: 'The sun stands over the photograph of its hour. Turn the hours with Q and E, or scroll.',
  build(ctx) {
    const K = kit(), G = new THREE.Group(), sky = makeSky({cloud: .32, cloudDark: .3}); G.add(sky.mesh);
    ctx.env({fog: '#b0784a', density: .0024, exp: 1, bloom: .45, th: .9, tint: [1.02, 1, .97], grain: .055});
    const brick = stoneTex({h: 27, s: 26, l: 33, rows: 10, cols: 4, carve: .35, seed: 3}), pave = stoneTex({h: 30, s: 18, l: 38, rows: 4, cols: 4, carve: 0, vl: 8, seed: 5, mortar: .6});
    const M = mats(brick), wallM = mats(brick, {side: THREE.DoubleSide}).m;
    G.add(ground(pave));
    // the stupa: platform, five terraces of pillars, drum, dome, finial
    const S = [uvs(C(62, 62.6, 1.5, 0, 128), 98, .4)];
    let y = 1.5;
    [58, 50.5, 43, 35.5, 28].forEach((r, i) => {
      S.push(uvs(C(r, r + .4, 3.6, y, 128), Math.round(TAU * r / 4), 1)); y += 3.6;
      G.add(ring(K.pillar, M.vc, {n: Math.round(TAU * (r - 1.1) / 2.3), r: r - 1.1, y, s: 3, sy: 3.2, rot: i * .03}));
    });
    S.push(uvs(C(24, 24.5, 7, y, 96), 38, 2));
    G.add(ring(K.shrine, M.vc, {n: 64, r: 26, y, s: 1.9}));
    S.push(uvs(domeGeo(23.5).translate(0, y + 7, 0), 40, 14));
    const top = y + 7 + 22.3;
    S.push(uvs(B(8, 4, 8, 0, top - .6, 0), 2, 1), uvs(C(3.4, 3.4, .8, top + 3.4, 24), 3, 1), uvs(C(2.6, 2.6, .7, top + 4.6, 24), 3, 1), uvs(urn(5.2).translate(0, top + 5.3, 0), 6, 3));
    G.add(solid(S, M.m));
    G.add(ring(K.pillar, M.vc, {n: 170, r: 60.6, y: 1.5, s: 2.6, sy: 2.8}));
    G.add(ring(K.shrine, M.vc, {n: 96, r: 64.6, s: 2.3}));
    // amphitheatre of stepped walls, pillars along every rim
    const A = [];
    [[140, 152, 6], [152, 166, 12], [166, 182, 19]].forEach(([a, b, h]) => {
      A.push(uvs(C(a, a, h, 0, 160, true), Math.round(TAU * a / 4), h / 4), uvs(annulus(a, b, h, 160), 40, 3));
      G.add(ring(K.pillar, M.vc, {n: Math.round(TAU * (a + 1.6) / 3.3), r: a + 1.6, y: h, s: 3.4, sy: 3.6, face: -1}));
    });
    G.add(solid(A, wallM, false));
    // 24 stelae, one per hour
    const slab = new THREE.MeshStandardMaterial({color: '#2a2019', roughness: .85}), photos = [], steles = [];
    for (let k = 0; k < 24; k++) {
      const [, name, ids, c] = TOD[Math.floor(k / 3)], id = ids[k % 3], a = k / 24 * TAU;
      const g = new THREE.Group(); g.position.set(Math.cos(a) * 96, 0, Math.sin(a) * 96); g.rotation.y = Math.PI / 2 - a;
      const st = new THREE.Mesh(K.box, M.m); st.scale.set(5.4, 6.2, .9); st.position.y = 3.1; st.castShadow = st.receiveShadow = true;
      const {g: pg, ph} = panel(ctx, id, `#${id} · ${DV(pad(k))}:०० · ${name}`, {h: 3, y: 1.7, emi: .32, mat: slab, legs: false}); pg.position.z = .46;
      const pl = new THREE.Mesh(K.plane, new THREE.MeshBasicMaterial({map: textTex(`${DV(pad(k))}:००`, name, {acc: c}), transparent: true}));
      pl.scale.set(2.4, .6, 1); pl.position.set(0, .9, .47);
      g.add(st, pg, pl); G.add(g); photos.push(ph); steles.push({x: g.position.x, z: g.position.z, ph});
    }
    const beamM = glowMat('#ffd9a0', {k: .5, up: 0}); const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 90, 24, 1, true), beamM); beam.position.y = 45; G.add(beam);
    const gt = gate('#9fc4ff', '०२ Withheld', M.m); gt.g.position.set(0, 0, -124); G.add(gt.g);
    // light
    const hemi = new THREE.HemisphereLight('#fff', '#5a4632', .6), sun = dirLight(175); G.add(hemi, sun);
    const ca = new THREE.Color(), cb = new THREE.Color(), dir = new THREE.Vector3();
    const lc = (a, b, f, out) => out.lerpColors(ca.set(a), cb.set(b), f);
    let lastHH = -1;
    function applyHour(H) {
      const s = Math.floor(H / 3) % 8, n = (s + 1) % 8, f = (H - s * 3) / 3, P = SKY1[s], Q = SKY1[n], L = (i) => P[i] + (Q[i] - P[i]) * f;
      lc(P[1], Q[1], f, sky.u.top.value); lc(P[2], Q[2], f, sky.u.hor.value); sky.u.bot.value.copy(sky.u.hor.value).multiplyScalar(.45);
      sky.u.cloudCol.value.copy(sky.u.hor.value).lerp(ca.set('#ffffff'), .25);
      lc(P[3], Q[3], f, sun.color); sun.intensity = L(4); hemi.intensity = L(5);
      hemi.color.copy(sky.u.top.value).lerp(sky.u.hor.value, .5); lc(P[6], Q[6], f, ctx.scene.fog.color); ctx.renderer.toneMappingExposure = L(8);
      const el = L(7) * Math.PI / 180, az = H / 24 * TAU;
      if (el > -.03) dir.set(Math.cos(az) * Math.cos(el), Math.max(el, .04), Math.sin(az) * Math.cos(el));
      else { const e2 = .7; dir.set(Math.cos(az + Math.PI) * Math.cos(e2), Math.sin(e2), Math.sin(az + Math.PI) * Math.cos(e2)); }
      dir.normalize(); sun.position.copy(dir).multiplyScalar(400);
      sky.u.sunDir.value.copy(dir); sky.u.sunCol.value.copy(sun.color).multiplyScalar(el < 0 ? .5 : 1.3);
      sky.u.sunSize.value = el < 0 ? .00012 : .0005; sky.u.stars.value = Math.min(1, Math.max(0, -el * 3));
      const hh = Math.round(H) % 24;
      if (hh !== lastHH) { lastHH = hh; const T = TOD[Math.floor(hh / 3)]; ctx.hour(`${DV(pad(hh))}:००`, T[1], T[3]); beamM.uniforms.c.value.set(T[3]); }
    }
    let hT = ist(), hC = hT, last = -1, wacc = 0;
    const aS = hT / 24 * TAU + Math.PI + .35;
    return {group: G, photos,
      spawn: {x: Math.cos(aS) * 118, z: Math.sin(aS) * 118, yaw: Math.atan2(Math.cos(aS), Math.sin(aS)), pitch: .08},
      gate: {x: 0, z: -124, r: 2.6, to: 1},
      collide(p) {
        const r = Math.hypot(p.x, p.z);
        if (r < 67) { p.x *= 67 / r; p.z *= 67 / r; } else if (r > 134) { p.x *= 134 / r; p.z *= 134 / r; }
        for (const s of steles) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz); if (d < 3) { p.x = s.x + dx / d * 3; p.z = s.z + dz / d * 3; } }
      },
      update(dt, t, beat) {
        sky.u.t.value = t; gt.u.t.value = t; beamM.uniforms.t.value = t;
        const d = ((hT - hC) % 24 + 36) % 24 - 12; if (Math.abs(d) > .0005) hC = (hC + d * Math.min(1, dt * 2.5) + 24) % 24;
        if (Math.abs(hC - last) > .0004) { applyHour(hC); last = hC; }
        const k = Math.round(hC) % 24;
        steles.forEach((s, i) => s.ph.material.emissiveIntensity = .3 + (i === k ? .4 + beat * .5 : beat * .12));
        beam.position.x = steles[k].x; beam.position.z = steles[k].z; beamM.uniforms.k.value = .45 + beat * .6;
      },
      onKey(c) { if (c === 'KeyQ') hT = (Math.round(hT) + 23) % 24; if (c === 'KeyE') hT = (Math.round(hT) + 1) % 24; },
      onWheel(dy) { wacc += dy; while (wacc > 90) { hT = (Math.round(hT) + 1) % 24; wacc -= 90; } while (wacc < -90) { hT = (Math.round(hT) + 23) % 24; wacc += 90; } },
      tour: () => [[[118, 2, 0], [0, 20, 0]], [[0, 4, 120], [0, 20, 0]], [[-110, 12, 0], [0, 25, 0]], [[0, 40, -100], [0, 25, 0]], [[70, 90, 70], [0, 20, 0]], [[105, 10, 60], [0, 20, 0]]]};
  }};

/* =================================================================== */
/* ०२ WITHHELD — the tower in fog. Carry the lamp under it.             */
/* =================================================================== */
const WH = [[229, 'withheld'], [243, 'withheld'], [442, 'withheld'], [166, 'withheld'], [168, 'withheld'], [475, 'withheld'], [175, 'withheld'], [176, 'withheld'],
  [914, 'aperture'], [252, 'aperture'], [181, 'aperture'], [890, 'aperture'], [665, 'aperture'], [478, 'aperture'], [842, 'aperture']];
const W2 = {slug: 'withheld', num: '०२', name: 'Withheld', acc: '#9fc4ff',
  line: 'Every face here is withheld, by smoke, a hand, a blur or a shadow. Carry the lamp under the tower.',
  build(ctx) {
    const K = kit(), G = new THREE.Group();
    const sky = makeSky({top: '#4d5862', hor: '#9aa3a8', bot: '#6a7177', sunDir: [.3, .5, -.6], sunCol: '#c9d2d8', sunSize: .002, cloud: .85, cloudDark: .5, cloudCol: '#a7b0b6'}); G.add(sky.mesh);
    ctx.env({fog: '#8b949b', density: .0029, exp: 1.08, bloom: .3, th: .9, tint: [.94, .98, 1.04], grain: .075});
    const st = stoneTex({h: 200, s: 6, l: 44, rows: 8, cols: 4, carve: .4, seed: 21}), pale = stoneTex({h: 40, s: 6, l: 55, rows: 3, cols: 3, carve: 0, vl: 6, seed: 22, mortar: .7});
    const M = mats(st);
    G.add(ground(pale, 1600, 6));
    G.add(new THREE.HemisphereLight('#c3ccd3', '#6b6a63', .85));
    const sun = dirLight(120, '#dfe6ec'); sun.intensity = 1.3; sun.position.set(150, 260, 230); G.add(sun);
    // photographs in a ring under the platform, lit by your lamp
    const mount = new THREE.MeshStandardMaterial({color: '#1d1f21', roughness: .8}), photos = [], spots = [];
    WH.forEach(([id, w], i) => {
      const a = i / WH.length * TAU + .1, {g, ph} = panel(ctx, id, `#${id} · ${w}`, {h: 2.6, y: .9, emi: .12, mat: mount});
      g.position.set(Math.cos(a) * 50, 0, Math.sin(a) * 50); g.rotation.y = Math.PI / 2 - a; G.add(g); photos.push(ph); spots.push([g.position.x, g.position.z]);
    });
    // hypostyle hall: a slab held up on a grid of pillars
    const P = [], pillars = new Set();
    for (let ix = 0; ix < 12; ix++) for (let iz = 0; iz < 12; iz++) {
      const x = -66 + ix * 12, z = -66 + iz * 12;
      if (Math.hypot(x, z) < 36 || spots.some(([a, b]) => Math.hypot(x - a, z - b) < 4.5)) continue;
      P.push([x, z]); pillars.add(ix + ',' + iz);
    }
    const pm = new THREE.InstancedMesh(K.pillar, M.vc, P.length), o = new THREE.Object3D();
    P.forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.set(0, 0, 0); o.scale.set(6, 7.2, 6); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); pm.setColorAt(i, new THREE.Color().setScalar(.85 + Math.random() * .3)); });
    pm.castShadow = pm.receiveShadow = true; G.add(pm);
    const S = [uvs(B(152, 2.4, 152, 0, 7, 0), 38, 1), uvs(C(30, 30, 64, 0, 96), 47, 16)];
    // stem: thirteen courses of shrines
    for (let L = 0; L < 13; L++) { const y = 10 + L * 4.2; G.add(ring(K.shrine, M.vc, {n: 56, r: 30.6, y, s: 3.4})); S.push(uvs(C(32, 32, .5, y - .5, 64), 50, .2)); }
    // the cap: rings that swell out and close again
    const RC = [38, 48, 57, 64, 69, 72, 73, 72, 69, 64, 56, 45, 30, 14];
    RC.forEach((rc, j) => {
      const y = 64 + j * 4.4;
      S.push(uvs(C(rc + 1, rc + 1, 1.2, y, 96), Math.round(TAU * rc / 4), .3), uvs(C(rc - 2, rc - 2, 4.4, y + 1.2, 96), Math.round(TAU * rc / 4), 1));
      G.add(ring(K.shrine, M.vc, {n: Math.round(TAU * rc / 3.6), r: rc - .6, y: y + 1.2, s: 3.8, rot: j * .02}));
    });
    S.push(uvs(domeGeo(13).translate(0, 64 + 14 * 4.4, 0), 20, 6), uvs(urn(4).translate(0, 64 + 14 * 4.4 + 12.3, 0), 4, 2));
    G.add(solid(S, M.m));
    // balustrade on the slab edge
    for (let s = 0; s < 4; s++) {
      const m = new THREE.InstancedMesh(K.pillar, M.vc, 38);
      for (let i = 0; i < 38; i++) { const u = -74 + i * 4; o.position.set(s < 2 ? u : (s === 2 ? 75 : -75), 9.4, s < 2 ? (s ? 75 : -75) : u); o.scale.set(1.6, 1.8, 1.6); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
      m.castShadow = true; G.add(m);
    }
    // faceless figures
    const figM = new THREE.MeshStandardMaterial({color: '#16191c', roughness: 1}), N = 40, figs = new THREE.InstancedMesh(K.fig, figM, N), F = [], q = rng(4);
    for (let i = 0; i < N; i++) {
      if (i < 10) { const [x, z] = spots[i]; const a = Math.atan2(z, x); const sd = i % 2 ? 1 : -1, tx = -Math.sin(a) * sd * 2.6, tz = Math.cos(a) * sd * 2.6; F.push({x: x + Math.cos(a) * 3.4 + tx, z: z + Math.sin(a) * 3.4 + tz, face: Math.atan2(-Math.cos(a) - tx * .3, -Math.sin(a) - tz * .3), still: 1}); }
      else F.push({r: 40 + q() * 110, a: q() * TAU, w: (q() < .5 ? -1 : 1) * (.6 + q() * .6), s: .9 + q() * .2});
    }
    figs.castShadow = true; G.add(figs);
    const gt = gate('#ffb36b', '०३ Afterimage', M.m); gt.g.position.set(0, 0, -150); G.add(gt.g);
    const lamp = new THREE.PointLight('#ffb36b', 26, 28, 1.3); lamp.position.set(.35, -.25, -.4); ctx.attach(lamp);
    return {group: G, photos, spawn: {x: 0, z: 168, yaw: 0, pitch: .12}, gate: {x: 0, z: -150, r: 2.6, to: 2},
      collide(p) {
        const r = Math.hypot(p.x, p.z);
        if (r < 32) { p.x *= 32 / r; p.z *= 32 / r; } else if (r > 200) { p.x *= 200 / r; p.z *= 200 / r; }
        const ix = Math.round((p.x + 66) / 12), iz = Math.round((p.z + 66) / 12);
        if (pillars.has(ix + ',' + iz)) { const x = -66 + ix * 12, z = -66 + iz * 12, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 1.4) { p.x = x + dx / d * 1.4; p.z = z + dz / d * 1.4; } }
      },
      update(dt, t, beat) {
        sky.u.t.value = t; gt.u.t.value = t;
        lamp.intensity = 26 + Math.sin(t * 11) * .9 + Math.sin(t * 23.7) * .6 + beat * 14;
        F.forEach((f, i) => {
          if (f.still) { o.position.set(f.x, 0, f.z); o.rotation.set(0, f.face, 0); o.scale.setScalar(1); }
          else { f.a += f.w * dt * .9 / f.r * 1.3; const x = Math.cos(f.a) * f.r, z = Math.sin(f.a) * f.r; o.position.set(x, Math.abs(Math.sin(t * 4 + i)) * .04, z); o.rotation.set(0, Math.atan2(-Math.sin(f.a) * f.w, Math.cos(f.a) * f.w), 0); o.scale.setScalar(f.s); }
          o.updateMatrix(); figs.setMatrixAt(i, o.matrix);
        });
        figs.instanceMatrix.needsUpdate = true;
      },
      tour: () => [[[0, 2, 170], [0, 60, 0]], [[90, 3, 110], [0, 70, 0]], [[56, 2, 6], [0, 2.5, -45]], [[0, 2.2, -56], [-45, 2.5, 0]], [[-110, 20, -60], [0, 80, 0]], [[-60, 150, 90], [0, 90, 0]], [[60, 60, 160], [0, 70, 0]]]};
  }};

/* =================================================================== */
/* ०३ AFTERIMAGE — pyramid in a storm; inside, the well and its shaft.  */
/* =================================================================== */
const ROLL = [[406, 'wake'], [770, 'look'], [144, 'climb'], [460, 'walk'], [427, 'rest'], [489, 'swim'], [431, 'drift'], [790, 'scatter'], [398, 'anchor'], [143, 'glow'], [238, 'rush'], [346, 'reflect']];
const W3 = {slug: 'afterimage', num: '०३', name: 'Afterimage', acc: '#ffe2b8',
  line: 'One roll, one day. Go through the doorway. Look long at a frame, then turn to the light.',
  build(ctx) {
    const K = kit(), G = new THREE.Group(), ext = new THREE.Group(), int = new THREE.Group(); G.add(ext, int);
    const sky = makeSky({top: '#1b2128', hor: '#6e7780', bot: '#2a2f33', sunDir: [-.4, .6, -.5], sunCol: '#dfe8f0', sunSize: .001, cloud: .95, cloudDark: .62, cloudCol: '#a1a9b1'}); G.add(sky.mesh);
    const ENV_EXT = {fog: '#5e666e', density: .0028, exp: 1.12, bloom: .35, th: .9, tint: [.96, 1, 1.04], grain: .06};
    const ENV_IN = {fog: '#2a2b2c', density: .0032, exp: 1.35, bloom: .9, th: .8, tint: [1.04, 1, .95], grain: .08};
    const dark = stoneTex({h: 210, s: 5, l: 30, rows: 8, cols: 4, carve: .45, seed: 31}), warm = stoneTex({h: 35, s: 9, l: 42, rows: 9, cols: 4, carve: .4, seed: 32}), pave = stoneTex({h: 210, s: 4, l: 36, rows: 4, cols: 4, carve: 0, vl: 8, seed: 33, mortar: .6});
    const D = mats(dark), Wm = mats(warm), wallIn = mats(warm, {side: THREE.BackSide}).m;
    /* exterior */
    ext.add(ground(pave));
    const doorSkip = a => near(a, Math.PI / 2, .07);
    const S = [uvs(C(84, 85, 1.2, 0, 128), 130, .3)];
    for (let i = 0; i < 16; i++) {
      const R = 78 - i * 4.55, y = 1.2 + i * 4.4, Rn = R - 4.55;
      S.push(uvs(C(R - 1.6, R, 4.4, y, 128), Math.round(TAU * R / 4), 1));
      ext.add(ring(K.shrine, D.vc, {n: Math.round(TAU * R / 3.7), r: (R + Rn) / 2 + .4, y: y + 4.4, s: 3.5, rot: i * .013, skip: i < 2 ? doorSkip : null}));
    }
    ext.add(ring(K.shrine, D.vc, {n: 130, r: 79.4, y: 1.2, s: 3.9, skip: a => near(a, Math.PI / 2, .085)}));
    const top = 1.2 + 16 * 4.4;
    S.push(uvs(C(8, 8.6, 5, top, 48), 13, 1), uvs(domeGeo(7.5).translate(0, top + 5, 0), 12, 4), uvs(urn(3.4).translate(0, top + 12, 0), 3, 2));
    ext.add(solid(S, D.m));
    for (const x of [-3.4, 3.4]) { const p = new THREE.Mesh(K.box, D.m); p.scale.set(1.2, 8, 1.6); p.position.set(x, 5.2, 79.6); p.castShadow = true; ext.add(p); }
    const lint = new THREE.Mesh(K.box, D.m); lint.scale.set(9, 1.3, 1.9); lint.position.set(0, 9.8, 79.6); ext.add(lint);
    const door = new THREE.Mesh(K.plane, new THREE.MeshBasicMaterial({color: '#050505'})); door.scale.set(5.6, 8, 1); door.position.set(0, 5.2, 79.45); ext.add(door);
    for (let s = 0; s < 6; s++) { const b = new THREE.Mesh(K.box, D.m); b.scale.set(10, .2 * (6 - s), 1); b.position.set(0, .1 * (6 - s), 85.5 + s); b.receiveShadow = true; ext.add(b); }
    const hemi = new THREE.HemisphereLight('#9aa6b0', '#2a2c2e', .6), sun = dirLight(120, '#e6eef5'); sun.intensity = 1.8; sun.position.set(-160, 240, 120); ext.add(hemi, sun);
    /* interior: the well */
    const I = [uvs(col(new THREE.CircleGeometry(47, 96).rotateX(-Math.PI / 2)), 24, 24)];
    const Iw = [uvs(C(47, 47, 132, 0, 96, true), 74, 33), uvs(annulus(16, 47, 132, 96), 20, 3)];
    for (let L = 0; L < 16; L++) {
      const y = L * 8;
      if (L) { I.push(uvs(annulus(40, 47, y, 96), 30, 2), uvs(C(40, 40, .9, y - .9, 96, true), 63, .25)); }
      I.push(uvs(C(41.7, 41.7, 1.4, y + 6.6, 96, true), 65, .35));
      int.add(ring(K.pillar, Wm.vc, {n: L ? 96 : 48, r: 41.2, y, s: 4, sy: 6.6, face: -1, skip: L ? null : a => near(a, Math.PI / 2, .05) || near(a, -Math.PI / 2, .05), shadow: L < 3}));
    }
    // podium, colonnade, fluted shaft, urn
    I.push(uvs(C(15, 15.4, 1, 0, 64), 24, .3), uvs(C(13, 13.3, 1, 1, 64), 21, .3), uvs(C(11.5, 11.7, 1, 2, 64), 18, .3), uvs(C(10, 10, 5.6, 3, 64), 16, 1.4));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; for (let s = 0; s < 5; s++) { const g = B(3, 1.6 * (s + 1) * .7, 1.1, 0, 3, 0).translate(0, 0, 10.4 + (4 - s) * 1.05).rotateY(a); I.push(uvs(g, 1, 1)); } }
    I.push(uvs(fluted(3.2, 4.2, 72, 8.6), 6, 18), uvs(C(5.2, 4.4, 2, 80.6, 48), 8, .5), uvs(C(5.8, 5.8, 1, 82.6, 48), 9, .3), uvs(urn(4.4).translate(0, 83.6, 0), 4, 2));
    int.add(solid(I, Wm.m), solid(Iw, wallIn, false));
    int.add(ring(K.pillar, Wm.vc, {n: 28, r: 10.8, y: 3, s: 2.6, sy: 5, face: -1}));
    // small drum shrines on the floor
    int.add(ring(K.shrine, Wm.vc, {n: 18, r: 27, s: 2.2, face: -1, rot: .17, skip: a => near(a, Math.PI / 2, .25) || near(a, -Math.PI / 2, .25)}));
    // the oculus and its shaft of light
    const ocu = new THREE.Mesh(new THREE.CircleGeometry(16, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color('#fff7ea').multiplyScalar(3), fog: false})); ocu.position.y = 133; int.add(ocu);
    const shaftM = glowMat('#ffe8c8', {k: .2, up: 1}), shaft = new THREE.Mesh(new THREE.CylinderGeometry(13, 16.5, 132, 48, 1, true), shaftM); shaft.position.y = 66; int.add(shaft);
    const spot = new THREE.SpotLight('#fff1dc', 7, 0, .19, .55, 0); spot.position.set(0, 150, 0); spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.camera.near = 40; spot.shadow.camera.far = 200; spot.shadow.bias = -.0003;
    const b1 = new THREE.PointLight('#ffd9b0', 50, 170, 1), b2 = new THREE.PointLight('#e8e4dc', 40, 170, 1); b1.position.set(0, 16, 0); b2.position.set(0, 75, 0);
    int.add(spot, spot.target, b1, b2, new THREE.HemisphereLight('#a3b2c6', '#8a7458', 2.4));
    const dustN = 1600, dp = new Float32Array(dustN * 3), q = rng(9);
    for (let i = 0; i < dustN; i++) { const a = q() * TAU, r = Math.sqrt(q()) * 14; dp[i * 3] = Math.cos(a) * r; dp[i * 3 + 1] = q() * 128; dp[i * 3 + 2] = Math.sin(a) * r; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({color: '#ffe9c4', size: .13, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false})); int.add(dust);
    // the roll, in niches
    const mount = new THREE.MeshStandardMaterial({color: '#1b1714', roughness: .85}), photos = [];
    ROLL.forEach(([id, w], i) => {
      const a = (4 * i + 2.5) / 48 * TAU, {g, ph} = panel(ctx, id, `#${id} · ${DV(pad(i + 1))} ${w}`, {h: 2.6, y: 1.1, emi: .42, mat: mount, legs: false});
      g.position.set(Math.cos(a) * 45.4, 0, Math.sin(a) * 45.4); g.rotation.y = -Math.PI / 2 - a; int.add(g); photos.push(ph);
    });
    const ghost = new THREE.Mesh(K.plane, new THREE.MeshBasicMaterial({transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false})); ghost.visible = false; int.add(ghost);
    // doors: daylight back out, and the gate onward
    const out = new THREE.Mesh(K.plane, new THREE.MeshBasicMaterial({color: new THREE.Color('#d7dde2').multiplyScalar(1.5)})); out.scale.set(4.6, 7, 1); out.position.set(0, 3.5, 46.2); out.rotation.y = Math.PI; int.add(out);
    for (const x of [-3, 3]) { const p = new THREE.Mesh(K.box, Wm.m); p.scale.set(1, 7.6, 1.4); p.position.set(x, 3.8, 45.6); int.add(p); }
    const gt = gate('#f2efe9', '०४ Archive', Wm.m, .8); gt.g.position.set(0, 0, -44.6); int.add(gt.g);
    let inside = false, flash = 0, nextFlash = 3, gId = null, gT = 0, lock = false;
    const side = v => { inside = v; ext.visible = !v; int.visible = v; ctx.env(v ? ENV_IN : ENV_EXT); sky.u.flash.value = 0; };
    side(false);
    const ip = [new THREE.Vector3(0, 1.8, 40), new THREE.Vector3(0, 40, 0)];
    return {group: G, photos, spawn: {x: 0, z: 190, yaw: 0, pitch: .1},
      floor(x, z) { if (inside) return 0; const r = Math.hypot(x, z); if (r < 85) return 1.2; if (z > 85 && z < 91.5 && Math.abs(x) < 5) return 1.2 * (91.5 - z) / 6.5; return 0; },
      collide(p) {
        const r = Math.hypot(p.x, p.z);
        if (!inside) {
          const inDoor = Math.abs(p.x) < 2.4 && p.z > 0;
          if (r < 79.6 && !(inDoor && r > 77.5)) { p.x *= 79.6 / r; p.z *= 79.6 / r; }
          if (r > 260) { p.x *= 260 / r; p.z *= 260 / r; }
          return;
        }
        const door = Math.abs(p.x) < 2.6;
        const lim = door ? 45.5 : 43.6; if (r > lim) { p.x *= lim / r; p.z *= lim / r; }
        if (r < 15.8) { p.x *= 15.8 / r; p.z *= 15.8 / r; }
        for (let k = 0; k < 48; k++) { if (k === 12 || k === 36) continue; const a = k / 48 * TAU, x = Math.cos(a) * 41.2, z = Math.sin(a) * 41.2, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 1.1) { p.x = x + dx / d * 1.1; p.z = z + dz / d * 1.1; } }
      },
      update(dt, t, beat, focus, pos) {
        sky.u.t.value = t; gt.u.t.value = t;
        if (!inside) {
          nextFlash -= dt;
          if (nextFlash < 0 || (beat > .9 && flash < .05 && Math.random() < .03)) { flash = 1; nextFlash = 5 + Math.random() * 10; ctx.thunder?.(); }
          flash = Math.max(0, flash - dt * (flash > .5 ? 5 : 1.6));
          const fl = flash * (.6 + .4 * Math.sin(t * 57)); sky.u.flash.value = fl * .9; sun.intensity = 1.8 + fl * 5; hemi.intensity = .6 + fl * 1.4;
          if (!lock && Math.abs(pos.x) < 2.4 && pos.z < 80.2 && pos.z > 70) { lock = true; ctx.fade(() => { side(true); ctx.place(0, 41, 0); }).then(() => lock = false); }
          return;
        }
        shaftM.uniforms.t.value = t; shaftM.uniforms.k.value = .42 + beat * .3; spot.intensity = 7 + beat * 5;
        const a = dg.attributes.position; for (let i = 0; i < dustN; i++) { let y = a.getY(i) + dt * (.25 + (i % 7) * .05); if (y > 128) y = 0; a.setY(i, y); } a.needsUpdate = true; dust.rotation.y += dt * .015;
        // afterimage: the last frame you held stays in the shaft
        if (focus && focus.userData.id === gId) gT += dt; else { gId = focus ? focus.userData.id : null; gT = 0; }
        const want = gT > .9 && focus ? .45 : 0, gm = ghost.material;
        if (want && gm.map !== focus.material.map) { gm.map = focus.material.map; gm.needsUpdate = true; const ar = gm.map.userData.aspect || 1.5; ghost.scale.set(13 * ar, 13, 1); }
        gm.opacity += (want - gm.opacity) * Math.min(1, dt * (want ? 1.4 : .14)); ghost.visible = gm.opacity > .004 && !!gm.map;
        const dl = Math.hypot(pos.x, pos.z) || 1; ghost.position.set(pos.x / dl * 9, 26, pos.z / dl * 9); ghost.lookAt(pos.x, 26, pos.z);
        if (!lock && pos.z > 44.3 && Math.abs(pos.x) < 2.6) { lock = true; ctx.fade(() => { side(false); ctx.place(0, 94, Math.PI); }).then(() => lock = false); }
        if (!lock && pos.z < -43.2 && Math.abs(pos.x) < 3) { lock = true; ctx.go(3); }
      },
      tour: () => inside ? [[[0, 1.8, 38], [0, 40, 0]], [[30, 6, 20], [0, 60, 0]], [[0, 30, -30], [0, 90, 0]], [[-25, 60, 0], [0, 130, 0]], [[0, 100, 25], [0, 0, 0]], [[22, 20, 0], [0, 0, 0]]]
        : [[[0, 2, 200], [0, 30, 0]], [[110, 8, 140], [0, 35, 0]], [[160, 40, 0], [0, 40, 0]], [[90, 95, -110], [0, 50, 0]], [[-120, 20, -60], [0, 40, 0]], [[-90, 3, 120], [0, 25, 0]]]};
  }};

/* =================================================================== */
/* ०४ ARCHIVE — the light table, under the Ring.                        */
/* =================================================================== */
const ARCH = [2, 22, 163, 480, 320, 872, 715, 689, 217, 495, 253, 251, 4, 5, 77, 84, 90, 131, 146, 187, 191, 196, 213, 222, 223, 235, 242, 260, 274, 285, 288, 292, 313, 319, 333, 417, 430, 454, 466, 494, 504, 515, 517, 523, 527, 544, 589, 626, 645, 660, 680, 704, 729, 772, 779, 780, 792, 806, 808, 844, 850, 884, 894, 906, 915];
const W4 = {slug: 'archive', num: '०४', name: 'Archive', acc: '#f2efe9',
  line: 'The light table. Everything else, held up to the light, under the Ring. Load a set and it answers.',
  build(ctx) {
    const K = kit(), G = new THREE.Group();
    const sky = makeSky({top: '#000000', hor: '#0b0b0d', bot: '#000000', cloud: 0, stars: .35, sunSize: .00001}); G.add(sky.mesh);
    ctx.env({fog: '#060607', density: .0085, exp: .95, bloom: .45, th: 1.05, tint: [1.02, 1, .97], grain: .07});
    const grid = gridTex(); grid.repeat.set(300, 300);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({color: '#d9d3c8', map: grid, emissive: '#fff5e8', emissiveMap: grid, emissiveIntensity: .3, roughness: .35}));
    floor.rotation.x = -Math.PI / 2; G.add(floor);
    G.add(new THREE.HemisphereLight('#101012', '#f4ece0', 1.2));
    const mount = new THREE.MeshStandardMaterial({color: '#f2efe9', roughness: .7}), photos = [], slides = [], blob = blobTex(), q = rng(12);
    const bm = new THREE.MeshBasicMaterial({map: blob, transparent: true, depthWrite: false, color: '#000'});
    ARCH.forEach((id, i) => {
      const a = i * 2.39996 + .5, r = 12 + 4.7 * Math.sqrt(i), {g, ph} = panel(ctx, id, `#${id} · archive`, {h: 2.1, y: .7, emi: .55, mat: mount, legs: false});
      g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 5); g.rotation.y = (q() - .5) * .6; G.add(g); photos.push(ph);
      const sh = new THREE.Mesh(K.plane, bm); sh.rotation.x = -Math.PI / 2; sh.scale.set(4.4, 1.6, 1); sh.position.set(g.position.x, .02, g.position.z); sh.rotation.z = -g.rotation.y; G.add(sh);
      slides.push({g, x: g.position.x, z: g.position.z, k: q() * TAU});
    });
    // the Ring: three counter-turning rings of shrines, backlit
    const R = new THREE.Group(); R.position.set(0, 105, -230); G.add(R);
    const D = mats(stoneTex({h: 30, s: 8, l: 26, rows: 8, cols: 4, carve: .4, seed: 41}), {fog: false}), o = new THREE.Object3D(), rings = [];
    [[120, 78, 0, 6], [132, 86, -6, 5.4], [100, 70, 5, 5]].forEach(([n, rad, z, s]) => {
      const m = new THREE.InstancedMesh(K.shrine, D.vc, n);
      for (let i = 0; i < n; i++) { const a = i / n * TAU; o.position.set(Math.cos(a) * rad, Math.sin(a) * rad, z); o.rotation.set(0, 0, a - Math.PI / 2); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
      const g = new THREE.Group(); g.add(m); R.add(g); rings.push(g);
    });
    const discM = new THREE.MeshBasicMaterial({color: '#fff3dd', fog: false}); const disc = new THREE.Mesh(new THREE.CircleGeometry(62, 96), discM); disc.position.z = -24; R.add(disc);
    const halo = new THREE.Mesh(new THREE.RingGeometry(95, 97, 128), new THREE.MeshBasicMaterial({color: '#ffd9a8', transparent: true, opacity: .25, fog: false, blending: THREE.AdditiveBlending, depthWrite: false})); halo.position.z = -25; R.add(halo);
    const rimL = new THREE.PointLight('#ffe2bf', 2.6, 0, 0); rimL.position.set(0, -10, 45); R.add(rimL);
    const dm = mats(stoneTex({h: 30, s: 6, l: 32, seed: 42}));
    const gt = gate('#ffb46b', '०१ A day of light', dm.m); gt.g.position.set(0, 0, 96); gt.g.rotation.y = Math.PI; G.add(gt.g);
    return {group: G, photos, spawn: {x: 0, z: 80, yaw: 0, pitch: .06}, gate: {x: 0, z: 96, r: 2.6, to: 0},
      collide(p) {
        const r = Math.hypot(p.x, p.z); if (r > 150) { p.x *= 150 / r; p.z *= 150 / r; }
        for (const s of slides) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz); if (d < 1.4) { p.x = s.x + dx / d * 1.4; p.z = s.z + dz / d * 1.4; } }
      },
      update(dt, t, beat, focus, pos, level) {
        sky.u.t.value = t; gt.u.t.value = t;
        rings[0].rotation.z += dt * (.02 + beat * .25); rings[1].rotation.z -= dt * (.013 + beat * .12); rings[2].rotation.z += dt * (.03 + beat * .35);
        discM.color.setRGB(1, .95, .87).multiplyScalar(.8 + beat * 1.6 + level * .6); halo.material.opacity = .5 + beat * .5;
        slides.forEach(s => s.g.position.y = Math.sin(t * .5 + s.k) * .08);
      },
      tour: () => [[[0, 2, 70], [0, 60, -230]], [[30, 1.6, 30], [0, 2, 0]], [[-20, 1.6, -10], [0, 4, -60]], [[-40, 6, -60], [0, 100, -230]], [[0, 25, -120], [0, 105, -230]], [[40, 10, 20], [0, 30, -200]]]};
  }};

export const WORLDS = [W1, W2, W3, W4];
