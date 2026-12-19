import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {WORLDS, DV} from './worlds.js?v=10';

const $ = i => document.getElementById(i), sleep = ms => new Promise(r => setTimeout(r, ms));
const cv = $('c'), body = document.body;

/* ---------- renderer and the film look ---------- */
const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true, powerPreference: 'high-performance'});
let pr = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .1, 5000); scene.add(camera);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .5, .55, .88); composer.addPass(bloom);
composer.addPass(new OutputPass());
const film = new ShaderPass({
  uniforms: {tDiffuse: {value: null}, t: {value: 0}, grain: {value: .06}, vig: {value: 1.1}, tint: {value: new THREE.Color(1, 1, 1)}},
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse;uniform float t,grain,vig;uniform vec3 tint;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec4 c=texture2D(tDiffuse,vUv);c.rgb*=tint;vec2 q=vUv-.5;c.rgb*=1.-dot(q,q)*vig;c.rgb+=(h(vUv*vec2(1789.,911.)+fract(t))-.5)*grain;gl_FragColor=c;}`});
composer.addPass(film);

/* ---------- loading ---------- */
const mgr = new THREE.LoadingManager(); let loading = false;
mgr.onStart = () => loading = true; mgr.onLoad = () => loading = false;
mgr.onProgress = (u, l, t) => { $('devN').textContent = String(Math.round(l / t * 100)).padStart(3, '0').replace(/\d/g, d => '०१२३४५६७८९'[d]); };
const TL = new THREE.TextureLoader(mgr), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

/* ---------- audio: a drone per world, or your DJ sets ---------- */
const A = {
  ctx: null, master: null, an: null, bins: null, drone: null, files: [], el: null, beat: 0, level: 0, avg: 0, muted: false,
  init() {
    if (this.ctx) return this.ctx.resume();
    const C = new (window.AudioContext || window.webkitAudioContext)(); this.ctx = C;
    this.master = C.createGain(); this.an = C.createAnalyser(); this.an.fftSize = 1024; this.bins = new Uint8Array(this.an.frequencyBinCount);
    this.master.connect(this.an); this.an.connect(C.destination);
  },
  noise(sec = 2) { const C = this.ctx, b = C.createBuffer(1, C.sampleRate * sec, C.sampleRate), d = b.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; return b; },
  droneFor(i) {
    const C = this.ctx; if (!C) return;
    const old = this.drone; if (old) { old.g.gain.setTargetAtTime(0, C.currentTime, .8); setTimeout(() => old.nodes.forEach(n => { try { n.stop(); } catch (e) {} }), 5000); }
    const f = [55, 46.25, 41.2, 61.74][i], g = C.createGain(), lp = C.createBiquadFilter(), nodes = [];
    g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = [700, 420, 520, 900][i]; lp.Q.value = .7; lp.connect(g); g.connect(this.master);
    [[f, 'triangle', .2], [f * 1.5, 'sine', .07], [f * 2.01, 'sine', .06], [f * .5, 'sine', .22], [f * 3.02, 'sine', .025]].forEach(([fr, ty, v]) => {
      const o = C.createOscillator(), og = C.createGain(); o.type = ty; o.frequency.value = fr; og.gain.value = v; o.connect(og); og.connect(lp); o.start(); nodes.push(o);
    });
    const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = .07; lg.gain.value = lp.frequency.value * .45; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); nodes.push(lfo);
    const ns = C.createBufferSource(), bp = C.createBiquadFilter(), ng = C.createGain(); ns.buffer = this.noise(); ns.loop = true;
    bp.type = 'bandpass'; bp.frequency.value = [500, 380, 300, 900][i]; bp.Q.value = .6; ng.gain.value = [.03, .09, .11, .015][i];
    ns.connect(bp); bp.connect(ng); ng.connect(g); ns.start(); nodes.push(ns);
    g.gain.setTargetAtTime(this.playing() ? 0 : .55, C.currentTime, 1.5);
    this.drone = {g, nodes};
  },
  thunder() {
    const C = this.ctx; if (!C || this.playing()) return;
    const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(), t = C.currentTime + .25 + Math.random() * .8;
    s.buffer = this.noise(4); f.type = 'lowpass'; f.frequency.value = 160; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9, t + .08); g.gain.exponentialRampToValueAtTime(.001, t + 3.5);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 4);
  },
  playing() { return this.el && !this.el.paused; },
  load(files) {
    this.files = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(f.name)); if (!this.files.length) return;
    this.init();
    if (!this.el) { this.el = new Audio(); this.el.loop = true; this.ctx.createMediaElementSource(this.el).connect(this.master); }
    this.playFor(WI < 0 ? 0 : WI);
  },
  playFor(i) {
    if (!this.files.length || !this.el) return;
    const f = this.files[i % this.files.length];
    if (this.el.dataset.name !== f.name) { if (this.el.src) URL.revokeObjectURL(this.el.src); this.el.src = URL.createObjectURL(f); this.el.dataset.name = f.name; }
    this.el.play().then(() => { if (this.drone) this.drone.g.gain.setTargetAtTime(0, this.ctx.currentTime, .6); }).catch(() => {});
    $('now').textContent = 'Playing ' + f.name.replace(/\.[^.]+$/, '');
  },
  mute() {
    if (!this.ctx) return; this.muted = !this.muted;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, .1); $('mute').textContent = this.muted ? 'Sound off' : 'Sound on';
  },
  tick(dt) {
    if (!this.an) return; this.an.getByteFrequencyData(this.bins);
    let b = 0; for (let k = 1; k < 5; k++) b += this.bins[k]; b /= 4 * 255;
    this.avg += (b - this.avg) * Math.min(1, dt * 1.5);
    this.beat = Math.min(1, Math.max(Math.max(0, b - this.avg * 1.08) * 5, this.beat - dt * 2.4)); this.level = b;
  }
};

/* ---------- player ---------- */
const P = {pos: new THREE.Vector3(), yaw: 0, pitch: 0, vel: new THREE.Vector3(), bob: 0}, keys = {}, joy = {x: 0, y: 0};
let W = null, WI = -1, busy = false, cine = null, started = false, focus = null, attached = [];
const look = (dx, dy) => { P.yaw -= dx * .0024; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * .0024)); };

const ctx = {
  scene, camera, renderer,
  tex(id) {
    const t = TL.load(`p/${id}.jpg`, t => { t.userData.aspect = t.image.width / t.image.height; t.userData.onAspect?.(t.userData.aspect); });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
  },
  env(o) {
    scene.fog = new THREE.FogExp2(o.fog, o.density); renderer.toneMappingExposure = o.exp; ctx.bloomBase = o.bloom; bloom.threshold = o.th ?? .88;
    film.uniforms.tint.value.setRGB(...(o.tint || [1, 1, 1])); film.uniforms.grain.value = o.grain ?? .06;
  },
  bloomBase: .5,
  attach(o) { camera.add(o); attached.push(o); },
  hour(t, n, c) { $('hourbox').hidden = false; $('hourT').textContent = t; $('hourN').textContent = n; document.documentElement.style.setProperty('--acc', c); },
  fade: fn => transition(fn),
  go: i => go(i),
  place(x, z, yaw) { P.pos.set(x, (W?.floor?.(x, z) ?? 0) + 1.7, z); P.yaw = yaw; P.pitch = 0; P.vel.set(0, 0, 0); },
  thunder: () => A.thunder()
};

/* ---------- worlds ---------- */
function disposeTree(o) {
  o.traverse(m => {
    if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose();
    if (m.isInstancedMesh) m.dispose();
    if (m.isLight && m.shadow?.map) m.shadow.dispose();
    const ms = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    ms.forEach(mt => { for (const k in mt) if (mt[k]?.isTexture) mt[k].dispose(); if (mt.uniforms) for (const k in mt.uniforms) mt.uniforms[k].value?.isTexture && mt.uniforms[k].value.dispose(); mt.dispose(); });
  });
}
async function transition(fn) {
  $('fade').classList.add('on'); await sleep(650); await fn(); await sleep(150); $('fade').classList.remove('on');
}
async function go(i) {
  if (busy) return; busy = true; i = (i + WORLDS.length) % WORLDS.length; cine = null; body.classList.remove('cine');
  const def = WORLDS[i];
  $('fadeN').textContent = `${def.num} ${def.name}`;
  await transition(async () => {
    if (W) { scene.remove(W.group); disposeTree(W.group); }
    attached.splice(0).forEach(o => { camera.remove(o); o.dispose?.(); });
    $('hourbox').hidden = true; document.documentElement.style.setProperty('--acc', def.acc);
    await document.fonts.ready;
    WI = i; W = def.build(ctx); scene.add(W.group);
    ctx.place(W.spawn.x, W.spawn.z, W.spawn.yaw); P.pitch = W.spawn.pitch || 0;
    [...$('rail').children].forEach((b, k) => b.classList.toggle('on', k === i));
    history.replaceState(null, '', '#' + def.slug);
    A.droneFor(i); A.playFor(i);
    renderer.compile(scene, camera);
    const t0 = performance.now(); while (loading && performance.now() - t0 < 4000) await sleep(100);
    fps.n = fps.acc = 0;
  });
  const T = $('title'); $('tNum').textContent = def.num; $('tName').textContent = def.name; $('tLine').textContent = def.line;
  T.classList.add('on'); clearTimeout(T._t); T._t = setTimeout(() => T.classList.remove('on'), 4200);
  busy = false;
}

/* ---------- photographs ---------- */
const ray = new THREE.Raycaster(); ray.far = 45;
const shown = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
function pick(cx, cy) {
  if (!W) return null;
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1), camera);
  return ray.intersectObjects(W.photos.filter(shown), false)[0]?.object || null;
}
let lbI = -1;
function openPhoto(m) { lbI = W.photos.indexOf(m); if (document.pointerLockElement) document.exitPointerLock(); showLB(); }
function showLB() { const m = W.photos[lbI]; $('lbImg').src = `p/${m.userData.id}.jpg`; $('lbCap').textContent = m.userData.cap; $('lb').hidden = false; }
function stepLB(d) { lbI = (lbI + d + W.photos.length) % W.photos.length; showLB(); }
const closeLB = () => { $('lb').hidden = true; };
$('lbX').onclick = closeLB; $('lbP').onclick = () => stepLB(-1); $('lbN').onclick = () => stepLB(1);
$('lb').addEventListener('click', e => { if (e.target.id === 'lb') closeLB(); });

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
function nearest() {
  if (!W) return null; camera.getWorldDirection(fwd); let best = null, bs = 0;
  for (const m of W.photos) {
    if (!shown(m)) continue; m.getWorldPosition(tmp); tmp.sub(camera.position); const d = tmp.length(); if (d > 8.5) continue;
    const s = tmp.dot(fwd) / d - d * .02; if (s > .62 && s > bs) { bs = s; best = m; }
  }
  return best;
}

/* ---------- input ---------- */
addEventListener('keydown', e => {
  if (!started) return; const k = e.code;
  if (!$('lb').hidden) { if (k === 'Escape') closeLB(); if (k === 'ArrowRight') stepLB(1); if (k === 'ArrowLeft') stepLB(-1); return; }
  keys[k] = true;
  if (/^Digit[1-4]$/.test(k)) go(+k.slice(5) - 1);
  else if (k === 'KeyC') toggleCine();
  else if (k === 'KeyH') body.classList.toggle('bare');
  else if (k === 'KeyM') A.mute();
  else if (k === 'Enter' && focus) openPhoto(focus);
  else W?.onKey?.(k);
  if (/^Arrow|^Space$/.test(k)) e.preventDefault();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let drag = null, moved = 0;
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') return;
  if (document.pointerLockElement === cv) { const m = pick(innerWidth / 2, innerHeight / 2); if (m) openPhoto(m); return; }
  drag = {x: e.clientX, y: e.clientY}; moved = 0;
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  if (document.pointerLockElement === cv) { look(e.movementX, e.movementY); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); look(dx, dy); }
  else if (started) cv.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : '';
});
addEventListener('pointerup', e => {
  if (!drag) return; drag = null; if (moved > 6) return;
  const m = pick(e.clientX, e.clientY);
  if (m) openPhoto(m); else if (!cine) { try { const p = cv.requestPointerLock(); p?.catch?.(() => {}); } catch (err) {} }
});
document.addEventListener('pointerlockchange', () => body.classList.toggle('locked', document.pointerLockElement === cv));
cv.addEventListener('wheel', e => { W?.onWheel?.(e.deltaY); e.preventDefault(); }, {passive: false});
// touch: left side walks, right side looks, a tap opens a photograph
const touches = new Map();
cv.addEventListener('touchstart', e => { for (const t of e.changedTouches) touches.set(t.identifier, {x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, left: t.clientX < innerWidth * .4, t0: performance.now()}); e.preventDefault(); }, {passive: false});
cv.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    const s = touches.get(t.identifier); if (!s) continue;
    if (s.left) { joy.x = Math.max(-1, Math.min(1, (t.clientX - s.sx) / 60)); joy.y = Math.max(-1, Math.min(1, (t.clientY - s.sy) / 60)); }
    else look((t.clientX - s.x) * 1.4, (t.clientY - s.y) * 1.4);
    s.x = t.clientX; s.y = t.clientY;
  }
  e.preventDefault();
}, {passive: false});
cv.addEventListener('touchend', e => {
  for (const t of e.changedTouches) {
    const s = touches.get(t.identifier); touches.delete(t.identifier); if (!s) continue;
    if (s.left) joy.x = joy.y = 0;
    else if (performance.now() - s.t0 < 300 && Math.hypot(t.clientX - s.sx, t.clientY - s.sy) < 10) { const m = pick(t.clientX, t.clientY); if (m) openPhoto(m); }
  }
});
$('rail').innerHTML = WORLDS.map((w, i) => `<button data-i="${i}">${w.num} ${w.name}</button>`).join('');
$('rail').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); });
$('sets').addEventListener('change', e => A.load(e.target.files));
$('sets2').addEventListener('change', e => A.load(e.target.files));
$('mute').onclick = () => A.mute();
$('cineB').onclick = () => toggleCine();
addEventListener('hashchange', () => { const i = WORLDS.findIndex(w => '#' + w.slug === location.hash); if (started && i >= 0 && i !== WI) go(i); });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

/* ---------- cinematic camera for screen recording ---------- */
function toggleCine() {
  if (cine) { cine = null; body.classList.remove('cine'); return; }
  const T = W?.tour?.(); if (!T) return;
  const c = (k) => new THREE.CatmullRomCurve3(T.map(e => new THREE.Vector3(...e[k])), true, 'centripetal');
  cine = {p: c(0), l: c(1), u: 0, dur: T.length * 10}; body.classList.add('cine');
  if (document.pointerLockElement) document.exitPointerLock();
}

/* ---------- loop ---------- */
const clock = new THREE.Clock(), fps = {acc: 0, n: 0, step: 0};
let time = 0, fcount = 0;
function move(dt) {
  if (!$('lb').hidden) return;
  let f = 0, s = 0;
  if (keys.KeyW || keys.ArrowUp) f++; if (keys.KeyS || keys.ArrowDown) f--; if (keys.KeyD || keys.ArrowRight) s++; if (keys.KeyA || keys.ArrowLeft) s--;
  f -= joy.y; s += joy.x;
  const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
  const sp = keys.ShiftLeft || keys.ShiftRight ? 16 : 6, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), k = Math.min(1, dt * 8);
  P.vel.x += ((-sn * f + cs * s) * sp - P.vel.x) * k; P.vel.z += ((-cs * f - sn * s) * sp - P.vel.z) * k;
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; W.collide(P.pos);
  const v = Math.hypot(P.vel.x, P.vel.z); P.bob += v * dt * 1.6;
  const gy = (W.floor?.(P.pos.x, P.pos.z) ?? 0) + 1.7; P.pos.y += (gy - P.pos.y) * Math.min(1, dt * 10);
  camera.position.set(P.pos.x, P.pos.y + Math.sin(P.bob) * .035 * Math.min(1, v / 6), P.pos.z);
  camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
  if (W.gate && !busy && Math.hypot(P.pos.x - W.gate.x, P.pos.z - W.gate.z) < W.gate.r) go(W.gate.to);
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), .05); time += dt;
  if (!W) { composer.render(); return; }
  if (cine) { cine.u = (cine.u + dt / cine.dur) % 1; camera.position.copy(cine.p.getPointAt(cine.u)); camera.lookAt(cine.l.getPointAt(cine.u)); }
  else move(dt);
  A.tick(dt);
  if (++fcount % 4 === 0) {
    focus = cine ? null : nearest();
    const cap = $('cap'); if (focus) { cap.textContent = focus.userData.cap + ' · click to open'; cap.classList.add('on'); } else cap.classList.remove('on');
    if (document.pointerLockElement === cv) $('reticle').classList.toggle('hot', !!pick(innerWidth / 2, innerHeight / 2));
  }
  W.update?.(dt, time, A.beat, focus, P.pos, A.level);
  bloom.strength = ctx.bloomBase + A.beat * .35;
  film.uniforms.t.value = time;
  composer.render();
  // keep it smooth: step quality down once or twice if the frame rate sags
  if (!busy && $('lb').hidden) {
    fps.acc += dt; fps.n++;
    if (fps.n === 180) {
      if (fps.n / fps.acc < 38 && fps.step < 2) {
        fps.step++;
        if (fps.step === 1) { pr = 1; renderer.setPixelRatio(1); composer.setPixelRatio(1); }
        else { bloom.enabled = false; }
      }
      fps.n = fps.acc = 0;
    }
  }
}
frame();

/* ---------- start ---------- */
$('go').onclick = () => {
  A.init(); started = true; $('intro').classList.add('gone');
  const i = WORLDS.findIndex(w => '#' + w.slug === location.hash);
  go(i < 0 ? 0 : i);
};
$('go').disabled = false; $('go').textContent = 'Enter the exhibition';
window.__ex = {P, go, get W() { return W; }, renderer, fps};
