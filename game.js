'use strict';
/* =========================================================
   MOTO RUN — endless runner pseudo-3D (canvas 2D, sans dépendance)
   ========================================================= */
(function () {
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- Données ---------- */
const DIFFS = {
  easy:   { name: 'Facile',    color: '#35d07f', base: 11, max: 22, acc: .25, gap: 1.6,  dens: .3 },
  normal: { name: 'Normal',    color: '#ffb11b', base: 14, max: 28, acc: .35, gap: 1.3,  dens: .55 },
  hard:   { name: 'Difficile', color: '#ff4d4d', base: 18, max: 38, acc: .55, gap: 1.0,  dens: .85 }
};
const BIKES = [
  { name: 'Falcon', type: 'sport',   perk: 'Sportive',        price: 0,    body: '#e5322d', trim: '#15151a', handling: 13, magnet: .20 },
  { name: 'Storm',  type: 'naked',   perk: 'Polyvalente',     price: 400,  body: '#2a6fe0', trim: '#0e1a2c', handling: 12, magnet: .24 },
  { name: 'Viper',  type: 'cross',   perk: 'Très agile',      price: 900,  body: '#5fd12a', trim: '#10200a', handling: 16, magnet: .20 },
  { name: 'Shadow', type: 'cruiser', perk: 'Aimant pièces',   price: 1600, body: '#1b1b20', trim: '#d4a72c', handling: 10, magnet: .38 }
];
const TRACKS = {
  jungle: { name: 'Forêt tropicale',   price: 0,    skyTop: '#4fb0e5', skyBot: '#dff3cf', ground: '#33803c', groundB: '#2c7335', road: '#b99565', roadB: '#ac895b', rumbleA: '#9a9a8c', rumbleB: '#77786d', line: '#8f6f45', fog: '#d3eecf', slab: true, obs: ['crate', 'crate', 'barrier', 'rock', 'truck'] },
  city:   { name: 'Ville',             price: 500,  skyTop: '#5aa9ea', skyBot: '#e1f0ff', ground: '#6a6e74', groundB: '#61656b', road: '#4b4f56', roadB: '#44484f', rumbleA: '#e9e9e9', rumbleB: '#a9adb4', line: '#f2f2f2', fog: '#d4e6f7', obs: ['car', 'car', 'truck', 'bus', 'barrier', 'cone'] },
  desert: { name: 'Canyon désertique', price: 1000, skyTop: '#69aee6', skyBot: '#f8ead2', ground: '#d9a763', groundB: '#cf9c58', road: '#7d7c7a', roadB: '#757471', rumbleA: '#f4f4f4', rumbleB: '#d0d0d0', line: '#f4f4f4', fog: '#f4e5c8', obs: ['rock', 'crate', 'barrier', 'rock'] },
  coast:  { name: 'Route côtière',     price: 1500, skyTop: '#5db4f0', skyBot: '#e8f4fb', ground: '#e2c993', groundB: '#d8bf89', road: '#74767b', roadB: '#6c6e74', rumbleA: '#f5f5f5', rumbleB: '#d2d4d8', line: '#f4f4f4', fog: '#e4f1f7', obs: ['car', 'car', 'truck', 'barrier', 'rock', 'cone'] }
};
// Décors : une image plein écran par piste (ciel, côtés ET route), sans coupure
const MODEL = {
  jungle: { hf: .375, dx: .05, tex: [.42, .55, .70, .72], line: false },
  city:   { hf: .385, tex: [.33, .80, .45, .96], line: true },
  desert: { hf: .335, tex: [.56, .78, .80, .96], line: true },
  coast:  { hf: .335, tex: [.47, .56, .55, .68], line: true }
};
const models = {}; let mbg = null, rtex = null; const mPad = 150, TEXL = 4;
for (const id in MODEL) { const im = new Image(); im.onload = () => { models[id] = im; if (save.track === id) { buildBG(); if (mode === 'menu') newRun(true); } }; im.src = `assets/m-${id}.jpg`; }
const mdl = () => models[save.track] && MODEL[save.track];
const OBS = {
  crate:   { w: .34, h: .34, d: .34 },
  barrier: { w: .46, h: .24, d: .10 },
  truck:   { w: .42, h: .70, d: 1.7 },
  car:     { w: .36, h: .28, d: .9 },
  rock:    { w: .40, h: .30, d: .35 },
  bus:     { w: .46, h: .78, d: 2.4 },
  cone:    { w: .22, h: .28, d: .22 }
};

/* ---------- Sauvegarde ---------- */
const KEY = 'motorun.v2';
const DEF = { coins: 0, best: { easy: 0, normal: 0, hard: 0 }, bike: 0, bikes: [0], tracks: ['jungle'], track: 'jungle', diff: 'normal', muted: false };
const TEST_UNLOCK_ALL = true; // TODO : remettre false après les tests pour réactiver les achats
let save = loadSave();
function loadSave() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  const d = JSON.parse(JSON.stringify(DEF));
  const o = Object.assign(d, s, { best: Object.assign(d.best, s.best || {}) });
  if (TEST_UNLOCK_ALL) { o.bikes = BIKES.map((_, i) => i); o.tracks = Object.keys(TRACKS); }
  return o;
}
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }

/* ---------- Canvas / projection ---------- */
const cvs = $('#game'), ctx = cvs.getContext('2d');
let W = 540, H = 960, sc = 1, hor = 290, F = 620, camH = 1.8, bg = null, bgW = 0;
const ZP = 2.2, ZN = 1.0, ZF = 72, RW = .75, LANE = .5;
let camX = 0, bend = 0, bendT = 0;
const PX = (x, z) => { const q = Math.max(0, z - ZP); return W / 2 + (x - camX) * F / z + bend * .06 * q * q; };
const PY = (z, y) => hor + (camH - (y || 0)) * F / z;

function resize() {
  const r = $('#stage').getBoundingClientRect(); if (!r.width) return;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  W = 540; H = Math.round(W * r.height / r.width);
  cvs.width = Math.round(r.width * dpr); cvs.height = Math.round(r.height * dpr);
  sc = cvs.width / W;
  buildBG();
}

/* ---------- Couleurs ---------- */
const shadeCache = {};
function shade(hex, f) {
  const k = hex + f; if (shadeCache[k]) return shadeCache[k];
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255), g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255), b = clamp(Math.round((n & 255) * f), 0, 255);
  return shadeCache[k] = `rgb(${r},${g},${b})`;
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else { r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  g.fill();
}
function poly(g, pts, fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }

/* ---------- Décors de fond (pré-rendus) ---------- */
function layout() { hor = Math.round(H * (mdl() ? MODEL[save.track].hf : .30)); F = W * 1.15; camH = (H * .83 - hor) / (F / ZP); }
function buildModel() {
  mbg = rtex = null; const im = models[save.track], M = MODEL[save.track]; if (!im) return;
  const s = Math.max(W / im.width, H / im.height), dw = im.width * s, dh = im.height * s, GW = W + 2 * mPad, x0 = GW / 2 - dw / 2 + (M.dx || 0) * W, y0 = -Math.max(0, Math.min(dh - H, M.hf * dh - hor));
  mbg = document.createElement('canvas'); mbg.width = Math.round(GW * sc); mbg.height = Math.round(H * sc);
  const g = mbg.getContext('2d'); g.scale(sc, sc);
  for (let i = -1; i <= 1; i++) { g.save(); if (i & 1) { g.translate(x0 + (i + 1) * dw, 0); g.scale(-1, 1); } else g.translate(x0 + i * dw, 0); g.drawImage(im, 0, y0, dw, dh); g.restore(); }
  // texture de route (mipmaps) découpée dans l'image
  const [a, b, c, d] = M.tex, sx = a * im.width, sw = (c - a) * im.width, sy = b * im.height, sh = (d - b) * im.height;
  rtex = [256, 128, 64, 32, 16].map(hh => { const k = document.createElement('canvas'); k.width = 128; k.height = hh; const kg = k.getContext('2d'); kg.imageSmoothingQuality = 'high'; kg.drawImage(im, sx, sy, sw, sh, 0, 0, 128, hh); return k; });
}
function buildBG() {
  layout(); buildModel(); if (mbg) { bg = null; return; }
  const rand = mulberry(save.track.length * 977 + 13);
  bgW = Math.round(W * 1.5);
  bg = document.createElement('canvas'); bg.width = Math.round(bgW * sc); bg.height = Math.round((hor + 6) * sc);
  const g = bg.getContext('2d'); g.scale(sc, sc);
  const hh = hor + 6;
  const ridge = (col, base, amp, step, flat) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, hh);
    for (let x = 0; x <= bgW + step; x += step) { let y = base - rand() * amp; if (flat) y = base - Math.round(rand() * 3) * amp / 3; g.lineTo(x, y); }
    g.lineTo(bgW, hh); g.closePath(); g.fill();
  };
  const glow = (x, y, r, c0) => { const q = g.createRadialGradient(x, y, 2, x, y, r); q.addColorStop(0, c0); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, bgW, hh); };
  if (save.track === 'jungle') {
    glow(bgW * .5, hh * .25, hh * .9, 'rgba(255,250,200,.9)');
    ridge('#6fbf9b', hh * .62, hh * .30, 34); ridge('#3f9a72', hh * .78, hh * .26, 26);
    const cx = bgW * .5; g.fillStyle = '#7b9a86';
    [[150, 26], [110, 24], [74, 22]].forEach(([w, h], i) => g.fillRect(cx - w / 2, hh * .84 - (i + 1) * h * .9, w, h));
    g.fillRect(cx - 18, hh * .84 - 96, 36, 22); poly(g, [cx - 24, hh * .84 - 96, cx, hh * .84 - 122, cx + 24, hh * .84 - 96], '#5f806d');
    [bgW * .3, bgW * .72].forEach(x => { const q = g.createLinearGradient(0, hh * .4, 0, hh * .88); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(210,240,255,.55)'); g.fillStyle = q; g.fillRect(x, hh * .4, 14, hh * .46); });
    // rayons de lumière + oiseaux
    g.fillStyle = 'rgba(255,255,210,.12)'; [[.35, 90], [.5, 130], [.62, 80]].forEach(([fx, w]) => poly(g, [bgW * fx, 0, bgW * fx + w, 0, bgW * fx + w * 2.2, hh, bgW * fx + w * 1.1, hh], 'rgba(255,255,210,.10)'));
    g.strokeStyle = 'rgba(30,50,40,.7)'; g.lineWidth = 2; [[.25, .2], [.28, .16], [.7, .22], [.74, .26], [.45, .12]].forEach(([fx, fy]) => { g.beginPath(); g.moveTo(bgW * fx - 8, hh * fy); g.quadraticCurveTo(bgW * fx - 3, hh * fy - 5, bgW * fx, hh * fy); g.quadraticCurveTo(bgW * fx + 3, hh * fy - 5, bgW * fx + 8, hh * fy); g.stroke(); });
    // canopée dense au premier plan
    for (const [col, base, sz] of [['#2d8a4e', .88, 26], ['#1f6f3d', .95, 22]]) { g.fillStyle = col; for (let x = -10; x < bgW; x += sz * .8) { g.beginPath(); g.arc(x, hh * base - rand() * hh * .08, sz * (.8 + rand() * .5), 0, 7); g.fill(); } }
    g.fillStyle = '#195a30'; g.fillRect(0, hh * .97, bgW, hh);
  } else if (save.track === 'city') {
    glow(bgW * .3, hh * .12, hh * .8, 'rgba(255,255,255,.9)');
    const towers = (col, maxH, minH, wMin, wMax, alpha) => {
      let x = -10; while (x < bgW) {
        const w = wMin + rand() * (wMax - wMin), h = hh * (minH + rand() * maxH);
        g.fillStyle = col; g.fillRect(x, hh - h, w, h);
        g.fillStyle = `rgba(255,255,255,${alpha})`;
        for (let yy = hh - h + 6; yy < hh - 6; yy += 8) g.fillRect(x + 3, yy, w - 6, 2);
        g.fillStyle = `rgba(20,50,90,${alpha})`; for (let xx = x + 8; xx < x + w - 4; xx += 10) g.fillRect(xx, hh - h + 4, 1.5, h - 8);
        x += w + rand() * 4;
      }
    };
    towers('#b4cde2', .55, .25, 26, 54, .35); towers('#8fb0cd', .42, .18, 26, 54, .3);
    g.fillStyle = '#8c97a3'; g.fillRect(0, hh * .8, bgW, hh * .05); g.fillStyle = '#6f7a86'; for (let x = 20; x < bgW; x += 130) g.fillRect(x, hh * .85, 10, hh * .15);
    towers('#6f93b5', .3, .1, 28, 60, .28);
    // antennes, grues et oiseaux
    g.strokeStyle = '#7e8c99'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const x = rand() * bgW, y = hh * (.35 + rand() * .25); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 26 - rand() * 20); g.stroke(); }
    g.strokeStyle = '#d98a1c'; g.lineWidth = 3; const cxx = bgW * .8; g.beginPath(); g.moveTo(cxx, hh * .75); g.lineTo(cxx, hh * .32); g.lineTo(cxx - 70, hh * .36); g.moveTo(cxx, hh * .32); g.lineTo(cxx + 40, hh * .36); g.stroke();
    g.strokeStyle = 'rgba(40,60,80,.7)'; g.lineWidth = 2; [[.3, .2], [.34, .17], [.66, .24]].forEach(([fx, fy]) => { g.beginPath(); g.moveTo(bgW * fx - 8, hh * fy); g.quadraticCurveTo(bgW * fx - 3, hh * fy - 5, bgW * fx, hh * fy); g.quadraticCurveTo(bgW * fx + 3, hh * fy - 5, bgW * fx + 8, hh * fy); g.stroke(); });
  } else {
    glow(bgW * .62, hh * .2, hh * .9, 'rgba(255,248,210,.95)');
    ridge('#e3b782', hh * .66, hh * .2, 60, true); ridge('#d29a62', hh * .8, hh * .2, 46, true);
    const cx = bgW * .42; g.fillStyle = '#c98e58';
    g.fillRect(cx - 110, hh * .42, 220, hh * .5); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(cx, hh * .78, 52, Math.PI, 0); g.lineTo(cx + 52, hh); g.lineTo(cx - 52, hh); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(cx - 110, hh * .58, 220, 3);
    // flèches rocheuses et mesas lointaines
    g.fillStyle = '#c4824d'; [[.12, 70, .5], [.2, 40, .58], [.74, 60, .52], [.9, 44, .6]].forEach(([fx, w, top]) => { g.fillRect(bgW * fx, hh * top, w, hh); g.fillStyle = 'rgba(0,0,0,.1)'; for (let i = 1; i < 6; i++) g.fillRect(bgW * fx, hh * top + i * hh * .07, w, 2); g.fillStyle = '#c4824d'; });
    g.strokeStyle = 'rgba(60,40,20,.6)'; g.lineWidth = 2; [[.35, .18], [.38, .22], [.6, .15]].forEach(([fx, fy]) => { g.beginPath(); g.moveTo(bgW * fx - 8, hh * fy); g.quadraticCurveTo(bgW * fx - 3, hh * fy - 5, bgW * fx, hh * fy); g.quadraticCurveTo(bgW * fx + 3, hh * fy - 5, bgW * fx + 8, hh * fy); g.stroke(); });
    ridge('#b97a46', hh * .94, hh * .15, 34, true);
  }
}

/* ---------- Audio (WebAudio, sans fichiers) ---------- */
const Sfx = {
  ctx: null,
  init() {
    if (this.ctx) return;
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try {
      const c = this.ctx = new A();
      this.master = c.createGain(); this.master.gain.value = save.muted ? 0 : .8; this.master.connect(c.destination);
      const o = c.createOscillator(); o.type = 'sawtooth';
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 600;
      this.eg = c.createGain(); this.eg.gain.value = 0;
      o.connect(this.lp); this.lp.connect(this.eg); this.eg.connect(this.master); o.start(); this.eng = o;
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = b;
      this.step = 0; this.timer = setInterval(() => this.music(), 150);
    } catch (e) { this.ctx = null; }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  setMuted(m) { if (this.master) this.master.gain.value = m ? 0 : .8; },
  engine(speed, on) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.eng.frequency.setTargetAtTime(38 + speed * 3.2, t, .08);
    this.lp.frequency.setTargetAtTime(380 + speed * 22, t, .1);
    this.eg.gain.setTargetAtTime(on ? .07 : 0, t, .12);
  },
  tone(f, dur, type, vol, f2) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol || .1, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .02);
  },
  burst(dur, vol, f0, f1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + .05);
  },
  coin() { this.tone(988, .07, 'square', .08); setTimeout(() => this.tone(1319, .14, 'square', .08), 60); },
  crash() { this.burst(.7, .9, 3000, 80); this.tone(110, .5, 'sawtooth', .18, 40); },
  nitro() { this.burst(.9, .5, 400, 5000); this.tone(180, .8, 'sawtooth', .08, 700); },
  buy() { this.tone(523, .09, 'triangle', .14); setTimeout(() => this.tone(784, .09, 'triangle', .14), 80); setTimeout(() => this.tone(1046, .2, 'triangle', .14), 160); },
  music() {
    if (!this.ctx || save.muted || mode !== 'play' || !S || S.dead) return;
    const pat = [0, 0, 7, 0, 5, 0, 10, 7], n = pat[this.step++ % pat.length], root = save.track === 'city' ? 49 : save.track === 'desert' ? 55 : save.track === 'coast' ? 52 : 46;
    this.tone(root * Math.pow(2, n / 12), .13, 'triangle', .1 * (S.boostK > .5 ? 1.4 : 1));
  }
};

/* ---------- Etat ---------- */
let mode = 'menu';           // menu | play | pause | over
let S = null;                // état de la course / démo
let last = 0;

function newRun(idle) {
  const T = TRACKS[save.track], D = DIFFS[save.diff];
  S = { idle, dist: 0, speed: idle ? 10 : D.base, x: 0, tx: 0, lean: 0, ents: [], nextRow: 22, nextDeco: 1, nextPost: 1, coins: 0, score: 0, nitro: 0, clouds: Array.from({ length: 6 }, (_, i) => ({ x: i * 150 + rnd(0, 60), y: rnd(.05, .6), k: rnd(.7, 1.3), v: rnd(3, 8) })), boostT: 0, boostK: 0, t: 0, shake: 0, flash: 0, parts: [], dead: false, overT: 0, grace: 1.6, bestBefore: save.best[save.diff] };
  camX = 0; bendT = rnd(0, 6);
  for (let z = 3; z < ZF; z += decoGap()) spawnDeco(z);
  const gp = postGap(); for (let z = 2; z < ZF; z += gp) spawnPost(z);
}
const postGap = () => save.track === 'jungle' ? 2.4 : save.track === 'city' ? 3.4 : save.track === 'coast' ? 3.2 : 5;

const decoGap = () => save.track === 'desert' ? rnd(1.6, 2.4) : save.track === 'coast' ? rnd(1.3, 2.1) : rnd(1.2, 2.0);
const rockShape = () => Array.from({ length: 7 }, (_, j) => [j, rnd(.65, 1)]);
function spawnDeco(z) {
  const t = save.track;
  if (mdl()) return; // le décor vient de l'image plein écran
  for (let i = 0; i < 3; i++) S.ents.push({ k: 'tuft', x: (Math.random() < .5 ? -1 : 1) * rnd(.95, 3), z: z + rnd(-1, 1), h: rnd(.08, .16), col: t === 'jungle' ? '#1f6a2e' : t === 'city' ? '#4d8a3e' : t === 'coast' ? '#8a9a52' : '#9c8a4a' });
  for (const side of [-1, 1]) {
    if (Math.random() < .12) continue;
    const r = Math.random(), z2 = z + rnd(-.4, .4);
    if (t === 'jungle') {
      if (r < .26) S.ents.push({ k: 'palm', x: side * rnd(1.0, 2.6), z: z2, h: rnd(1.1, 1.9), lean: rnd(-.14, .14) * side, rot: rnd(0, 6) });
      else if (r < .44) S.ents.push({ k: 'jtree', x: side * rnd(1.2, 2.4), z: z2, h: rnd(1.3, 2.1) });
      else if (r < .6) S.ents.push({ k: 'fern', x: side * rnd(.92, 1.4), z: z2, h: rnd(.3, .55) });
      else if (r < .72) S.ents.push({ k: 'temple', x: side * rnd(1.4, 2.1), z: z2, w: rnd(.9, 1.4), h: rnd(.9, 1.5), d: rnd(.9, 1.3), col: pick(['#9a8f70', '#8e8468', '#a39878']) });
      else if (r < .86) S.ents.push({ k: 'cliff', x: side * rnd(1.5, 2.2), z: z2, w: rnd(1, 1.6), h: rnd(1.4, 2.4), d: rnd(1.2, 1.8), col: pick(['#6f7a62', '#7a8268', '#657357']) });
      else S.ents.push({ k: 'totem', x: side * rnd(1.0, 1.5), z: z2, w: .2, h: rnd(.6, 1.1), d: .2, col: '#8c8a79' });
    } else if (t === 'city') {
      if (r < .36) {
        const w = rnd(.6, 1.2), h = rnd(1.0, 3.2), cols = Math.max(2, Math.floor(w * 6)), rows = Math.max(3, Math.floor(h * 7)), win = [];
        for (let i = 0; i < cols * rows; i++) win.push(Math.random() < .5 ? 1 : 2);
        S.ents.push({ k: 'building', x: side * (1.1 + w / 2 + rnd(0, .9)), z: z2, w, h, d: rnd(.6, 1.1), col: pick(['#6d93b4', '#86aaca', '#587f9f', '#9bb9d2', '#b8a58f']), win, cols, rows });
      } else if (r < .86) S.ents.push({ k: 'tree', x: side * rnd(.98, 1.7), z: z2, h: rnd(.7, 1.2) });
      else S.ents.push({ k: 'billboard', x: side * rnd(1.0, 1.3), z: z2, h: rnd(.9, 1.3), col: pick(['#e8453c', '#2a7de1', '#f2b81c', '#35b36a']) });
    } else if (t === 'coast') {
      if (side < 0) {
        if (r < .2) S.ents.push({ k: 'palm', x: -rnd(1.25, 1.7), z: z2, h: rnd(1.2, 1.9), lean: rnd(-.1, .2), rot: rnd(0, 6) });
        else if (r < .5) S.ents.push({ k: 'rock', x: -rnd(1.9, 4), z: z2, w: rnd(.3, .8), h: rnd(.25, .5), d: 0, col: pick(['#5d5a54', '#6b665c', '#756d60']), shape: rockShape() });
        else if (r < .66) S.ents.push({ k: 'bush', x: -rnd(1.0, 1.3), z: z2, h: rnd(.2, .35) });
      } else {
        if (r < .3) { const w = rnd(1.1, 2); S.ents.push({ k: 'wall', x: 1.0 + w / 2 + rnd(0, .35), z: z2, w, h: rnd(.9, 2.2), d: rnd(1.4, 2.2), col: pick(['#d9ae72', '#caa062', '#e0b87e']), top: '#7f9a4a' }); }
        else if (r < .46) { const w = rnd(1.4, 2.4); S.ents.push({ k: 'wall', x: 2.6 + w / 2 + rnd(0, .8), z: z2, w, h: rnd(2.4, 4), d: rnd(1.6, 2.4), col: pick(['#cfa56a', '#d6ab70']), top: '#7a9448' }); }
        else if (r < .72) S.ents.push({ k: 'palm', x: rnd(1.05, 2.4), z: z2, h: rnd(1.5, 2.3), lean: rnd(-.12, .12), rot: rnd(0, 6) });
        else if (r < .9) S.ents.push({ k: 'bush', x: rnd(.95, 1.6), z: z2, h: rnd(.18, .34) });
        else S.ents.push({ k: 'rock', x: rnd(.95, 1.5), z: z2, w: rnd(.25, .5), h: rnd(.2, .35), d: 0, col: '#b98f60', shape: rockShape() });
      }
    } else {
      if (r < .36) { const w = rnd(1, 1.9); S.ents.push({ k: 'wall', x: side * (.98 + w / 2 + rnd(0, .12)), z: z2, w, h: rnd(1.1, 2.8), d: rnd(1.4, 2.2), col: pick(['#b5602f', '#a45427', '#c06c36', '#b0683a']) }); }
      else if (r < .46) { const w = rnd(1.2, 2.2); S.ents.push({ k: 'wall', x: side * (2.4 + w / 2 + rnd(0, .6)), z: z2, w, h: rnd(2.6, 4.2), d: rnd(1.6, 2.4), col: pick(['#c5733e', '#b8683a']) }); }
      else if (r < .66) S.ents.push({ k: 'bush', x: side * rnd(.95, 1.7), z: z2, h: rnd(.25, .5) });
      else if (r < .76) S.ents.push({ k: 'deadtree', x: side * rnd(1.0, 1.9), z: z2, h: rnd(.6, 1.1) });
      else if (r < .84) S.ents.push({ k: 'cactus', x: side * rnd(.96, 1.8), z: z2, h: rnd(.35, .7) });
      else if (r < .9) S.ents.push({ k: 'rock', x: side * rnd(.95, 1.7), z: z2, w: rnd(.25, .6), h: rnd(.2, .42), d: 0, col: pick(['#9a7352', '#a97f5a']), shape: rockShape() });
      else S.ents.push({ k: 'bush', x: side * rnd(.95, 1.5), z: z2, h: rnd(.18, .3) });
    }
  }
}
function spawnPost(z) {
  const t = save.track;
  if (mdl()) return;
  for (const side of [-1, 1]) {
    if (t === 'jungle') { S.ents.push({ k: 'rail', x: side * .84, z, w: .07, h: .16, d: 2.4, col: '#928d77' }); S.ents.push({ k: 'post', x: side * .84, z, w: .12, h: .28, d: .12, col: '#a39d85' }); }
    else if (t === 'city') {
      S.ents.push({ k: 'rail', x: side * .84, z, w: .08, h: .17, d: 3.4, col: '#cbc5b5' });
      if (((S.lampN = (S.lampN || 0) + 1) % 3) === 0) S.ents.push({ k: 'lamp', x: side * .9, z, h: .8 });
    } else if (t === 'coast') {
      if (side < 0) { S.ents.push({ k: 'rail', x: -.9, z, w: .03, h: .12, d: 3.3, col: '#b7bcc4' }); S.ents.push({ k: 'post', x: -.9, z, w: .05, h: .15, d: .05, col: '#8d939c' }); }

    } else { S.ents.push({ k: 'pebble', x: side * rnd(.88, 1.0), z, w: rnd(.08, .16), h: rnd(.05, .1) }); if (side === 1 && ((S.poleN = (S.poleN || 0) + 1) % 2) === 0) S.ents.push({ k: 'pole', x: -1.08, z, h: .9 }); }
  }
}

function spawnRow() {
  const T = TRACKS[save.track], D = DIFFS[save.diff];
  const prog = clamp((S.speed - D.base) / (D.max - D.base), 0, 1);
  const lanes = [0, 1, 2].sort(() => Math.random() - .5);
  const n = Math.random() < D.dens * (.3 + .7 * prog) ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const kind = pick(T.obs), o = OBS[kind];
    S.ents.push({ k: kind, obs: true, x: (lanes[i] - 1) * LANE, z: ZF, w: o.w, h: o.h, d: o.d, col: kindColor(kind), shape: kind === 'rock' ? Array.from({ length: 7 }, (_, j) => [j / 7 * Math.PI * 2, rnd(.65, 1)]) : null });
  }
  const free = lanes.slice(n), cl = pick(free), gapZ = S.speed * D.gap, count = 4 + ((Math.random() * 2) | 0);
  for (let i = 0; i < count; i++) S.ents.push({ k: 'coin', x: (cl - 1) * LANE, z: ZF + gapZ * .5 - count * .7 + i * 1.5, ph: i });
  S.nextRow = gapZ;
}
function kindColor(k) {
  if (k === 'crate') return '#a9743a';
  if (k === 'barrier') return '#f2f2f2';
  if (k === 'truck') return pick(['#e8e8ee', '#2f7bd9', '#d8a020', '#c0392b']);
  if (k === 'bus') return pick(['#f08a1c', '#3a7be0', '#e8e8ee']);
  if (k === 'car') return pick(['#d33', '#3a7be0', '#e8e8ee', '#2a2a30', '#e0a020']);
  if (k === 'cone') return '#ff7a1a';
  return save.track === 'desert' ? '#8a6a50' : '#6b6558';
}

/* ---------- Mise à jour ---------- */
function update(dt) {
  const D = DIFFS[save.diff], B = BIKES[save.bike];
  S.t += dt;
  if (mode === 'play' && !S.dead) {
    if (S.boostT > 0) { S.boostT = Math.max(0, S.boostT - dt); S.nitro = S.boostT / 3 * 100; }
    S.speed = Math.min(D.max, S.speed + D.acc * dt);
    S.grace = Math.max(0, S.grace - dt);
  } else if (mode === 'menu') S.speed = 10;
  if (S.dead) S.speed *= Math.pow(.015, dt);
  S.boostK += ((S.boostT > 0 ? 1 : 0) - S.boostK) * Math.min(1, dt * 5);
  const v = S.speed * (1 + .35 * S.boostK), dz = v * dt;
  S.dist += dz;
  S.x += (S.tx * LANE - S.x) * (1 - Math.exp(-dt * B.handling));
  S.lean += (clamp((S.tx * LANE - S.x) * 7, -1, 1) - S.lean) * Math.min(1, dt * 12);
  camX += (S.x * .6 - camX) * Math.min(1, dt * 6);
  bendT += dz * .0035; bend = mdl() ? 0 : clamp(Math.sin(bendT) * .8 + Math.sin(bendT * .37 + 1) * .4, -1, 1);

  for (const e of S.ents) e.z -= dz;
  S.nextDeco -= dz; if (S.nextDeco <= 0) { spawnDeco(ZF + 2); S.nextDeco = decoGap(); }
  S.nextPost -= dz; if (S.nextPost <= 0) { spawnPost(ZF + 2); S.nextPost = postGap(); }
  if (save.track === 'city' && !mdl()) { S.nextGantry = (S.nextGantry === undefined ? 20 : S.nextGantry) - dz; if (S.nextGantry <= 0) { S.ents.push({ k: 'gantry', x: 0, z: ZF + 2 }); S.nextGantry = 60; } }
  if (mode === 'play' && !S.dead && S.grace <= 0) { S.nextRow -= dz; if (S.nextRow <= 0) spawnRow(); }

  // collisions
  if (mode === 'play' && !S.dead) {
    const px = S.x;
    for (let i = S.ents.length - 1; i >= 0; i--) {
      const e = S.ents[i];
      if (e.k === 'coin') {
        if (e.z < ZP + .35 && e.z + dz > ZP - .35 && Math.abs(e.x - px) < B.magnet) {
          S.ents.splice(i, 1); S.coins++; S.nitro = Math.min(100, S.nitro + (S.boostT > 0 ? 0 : 7)); Sfx.coin();
          for (let j = 0; j < 6; j++) S.parts.push({ x: W / 2 + (px - camX) * F / ZP, y: PY(ZP, .15), vx: rnd(-160, 160), vy: rnd(-260, -60), l: .5, c: '#ffd43b', r: 3 });
        }
      } else if (e.obs) {
        if (e.z < ZP + .12 && e.z + e.d + dz > ZP - .12 && Math.abs(e.x - px) < e.w / 2 + .08) crash();
      }
    }
  }
  // nettoyage
  for (let i = S.ents.length - 1; i >= 0; i--) { const e = S.ents[i]; if (e.z + (e.d || 0) < .85) S.ents.splice(i, 1); }
  for (let i = S.parts.length - 1; i >= 0; i--) { const p = S.parts[i]; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 700 * dt; if (p.l <= 0) S.parts.splice(i, 1); }
  S.shake = Math.max(0, S.shake - dt * 2.2); S.flash = Math.max(0, S.flash - dt * 2.5);
  if (S.dead) { S.overT -= dt; if (S.overT <= 0 && mode === 'play') gameOver(); }
  if (mode === 'play') S.score = Math.floor(S.dist) + S.coins * 20;
  Sfx.engine(S.speed, mode === 'play' && !S.dead);
}

function crash() {
  S.dead = true; S.overT = .9; S.shake = 1; S.flash = .8; S.boostT = 0; Sfx.crash();
  if (navigator.vibrate) try { navigator.vibrate([90, 40, 140]); } catch (e) {}
  for (let j = 0; j < 26; j++) S.parts.push({ x: W / 2 + (S.x - camX) * F / ZP, y: PY(ZP, .2), vx: rnd(-320, 320), vy: rnd(-520, -80), l: rnd(.4, .9), c: pick(['#ffb11b', '#ff5a1f', '#fff1b0', '#666']), r: rnd(2, 5) });
}

/* ---------- Dessin ---------- */
function render() {
  if (!S) return;
  const T = TRACKS[save.track];
  ctx.setTransform(sc, 0, 0, sc, 0, 0);
  if (S.shake > 0) ctx.translate(rnd(-1, 1) * S.shake * 9, rnd(-1, 1) * S.shake * 9);
  // ciel
  const M = mdl();
  if (M) { ctx.drawImage(mbg, mPad * sc, 0, W * sc, hor * sc, 0, 0, W, hor + 1); drawModelGround(); }
  else {
  const g = ctx.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, T.skyTop); g.addColorStop(1, T.skyBot);
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, hor + 22);
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (const c of S.clouds) { const cx = ((c.x + S.t * c.v) % (W + 260)) - 130, cy = hor * c.y; [[0, 0, 34], [30, 6, 26], [-30, 8, 24], [8, -12, 24]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(cx + dx * c.k, cy + dy * c.k, r * c.k, r * c.k * .55, 0, 0, 7); ctx.fill(); }); }
  if (bg) ctx.drawImage(bg, 0, 0, bg.width, bg.height, -(bgW - W) / 2 - camX * 26 + bend * 24, 0, bgW, hor + 6);
  }
  drawRoad(T);
  if (!M) { const fg = ctx.createLinearGradient(0, hor - 34, 0, hor + H * .14); fg.addColorStop(0, T.fog + '00'); fg.addColorStop(.25, T.fog + 'ff'); fg.addColorStop(1, T.fog + '00');
  ctx.fillStyle = fg; ctx.fillRect(-20, hor - 34, W + 40, H * .14 + 34); }

  S.ents.sort((a, b) => b.z - a.z);
  let bikeDone = false;
  for (const e of S.ents) {
    if (!bikeDone && e.z < ZP) { drawBike(); bikeDone = true; }
    if (e.z < ZN) continue;
    ctx.globalAlpha = clamp((ZF - e.z) / 18, 0, 1);
    if (e.obs) {
      const sx = F / e.z; ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(PX(e.x, e.z + e.d / 2), PY(e.z + e.d / 2), e.w * sx * .62, Math.max(2, .05 * sx + e.d * sx * .05), 0, 0, 7); ctx.fill();
    }
    drawEnt(e, T);
    if (e.obs && e.z > 12 && mode === 'play' && !S.dead) { // flèche d'alerte au-dessus des obstacles lointains
      const sx = F / e.z, cx = PX(e.x, e.z), cy = PY(e.z, e.h) - .16 * sx - Math.sin(S.t * 8) * 3, r = Math.max(7, .075 * sx);
      ctx.globalAlpha *= clamp((e.z - 12) / 10, 0, 1) * .95; poly(ctx, [cx - r, cy - r, cx + r, cy - r, cx, cy + r * .6], '#ff3b30'); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, r * .22); ctx.beginPath(); ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy - r); ctx.lineTo(cx, cy + r * .6); ctx.closePath(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (!bikeDone) drawBike();

  for (const p of S.parts) { ctx.globalAlpha = clamp(p.l * 2, 0, 1); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.r, p.r); } ctx.globalAlpha = 1;
  if (S.boostK > .05) { // lignes de vitesse
    ctx.strokeStyle = `rgba(255,255,255,${.28 * S.boostK})`; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 18; i++) { const a = i * 2.399 + 1, ph = (S.t * 2.4 + i * .37) % 1, r0 = 120 + ph * 380, r1 = r0 + 60 + ph * 120; ctx.moveTo(W / 2 + Math.cos(a) * r0, hor + 60 + Math.sin(a) * r0 * 1.2); ctx.lineTo(W / 2 + Math.cos(a) * r1, hor + 60 + Math.sin(a) * r1 * 1.2); }
    ctx.stroke();
  }
  if (S.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${S.flash * .6})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
  if (mode === 'play' && S.grace > 0 && !S.dead) { ctx.globalAlpha = clamp(S.grace / 1.2, 0, 1); ctx.fillStyle = '#fff'; ctx.font = 'italic 900 80px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 14; ctx.fillText('GO !', W / 2, H * .42); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
}

function quad(z0, z1, xl, xr, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(PX(xl, z0), PY(z0)); ctx.lineTo(PX(xr, z0), PY(z0)); ctx.lineTo(PX(xr, z1), PY(z1)); ctx.lineTo(PX(xl, z1), PY(z1)); ctx.closePath(); ctx.fill();
}
function drawModelGround() {
  const GW = W + 2 * mPad;
  for (let y = hor; y < H + 4; y += 4) {
    const z = Math.min(ZF, camH * F / (y - hor + 2)), sh = clamp(-camX * F / z, -mPad * .95, mPad * .95), sy = (y - hor) * sc + hor * sc, hs = Math.min(4 * sc, mbg.height - sy);
    if (hs > 0) ctx.drawImage(mbg, 0, sy, mbg.width, hs, -mPad + sh, y, GW, hs / sc + .6);
  }
}
function drawModelRoad() {
  const M = MODEL[save.track];
  for (let y = hor + 12; y < H + 3; y += 3) {
    const z = camH * F / (y - hor + 1.5); if (z > 46) continue;
    const a = clamp((46 - z) / 30, 0, 1); // fondu vers l'image de fond au loin
    const pt = camH * F * (1 / z - 1 / (z + TEXL)), lv = pt >= 256 ? 0 : Math.min(4, Math.max(0, Math.floor(Math.log2(256 / (pt * 1.2))))), tx = rtex[lv];
    let f = ((S.dist + z) / TEXL) % 2; if (f > 1) f = 2 - f;
    const xl = PX(-RW, z), xr = PX(RW, z);
    ctx.globalAlpha = a; ctx.drawImage(tx, 0, Math.min(tx.height - 1, f * tx.height), tx.width, 1, xl, y, xr - xl, 3.6);
  }
  ctx.globalAlpha = 1;
  if (!M.line) return;
  const L = 3.5;
  for (let k = Math.floor(S.dist / L); ; k++) {
    const z0 = k * L - S.dist, z1 = z0 + L; if (z0 > 46) break; if (z1 < ZN) continue;
    const a = Math.max(z0 - .04, ZN), b = Math.min(z1, 46); if (k & 1) continue;
    ctx.globalAlpha = clamp((46 - a) / 25, 0, 1) * .92;
    quad(a, b, -.262, -.238, '#f4f4f4'); quad(a, b, .238, .262, '#f4f4f4');
  }
  ctx.globalAlpha = 1;
}
function drawRoad(T) {
  if (mdl()) return drawModelRoad();
  const L = 3.5;
  ctx.fillStyle = T.groundB; ctx.fillRect(-20, hor, W + 40, H - hor + 20);
  for (let k = Math.floor(S.dist / L); ; k++) {
    const z0 = k * L - S.dist, z1 = z0 + L; if (z0 > ZF) break; if (z1 < ZN) continue;
    const alt = !(k & 1), a = Math.max(z0 - .04, ZN), b = Math.min(z1, ZF);
    if (alt) { ctx.fillStyle = T.ground; const yb = PY(b), ya = PY(a); ctx.fillRect(-20, yb, W + 40, ya - yb + .6); }
    quad(a, b, -RW, RW, alt ? T.road : T.roadB);
    quad(a, b, -RW - .1, -RW, alt ? T.rumbleA : T.rumbleB); quad(a, b, RW, RW + .1, alt ? T.rumbleA : T.rumbleB);
    { const hs = ((k * 73856093) >>> 0) % 97; if (hs < 42) { const w = .35 + (hs % 5) * .2; quad(a, b, hs & 1 ? RW - w : -RW, hs & 1 ? RW : -RW + w, 'rgba(15,25,15,.17)'); } }
    if (alt) { quad(a, b, -.262, -.238, T.line); quad(a, b, .238, .262, T.line); }
    if (T === TRACKS.coast) {
      quad(a, b, -60, -1.45, alt ? '#2fb3c8' : '#27a5bd');
      quad(a, b, -1.5, -1.38, alt ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.6)');
      if (alt) quad(a, b, -2.3, -2.2, 'rgba(255,255,255,.35)');
    }
    if (T.slab && z0 > ZN) quad(z0, z0 + .07, -RW, RW, 'rgba(60,40,15,.28)');
  }
}

function box(x, w, h, z, d, col) {
  const x0 = x - w / 2, x1 = x + w / 2, zf = z + d;
  const a = PX(x0, z), b = PX(x1, z), yb = PY(z), yt = PY(z, h), c = PX(x0, zf), e = PX(x1, zf), yft = PY(zf, h), yfb = PY(zf);
  if (d > 0) {
    if (h < camH) poly(ctx, [a, yt, b, yt, e, yft, c, yft], shade(col, 1.3));
    if (x < camX) poly(ctx, [b, yt, e, yft, e, yfb, b, yb], shade(col, .6));
    else poly(ctx, [a, yt, c, yft, c, yfb, a, yb], shade(col, .6));
  }
  ctx.fillStyle = col; ctx.fillRect(a, yt, b - a, yb - yt);
  return { a, b, yt, yb };
}

function drawEnt(e, T) {
  const s = F / e.z;
  switch (e.k) {
    case 'coin': {
      const cx = PX(e.x, e.z), cy = PY(e.z, .2), r = .115 * s, sx = Math.abs(Math.cos(S.t * 5 + e.ph * .8)) * .85 + .15;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, PY(e.z), r * .9, r * .28, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,80,.22)'; ctx.beginPath(); ctx.arc(cx, cy, r * 1.45, 0, 7); ctx.fill();
      ctx.fillStyle = '#c99700'; ctx.beginPath(); ctx.ellipse(cx, cy, r * sx, r, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.ellipse(cx, cy, r * sx * .8, r * .8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff0a0'; ctx.beginPath(); ctx.ellipse(cx - r * .2 * sx, cy - r * .25, r * sx * .25, r * .3, 0, 0, 7); ctx.fill();
      break;
    }
    case 'crate': {
      const r = box(e.x, e.w, e.h, e.z, e.d, e.col);
      ctx.strokeStyle = '#6b4220'; ctx.lineWidth = Math.max(1, s * .012);
      ctx.strokeRect(r.a + 2, r.yt + 2, r.b - r.a - 4, r.yb - r.yt - 4);
      ctx.beginPath(); ctx.moveTo(r.a, r.yt); ctx.lineTo(r.b, r.yb); ctx.moveTo(r.b, r.yt); ctx.lineTo(r.a, r.yb); ctx.stroke(); break;
    }
    case 'barrier': {
      const r = box(e.x, e.w, e.h, e.z, e.d, '#f2f2f2'), n = 6, cw = (r.b - r.a) / n;
      ctx.fillStyle = '#d6322d'; for (let i = 0; i < n; i += 2) ctx.fillRect(r.a + i * cw, r.yt, cw, r.yb - r.yt);
      ctx.fillStyle = '#555'; ctx.fillRect(r.a + 2, r.yb, s * .02, s * .08); ctx.fillRect(r.b - s * .02 - 2, r.yb, s * .02, s * .08); break;
    }
    case 'truck': {
      const r = box(e.x, e.w, e.h, e.z, e.d, e.col), w = r.b - r.a, h = r.yb - r.yt;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(r.a + w * .49, r.yt + 2, Math.max(1, w * .02), h - 4);
      ctx.fillStyle = '#222'; ctx.fillRect(r.a, r.yb - h * .14, w, h * .14);
      ctx.fillStyle = '#ff2d2d'; ctx.fillRect(r.a + w * .06, r.yb - h * .3, w * .12, h * .1); ctx.fillRect(r.b - w * .18, r.yb - h * .3, w * .12, h * .1);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(r.a, r.yt, w, h * .08); break;
    }
    case 'car': {
      const low = box(e.x, e.w, .16, e.z, e.d, e.col);
      const cab = box(e.x, e.w * .78, e.h, e.z + .26, .45, e.col);
      ctx.fillStyle = '#10151c'; ctx.fillRect(cab.a + 2, cab.yt + 2, cab.b - cab.a - 4, (cab.yb - cab.yt) * .38);
      ctx.fillStyle = '#ff2d2d'; const w = low.b - low.a; ctx.fillRect(low.a + w * .05, low.yt + 1, w * .16, (low.yb - low.yt) * .4); ctx.fillRect(low.b - w * .21, low.yt + 1, w * .16, (low.yb - low.yt) * .4);
      ctx.fillStyle = '#111'; ctx.fillRect(low.a + w * .1, low.yb - 3, w * .14, 3); ctx.fillRect(low.b - w * .24, low.yb - 3, w * .14, 3); break;
    }
    case 'rock': case 'pebble': {
      const cx = PX(e.x, e.z), by = PY(e.z), rw = e.w * s / 2, rh = e.h * s;
      ctx.fillStyle = e.k === 'rock' ? e.col : (save.track === 'desert' ? '#8a5a3a' : '#6b6558');
      ctx.beginPath();
      const sh = e.shape || [[0, 1], [1, .8], [2, 1], [3, .75], [4, 1], [5, .85], [6, 1]];
      sh.forEach(([, r], i) => { const ang = i / sh.length * Math.PI * 2, px = cx + Math.cos(ang) * rw * r, py = by - rh * .5 + Math.sin(ang) * rh * .5 * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.ellipse(cx - rw * .2, by - rh * .75, rw * .45, rh * .2, 0, 0, 7); ctx.fill(); break;
    }
    case 'palm': {
      const bx = PX(e.x, e.z), by = PY(e.z), hg = e.h * s, tx = bx + e.lean * s, ty = by - hg;
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(1.5, .06 * s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + e.lean * s * .1, by - hg * .6, tx, ty); ctx.stroke();
      for (let i = 0; i < 7; i++) { ctx.save(); ctx.translate(tx, ty); ctx.rotate(i / 7 * 6.283 + e.rot); ctx.fillStyle = i % 2 ? '#2f9d4c' : '#238a3d'; ctx.beginPath(); ctx.ellipse(.25 * s, 0, .3 * s, .06 * s, 0, 0, 7); ctx.fill(); ctx.restore(); }
      break;
    }
    case 'tuft': {
      const bx = PX(e.x, e.z), by = PY(e.z), hg = e.h * s; ctx.strokeStyle = e.col; ctx.lineWidth = Math.max(1, .012 * s); ctx.beginPath();
      for (let i = -2; i <= 2; i++) { ctx.moveTo(bx + i * hg * .12, by); ctx.lineTo(bx + i * hg * .3, by - hg * (1 - Math.abs(i) * .15)); } ctx.stroke(); break;
    }
    case 'deadtree': {
      const bx = PX(e.x, e.z), by = PY(e.z), hg = e.h * s; ctx.strokeStyle = '#5b4733'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, .035 * s);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - hg * .55); ctx.moveTo(bx, by - hg * .3); ctx.lineTo(bx - hg * .3, by - hg * .65); ctx.moveTo(bx, by - hg * .45); ctx.lineTo(bx + hg * .32, by - hg * .8); ctx.moveTo(bx, by - hg * .55); ctx.lineTo(bx - hg * .12, by - hg); ctx.stroke();
      ctx.lineWidth = Math.max(1, .016 * s); ctx.beginPath(); ctx.moveTo(bx - hg * .3, by - hg * .65); ctx.lineTo(bx - hg * .45, by - hg * .8); ctx.moveTo(bx + hg * .32, by - hg * .8); ctx.lineTo(bx + hg * .5, by - hg * .9); ctx.stroke(); break;
    }
    case 'totem': case 'post': { box(e.x, e.w, e.h, e.z, e.d, e.col); break; }
    case 'rail': { box(e.x, e.w, e.h, e.z, e.d, e.col); break; }
    case 'building': {
      const r = box(e.x, e.w, e.h, e.z, e.d, e.col), w = r.b - r.a;
      if (w > 16) {
        const cw = w / e.cols, ch = (r.yb - r.yt) / e.rows;
        for (let ro = 0; ro < e.rows; ro++) for (let c = 0; c < e.cols; c++) { const v = e.win[ro * e.cols + c]; if (v) { ctx.fillStyle = v === 1 ? 'rgba(255,214,120,.9)' : 'rgba(110,230,255,.9)'; ctx.fillRect(r.a + c * cw + cw * .25, r.yt + ro * ch + ch * .25, cw * .5, ch * .5); } }
      }
      break;
    }
    case 'lamp': {
      const dir = e.x > 0 ? -1 : 1, bx = PX(e.x, e.z), by = PY(e.z), ty = PY(e.z, e.h);
      ctx.strokeStyle = '#7d8591'; ctx.lineWidth = Math.max(1, .028 * s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, ty); ctx.quadraticCurveTo(bx, ty - .08 * s, bx + dir * .2 * s, ty - .06 * s); ctx.stroke();
      ctx.fillStyle = '#d9dde3'; ctx.fillRect(bx + dir * .2 * s - .05 * s, ty - .07 * s, .1 * s, .03 * s); break;
    }
    case 'jtree': {
      const bx = PX(e.x, e.z), by = PY(e.z), hg = e.h * s; ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = Math.max(2, .09 * s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - hg * .6); ctx.stroke();
      [[0, -.72, .34, '#1f7a3a'], [-.24, -.58, .28, '#2d8a4e'], [.24, -.58, .28, '#27803f'], [-.1, -.88, .24, '#3a9a52'], [.14, -.8, .25, '#2a8645']].forEach(([ox, oy, r, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bx + ox * hg, by + oy * hg, r * hg, 0, 7); ctx.fill(); });
      ctx.strokeStyle = '#4fae5e'; ctx.lineWidth = Math.max(1, .02 * s); ctx.beginPath(); ctx.moveTo(bx - .2 * hg, by - .5 * hg); ctx.lineTo(bx - .2 * hg, by - .22 * hg); ctx.moveTo(bx + .22 * hg, by - .52 * hg); ctx.lineTo(bx + .22 * hg, by - .3 * hg); ctx.stroke(); break;
    }
    case 'cliff': {
      const r = box(e.x, e.w, e.h, e.z, e.d, e.col), w = r.b - r.a, h = r.yb - r.yt;
      ctx.fillStyle = '#3f8a3a'; ctx.fillRect(r.a, r.yt, w, h * .14);
      const wg = ctx.createLinearGradient(0, r.yt, 0, r.yb); wg.addColorStop(0, 'rgba(255,255,255,.95)'); wg.addColorStop(1, 'rgba(200,235,255,.7)'); ctx.fillStyle = wg; ctx.fillRect(r.a + w * .38, r.yt + h * .14, w * .24, h * .86);
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(r.a + w * .5, r.yb, w * .3, h * .06, 0, 0, 7); ctx.fill(); break;
    }
    case 'billboard': {
      const bx = PX(e.x, e.z), by = PY(e.z), ty = PY(e.z, e.h), sw = .7 * s, sh = .36 * s;
      ctx.strokeStyle = '#59606b'; ctx.lineWidth = Math.max(1.5, .04 * s); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, ty); ctx.stroke();
      ctx.fillStyle = '#3a3f48'; ctx.fillRect(bx - sw / 2 - 2, ty - sh - 2, sw + 4, sh + 4); ctx.fillStyle = e.col; ctx.fillRect(bx - sw / 2, ty - sh, sw, sh);
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(bx - sw * .38, ty - sh * .72, sw * .76, sh * .16); ctx.fillRect(bx - sw * .26, ty - sh * .42, sw * .52, sh * .12); break;
    }
    case 'gantry': {
      const z = e.z, pl = PX(-.88, z), pr = PX(.88, z), yb = PY(z), yt = PY(z, 1.25), ys = PY(z, 1.0);
      ctx.fillStyle = '#6f7885'; ctx.fillRect(pl - 3, yt, Math.max(4, .05 * s), yb - yt); ctx.fillRect(pr - 3, yt, Math.max(4, .05 * s), yb - yt); ctx.fillRect(pl, yt, pr - pl, Math.max(4, .05 * s));
      [[-.5, 1], [.1, 1], [.55, 0]].forEach(([fx, ar]) => { const x0 = PX(fx - .22, z), x1 = PX(fx + .22, z); ctx.fillStyle = '#157a45'; ctx.fillRect(x0, yt + .05 * s, x1 - x0, ys - yt); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, .012 * s); ctx.strokeRect(x0 + 2, yt + .05 * s + 2, x1 - x0 - 4, ys - yt - 4); ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(8, .16 * s)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ar ? '↓' : '↗', (x0 + x1) / 2, (yt + .05 * s + ys) / 2); });
      break;
    }
    case 'pole': {
      const bx = PX(e.x, e.z), by = PY(e.z), ty = PY(e.z, e.h); ctx.strokeStyle = '#5a4630'; ctx.lineWidth = Math.max(1.5, .035 * s); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, ty); ctx.moveTo(bx - .14 * s, ty + .06 * s); ctx.lineTo(bx + .14 * s, ty + .06 * s); ctx.stroke(); break;
    }
    case 'tree': {
      const bx = PX(e.x, e.z), by = PY(e.z), hg = e.h * s; ctx.fillStyle = '#6b4a2a'; ctx.fillRect(bx - .025 * s, by - hg * .5, .05 * s, hg * .5);
      [[0, -.68, .3, '#3f9a3a'], [-.18, -.5, .24, '#2f7f2f'], [.18, -.5, .24, '#4fb248'], [0, -.5, .26, '#3a9238']].forEach(([ox, oy, r, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bx + ox * hg, by + oy * hg, r * hg, 0, 7); ctx.fill(); }); break;
    }
    case 'fern': case 'bush': {
      const bx = PX(e.x, e.z), by = PY(e.z), hg = e.h * s, c = e.k === 'fern' ? ['#2f9d4c', '#238a3d'] : ['#7d8f4a', '#667a3a'];
      for (let i = -2; i <= 2; i++) { ctx.fillStyle = c[i & 1 ? 0 : 1]; ctx.beginPath(); ctx.ellipse(bx + i * hg * .28, by - hg * (.4 - Math.abs(i) * .08), hg * .3, hg * .5, i * .35, 0, 7); ctx.fill(); } break;
    }
    case 'temple': {
      box(e.x, e.w * .45, e.h, e.z + e.d * .3, e.d * .4, e.col);
      box(e.x, e.w * .7, e.h * .66, e.z + e.d * .15, e.d * .7, e.col);
      const r = box(e.x, e.w, e.h * .36, e.z, e.d, e.col), w = r.b - r.a, h = r.yb - r.yt;
      ctx.fillStyle = '#2f1d10'; ctx.fillRect(r.a + w * .4, r.yb - h * .7, w * .2, h * .7); ctx.fillStyle = 'rgba(255,150,40,.55)'; ctx.fillRect(r.a + w * .44, r.yb - h * .5, w * .12, h * .5);
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(r.a, r.yt + h * .15, w, Math.max(1, h * .05)); break;
    }
    case 'wall': {
      const r = box(e.x, e.w, e.h, e.z, e.d, e.col); ctx.fillStyle = 'rgba(0,0,0,.14)';
      for (let i = 1; i < 6; i++) ctx.fillRect(r.a, r.yt + (r.yb - r.yt) * i / 6, r.b - r.a, Math.max(1, (r.yb - r.yt) * .035));
      ctx.fillStyle = 'rgba(255,230,170,.12)'; ctx.fillRect(r.a, r.yt, (r.b - r.a) * .25, r.yb - r.yt);
      if (e.top) { ctx.fillStyle = e.top; ctx.fillRect(r.a, r.yt, r.b - r.a, Math.max(2, (r.yb - r.yt) * .1)); } break;
    }
    case 'bus': {
      const r = box(e.x, e.w, e.h, e.z, e.d, e.col), w = r.b - r.a, h = r.yb - r.yt;
      ctx.fillStyle = '#16222e'; ctx.fillRect(r.a + w * .06, r.yt + h * .1, w * .88, h * .36);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(r.a + w * .06, r.yt + h * .1, w * .88, h * .06);
      ctx.fillStyle = '#ff2d2d'; ctx.fillRect(r.a + w * .05, r.yb - h * .3, w * .1, h * .1); ctx.fillRect(r.b - w * .15, r.yb - h * .3, w * .1, h * .1);
      ctx.fillStyle = '#eee'; ctx.fillRect(r.a + w * .4, r.yb - h * .26, w * .2, h * .08); ctx.fillStyle = '#222'; ctx.fillRect(r.a, r.yb - h * .1, w, h * .1); break;
    }
    case 'cone': {
      const cx = PX(e.x, e.z), by = PY(e.z), w = e.w * s, h = e.h * s;
      ctx.fillStyle = '#333'; ctx.fillRect(cx - w * .6, by - h * .1, w * 1.2, h * .1);
      poly(ctx, [cx - w * .45, by - h * .1, cx + w * .45, by - h * .1, cx, by - h], '#ff7a1a');
      poly(ctx, [cx - w * .28, by - h * .45, cx + w * .28, by - h * .45, cx + w * .17, by - h * .68, cx - w * .17, by - h * .68], '#fff'); break;
    }
    case 'pillar': {
      const r = box(e.x, e.w, e.h, e.z, e.d, e.col); ctx.fillStyle = 'rgba(0,0,0,.16)';
      for (let i = 1; i < 5; i++) ctx.fillRect(r.a, r.yt + (r.yb - r.yt) * i / 5, r.b - r.a, Math.max(1, (r.yb - r.yt) * .05)); break;
    }
    case 'cactus': {
      const bx = PX(e.x, e.z), by = PY(e.z), hg = e.h * s; ctx.strokeStyle = '#3f8a3a'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, .07 * s);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - hg); ctx.moveTo(bx, by - hg * .45); ctx.lineTo(bx - .13 * s, by - hg * .45); ctx.lineTo(bx - .13 * s, by - hg * .7); ctx.moveTo(bx, by - hg * .6); ctx.lineTo(bx + .12 * s, by - hg * .6); ctx.lineTo(bx + .12 * s, by - hg * .82); ctx.stroke(); break;
    }
  }
}

/* ---- Motos vues de dos (conception : 0 = sol, y négatif = vers le haut) ---- */
const JACKET = '#2a2e39';
function tire(g, w, h, t, knob) {
  g.fillStyle = '#0d0d10'; rr(g, -w / 2, -h, w, h + 2, w * .42);
  g.fillStyle = '#272a33';
  if (knob) { for (let i = 0; i < 7; i++) { const yy = -h + 3 + i * (h / 7) + ((t * 40) % (h / 7)); g.fillRect(-w / 2 - 1.5, yy, 4, 3); g.fillRect(w / 2 - 2.5, yy + 3, 4, 3); g.fillRect(-2, yy + 1, 4, 3); } }
  else for (let i = 0; i < 4; i++) g.fillRect(-w / 2, -h + 6 + i * (h / 4) + ((t * 40) % (h / 4)), w, 2);
}
function helmet(g, B, x, y, r) {
  g.fillStyle = B.body; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(x - r * .35, y - r * .4, r * .3, r * .42, -.4, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)'; rr(g, x - 3, y - r, 6, r * 1.9, 3);
}
function arms(g, y, spread, len) { g.fillStyle = JACKET; rr(g, -spread - len, y, len, 10, 5); rr(g, spread, y, len, 10, 5); g.fillStyle = '#111'; rr(g, -spread - len - 5, y + 1, 8, 9, 4); rr(g, spread + len - 3, y + 1, 8, 9, 4); }
function taillight(g, y, w) { g.fillStyle = 'rgba(255,45,45,.35)'; rr(g, -w / 2 - 4, y - 3, w + 8, 11, 4); g.fillStyle = '#ff2d2d'; rr(g, -w / 2, y, w, 5, 2); }
function plate(g, y) { g.fillStyle = '#e8e8ee'; rr(g, -8, y, 16, 8, 2); }

function bikeShape(g, B, lean, boost, t) {
  g.save(); g.rotate(lean * .28);
  if (boost > .05) { const fx = B.type === 'cruiser' ? 30 : B.type === 'sport' ? 8 : 18; for (const sx of (B.type === 'sport' ? [0] : [-fx, fx])) { const r = 10 + Math.random() * 10 * boost, gr = g.createRadialGradient(sx, -14, 1, sx, -14, r + 6); gr.addColorStop(0, 'rgba(255,240,160,.95)'); gr.addColorStop(.5, 'rgba(255,120,30,.8)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(sx - r - 6, -14 - r - 6, 2 * r + 12, 2 * r + 12); } }
  if (B.type === 'sport') {
    tire(g, 26, 46, t);
    g.fillStyle = shade(B.body, .7); rr(g, -26, -72, 11, 38, 5); rr(g, 15, -72, 11, 38, 5);
    g.fillStyle = B.body; rr(g, -12, -86, 24, 48, 10); g.fillStyle = B.trim; rr(g, -3, -86, 6, 46, 3);
    taillight(g, -60, 20); plate(g, -46); g.fillStyle = '#b9c0cc'; rr(g, -4, -40, 8, 12, 3);
    g.fillStyle = JACKET; rr(g, -20, -106, 40, 32, 14); g.fillStyle = B.body; rr(g, -20, -106, 40, 8, 6);
    arms(g, -100, 18, 16); g.fillStyle = '#20232c'; rr(g, -8, -112, 16, 10, 4); helmet(g, B, 0, -114, 14);
  } else if (B.type === 'naked') {
    tire(g, 22, 44, t);
    g.fillStyle = B.body; rr(g, -15, -70, 30, 28, 9); g.fillStyle = '#14161b'; rr(g, -12, -82, 24, 16, 7);
    taillight(g, -60, 18); plate(g, -48);
    g.fillStyle = '#c5ccd8'; rr(g, 16, -46, 12, 34, 5); g.fillStyle = '#3a3f4a'; rr(g, 16, -16, 12, 5, 2);
    g.fillStyle = JACKET; rr(g, -21, -116, 42, 48, 15); g.fillStyle = B.body; rr(g, -21, -116, 42, 8, 6);
    g.fillStyle = '#3a4150'; rr(g, -17, -108, 34, 32, 8); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(-16, -96, 32, 2);
    arms(g, -110, 18, 22); g.fillStyle = '#111'; rr(g, -50, -124, 6, 12, 3); rr(g, 44, -124, 6, 12, 3);
    g.fillStyle = '#20232c'; rr(g, -8, -122, 16, 10, 4); helmet(g, B, 0, -128, 15);
  } else if (B.type === 'cross') {
    tire(g, 16, 54, t, true);
    g.fillStyle = '#222'; rr(g, -19, -62, 8, 28, 4); rr(g, 11, -62, 8, 28, 4);
    g.fillStyle = B.body; rr(g, -11, -76, 22, 30, 7);
    g.fillStyle = '#f2f2f2'; rr(g, -13, -86, 26, 28, 6); g.fillStyle = '#111'; g.font = '900 17px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('78', 0, -72);
    g.fillStyle = '#c5ccd8'; rr(g, 16, -68, 9, 44, 4);
    g.fillStyle = B.body; rr(g, -20, -128, 40, 44, 14); g.fillStyle = '#fff'; rr(g, -20, -110, 40, 5, 2);
    arms(g, -122, 20, 22); g.fillStyle = '#20232c'; rr(g, -8, -134, 16, 10, 4); helmet(g, B, 0, -140, 15); g.fillStyle = '#10141c'; rr(g, -16, -143, 32, 4, 2);
  } else {
    tire(g, 32, 42, t);
    g.fillStyle = '#d6dbe3'; rr(g, -37, -42, 13, 30, 6); rr(g, 24, -42, 13, 30, 6); g.fillStyle = '#2a2d35'; rr(g, -37, -16, 13, 5, 2); rr(g, 24, -16, 13, 5, 2);
    g.fillStyle = B.body; rr(g, -24, -68, 48, 34, 13); g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, -18, -64, 14, 10, 5); g.fillStyle = B.trim; rr(g, -24, -50, 48, 3, 1);
    taillight(g, -48, 16); plate(g, -38);
    g.fillStyle = '#17171c'; rr(g, -18, -84, 36, 22, 10);
    g.fillStyle = '#1c1c22'; rr(g, -22, -114, 44, 42, 15); g.fillStyle = B.trim; rr(g, -22, -114, 44, 4, 2);
    arms(g, -110, 20, 26); g.fillStyle = '#20232c'; rr(g, -8, -120, 16, 10, 4);
    g.fillStyle = B.body; g.beginPath(); g.arc(0, -126, 14, 0, 7); g.fill(); g.strokeStyle = '#cfd5de'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -126, 14, .15, 3); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(-5, -131, 4, 6, -.4, 0, 7); g.fill();
  }
  g.restore();
}
function drawBike() {
  const s = F / ZP, u = s * .0050, bx = PX(S.x, ZP), by = PY(ZP), B = BIKES[save.bike];
  if (S.dead && S.overT < .75) { // la moto s'écrase : elle s'efface en tournant
    ctx.save(); ctx.globalAlpha = clamp(S.overT / .6, 0, 1); ctx.translate(bx + (.75 - S.overT) * 180 * (S.lean || 1), by - (.75 - S.overT) * 120); ctx.rotate((.75 - S.overT) * 7); ctx.scale(u, u); bikeShape(ctx, B, 0, 0, S.t); ctx.restore(); return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(bx, by + 2, 34 * u, 8 * u, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(bx, by); ctx.scale(u, u); bikeShape(ctx, B, S.lean, S.boostK, S.t); ctx.restore();
}

/* ---------- Interface ---------- */
const el = { hint: $('#hint'), menu: $('#menu'), hud: $('#hud'), pause: $('#pause'), over: $('#over'), toast: $('#toast') };
let toastT = 0, hintT = 0;
function toast(msg) { el.toast.textContent = msg; el.toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.toast.classList.remove('show'), 1800); }

function buildMenu() {
  $('#muteBtn').textContent = save.muted ? '🔇' : '🔊';
  $('#mCoins').textContent = save.coins; $('#mBest').textContent = save.best[save.diff];
  const tr = $('#tracks'); tr.innerHTML = '';
  for (const id in TRACKS) {
    const T = TRACKS[id], own = save.tracks.includes(id), c = document.createElement('button');
    c.className = 'card' + (save.track === id ? ' sel' : '') + (own ? '' : ' locked');
    c.innerHTML = `<div class="thumb" style="background:linear-gradient(rgba(0,0,0,0) 62%,${T.road}) ,url(assets/m-${id}.jpg) 50% 45%/cover"></div><div class="nm">${T.name}</div><div class="pr ${own ? '' : 'lock'}">${own ? (save.track === id ? 'Choisie' : 'Choisir') : '🪙 ' + T.price}</div>`;
    c.onclick = () => {
      if (!own) { if (save.coins < T.price) return toast(`Il te manque ${T.price - save.coins} pièces`); save.coins -= T.price; save.tracks.push(id); Sfx.init(); Sfx.buy(); toast(`${T.name} débloquée !`); }
      save.track = id; store(); buildBG(); newRun(true); buildMenu();
    };
    tr.appendChild(c);
  }
  const df = $('#diffs'); df.innerHTML = '';
  for (const id in DIFFS) {
    const D = DIFFS[id], b = document.createElement('button'); b.textContent = D.name; b.style.setProperty('--c', D.color); if (save.diff === id) b.className = 'sel';
    b.onclick = () => { save.diff = id; store(); buildMenu(); }; df.appendChild(b);
  }
  const bk = $('#bikes'); bk.innerHTML = '';
  BIKES.forEach((B, i) => {
    const own = save.bikes.includes(i), c = document.createElement('button');
    c.className = 'card' + (save.bike === i ? ' sel' : '') + (own ? '' : ' locked');
    c.innerHTML = `<div class="thumb" style="background:linear-gradient(#10283d,#0a1724)"><canvas width="90" height="120"></canvas></div><div class="nm">${B.name}</div><div class="pk">${B.perk}</div><div class="pr ${own ? '' : 'lock'}">${own ? (save.bike === i ? 'Équipée' : 'Équiper') : '🪙 ' + B.price}</div>`;
    const g = c.querySelector('canvas').getContext('2d'); g.translate(45, 114); g.scale(.68, .68); bikeShape(g, B, 0, 0, 0);
    c.onclick = () => {
      if (!own) { if (save.coins < B.price) return toast(`Il te manque ${B.price - save.coins} pièces`); save.coins -= B.price; save.bikes.push(i); Sfx.init(); Sfx.buy(); toast(`${B.name} débloquée !`); }
      save.bike = i; store(); buildMenu();
    };
    bk.appendChild(c);
  });
}

function showMenu() { mode = 'menu'; el.hud.hidden = true; el.pause.hidden = true; el.over.hidden = true; el.menu.hidden = false; el.menu.scrollTop = 0; buildMenu(); newRun(true); }
function startRun() {
  Sfx.init(); Sfx.resume(); buildBG(); newRun(false); mode = 'play';
  el.menu.hidden = true; el.over.hidden = true; el.pause.hidden = true; el.hud.hidden = false; lockWake();
  save.runs = (save.runs || 0) + 1; store();
  if (save.runs <= 3) { el.hint.hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { el.hint.hidden = true; }, 3800); }
}
function gameOver() {
  mode = 'over'; el.hud.hidden = true; el.hint.hidden = true;
  save.coins += S.coins; const isNew = S.score > save.best[save.diff]; if (isNew) save.best[save.diff] = S.score; store();
  $('#oScore').textContent = S.score; $('#oCoins').textContent = '+' + S.coins; $('#oBest').textContent = save.best[save.diff]; $('#oNew').hidden = !isNew;
  el.over.hidden = false;
}
function pauseGame() { if (mode !== 'play' || S.dead) return; mode = 'pause'; el.pause.hidden = false; Sfx.engine(0, false); }
function resumeGame() { if (mode !== 'pause') return; mode = 'play'; el.pause.hidden = true; last = performance.now(); }
function quitToMenu() { if (mode === 'pause' && S) { save.coins += S.coins; store(); } showMenu(); }

function move(d) { if (mode === 'play' && !S.dead) S.tx = clamp(S.tx + d, -1, 1); }
function nitro() { if (mode === 'play' && !S.dead && S.nitro >= 100 && S.boostT <= 0) { S.boostT = 3; Sfx.nitro(); } }

let wake = null;
async function lockWake() { try { if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); } catch (e) {} }

function updateHUD() {
  if (mode !== 'play' && mode !== 'pause') return;
  $('#hScore').textContent = S.score.toLocaleString('fr-FR'); $('#hCoins').textContent = S.coins; $('#hDist').textContent = Math.floor(S.dist); $('#hSpeed').textContent = Math.round(S.speed * (1 + .35 * S.boostK) * 6.5);
  const nb = $('#nitroBtn'); nb.style.setProperty('--p', Math.round(S.nitro));
  nb.classList.toggle('ready', S.nitro >= 100 && S.boostT <= 0); nb.classList.toggle('active', S.boostT > 0);
}

/* ---------- Entrées ---------- */
let ptr = null;
$('#stage').addEventListener('pointerdown', e => { if (mode !== 'play' || e.target.closest('button')) return; ptr = { x: e.clientX, y: e.clientY, used: false, id: e.pointerId }; });
$('#stage').addEventListener('pointermove', e => {
  if (!ptr || ptr.id !== e.pointerId) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
  if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) { move(dx > 0 ? 1 : -1); ptr.x = e.clientX; ptr.y = e.clientY; ptr.used = true; }
  else if (dy < -60 && Math.abs(dy) > Math.abs(dx)) { nitro(); ptr.used = true; ptr.y = e.clientY; }
});
const endPtr = e => { if (!ptr || ptr.id !== e.pointerId) return; if (!ptr.used && Math.abs(e.clientX - ptr.x) < 14) { const r = $('#stage').getBoundingClientRect(); move(e.clientX < r.left + r.width / 2 ? -1 : 1); } ptr = null; };
$('#stage').addEventListener('pointerup', endPtr); $('#stage').addEventListener('pointercancel', () => { ptr = null; });
addEventListener('keydown', e => {
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'q' || k === 'Q') move(-1);
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') move(1);
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Shift') nitro();
  else if (k === ' ' || k === 'p' || k === 'Escape') { e.preventDefault(); mode === 'play' ? pauseGame() : resumeGame(); }
  else if (k === 'Enter' && mode === 'menu') startRun();
});
$('#startBtn').onclick = startRun; $('#againBtn').onclick = startRun; $('#menuBtn').onclick = showMenu;
$('#pauseBtn').onclick = pauseGame; $('#resumeBtn').onclick = resumeGame; $('#quitBtn').onclick = quitToMenu; $('#nitroBtn').onclick = nitro;
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); Sfx.engine(0, false); if (wake) { try { wake.release(); } catch (e) {} wake = null; } } else if (mode === 'play') lockWake(); });
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));

/* Son : bouton muet (touche M) */
function toggleMute() { save.muted = !save.muted; store(); Sfx.init(); Sfx.setMuted(save.muted); $('#muteBtn').textContent = save.muted ? '🔇' : '🔊'; toast(save.muted ? 'Son coupé' : 'Son activé'); }
$('#muteBtn').onclick = toggleMute;
addEventListener('keydown', e => { if (e.key === 'm' || e.key === 'M') toggleMute(); });

/* Installation PWA */
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('#installBtn').hidden = true; };
addEventListener('appinstalled', () => { $('#installBtn').hidden = true; });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));

/* ---------- Boucle ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (mode !== 'pause') update(dt);
  render(); updateHUD();
}
resize(); showMenu(); requestAnimationFrame(frame);
})();
