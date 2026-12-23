/* Efeitos visuais: partículas, marcas no chão, raios, gelo, fogo e as 14 habilidades.
   Só desenha. Nada aqui altera a simulação. Distâncias em casas, alturas (z) em casas. */
(function (root) {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a), pickOne = a => a[Math.random() * a.length | 0];
  const ease = t => 1 - (1 - t) * (1 - t) * (1 - t), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let parts = [], shapes = [], decals = [], flashes = null, stop = 0, now = 0, V = null;

  /* texturas tingidas, feitas uma vez por cor */
  const tex = new Map();
  function make(key, size, fn) { let c = tex.get(key); if (!c) { c = document.createElement('canvas'); c.width = c.height = size; fn(c.getContext('2d'), size); tex.set(key, c); } return c; }
  const glow = c => make('g' + c, 64, (g, n) => { const l = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); l.addColorStop(0, '#ffffff'); l.addColorStop(.18, c); l.addColorStop(.5, c + '55'); l.addColorStop(1, c + '00'); g.fillStyle = l; g.fillRect(0, 0, n, n); });
  const puff = (c, i) => make('p' + c + i, 96, (g, n) => {
    let r = i * 97 + 13; const q = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 16; k++) { const a = q() * TAU, d = q() * n * .24, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d, z = n * (.1 + q() * .16), l = g.createRadialGradient(x, y, 0, x, y, z); l.addColorStop(0, c + '4a'); l.addColorStop(1, c + '00'); g.fillStyle = l; g.fillRect(0, 0, n, n); }
  });
  const fire = i => make('f' + i, 64, (g, n) => { const l = g.createRadialGradient(n / 2, n * .6, 0, n / 2, n * .55, n * .45), c = [['#fff6d0', '#ffc24a', '#ff6a14'], ['#ffe08a', '#ff8a24', '#d8300c'], ['#ff9a3a', '#c42a0c', '#5a0f08']][i]; l.addColorStop(0, c[0]); l.addColorStop(.3, c[1] + 'dd'); l.addColorStop(.65, c[2] + '77'); l.addColorStop(1, c[2] + '00'); g.fillStyle = l; g.fillRect(0, 0, n, n); });

  /* ---------- peças básicas ---------- */
  function part(o) { if (calm && !o.keep) return; const max = V ? 520 * V.quality : 400; if (parts.length > max) parts.splice(0, parts.length - max); parts.push(Object.assign({ x: 0, y: 0, z: .1, vx: 0, vy: 0, vz: 0, grav: 0, drag: 1.5, at: now, d: 600, size: .3, grow: 0, kind: 'glow', c: '#ffffff', a: 1, rot: rnd(0, TAU), vr: rnd(-3, 3), add: 1 }, o)); }
  function many(n, fn) { if (V && V.quality < .7) n = Math.ceil(n * .55); for (let i = 0; i < n; i++) part(fn(i, i / n)); }
  const ring = (a, v) => ({ vx: Math.cos(a) * v, vy: Math.sin(a) * v });
  function shape(layer, d, fn, o) { shapes.push(Object.assign({ layer, d, fn, at: now }, o)); if (shapes.length > 90) shapes.shift(); }
  function decal(x, y, d, fn) { decals.push({ x, y, d, fn, at: now }); if (decals.length > 26) decals.shift(); }
  const lamp = (x, y, r, c, d, z) => shape('lamp', d, null, { x, y, r, c, z: z || .5 });
  function flash(c, a, d) { if (!calm) flashes = { c, a, d, at: now }; }
  const hold = ms => { if (!calm) stop = Math.max(stop, ms); };

  const sparks = (x, y, c, n, v, z) => many(n, () => ({ x, y, z: z == null ? .9 : z, ...ring(rnd(0, TAU), rnd(.3, 1) * v), vz: rnd(.5, 3), grav: 7, d: rnd(260, 620), size: rnd(.03, .07), kind: 'spark', c }));
  const smoke = (x, y, c, n, r, a) => many(n, i => ({ x: x + rnd(-r, r) * .5, y: y + rnd(-r, r) * .5, z: rnd(0, .5), ...ring(rnd(0, TAU), rnd(.2, .8) * r), vz: rnd(.2, .9), d: rnd(600, 1200), size: rnd(.5, .9), grow: .9, kind: 'smoke', c, a: a || .8, add: 0, i: i % 4 }));
  const rocks = (x, y, n, v, c) => many(n, () => ({ x, y, z: .1, ...ring(rnd(0, TAU), rnd(.4, 1) * v), vz: rnd(2.5, 5.5), grav: 13, bounce: .35, d: rnd(700, 1100), size: rnd(.05, .13), kind: 'rock', c: c || '#5a5048', add: 0 }));
  const flames = (x, y, r, n, up, k0) => many(n, () => { const a = rnd(0, TAU), k = Math.sqrt(Math.random()) * r; return { x: x + Math.cos(a) * k, y: y + Math.sin(a) * k, z: rnd(0, .2), vz: rnd(.8, 2.2) * (up || 1), d: rnd(320, 700), size: rnd(.24, .52) * (k0 || 1), grow: -.4, a: .8, kind: 'fire', drag: .6 }; });
  const motes = (x, y, r, n, c, up) => many(n, () => { const a = rnd(0, TAU), k = Math.sqrt(Math.random()) * r; return { x: x + Math.cos(a) * k, y: y + Math.sin(a) * k, z: rnd(0, .3), vz: rnd(.8, 2.4) * (up || 1), drag: .3, d: rnd(600, 1300), size: rnd(.1, .22), kind: 'glow', c }; });

  /* onda de choque: anel de luz que se abre no plano do chão */
  function shock(x, y, r, c, d, w) {
    shape('ground', d || 420, (t, g) => V.onGround(x, y, () => {
      const q = r * ease(t), k = (w || .5) * (1 - t * .6), l = g.createRadialGradient(0, 0, Math.max(0, q - k), 0, 0, q + .06);
      l.addColorStop(0, c + '00'); l.addColorStop(.7, c + 'aa'); l.addColorStop(.92, '#ffffff'); l.addColorStop(1, c + '00');
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - t) * .95; g.fillStyle = l; g.beginPath(); g.arc(0, 0, q + .06, 0, TAU); g.fill();
    }));
  }
  /* rachaduras que brilham e depois ficam só a marca escura */
  function crack(x, y, r, c, life) {
    const L = [], n = 9 + (r * 2 | 0);
    for (let i = 0; i < n; i++) { let a = i / n * TAU + rnd(-.25, .25), px = 0, py = 0, d = 0; const p = [[0, 0]], end = r * rnd(.6, 1.05); while (d < end) { const s = rnd(.14, .3); a += rnd(-.45, .45); px += Math.cos(a) * s; py += Math.sin(a) * s; d += s; p.push([px, py]); if (Math.random() < .3 && d < end * .8) { const b = a + pickOne([-1, 1]) * rnd(.5, 1); L.push({ w: .5, p: [[px, py], [px + Math.cos(b) * s * 1.5, py + Math.sin(b) * s * 1.5]] }); } } L.push({ w: 1, p }); }
    decal(x, y, life || 5200, (t, g, age) => {
      const open = Math.min(1, age / 110), hot = clamp(1 - age / 1100, 0, 1); g.lineJoin = g.lineCap = 'round';
      const line = (col, w, al) => { g.strokeStyle = col; g.globalAlpha = al; for (const q of L) { g.lineWidth = w * q.w; g.beginPath(); q.p.forEach((v, i) => i ? g.lineTo(v[0] * open, v[1] * open) : g.moveTo(v[0], v[1])); g.stroke(); } };
      line('#060304', .085, Math.min(1, (1 - t) * 1.6) * .8); if (hot && c) { g.globalCompositeOperation = 'lighter'; line(c, .13, hot * .5); line(c, .055, hot); line('#ffffff', .02, hot * hot); }
    });
  }
  function scorch(x, y, r, life, ice) {
    const blobs = Array.from({ length: 11 }, () => [rnd(-.5, .5) * r, rnd(-.5, .5) * r, rnd(.35, .7) * r]), arms = ice && Array.from({ length: 12 }, (_, i) => [i / 12 * TAU + rnd(-.1, .1), rnd(.6, 1) * r]);
    decal(x, y, life || 4800, (t, g, age) => {
      g.globalAlpha = Math.min(1, age / 120) * Math.min(1, (1 - t) * 2) * (ice ? .34 : .4);
      for (const [a, b, q] of blobs) { const l = g.createRadialGradient(a, b, 0, a, b, q); l.addColorStop(0, ice ? '#d6f3ff' : '#050203'); l.addColorStop(1, ice ? '#8fd4ff00' : '#05020300'); g.fillStyle = l; g.fillRect(a - q, b - q, 2 * q, 2 * q); }
      if (ice) { g.strokeStyle = '#eafaff'; g.lineWidth = .025; g.globalAlpha *= 1.8; for (const [a, q] of arms) { const c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(c * .15, s * .15); g.lineTo(c * q, s * q); for (const k of [.45, .7]) for (const m of [-1, 1]) { g.moveTo(c * q * k, s * q * k); g.lineTo(c * q * k + Math.cos(a + m * .8) * q * .2, s * q * k + Math.sin(a + m * .8) * q * .2); } g.stroke(); } }
    });
  }
  /* círculo rúnico no chão */
  function circle(x, y, r, c, d, o) {
    o = o || {}; const ids = Object.keys(Art.RUNE_PATHS), set = Array.from({ length: o.n || 8 }, () => new Path2D(Art.RUNE_PATHS[pickOne(ids)]));
    shape('ground', d, (t, g) => { const p = o.at ? o.at() : { x, y }; if (!p) return; V.onGround(p.x, p.y, () => {
      const k = ease(Math.min(1, t * 6)), al = Math.min(1, (1 - t) * 4), R = r * k; g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * .9;
      const l = g.createRadialGradient(0, 0, 0, 0, 0, R); l.addColorStop(0, c + '30'); l.addColorStop(.8, c + '18'); l.addColorStop(1, c + '66'); g.fillStyle = l; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      g.strokeStyle = c; g.lineWidth = .05; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.moveTo(R * .72, 0); g.arc(0, 0, R * .72, 0, TAU); g.stroke();
      g.rotate((calm ? 0 : now / 1400) * (o.spin || 1)); g.lineWidth = .03; g.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.moveTo(Math.cos(a) * R * .72, Math.sin(a) * R * .72); g.lineTo(Math.cos(a + TAU / 3) * R * .72, Math.sin(a + TAU / 3) * R * .72); } g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; set.forEach((q, i) => { g.save(); g.rotate(-i / set.length * TAU * 2); g.translate(0, -R * .86); g.scale(R * .013, R * .013); g.translate(-5, -8); g.stroke(q); g.restore(); });
    }); });
  }
  /* raio ramificado, redesenhado várias vezes enquanto dura. a e b na tela: [x, y, z] */
  function lightning(a, b, c, d, w, forks) {
    let path = null, last = 0;
    const jag = (x0, y0, x1, y1, n, amp) => { const o = [[x0, y0]]; for (let i = 1; i < n; i++) o.push([x0 + (x1 - x0) * i / n + rnd(-amp, amp), y0 + (y1 - y0) * i / n + rnd(-amp, amp) * .6]); o.push([x1, y1]); return o; };
    shape('air', d, (t, g) => {
      const R = V.R, x0 = V.px(a[0], a[1]), y0 = V.py(a[0], a[1]) - a[2] * R, x1 = V.px(b[0], b[1]), y1 = V.py(b[0], b[1]) - b[2] * R;
      if (!path || now - last > 45) { last = now; const n = Math.max(5, Math.hypot(x1 - x0, y1 - y0) / R / .55 | 0); path = [jag(x0, y0, x1, y1, n, R * .34)]; for (let i = 0; i < (forks || 0); i++) { const q = path[0][1 + Math.random() * (n - 2) | 0]; path.push(jag(q[0], q[1], q[0] + rnd(-1.6, 1.6) * R, q[1] + rnd(.4, 1.8) * R, 4, R * .2)); } }
      g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round'; const al = (1 - t) * (Math.random() < .2 ? .5 : 1);
      [[c, .42, .22], [c, .16, .8], ['#ffffff', .055, 1]].forEach(([col, k, q]) => { g.strokeStyle = col; g.globalAlpha = al * q; path.forEach((l, i) => { g.lineWidth = R * k * (w || 1) * (i ? .45 : 1); g.beginPath(); l.forEach((v, j) => j ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.stroke(); }); });
    });
  }
  /* rastro de lâmina: lua crescente em camadas */
  function slash(o) {
    shape('air', o.d || 220, (t, g) => {
      const p = o.at ? o.at() : o; g.save(); g.translate(0, -V.R * (o.z == null ? .8 : o.z));
      V.onGround(p.x, p.y, () => {
        g.rotate(o.a + (o.spin || 0) * t); g.scale(1, o.dir || 1); g.globalCompositeOperation = 'lighter';
        const head = -o.arc + 2 * o.arc * ease(Math.min(1, t * 1.5)), tail = -o.arc + 2 * o.arc * Math.max(0, t * 1.5 - .55) / .95;
        for (let i = 0; i < 6; i++) { const w = i / 6, from = tail + (head - tail) * w * .8; g.globalAlpha = (1 - t) * (.22 + w * .3); g.fillStyle = i > 3 ? '#ffffff' : o.c; const out = o.r * (1.06 - i * .012), inn = o.r * (.52 + w * .38); g.beginPath(); g.arc(0, 0, out, from, head); g.arc(o.r * .1 * w, 0, inn, head, from, true); g.fill(); }
      }); g.restore();
    });
  }
  /* estrela de impacto */
  function impact(x, y, c, k) {
    const a = rnd(0, TAU), n = 5; shape('air', 170, (t, g) => { const X = V.px(x, y), Y = V.py(x, y) - V.R * .9, z = V.R * k * (.5 + ease(t)); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - t; g.translate(X, Y); g.drawImage(glow(c), -z, -z, 2 * z, 2 * z); g.rotate(a); g.fillStyle = '#ffffff'; for (let i = 0; i < n; i++) { g.rotate(TAU / n); g.beginPath(); g.moveTo(z * .15, 0); g.lineTo(0, z * .09 * (1 - t)); g.lineTo(z * 1.25, 0); g.lineTo(0, -z * .09 * (1 - t)); g.fill(); } });
  }
  /* cristais de gelo que brotam do chão e se partem */
  function spikes(x, y, r) {
    const done = { v: 0 };
    for (let k = 0; k < 3; k++) { const n = 6 + k * 4; for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd(-.15, .15), q = r * (k + 1) / 3.1 * rnd(.88, 1.05), X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q; if (V && !V.open(X, Y)) continue; const h = rnd(.55, 1.15) * (1.15 - k * .12), w = rnd(.13, .22), tilt = Math.cos(a) - Math.sin(a);
      shape('stand', 900, (t, g) => {
        const up = t < .14 ? ease(t / .14) : t > .82 ? 1 - (t - .82) / .18 : 1, R = V.R, bx = V.px(X, Y), by = V.py(X, Y) + R * .1, H = h * R * up, W = w * R, lean = tilt * R * .16 * up; g.globalAlpha = t > .82 ? 1 - (t - .82) / .18 : .94;
        const f = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((v, j) => j ? g.lineTo(bx + v[0], by + v[1]) : g.moveTo(bx + v[0], by + v[1])); g.closePath(); g.fill(); };
        f([[-W, 0], [lean, -H], [0, .1 * R]], '#e8fbff'); f([[0, .1 * R], [lean, -H], [W, 0]], '#5fb0dc'); f([[-W * .35, -.02 * R], [lean, -H], [0, .06 * R]], '#ffffff'); g.strokeStyle = '#2a6a94'; g.lineWidth = R * .02; g.beginPath(); g.moveTo(bx - W, by); g.lineTo(bx + lean, by - H); g.lineTo(bx + W, by); g.stroke();
      }, { x: X, y: Y, at: now + k * 60, end: () => many(2, () => ({ x: X, y: Y, z: h * .5, ...ring(rnd(0, TAU), rnd(.5, 2)), vz: rnd(1, 3), grav: 9, d: 500, size: rnd(.06, .13), kind: 'shard', c: '#c8f0ff', add: 0 })) });
    } }
    return done;
  }
  /* o inimigo se desfaz em pedaços */
  function shatter(img, x, y, size, c) {
    const n = 7, w = img.width / n, bits = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) bits.push([i, j, rnd(-1, 1) + (i - n / 2) * .35, rnd(-2.2, -.2), rnd(-4, 4), rnd(0, .3) + (n - j) / n * .25]);
    shape('air', 680, (t, g) => { const X = V.px(x, y) - size / 2, Y = V.py(x, y) + V.R * .14 - size * .945, k = size / n; for (const [i, j, vx, vy, vr, wait] of bits) { const u = clamp((t - wait) / (1 - wait), 0, 1); g.save(); g.globalAlpha = (1 - u) * .95; g.translate(X + (i + .5) * k + vx * V.R * u * 1.1, Y + (j + .5) * k + vy * V.R * u * u * 1.4); g.rotate(vr * u); const q = k * (1.05 - u * .6); g.drawImage(img, i * w, j * w, w, w, -q / 2, -q / 2, q, q); g.restore(); } });
    many(10, () => ({ x: x + rnd(-.3, .3), y: y + rnd(-.3, .3), z: rnd(.2, 1.5), ...ring(rnd(0, TAU), .5), vz: rnd(.6, 1.6), drag: .4, d: rnd(500, 1000), size: rnd(.08, .2), kind: 'glow', c }));
  }
  /* salto: o corpo faz um arco na tela enquanto a simulação já está no destino */
  let leap = null;
  const hop = (x, y, h, d) => { if (!calm) leap = { x, y, h, d, at: now }; };
  function body(p) { if (!leap) return null; const t = (now - leap.at) / leap.d; if (t >= 1) { leap = null; return null; } return { x: leap.x + (p.x - leap.x) * t, y: leap.y + (p.y - leap.y) * t, up: Math.sin(t * Math.PI) * leap.h, spin: 0 }; }
  const later = (ms, fn) => shape('wait', ms, null, { end: fn });

  /* ---------- as habilidades ---------- */
  const SKILL = {
    b0(e, h) { /* Fúria: giro de lâminas em brasa */
      for (let i = 0; i < 3; i++) later(i * 70 + 1, () => slash({ at: h, a: rnd(0, TAU), arc: 2.6, r: 1.9 - i * .12, c: ['#ff5a24', '#ff9a3a', '#ff3a1a'][i], d: 330, z: .5 + i * .45, spin: 2.6 }));
      shock(e.x, e.y, 2.4, '#ff5a24', 460, .7); crack(e.x, e.y, 1.7, '#ff6a24'); flames(e.x, e.y, 1.7, 20, 1.2); sparks(e.x, e.y, '#ffb050', 30, 7); lamp(e.x, e.y, 5, '#ff6a24', 600); flash('#ff4a1a', .16, 260); hold(55);
    },
    b1(e, h, from) { /* Salto */
      const o = from || e; hop(o.x, o.y, 2.1, 250); smoke(o.x, o.y, '#8a7a68', 7, 1);
      later(235, () => { shock(e.x, e.y, 2.6, '#ffb060', 480, .9); shock(e.x, e.y, 1.6, '#fff0d0', 300, .5); crack(e.x, e.y, 2.1, '#ff7a30', 6500); rocks(e.x, e.y, 24, 4.2); smoke(e.x, e.y, '#9a8a76', 16, 2.2); lamp(e.x, e.y, 5, '#ffa050', 420); flash('#ffd0a0', .16, 200); V.shake(11); hold(60); });
    },
    s0(e, h) { circle(e.x, e.y, 1.5, '#ffcf6a', 700, { n: 10 }); shock(e.x, e.y, 2, '#ffd88a', 500, .5); motes(e.x, e.y, 1.1, 26, '#ffd98a'); lamp(e.x, e.y, 4.5, '#ffd080', 700); flash('#ffe2a8', .12, 260); },
    s1(e, h) { /* Investida: cunha de luz à frente do escudo */
      const a = Math.atan2(e.ay, e.ax);
      shape('air', 430, (t, g) => { const p = h(); g.save(); g.translate(0, -V.R * .75); V.onGround(p.x, p.y, () => { g.rotate(a); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { g.globalAlpha = (1 - t) * (.7 - i * .14); g.fillStyle = i ? '#ffc860' : '#ffffff'; g.beginPath(); g.arc(-i * .22, 0, .95 + i * .06, -1.05, 1.05); g.arc(-i * .22 - .16, 0, .82, 1, -1, true); g.fill(); } }); g.restore(); });
      for (let i = 0; i < 8; i++) later(i * 38 + 1, () => { const p = h(); smoke(p.x, p.y, '#8a7a68', 1, .7, .6); many(3, () => ({ x: p.x + rnd(-.4, .4), y: p.y + rnd(-.4, .4), z: rnd(.2, 1.3), vx: -e.ax * 3, vy: -e.ay * 3, d: 260, size: .05, kind: 'spark', c: '#ffe0a0' })); }); lamp(e.x, e.y, 4, '#ffd080', 420);
    },
    v0(e, h, from, s) { circle(e.x, e.y, 1.2, '#7fd8ff', 620, { n: 8 }); motes(e.x, e.y, .8, 14, '#9fe4ff'); flash('#cfeeff', .26, 240); hold(45); },
    v1(e) { /* Nevasca */
      spikes(e.x, e.y, 2.7); scorch(e.x, e.y, 2.7, 6000, true); shock(e.x, e.y, 3, '#8fdcff', 620, 1.1); circle(e.x, e.y, 2.5, '#8fdcff', 700, { n: 12, spin: 2 });
      many(46, (i, k) => { const a = k * TAU * 3, q = rnd(.4, 2.6); return { x: e.x + Math.cos(a) * q, y: e.y + Math.sin(a) * q, z: rnd(.1, 1.8), vx: -Math.sin(a) * 4.5, vy: Math.cos(a) * 4.5, vz: rnd(.2, 1), d: rnd(500, 1100), size: rnd(.08, .2), kind: 'glow', c: '#dff6ff' }; });
      smoke(e.x, e.y, '#bfe6f8', 12, 3, .55); lamp(e.x, e.y, 6, '#8fdcff', 900); flash('#d8f4ff', .24, 320); V.shake(6); hold(50);
    },
    c0(e) { /* Leque */
      const a = Math.atan2(e.ay, e.ax); shape('air', 300, (t, g) => { g.save(); g.translate(0, -V.R * .85); V.onGround(e.x, e.y, () => { g.rotate(a); g.globalCompositeOperation = 'lighter'; const q = 4.2 * ease(t), l = g.createRadialGradient(0, 0, .2, 0, 0, q); l.addColorStop(0, '#ffe6a800'); l.addColorStop(.75, '#ffd98a66'); l.addColorStop(1, '#fff6d8cc'); g.globalAlpha = 1 - t; g.fillStyle = l; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, q, -.6, .6); g.fill(); }); g.restore(); });
      sparks(e.x + e.ax * .5, e.y + e.ay * .5, '#ffe2a0', 18, 5); lamp(e.x, e.y, 3.6, '#ffe0a0', 300);
    },
    c1(e, h, from, s) { const f = s.fields[s.fields.length - 1]; if (f) { circle(f.x, f.y, f.r, '#ffd070', 2000, { n: 12 }); lamp(f.x, f.y, 3, '#ffd070', 2000, .2); } many(12, () => ({ x: e.x, y: e.y, z: 1, vx: rnd(-.6, .6), vy: rnd(-.6, .6), vz: rnd(9, 13), d: 420, size: .06, kind: 'spark', c: '#fff0c0' })); },
    a0(e, h, from) { /* Bote */
      const o = from || e; smoke(o.x, o.y, '#4a3a6a', 12, 1.1, .95); motes(o.x, o.y, .5, 8, '#b78aff');
      shape('air', 260, (t, g) => { const p = h(), X = V.px(o.x, o.y), Y = V.py(o.x, o.y) - V.R, X2 = V.px(p.x, p.y), Y2 = V.py(p.x, p.y) - V.R; g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; for (const [c, w, q] of [['#7a4aff', .5, .35], ['#c8a4ff', .2, .8], ['#ffffff', .06, 1]]) { g.strokeStyle = c; g.globalAlpha = q * (1 - t); g.lineWidth = V.R * w * (1 - t); g.beginPath(); g.moveTo(X + (X2 - X) * t, Y + (Y2 - Y) * t); g.lineTo(X2, Y2); g.stroke(); } });
      const a = Math.atan2(e.ay, e.ax), T = { x: e.x + e.ax * .75, y: e.y + e.ay * .75 }; for (const k of [0, 1, 2]) later(40 + k * 65, () => { shape('air', 230, (t, g) => { const X = V.px(T.x, T.y), Y = V.py(T.x, T.y) - V.R * .95, L = V.R * 1.7; g.translate(X, Y); g.rotate([.7, -.75, .05][k]); g.globalCompositeOperation = 'lighter'; const q = ease(Math.min(1, t * 2.2)); for (const [c, w] of [['#a070ff', .26], ['#ffffff', .1]]) { g.globalAlpha = 1 - t; g.fillStyle = c; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * w * (1 - t), -L + 2 * L * q, 0); g.quadraticCurveTo(0, L * w * .4 * (1 - t), -L, 0); g.fill(); } }); sparks(T.x, T.y, '#d8c0ff', 7, 5); });
      lamp(e.x, e.y, 3.6, '#a080ff', 420); hold(55);
    },
    a1(e, h) { for (const k of [0, 1]) slash({ at: h, a: rnd(0, TAU), arc: 3, r: 1.5 + k * .5, c: '#b8c8ff', d: 300 + k * 60, spin: 3, z: .8 }); shock(e.x, e.y, 2.2, '#a9b8ff', 380, .4); smoke(e.x, e.y, '#4a3a6a', 8, 1.2, .7); sparks(e.x, e.y, '#e0e8ff', 18, 7); lamp(e.x, e.y, 3.6, '#a9b8ff', 360); },
    f0(e) { /* Trovão */
      lightning([e.x, e.y, 11], [e.x, e.y, .1], '#ffb04a', 340, 1.7, 5); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rnd(-.2, .2); lightning([e.x, e.y, .1], [e.x + Math.cos(a) * 2.2, e.y + Math.sin(a) * 2.2, .1], '#ff9a3a', 420, .55, 1); }
      shock(e.x, e.y, 3.1, '#ff9a3a', 560, 1); shock(e.x, e.y, 1.9, '#fff0c8', 360, .6); crack(e.x, e.y, 2.5, '#ff8a2a', 7000); rocks(e.x, e.y, 26, 4.6); smoke(e.x, e.y, '#7a6a5a', 14, 2.6); sparks(e.x, e.y, '#ffd080', 30, 8, .2); lamp(e.x, e.y, 7, '#ffb050', 560); flash('#ffe6c0', .34, 260); V.shake(14); hold(75);
    },
    f1(e, h) { circle(e.x, e.y, 1.6, '#ff7a24', 5000, { at: h, n: 10, spin: -1.5 }); shock(e.x, e.y, 2, '#ff7a24', 420, .6); flames(e.x, e.y, 1.5, 24, 1.3); flash('#ff7a24', .14, 260); },
    n0(e, h, from, s) { /* Erguer mortos */
      s.allies.slice(-(s.hero.tal[14] ? 4 : 2)).forEach(a => { circle(a.x, a.y, .85, '#4dff9a', 1100, { n: 6 }); crack(a.x, a.y, .8, '#3dff8a', 4000); rocks(a.x, a.y, 8, 2, '#3a3a34'); beam(a.x, a.y, .5, '#4dff9a', 800); });
      many(26, () => { const a = rnd(0, TAU), q = rnd(.4, 1.6); return { x: e.x + Math.cos(a) * q, y: e.y + Math.sin(a) * q, vz: rnd(1.2, 3), drag: .2, d: rnd(700, 1400), size: rnd(.12, .3), kind: 'glow', c: pickOne(['#4dff9a', '#a8ffd0']), wave: 1 }; }); smoke(e.x, e.y, '#2f6a48', 12, 2, .8); lamp(e.x, e.y, 5, '#4dff9a', 900); flash('#4dff9a', .14, 320);
    },
    n1(e, h, from, s, list) { /* Praga */
      shock(e.x, e.y, 6, '#4dff6a', 800, 2.2); many(40, (i, k) => { const a = k * TAU * 2 + rnd(-.2, .2); return { x: e.x, y: e.y, z: rnd(.2, 1), ...ring(a, rnd(4, 8)), vz: rnd(0, .6), drag: 1.8, d: rnd(900, 1500), size: rnd(.7, 1.3), grow: .9, kind: 'smoke', c: pickOne(['#3f8a3a', '#6aa83a', '#2f5a3a']), a: .75, add: 0, i: i % 4 }; });
      list.forEach(m => { circle(m.x, m.y, .8, '#7dff5a', 900, { n: 5 }); skull(m); }); lamp(e.x, e.y, 7, '#5dff6a', 800); flash('#5aff6a', .16, 340);
    }
  };
  function beam(x, y, w, c, d) { shape('back', d, (t, g) => { const X = V.px(x, y), Y = V.py(x, y), W = V.R * w * (1 - t * .5), H = V.R * 5 * ease(Math.min(1, t * 3)), l = g.createLinearGradient(0, Y, 0, Y - H); l.addColorStop(0, c + 'dd'); l.addColorStop(1, c + '00'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - t; g.fillStyle = l; g.fillRect(X - W, Y - H, 2 * W, H); g.fillStyle = '#ffffff66'; g.fillRect(X - W * .25, Y - H * .8, W * .5, H * .8); }, { x, y }); lamp(x, y, 2.8, c, d); }
  function skull(m) { shape('air', 900, (t, g) => { const X = V.px(m.x, m.y), Y = V.py(m.x, m.y) - V.R * (2.3 + t * .7), z = V.R * .36 * ease(Math.min(1, t * 5)); g.globalAlpha = Math.min(1, (1 - t) * 2); g.translate(X, Y); g.scale(z, z); g.globalCompositeOperation = 'lighter'; g.drawImage(glow('#5dff5a'), -2, -2, 4, 4); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d8ffc8'; g.beginPath(); g.arc(0, -.2, .8, 0, TAU); g.rect(-.42, .3, .84, .55); g.fill(); g.fillStyle = '#143a18'; g.beginPath(); g.arc(-.32, -.15, .24, 0, TAU); g.arc(.32, -.15, .24, 0, TAU); g.fill(); g.fillRect(-.2, .52, .08, .33); g.fillRect(.12, .52, .08, .33); }); }

  function skill(e, hero, s, from) { const k = e.c + e.n; if (SKILL[k]) SKILL[k](e, hero, from, s, e.list || []); }

  /* golpes do céu usados pelo Galdr */
  function strikeSky(x, y) { lightning([x + rnd(-1, 1), y - rnd(0, 1), 10], [x, y, .3], '#6fc8ff', 320, 1.25, 4); shock(x, y, 1.3, '#8fdcff', 380, .5); scorch(x, y, .8, 4200); crack(x, y, .8, '#8fdcff', 3600); sparks(x, y, '#c8f0ff', 14, 6, .3); lamp(x, y, 4.6, '#9fdcff', 360); }

  /* explosão de um projétil */
  function burstBall(x, y, c, magic) { if (magic) { impact(x, y, c, .95); shock(x, y, .85, c, 260, .35); many(9, () => ({ x, y, z: .85, ...ring(rnd(0, TAU), rnd(1, 3.4)), vz: rnd(-.5, 2), d: rnd(240, 520), size: rnd(.12, .26), grow: -.3, kind: 'glow', c })); lamp(x, y, 2.4, c, 220, .8); } else { impact(x, y, '#fff0d0', .5); sparks(x, y, c, 6, 3.5); } }

  /* golpe de área dos inimigos */
  function slam(z, fireKind) {
    if (z.len) { for (let i = 0; i < 9; i++) { const k = (i + .5) / 9 * z.len, x = z.x + z.dx * k, y = z.y + z.dy * k; if (V.open(x, y)) later(i * 22 + 1, () => { flames(x, y, .7, 8, 1.7); if (i % 2) scorch(x, y, .8, 3600); lamp(x, y, 2.6, '#ff7a24', 420); }); } V.shake(8); return; }
    if (fireKind) { flames(z.x, z.y, z.r, 34, 1.7); shock(z.x, z.y, z.r * 1.3, '#ff7a24', 460, .8); scorch(z.x, z.y, z.r, 5200); smoke(z.x, z.y, '#4a3a34', 9, z.r); sparks(z.x, z.y, '#ffc060', 20, 7); lamp(z.x, z.y, z.r * 3, '#ff7a24', 520); flash('#ff8a3a', .1, 180); }
    else { crack(z.x, z.y, z.r, null, 5200); shock(z.x, z.y, z.r * 1.25, '#e8d4b0', 420, .5); rocks(z.x, z.y, 12 + z.r * 6 | 0, 2.6 + z.r); smoke(z.x, z.y, '#8a7c6c', 9, z.r * 1.2); }
    V.shake(6 + z.r * 2);
  }

  /* ---------- quadro ---------- */
  function begin(view, t) { V = view; now = t; for (const e of shapes) if (e.end && t - e.at >= e.d && !e.done) { e.done = 1; e.end(); } shapes = shapes.filter(e => t - e.at < e.d); parts = parts.filter(p => t - p.at < p.d); decals = decals.filter(d => t - d.at < d.d); }
  function run(layer, g) { for (const e of shapes) if (e.layer === layer && now >= e.at) { g.save(); e.fn((now - e.at) / e.d, g); g.restore(); } }
  function ground(g) { for (const d of decals) { const age = now - d.at; V.onGround(d.x, d.y, () => d.fn(age / d.d, g, age)); } run('ground', g); }
  function standing(put, g) { for (const e of shapes) if ((e.layer === 'stand' || e.layer === 'back') && now >= e.at) put(e.x, e.y - (e.layer === 'back' ? .2 : 0), () => { g.save(); e.fn((now - e.at) / e.d, g); g.restore(); }); }
  function lamps(fn) { for (const e of shapes) if (e.layer === 'lamp') fn(e.x, e.y, e.r, e.c, 1 - (now - e.at) / e.d, e.z); }
  function air(g, dt) {
    run('air', g); const s = dt / 1000, R = V.R;
    for (const p of parts) {
      const t = (now - p.at) / p.d, k = Math.exp(-p.drag * s); if (t < 0) continue; p.vx *= k; p.vy *= k; p.vz -= p.grav * s; p.x += p.vx * s; p.y += p.vy * s; p.z += p.vz * s; p.rot += p.vr * s;
      if (p.z < 0) { p.z = 0; if (p.bounce && p.vz < -1) { p.vz *= -p.bounce; p.vx *= .5; p.vy *= .5; } else { p.vz = 0; p.vr = 0; if (p.bounce) { p.vx *= .8; p.vy *= .8; } } }
      const X = V.px(p.x, p.y) + (p.wave ? Math.sin(now / 160 + p.at) * R * .16 : 0), Y = V.py(p.x, p.y) - p.z * R, z = Math.max(.01, p.size * (1 + p.grow * t)) * R; if (X < V.x0 || X > V.x1 || Y < V.y0 || Y > V.y1) continue;
      g.globalCompositeOperation = p.add ? 'lighter' : 'source-over'; g.globalAlpha = p.a * (p.kind === 'smoke' ? Math.min(1, t * 6) * (1 - t) : p.kind === 'rock' ? Math.min(1, (1 - t) * 3) : 1 - t * t);
      if (p.kind === 'glow') g.drawImage(glow(p.c), X - z, Y - z, 2 * z, 2 * z);
      else if (p.kind === 'fire') { g.drawImage(fire(t < .3 ? 0 : t < .62 ? 1 : 2), X - z, Y - z * 1.3, 2 * z, 2.6 * z); }
      else if (p.kind === 'smoke') { g.save(); g.translate(X, Y); g.rotate(p.rot); g.drawImage(puff(p.c, p.i || 0), -z, -z, 2 * z, 2 * z); g.restore(); }
      else if (p.kind === 'spark') { const vx = V.px(p.vx, p.vy) * .045, vy = (V.py(p.vx, p.vy) - p.vz * R) * .045; g.strokeStyle = p.c; g.lineCap = 'round'; g.lineWidth = Math.max(1, z); g.beginPath(); g.moveTo(X - vx, Y - vy); g.lineTo(X, Y); g.stroke(); }
      else { g.save(); g.translate(X, Y); g.rotate(p.rot); g.fillStyle = p.c; g.beginPath(); g.moveTo(-z, z * .4); g.lineTo(-z * .3, -z); g.lineTo(z, -z * .3); g.lineTo(z * .4, z * .9); g.fill(); g.fillStyle = p.kind === 'rock' ? 'rgba(0,0,0,.4)' : 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(-z, z * .4); g.lineTo(z * .4, z * .9); g.lineTo(z, -z * .3); g.fill(); g.restore(); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function screen(g, w, h) { if (!flashes) return; const t = (now - flashes.at) / flashes.d; if (t >= 1) { flashes = null; return; } g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = flashes.a * (1 - t); g.fillStyle = flashes.c; g.fillRect(0, 0, w, h); g.restore(); }
  /* pausa curtíssima da simulação nos golpes fortes, para dar peso */
  function frozen(dt) { if (stop <= 0) return false; stop -= dt; return true; }
  function clear() { parts = []; shapes = []; decals = []; flashes = null; leap = null; stop = 0; }

  root.FX = { part, many, shape, sparks, smoke, rocks, flames, motes, shock, crack, scorch, circle, lightning, slash, impact, shatter, beam, body, skill, strikeSky, burstBall, slam, lamp, flash, hold, begin, ground, standing, lamps, air, screen, frozen, clear, glow, fire, calm, count: () => [parts.length, shapes.length, decals.length] };
})(globalThis);
