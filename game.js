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
  easy:   { name: 'Facile',    color: '#35d07f', base: 13, max: 27, acc: .32, gap: 1.25, dens: .45 },
  normal: { name: 'Normal',    color: '#ffb11b', base: 16, max: 34, acc: .45, gap: 1.00, dens: .70 },
  hard:   { name: 'Difficile', color: '#ff4d4d', base: 20, max: 44, acc: .62, gap: .82,  dens: .95 }
};
const BIKES = [
  { name: 'Ruby',    price: 0,    body: '#e5322d', trim: '#15151a', handling: 11 },
  { name: 'Azur',    price: 400,  body: '#2a7de1', trim: '#0e1a2c', handling: 12 },
  { name: 'Viper',   price: 900,  body: '#6cc12a', trim: '#14200b', handling: 13.5 },
  { name: 'Solaris', price: 1600, body: '#f2b81c', trim: '#2a1d00', handling: 15 }
];
const TRACKS = {
  jungle: { name: 'Forêt tropicale', price: 0,    skyTop: '#3fa89a', skyBot: '#cdeccb', ground: '#2f7a3c', groundB: '#2a6b35', road: '#8d7553', roadB: '#7f6848', rumbleA: '#d9c48a', rumbleB: '#5a4a30', line: '#f2dd8e', fog: '#b4e2c8', obs: ['crate', 'crate', 'barrier', 'rock'] },
  city:   { name: 'Ville nocturne',  price: 500,  skyTop: '#070b28', skyBot: '#43307a', ground: '#1b1e29', groundB: '#161922', road: '#363a43', roadB: '#2d3139', rumbleA: '#e8e8ee', rumbleB: '#c0392b', line: '#58d7ff', fog: '#352a66', obs: ['truck', 'car', 'barrier', 'car'] },
  desert: { name: 'Canyon désertique', price: 1000, skyTop: '#d9622b', skyBot: '#f8cf86', ground: '#bb6531', groundB: '#ae5a2a', road: '#70503e', roadB: '#664638', rumbleA: '#f1d9a5', rumbleB: '#3d2416', line: '#ffe09a', fog: '#f2b878', obs: ['rock', 'crate', 'barrier', 'rock'] }
};
const OBS = {
  crate:   { w: .21, h: .21, d: .21 },
  barrier: { w: .42, h: .15, d: .08 },
  truck:   { w: .36, h: .52, d: 1.5 },
  car:     { w: .26, h: .20, d: .8 },
  rock:    { w: .30, h: .20, d: .25 }
};

/* ---------- Sauvegarde ---------- */
const KEY = 'motorun.v2';
const DEF = { coins: 0, best: { easy: 0, normal: 0, hard: 0 }, bike: 0, bikes: [0], tracks: ['jungle'], track: 'jungle', diff: 'normal', muted: false };
let save = loadSave();
function loadSave() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  const d = JSON.parse(JSON.stringify(DEF));
  return Object.assign(d, s, { best: Object.assign(d.best, s.best || {}) });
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
  sc = cvs.width / W; hor = Math.round(H * .30); F = W * 1.15; camH = (H * .83 - hor) / (F / ZP);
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
function buildBG() {
  const T = TRACKS[save.track], rand = mulberry(save.track.length * 977 + 13);
  bgW = Math.round(W * 1.5);
  bg = document.createElement('canvas'); bg.width = Math.round(bgW * sc); bg.height = Math.round((hor + 6) * sc);
  const g = bg.getContext('2d'); g.scale(sc, sc);
  const hh = hor + 6;
  const ridge = (col, base, amp, step, flat) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, hh);
    for (let x = 0; x <= bgW + step; x += step) { let y = base - rand() * amp; if (flat) y = base - Math.round(rand() * 3) * amp / 3; g.lineTo(x, y); }
    g.lineTo(bgW, hh); g.closePath(); g.fill();
  };
  if (save.track === 'jungle') {
    const sun = g.createRadialGradient(bgW * .5, hh * .55, 4, bgW * .5, hh * .55, hh * .9);
    sun.addColorStop(0, 'rgba(255,245,190,.9)'); sun.addColorStop(1, 'rgba(255,245,190,0)'); g.fillStyle = sun; g.fillRect(0, 0, bgW, hh);
    ridge('#5aa88a', hh * .62, hh * .32, 34); ridge('#2f7a5f', hh * .78, hh * .28, 26);
    // temple
    const cx = bgW * .5; g.fillStyle = '#3d6e63';
    [[150, 26], [110, 24], [74, 22]].forEach(([w, h], i) => g.fillRect(cx - w / 2, hh * .82 - (i + 1) * h * .9, w, h));
    g.fillRect(cx - 18, hh * .82 - 96, 36, 22); poly(g, [cx - 24, hh * .82 - 96, cx, hh * .82 - 120, cx + 24, hh * .82 - 96], '#2f5a52');
    // chutes d'eau
    g.fillStyle = 'rgba(240,255,255,.7)'; [bgW * .3, bgW * .72].forEach(x => g.fillRect(x, hh * .5, 12, hh * .35));
    ridge('#1c5a3f', hh * .92, hh * .16, 18);
  } else if (save.track === 'city') {
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${rnd(.2, .8)})`; g.fillRect(rand() * bgW, rand() * hh * .6, 1.5, 1.5); }
    const m = g.createRadialGradient(bgW * .62, hh * .25, 2, bgW * .62, hh * .25, 70); m.addColorStop(0, 'rgba(255,255,230,.95)'); m.addColorStop(.25, 'rgba(255,255,230,.8)'); m.addColorStop(1, 'rgba(255,200,255,0)'); g.fillStyle = m; g.fillRect(0, 0, bgW, hh);
    for (const [col, maxH, lit] of [['#1a1f4a', .6, .25], ['#0e1136', .45, .5]]) {
      let x = -10; while (x < bgW) {
        const w = 24 + rand() * 40, h = hh * (.2 + rand() * maxH);
        g.fillStyle = col; g.fillRect(x, hh - h, w, h);
        for (let yy = hh - h + 6; yy < hh - 6; yy += 9) for (let xx = x + 4; xx < x + w - 5; xx += 8) if (rand() < lit) { g.fillStyle = rand() < .7 ? 'rgba(255,214,120,.85)' : 'rgba(110,230,255,.85)'; g.fillRect(xx, yy, 3, 4); }
        if (rand() < .12) { g.fillStyle = rand() < .5 ? '#ff2fb3' : '#38d6ff'; g.fillRect(x + 4, hh - h + 10, w - 8, 5); }
        x += w + rand() * 6;
      }
    }
  } else {
    const s = g.createRadialGradient(bgW * .5, hh * .72, 6, bgW * .5, hh * .72, hh * .8);
    s.addColorStop(0, 'rgba(255,250,200,1)'); s.addColorStop(.22, 'rgba(255,230,150,.95)'); s.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = s; g.fillRect(0, 0, bgW, hh);
    ridge('#d28a4e', hh * .66, hh * .2, 60, true); ridge('#b5532a', hh * .8, hh * .22, 46, true); ridge('#8f3f20', hh * .93, hh * .16, 34, true);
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
    const pat = [0, 0, 7, 0, 5, 0, 10, 7], n = pat[this.step++ % pat.length], root = save.track === 'city' ? 49 : save.track === 'desert' ? 55 : 46;
    this.tone(root * Math.pow(2, n / 12), .13, 'triangle', .1 * (S.boostK > .5 ? 1.4 : 1));
  }
};

/* ---------- Etat ---------- */
let mode = 'menu';           // menu | play | pause | over
let S = null;                // état de la course / démo
let last = 0;

function newRun(idle) {
  const T = TRACKS[save.track], D = DIFFS[save.diff];
  S = { idle, dist: 0, speed: idle ? 10 : D.base, x: 0, tx: 0, lean: 0, ents: [], nextRow: 22, nextDeco: 1, nextPost: 1, coins: 0, score: 0, nitro: 0, boostT: 0, boostK: 0, t: 0, shake: 0, flash: 0, parts: [], dead: false, overT: 0, grace: 1.6, bestBefore: save.best[save.diff] };
  camX = 0; bendT = rnd(0, 6);
  for (let z = 3; z < ZF; z += rnd(1.8, 3)) spawnDeco(z);
  const gp = postGap(); for (let z = 2; z < ZF; z += gp) spawnPost(z);
}
const postGap = () => save.track === 'jungle' ? 2.4 : save.track === 'city' ? 3.4 : 5;

function spawnDeco(z) {
  const side = Math.random() < .5 ? -1 : 1, t = save.track;
  if (t === 'jungle') {
    if (Math.random() < .75) S.ents.push({ k: 'palm', x: side * rnd(1.05, 2.3), z, h: rnd(.9, 1.5), lean: rnd(-.12, .12) * side, rot: rnd(0, 6) });
    else S.ents.push({ k: 'totem', x: side * rnd(1.05, 1.6), z, w: .2, h: rnd(.5, 1), d: .2, col: '#8b8570' });
  } else if (t === 'city') {
    const w = rnd(.5, 1), h = rnd(.8, 2.4), cols = Math.max(2, Math.floor(w * 7)), rows = Math.max(2, Math.floor(h * 7)), win = [];
    for (let i = 0; i < cols * rows; i++) win.push(Math.random() < .45 ? (Math.random() < .75 ? 1 : 2) : 0);
    S.ents.push({ k: 'building', x: side * (1.05 + w / 2 + rnd(0, .9)), z, w, h, d: rnd(.5, 1), col: pick(['#1e2540', '#252c4d', '#2b2a55', '#1a2038']), win, cols, rows });
  } else {
    if (Math.random() < .7) { const w = rnd(.35, .9); S.ents.push({ k: 'pillar', x: side * (1.05 + w / 2 + rnd(0, 1.2)), z, w, h: rnd(.6, 1.7), d: w, col: pick(['#a2512a', '#b25d30', '#8e4425']) }); }
    else S.ents.push({ k: 'cactus', x: side * rnd(.98, 1.7), z, h: rnd(.3, .55) });
  }
}
function spawnPost(z) {
  const t = save.track;
  for (const side of [-1, 1]) {
    if (t === 'jungle') S.ents.push({ k: 'post', x: side * .82, z, w: .05, h: .2, d: .05, col: '#6a4b2c' });
    else if (t === 'city') {
      S.ents.push({ k: 'rail', x: side * .82, z, w: .03, h: .09, d: 3.2, col: '#8a8f9c' });
      if (((S.lampN = (S.lampN || 0) + 1) % 3) === 0) S.ents.push({ k: 'lamp', x: side * .9, z, h: .75 });
    } else S.ents.push({ k: 'pebble', x: side * rnd(.88, 1.0), z, w: rnd(.08, .16), h: rnd(.05, .1) });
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
  for (let i = 0; i < count; i++) S.ents.push({ k: 'coin', x: (cl - 1) * LANE, z: ZF + gapZ * .5 - count * .6 + i * 1.3, ph: i });
  S.nextRow = gapZ;
}
function kindColor(k) {
  if (k === 'crate') return '#a9743a';
  if (k === 'barrier') return '#e8e8e8';
  if (k === 'truck') return pick(['#e8e8ee', '#2f7bd9', '#d8a020', '#c0392b']);
  if (k === 'car') return pick(['#d33', '#3a7be0', '#e8e8ee', '#2a2a30', '#e0a020']);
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
  bendT += dz * .0035; bend = clamp(Math.sin(bendT) * .8 + Math.sin(bendT * .37 + 1) * .4, -1, 1);

  for (const e of S.ents) e.z -= dz;
  S.nextDeco -= dz; if (S.nextDeco <= 0) { spawnDeco(ZF + 2); S.nextDeco = rnd(1.8, 3.2); }
  S.nextPost -= dz; if (S.nextPost <= 0) { spawnPost(ZF + 2); S.nextPost = postGap(); }
  if (mode === 'play' && !S.dead && S.grace <= 0) { S.nextRow -= dz; if (S.nextRow <= 0) spawnRow(); }

  // collisions
  if (mode === 'play' && !S.dead) {
    const px = S.x;
    for (let i = S.ents.length - 1; i >= 0; i--) {
      const e = S.ents[i];
      if (e.k === 'coin') {
        if (e.z < ZP + .35 && e.z + dz > ZP - .35 && Math.abs(e.x - px) < .2) {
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
  const g = ctx.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, T.skyTop); g.addColorStop(1, T.skyBot);
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, hor + 22);
  if (bg) ctx.drawImage(bg, 0, 0, bg.width, bg.height, -(bgW - W) / 2 - camX * 26 + bend * 24, 0, bgW, hor + 6);
  drawRoad(T);
  const fg = ctx.createLinearGradient(0, hor - 34, 0, hor + H * .14); fg.addColorStop(0, T.fog + '00'); fg.addColorStop(.25, T.fog + 'ff'); fg.addColorStop(1, T.fog + '00');
  ctx.fillStyle = fg; ctx.fillRect(-20, hor - 34, W + 40, H * .14 + 34);

  S.ents.sort((a, b) => b.z - a.z);
  let bikeDone = false;
  for (const e of S.ents) {
    if (!bikeDone && e.z < ZP) { drawBike(); bikeDone = true; }
    if (e.z < ZN) continue;
    ctx.globalAlpha = clamp((ZF - e.z) / 18, 0, 1); drawEnt(e, T); ctx.globalAlpha = 1;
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
function drawRoad(T) {
  const L = 3.5;
  ctx.fillStyle = T.groundB; ctx.fillRect(-20, hor, W + 40, H - hor + 20);
  for (let k = Math.floor(S.dist / L); ; k++) {
    const z0 = k * L - S.dist, z1 = z0 + L; if (z0 > ZF) break; if (z1 < ZN) continue;
    const alt = !(k & 1), a = Math.max(z0 - .04, ZN), b = Math.min(z1, ZF);
    if (alt) { ctx.fillStyle = T.ground; const yb = PY(b), ya = PY(a); ctx.fillRect(-20, yb, W + 40, ya - yb + .6); }
    quad(a, b, -RW, RW, alt ? T.road : T.roadB);
    quad(a, b, -RW - .1, -RW, alt ? T.rumbleA : T.rumbleB); quad(a, b, RW, RW + .1, alt ? T.rumbleA : T.rumbleB);
    if (alt) { quad(a, b, -.262, -.238, T.line); quad(a, b, .238, .262, T.line); }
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
      const cx = PX(e.x, e.z), cy = PY(e.z, .14), r = .065 * s, sx = Math.abs(Math.cos(S.t * 5 + e.ph * .8)) * .85 + .15;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, PY(e.z), r * .9, r * .28, 0, 0, 7); ctx.fill();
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
      const low = box(e.x, e.w, .11, e.z, e.d, e.col);
      const cab = box(e.x, e.w * .78, e.h, e.z + .22, .38, e.col);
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
      const bx = PX(e.x, e.z), by = PY(e.z), ty = PY(e.z, e.h);
      ctx.strokeStyle = '#2b2f3a'; ctx.lineWidth = Math.max(1, .025 * s); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, ty); ctx.stroke();
      const gr = ctx.createRadialGradient(bx, ty, 1, bx, ty, .22 * s); gr.addColorStop(0, 'rgba(255,236,170,.95)'); gr.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = gr; ctx.fillRect(bx - .22 * s, ty - .22 * s, .44 * s, .44 * s);
      break;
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

/* ---- Moto vue de dos (coordonnées de conception : 0 = sol, y négatif = vers le haut) ---- */
function bikeShape(g, B, lean, boost, t) {
  g.save(); g.rotate(lean * .28);
  if (boost > .05) for (const sx of [-21, 21]) { const r = 10 + Math.random() * 10 * boost, gr = g.createRadialGradient(sx, -14, 1, sx, -14, r + 6); gr.addColorStop(0, 'rgba(255,240,160,.95)'); gr.addColorStop(.5, 'rgba(255,120,30,.8)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(sx - r - 6, -14 - r - 6, 2 * r + 12, 2 * r + 12); }
  g.fillStyle = '#0d0d10'; rr(g, -10, -40, 20, 42, 8);
  g.fillStyle = '#23252c'; for (let i = 0; i < 4; i++) g.fillRect(-10, -34 + i * 9 + ((t * 40) % 9), 20, 2);
  g.fillStyle = '#b9c0cc'; rr(g, -27, -42, 9, 28, 4); rr(g, 18, -42, 9, 28, 4); g.fillStyle = '#3a3f4a'; rr(g, -27, -18, 9, 5, 2); rr(g, 18, -18, 9, 5, 2);
  g.fillStyle = B.body; rr(g, -17, -60, 34, 26, 9);
  g.fillStyle = '#ff2d2d'; rr(g, -10, -56, 20, 6, 2); g.fillStyle = 'rgba(255,45,45,.35)'; rr(g, -14, -59, 28, 12, 4);
  g.fillStyle = B.body; rr(g, -20, -82, 40, 34, 13); g.fillStyle = B.trim; rr(g, -3, -82, 6, 32, 3);
  g.fillStyle = '#2a2e39'; rr(g, -22, -106, 44, 40, 15); g.fillStyle = B.body; rr(g, -22, -106, 44, 9, 6);
  g.fillStyle = '#2a2e39'; rr(g, -36, -100, 18, 11, 5); rr(g, 18, -100, 18, 11, 5); g.fillStyle = '#111'; rr(g, -40, -99, 8, 10, 4); rr(g, 32, -99, 8, 10, 4);
  g.fillStyle = '#20232c'; rr(g, -8, -112, 16, 10, 4);
  g.fillStyle = B.body; g.beginPath(); g.arc(0, -120, 16, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(-6, -127, 5, 7, -.4, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)'; rr(g, -3, -135, 6, 30, 3);
  g.fillStyle = '#10141c'; rr(g, -9, -108, 18, 6, 3);
  g.restore();
}
function drawBike() {
  const s = F / ZP, u = s * .0036, bx = PX(S.x, ZP), by = PY(ZP), B = BIKES[save.bike];
  if (S.dead && S.overT < .75) { // la moto s'écrase : elle s'efface en tournant
    ctx.save(); ctx.globalAlpha = clamp(S.overT / .6, 0, 1); ctx.translate(bx + (.75 - S.overT) * 180 * (S.lean || 1), by - (.75 - S.overT) * 120); ctx.rotate((.75 - S.overT) * 7); ctx.scale(u, u); bikeShape(ctx, B, 0, 0, S.t); ctx.restore(); return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(bx, by + 2, 34 * u, 8 * u, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(bx, by); ctx.scale(u, u); bikeShape(ctx, B, S.lean, S.boostK, S.t); ctx.restore();
}

/* ---------- Interface ---------- */
const el = { menu: $('#menu'), hud: $('#hud'), pause: $('#pause'), over: $('#over'), toast: $('#toast') };
let toastT = 0;
function toast(msg) { el.toast.textContent = msg; el.toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.toast.classList.remove('show'), 1800); }

function buildMenu() {
  $('#muteBtn').textContent = save.muted ? '🔇' : '🔊';
  $('#mCoins').textContent = save.coins; $('#mBest').textContent = save.best[save.diff];
  const tr = $('#tracks'); tr.innerHTML = '';
  for (const id in TRACKS) {
    const T = TRACKS[id], own = save.tracks.includes(id), c = document.createElement('button');
    c.className = 'card' + (save.track === id ? ' sel' : '') + (own ? '' : ' locked');
    c.innerHTML = `<div class="thumb" style="background:linear-gradient(${T.skyTop},${T.skyBot} 52%,${T.ground} 52%,${T.road})"></div><div class="nm">${T.name}</div><div class="pr ${own ? '' : 'lock'}">${own ? (save.track === id ? 'Choisie' : 'Choisir') : '🪙 ' + T.price}</div>`;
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
    c.innerHTML = `<div class="thumb" style="background:#0c1c2c"><canvas width="90" height="110"></canvas></div><div class="nm">${B.name}</div><div class="pr ${own ? '' : 'lock'}">${own ? (save.bike === i ? 'Équipée' : 'Équiper') : '🪙 ' + B.price}</div>`;
    const g = c.querySelector('canvas').getContext('2d'); g.translate(45, 104); g.scale(.72, .72); bikeShape(g, B, 0, 0, 0);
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
}
function gameOver() {
  mode = 'over'; el.hud.hidden = true;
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
  $('#hScore').textContent = S.score; $('#hCoins').textContent = S.coins; $('#hSpeed').textContent = Math.round(S.speed * (1 + .35 * S.boostK) * 6.5);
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
