/* Cenário: texturas do piso e das paredes, aurora e a paisagem da abertura. */
(function (root) {
  'use strict';
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  function random(seed) { let r = seed | 0; return () => { r = Math.imul(r ^ (r >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((r ^ (r >>> 13)) >>> 0) / 4294967296; }; }

  /* piso, topo e face da parede, luz ambiente, cor das tochas, partículas, força da aurora */
  const REALMS = [
    { floor: '#6d675d', gap: '#26231f', top: '#2b2926', face: '#5a544c', amb: '#6e7ca1', fire: '#ff9a4a', air: 'snow', moss: '#4a5a34', snowcap: 1 },
    { floor: '#70705a', gap: '#2a2c22', top: '#2a2e24', face: '#5d5f4b', amb: '#849476', fire: '#ffd08a', air: 'spark', grass: '#56643a', moss: '#5f7a3c' },
    { floor: '#57504d', gap: '#1b181a', top: '#1c191b', face: '#443d3d', amb: '#625d89', fire: '#ff8a3c', air: '', crystal: '#9a62e8', cave: 1, seep: '#4a2a78', seepA: .7, seepGlow: .35 },
    { floor: '#5f5f45', gap: '#24261a', top: '#23281b', face: '#4f4c36', amb: '#76896b', fire: '#ffa858', air: 'spark', grass: '#4f6330', moss: '#4f7030' },
    { floor: '#636c74', gap: '#23292f', top: '#262d34', face: '#4c565f', amb: '#7186af', fire: '#ff9a4a', air: 'snow', cave: 1, snowcap: 1 },
    { floor: '#64808c', gap: '#1f323c', top: '#203440', face: '#456371', amb: '#6b97c7', fire: '#6fd4ff', air: 'snow', crystal: '#6fd4ff', cave: 1, seep: '#a8e0f4', seepA: .75, seepGlow: .3, snowcap: 1 },
    { floor: '#57403a', gap: '#1a0d0c', top: '#1d1010', face: '#48292a', amb: '#a5605d', fire: '#ff6a24', air: 'ember', seep: '#ff5a14', seepGlow: .85 },
    { floor: '#514f5c', gap: '#191823', top: '#1a1923', face: '#3b394a', amb: '#6e6ea8', fire: '#4dff9a', air: 'spark', crystal: '#4dff9a', cave: 1, seep: '#2f9a68', seepA: .6, seepGlow: .3 },
    { floor: '#857452', gap: '#33280f', top: '#352914', face: '#6b5632', amb: '#9f94c0', fire: '#ffb04a', air: 'ember', inlay: 1, seep: '#a8843c' }
  ];

  /* ---------- texturas com relevo ----------
     Cada textura é calculada ponto a ponto: primeiro a altura da pedra, depois a cor e,
     por fim, a luz que bate nas inclinações. Fica pronta uma vez por mundo. */
  const P = 96, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  /* ruído suave que se repete a cada textura, para as emendas não aparecerem */
  function noise(seed) {
    const h = (x, y, n) => { let v = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(n + seed, 1274126177); v = Math.imul(v ^ (v >>> 13), 1103515245); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    const one = (x, y, p, n) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = q => ((q % p) + p) % p; return mix(mix(h(m(X), m(Y), n), h(m(X + 1), m(Y), n), a), mix(h(m(X), m(Y + 1), n), h(m(X + 1), m(Y + 1), n), a), b); };
    return (u, v, p, oct) => { let s = 0, w = .5, t = 0; for (let i = 0; i < (oct || 4); i++) { s += one(u * p, v * p, p, i) * w; t += w; w *= .5; p *= 2; } return s / t; };
  }
  /* distância até a junta mais próxima, para lajes retangulares */
  function joint(rects, u, v, wob) { for (const q of rects) if (u >= q[0] && u < q[0] + q[2] && v >= q[1] && v < q[1] + q[3]) { const dx = Math.min(u - q[0], q[0] + q[2] - u), dy = Math.min(v - q[1], q[1] + q[3] - v), c = .06 + wob * .03, k = dx < c && dy < c ? c - Math.sqrt((c - dx) * (c - dx) + (c - dy) * (c - dy)) : Math.min(dx, dy); return [k, q[4]]; } return [0, .5]; }
  function paint(height, color, relief) {
    const c = make(P, P), g = c.getContext('2d'), im = g.createImageData(P, P), H = new Float32Array(P * P), D = im.data;
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) H[y * P + x] = height(x / P, y / P);
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
      const i = y * P + x, l = H[y * P + Math.max(0, x - 1)], q = H[y * P + Math.min(P - 1, x + 1)], u = H[Math.max(0, y - 1) * P + x], d = H[Math.min(P - 1, y + 1) * P + x];
      const nx = (l - q) * relief, ny = (u - d) * relief, n = 1 / Math.sqrt(nx * nx + ny * ny + 1), lit = Math.max(0, (nx * .55 + ny * .5 + .67) * n), spec = Math.pow(Math.max(0, (nx * .4 + ny * .35 + .85) * n), 18) * .16, k = color(x / P, y / P, H[i]), e = k[3] || 0;
      for (let j = 0; j < 3; j++) D[i * 4 + j] = Math.max(0, Math.min(255, k[j] * (e ? mix(.3 + lit * 1.05, 1.15, e) : .3 + lit * 1.05) + spec * 255 * (1 - e)));
      D[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  }
  const LAY = [[[0, 0, 1, 1]], [[0, 0, 1, 1]], [[0, 0, .5, 1], [.5, 0, .5, 1]], [[0, 0, 1, .5], [0, .5, .45, .5], [.45, .5, .55, .5]], [[0, 0, .6, 1], [.6, 0, .4, .5], [.6, .5, .4, .5]], [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, 1, .5]], [[0, 0, .4, 1], [.4, 0, .6, .4], [.4, .4, .6, .6]], [[0, 0, .55, .45], [.55, 0, .45, .55], [0, .45, .55, .55], [.55, .55, .45, .45]]];

  function floorTex(L, i, seed, common) {
    const own = noise(seed + i * 131), rnd = random(seed + i * 17), base = hex(L.floor), gap = hex(L.gap), acc = hex(L.seep || L.gap), rects = LAY[i % LAY.length].map(q => [...q, rnd()]);
    const cx = rnd(), cy = rnd(), ca = rnd() * 6, cracked = i % 3 === 1, inlay = L.inlay && i % 4 === 0;
    const field = (u, v, p, o) => { const m = smooth(0, .22, Math.min(u, v, 1 - u, 1 - v)); return mix(common(u, v, p, o), own(u, v, p, o), m); };
    const crackAt = (u, v) => { if (!cracked) return 1; const x = u - cx, y = v - cy, a = x * Math.cos(ca) + y * Math.sin(ca), b = -x * Math.sin(ca) + y * Math.cos(ca) + (own(u, v, 5, 3) - .5) * .34; return Math.abs(a) < .42 ? Math.abs(b) : 1; };
    if (L.cave) return paint((u, v) => { const n = field(u, v, 4, 5), pit = smooth(.5, .72, field(u + .37, v + .11, 7, 2)); return n * 1.1 + pit * .32 - (1 - smooth(0, .03, crackAt(u, v))) * .35; },
      (u, v, h) => { const n = field(u, v, 9, 3), s = smooth(.42, .3, h), k = .8 + h * .55 + (n - .5) * .35; return [0, 1, 2].map(j => mix(base[j] * k, acc[j], s * (L.seepA || .5))).concat(s * (L.seepGlow || 0)); }, 5.2);
    const edge = (u, v) => joint(rects, u, v, own(u, v, 8, 2));
    return paint((u, v) => { const [d] = edge(u, v), n = field(u, v, 6, 5); let h = smooth(0, .055, d - .012 + (n - .5) * .022) * .55 + n * .42 - (1 - smooth(0, .022, crackAt(u, v))) * .4; if (inlay) { const q = Math.abs(Math.hypot(u - .5, v - .5) - .27); h -= (1 - smooth(.012, .028, q)) * .18; } return h; },
      (u, v, h) => {
        const [d, tone] = edge(u, v), n = field(u, v, 10, 4), stain = smooth(.52, .75, field(u + .2, v + .6, 3, 3)), k = (.95 + tone * .3) * (.82 + n * .5) * (1 - stain * .24), s = 1 - smooth(.005, .04, d), warm = (tone - .5) * 16;
        if (inlay && Math.abs(Math.hypot(u - .5, v - .5) - .27) < .018) return [226, 178, 84, .25];
        const m = L.moss ? smooth(.52, .7, field(u + .5, v + .3, 4, 4)) * smooth(.16, .02, d) : 0, M = hex(L.moss || '#000000');
        return [0, 1, 2].map(j => mix(mix((base[j] + (j ? j === 2 ? -warm : 0 : warm)) * k, L.seepGlow ? acc[j] : gap[j], s), M[j] * (.5 + n), m)).concat(s * (L.seepGlow || 0));
      }, 4.6);
  }
  function wallTex(L, i, seed) {
    const own = noise(seed + i * 71), rnd = random(seed + i * 29), base = hex(L.face), gap = hex(L.gap), acc = hex(L.seep || L.gap), rows = L.cave ? 3 : 4, rects = [];
    for (let q = 0; q < rows; q++) { let x = q % 2 ? -.25 : 0; while (x < 1) { const w = L.cave ? .34 + rnd() * .3 : .5; rects.push([x, q / rows, w, 1 / rows, rnd()]); x += w; } }
    const M = hex(L.moss || '#000000');
    return paint((u, v) => { const n = own(u, v, 5, 5), w = L.cave ? (own(u + .3, v, 4, 2) - .5) * .1 : 0, [d, tone] = joint(rects, Math.min(.999, Math.max(0, u + w)), Math.min(.999, Math.max(0, v + w)), own(u, v, 7, 2)); return smooth(0, .07, d - .01 + (n - .5) * .03) * (.7 + tone * .3) + n * (L.cave ? .75 : .45); },
      (u, v, h) => {
        const n = own(u, v, 9, 4), [d, tone] = joint(rects, u, v, 0), s = 1 - smooth(.004, .03, d), k = (.9 + tone * .42) * (.76 + n * .6), drip = smooth(.5, .68, own(u, v * .25, 9, 3)) * (1 - v) * .5, m = L.moss ? smooth(.5, .68, own(u + .4, v * .6, 5, 4) + (1 - v) * .16) : 0, sn = L.snowcap ? smooth(.16, .02, v - own(u, 0, 6, 3) * .16) : 0;
        return [0, 1, 2].map(j => { let c = mix(base[j] * k * (1 - drip), gap[j], s * .8); c = mix(c, M[j] * (.45 + n), m * .85); if (L.seepGlow) c = mix(c, acc[j], s * .5 * smooth(.3, 1, v)); return mix(c, [150, 168, 184][j], sn * .8); }).concat(L.seepGlow ? s * .4 * smooth(.3, 1, v) : 0);
      }, 5.4);
  }
  function capTex(L, i, seed) {
    const own = noise(seed + i * 53), base = hex(L.top), M = hex(L.moss || '#000000');
    return paint((u, v) => own(u, v, 4, 5) + smooth(0, .07, Math.min(u, v, 1 - u, 1 - v)) * .3, (u, v) => { const n = own(u, v, 8, 4), k = .75 + n * .8, m = L.moss ? smooth(.45, .62, own(u + .2, v + .7, 3, 4)) : 0, s = L.snowcap ? smooth(.5, .7, own(u + .6, v + .2, 3, 4)) * .62 : 0; return [0, 1, 2].map(j => mix(mix(base[j] * 1.5 * k, M[j] * (.5 + n * .8), m * .8), [142, 160, 178][j], s)); }, 4.4);
  }

  /* peças isométricas prontas: losangos do piso e blocos de parede (altos e rebaixados) */
  let atlas = null, key = '', flats = null, flatKey = 0;
  function tiles(floor, a) {
    if (key === floor + ':' + a) return atlas;
    key = floor + ':' + a;
    const L = REALMS[floor - 1], H = Math.round(a * 1.35), LOW = Math.round(a * .3), many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
    if (flatKey !== floor) { flatKey = floor; const seed = floor * 977 + 5, common = noise(seed); flats = { floor: many(12, i => floorTex(L, i, seed, common)), wall: many(6, i => wallTex(L, i, seed + 3000)), cap: many(4, i => capTex(L, i, seed + 6000)) }; }
    const put = (g, img, m) => { g.setTransform(m[0] / P, m[1] / P, m[2] / P, m[3] / P, m[4], m[5]); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0); };
    const flat = i => { const c = make(2 * a + 2, a + 2), g = c.getContext('2d'); put(g, flats.floor[i], [a + 1, a / 2 + .5, -a - 1, a / 2 + .5, a + 1, 0]); return c; };
    const block = (h, i) => {
      const c = make(2 * a + 2, a + h + 2), g = c.getContext('2d'), shade = (x, dark) => { const l = g.createLinearGradient(0, 0, 0, P); l.addColorStop(0, `rgba(0,0,0,${dark})`); l.addColorStop(.35, `rgba(0,0,0,${dark + .06})`); l.addColorStop(1, `rgba(0,0,0,${dark + .5})`); g.fillStyle = l; g.fillRect(0, 0, P, P); };
      put(g, flats.wall[i % 6], [a + 1, a / 2, 0, h > a ? h : h * 3, 0, a / 2]); shade(0, .02);
      put(g, flats.wall[(i + 3) % 6], [a + 1, -a / 2, 0, h > a ? h : h * 3, a, a]); shade(0, .34);
      if (h <= a) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, a / 2); g.lineTo(a, 0); g.lineTo(2 * a + 2, a / 2); g.lineTo(2 * a + 2, a / 2 + h); g.lineTo(a + 1, a + h + 1); g.lineTo(0, a / 2 + h); g.fill(); g.globalCompositeOperation = 'source-over'; }
      put(g, flats.cap[i % 4], [a + 1, a / 2 + .5, -a - 1, a / 2 + .5, a + 1, 0]);
      g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = 'rgba(255,226,184,.34)'; g.lineWidth = Math.max(1, a / 34); g.beginPath(); g.moveTo(0, a / 2); g.lineTo(a, a); g.lineTo(2 * a, a / 2); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.moveTo(a, a); g.lineTo(a, a + h); g.stroke();
      if (L.snowcap && h > a) { g.fillStyle = 'rgba(170,206,228,.6)'; const rnd = random(i * 31 + floor); for (let k = 0; k < 9; k++) { const u = rnd(), left = k % 2, x = left ? u * a : a + u * a, y = left ? a / 2 + u * a / 2 : a - u * a / 2, z = a * (.1 + rnd() * .3); g.beginPath(); g.moveTo(x - a * .035, y); g.lineTo(x + a * .035, y); g.lineTo(x, y + z); g.fill(); } }
      const d = make(c.width, c.height), q = d.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#050406'; q.fillRect(0, 0, d.width, d.height);
      c.dark = d; return c;
    };
    return (atlas = { H, LOW, floor: many(12, flat), tall: many(6, i => block(H, i)), low: many(4, i => block(LOW, i)), tone: toneMap(floor) });
  }
  /* manchas largas de claro e escuro que atravessam várias casas e quebram a repetição */
  function toneMap(floor) {
    const w = 124, h = 84, c = make(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), n = noise(floor * 311);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = n(x / w, y / w, 5, 4), i = (y * w + x) * 4, d = v < .5; im.data[i] = d ? 4 : 255; im.data[i + 1] = d ? 3 : 220; im.data[i + 2] = d ? 8 : 170; im.data[i + 3] = Math.min(1, Math.abs(v - .5) * 3.4) * (d ? 150 : 34); }
    g.putImageData(im, 0, 0); return c;
  }

  /* céu em chamas: colunas de luz numa tela pequena, ampliada com suavização */
  const AW = 160, AH = 80, sky = make(AW, AH), strips = ['#ff4a24', '#c21f1a', '#ff8a3a'].map(c => {
    const k = make(1, 64), g = k.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 64);
    l.addColorStop(0, c + '00'); l.addColorStop(.72, c + '66'); l.addColorStop(.92, c + 'cc'); l.addColorStop(1, c + '00');
    g.fillStyle = l; g.fillRect(0, 0, 1, 64); return k;
  });
  function aurora(t) {
    const g = sky.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, AW, AH); g.globalCompositeOperation = 'lighter';
    strips.forEach((k, n) => {
      for (let x = 0; x < AW; x++) {
        const a = x / AW, y = 34 + n * 9 + 9 * Math.sin(a * 5 + t * .00016 * (n + 1) + n * 2) + 5 * Math.sin(a * 13 - t * .00023 + n);
        g.globalAlpha = .28 + .26 * Math.sin(a * 23 + t * .0005 + n * 3) + .2 * Math.sin(a * 7 - t * .0003);
        if (g.globalAlpha > 0) g.drawImage(k, x, y - 34 - 8 * n, 1, 40 + 6 * n);
      }
    });
    g.globalAlpha = 1;
    return sky;
  }

  /* paisagem da abertura */
  let still = null, stillKey = '';
  const sun = (w, h, hor) => w > h ? [w * .72, hor * .34, h * .15] : [w * .5, hor * .42, w * .16];
  function mountains(w, h, hor) {
    const c = make(w, h), g = c.getContext('2d'), rnd = random(41);
    for (let i = 0; i < 190; i++) { g.fillStyle = 'rgba(255,214,190,' + (.25 + .7 * rnd()) + ')'; const z = Math.max(1, w / 900) * (rnd() < .1 ? 2 : 1); g.fillRect(rnd() * w, rnd() * hor * .85, z, z); }
    { const [X, Y, z] = sun(w, h, hor); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(X, Y, z * 1.06, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
    [['#2a1416', .52, .3], ['#1b0d10', .34, .24], ['#0f080a', .17, .15]].forEach(([col, base, amp], n) => {
      const pts = [], step = Math.max(26, h * (.1 - n * .02));
      for (let x = -step; x <= w + step; x += step * (.6 + .7 * rnd())) pts.push([x, hor - h * .62 * (base * .35 + amp * rnd() * (.55 + .6 * Math.abs(Math.sin(x / w * 5 + n * 2))))]);
      g.fillStyle = col; g.beginPath(); g.moveTo(0, hor); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(w, hor); g.fill();
      if (n < 2) pts.forEach((p, i) => {
        const q = pts[i + 1], o = pts[i - 1]; if (!q || !o || p[1] > q[1] || p[1] > o[1]) return;
        const d = Math.min(q[1], o[1]) - p[1]; if (d < 6) return;
        const f = Math.min(.55, h * .05 / d), L = (b) => [p[0] + (b[0] - p[0]) * f, p[1] + (b[1] - p[1]) * f], a = L(o), z = L(q);
        g.fillStyle = n ? 'rgba(190,110,90,.2)' : 'rgba(214,140,112,.26)'; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(...a); g.lineTo(p[0] - (p[0] - a[0]) * .3, a[1] - (a[1] - p[1]) * .25); g.lineTo(p[0], Math.max(a[1], z[1])); g.lineTo(p[0] + (z[0] - p[0]) * .4, z[1] - (z[1] - p[1]) * .3); g.lineTo(...z); g.fill();
      });
    });
    g.fillStyle = '#070405';
    for (let x = 0; x < w; x += h * .018 * (.6 + rnd())) { const t = h * (.02 + .045 * rnd()); g.beginPath(); g.moveTo(x - t * .3, hor + 1); g.lineTo(x, hor - t); g.lineTo(x + t * .3, hor + 1); g.fill(); }
    return c;
  }
  function ship(g, x, y, k, t) {
    g.save(); g.translate(x, y + Math.sin(t / 900) * 3 * k); g.rotate(Math.sin(t / 1300) * .02); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
    const P = d => new Path2D(d), w = Math.sin(t / 1100) * 3;
    g.strokeStyle = '#2a1812'; g.lineWidth = 6; g.stroke(P('M0 -8V-190')); g.lineWidth = 5; g.stroke(P('M-78 -176H78'));
    const sail = P(`M-74 -174H74Q${88 + w} -110 ${70 + w} -52L48 -66L38 -40L22 -62L8 -30L-8 -58L-26 -34L-40 -64L${-70 + w} -52Q${-58 + w} -110 -74 -174Z`);
    g.fillStyle = '#3a3230'; g.fill(sail); g.save(); g.clip(sail); g.fillStyle = '#4e1512'; for (let i = -74; i < 90; i += 42) g.fillRect(i, -180, 21, 170);
    const l = g.createLinearGradient(-70, 0, 90, 0); l.addColorStop(0, 'rgba(10,20,40,.55)'); l.addColorStop(.45, 'rgba(255,210,150,.12)'); l.addColorStop(1, 'rgba(10,20,40,.4)'); g.fillStyle = l; g.fillRect(-90, -180, 190, 170);
    g.restore(); g.strokeStyle = '#1a0f0e'; g.lineWidth = 2.5; g.stroke(sail); g.lineWidth = 1.5; g.stroke(P('M0 -190L-126 -34M0 -190L126 -34'));
    const hull = P('M-150 -70C-158 -84 -140 -92 -134 -78C-128 -50 -100 -22 -60 -16H60C100 -22 126 -50 134 -92C136 -108 152 -116 164 -106L176 -100L162 -94C152 -92 150 -80 148 -68C138 -20 100 26 50 28H-50C-100 26 -140 -20 -150 -70Z');
    const b = g.createLinearGradient(0, -40, 0, 30); b.addColorStop(0, '#3a2720'); b.addColorStop(1, '#0f0908'); g.fillStyle = b; g.fill(hull); g.stroke(hull);
    g.strokeStyle = 'rgba(20,10,8,.6)'; g.lineWidth = 2; g.stroke(P('M-128 -36C-104 -4 -80 4 -50 6H50C80 4 106 -8 130 -40')); g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(156, -103, 2.4, 0, 7); g.fill();
    for (let i = -3; i <= 3; i++) { const X = i * 27; g.fillStyle = i % 2 ? '#4a4038' : '#4e1a16'; g.beginPath(); g.arc(X, -14, 13, 0, 7); g.fill(); g.strokeStyle = '#1a0f0e'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#6b757a'; g.beginPath(); g.arc(X, -14, 4, 0, 7); g.fill(); g.stroke(); }
    const f = 1 + .08 * Math.sin(t / 90), q = g.createRadialGradient(-96, -56, 0, -96, -56, 90 * f); q.addColorStop(0, 'rgba(255,180,90,.75)'); q.addColorStop(1, 'rgba(255,140,60,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(-200, -160, 210, 210);
    g.restore();
  }
  function landscape(cv, t, wide) {
    const w = cv.width, h = cv.height, g = cv.getContext('2d'), hor = h * (wide ? .66 : .255);
    if (stillKey !== w + 'x' + h) { still = mountains(w, h, hor); stillKey = w + 'x' + h; }
    const s = g.createLinearGradient(0, 0, 0, hor); s.addColorStop(0, '#080406'); s.addColorStop(.6, '#2a0c0d'); s.addColorStop(1, '#7a2416');
    g.globalCompositeOperation = 'source-over'; g.fillStyle = s; g.fillRect(0, 0, w, hor + 1);
    g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'lighter'; g.drawImage(aurora(t), 0, -hor * .1, w, hor * 1.05); g.globalCompositeOperation = 'source-over';
    /* o lobo engole o sol: eclipse sobre as montanhas */
    { const [X, Y, z] = sun(w, h, hor), q = g.createRadialGradient(X, Y, z * .8, X, Y, z * 3.2);
      q.addColorStop(0, 'rgba(255,190,110,.95)'); q.addColorStop(.12, 'rgba(255,96,36,.6)'); q.addColorStop(.45, 'rgba(190,30,20,.22)'); q.addColorStop(1, 'rgba(120,10,10,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(X - z * 3.3, Y - z * 3.3, z * 6.6, z * 6.6); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#060304'; g.beginPath(); g.arc(X + Math.sin(t / 5000) * z * .03, Y, z, 0, 7); g.fill(); }
    g.drawImage(still, 0, 0);
    const a = g.createLinearGradient(0, hor, 0, h); a.addColorStop(0, '#4a1712'); a.addColorStop(wide ? .5 : .2, '#150809'); a.addColorStop(1, '#080506'); g.fillStyle = a; g.fillRect(0, hor, w, h - hor);
    for (let i = 0; i < 46; i++) { const d = (i * .618) % 1, y = hor + (h - hor) * d * (wide ? 1 : .35), x = ((i * .37 + Math.sin(t / 2600 + i) * .012) % 1) * w; g.fillStyle = 'rgba(255,120,60,' + .16 * (1 - d) + ')'; g.fillRect(x, y, w * .05 * (.4 + d), Math.max(1, h * .0022)); }
    const k = wide ? Math.min(w / 1000, h / 560) : Math.min(w / 760, h / 1500), x = w * (wide ? .76 : .62), y = hor + (wide ? h * .12 : 34 * k);
    g.fillStyle = 'rgba(255,170,90,.16)'; for (let i = 0; i < 7; i++) g.fillRect(x - 100 * k + Math.sin(t / 500 + i) * 9 * k, y + (30 + i * 11) * k, (130 - i * 14) * k, 3 * k);
    ship(g, x, y, k, t);
  }
  root.Scene = { REALMS, tiles, noise, aurora, landscape, make };
})(globalThis);
