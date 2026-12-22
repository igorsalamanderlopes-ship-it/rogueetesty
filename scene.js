/* Cenário: texturas do piso e das paredes, aurora e a paisagem da abertura. */
(function (root) {
  'use strict';
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  function random(seed) { let r = seed | 0; return () => { r = Math.imul(r ^ (r >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((r ^ (r >>> 13)) >>> 0) / 4294967296; }; }

  /* piso, topo e face da parede, luz ambiente, cor das tochas, partículas, força da aurora */
  const REALMS = [
    { floor: '#6d675d', gap: '#26231f', top: '#2b2926', face: '#5a544c', amb: '#616d8e', fire: '#ff9a4a', air: 'snow' },
    { floor: '#70705a', gap: '#2a2c22', top: '#2a2e24', face: '#5d5f4b', amb: '#748268', fire: '#ffd08a', air: 'spark', grass: '#56643a' },
    { floor: '#57504d', gap: '#1b181a', top: '#1c191b', face: '#443d3d', amb: '#565279', fire: '#ff8a3c', air: '', crystal: '#9a62e8', cave: 1 },
    { floor: '#5f5f45', gap: '#24261a', top: '#23281b', face: '#4f4c36', amb: '#68795e', fire: '#ffa858', air: 'spark', grass: '#4f6330' },
    { floor: '#636c74', gap: '#23292f', top: '#262d34', face: '#4c565f', amb: '#64769a', fire: '#ff9a4a', air: 'snow', cave: 1 },
    { floor: '#64808c', gap: '#1f323c', top: '#203440', face: '#456371', amb: '#5e85af', fire: '#6fd4ff', air: 'snow', crystal: '#6fd4ff', cave: 1 },
    { floor: '#57403a', gap: '#1a0d0c', top: '#1d1010', face: '#48292a', amb: '#915552', fire: '#ff6a24', air: 'ember' },
    { floor: '#514f5c', gap: '#191823', top: '#1a1923', face: '#3b394a', amb: '#616194', fire: '#4dff9a', air: 'spark', crystal: '#4dff9a', cave: 1 },
    { floor: '#857452', gap: '#33280f', top: '#352914', face: '#6b5632', amb: '#8c82a9', fire: '#ffb04a', air: 'ember' }
  ];

  function speckle(g, T, rnd, n, a) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < .5 ? 'rgba(255,245,225,' + a * rnd() + ')' : 'rgba(5,4,16,' + a * 1.3 * rnd() + ')';
      const r = T * (.01 + .035 * rnd()); g.beginPath(); g.ellipse(rnd() * T, rnd() * T, r * 1.5, r, rnd() * 3, 0, 7); g.fill();
    }
  }
  function slab(g, T, rnd, x, y, w, h, color) {
    const m = T * .025, k = T * .07, q = new Path2D();
    x += m; y += m; w -= 2 * m; h -= 2 * m;
    q.moveTo(x + k, y); q.lineTo(x + w - k * (1 + rnd()), y); q.lineTo(x + w, y + k * (1 + rnd())); q.lineTo(x + w, y + h - k); q.lineTo(x + w - k, y + h); q.lineTo(x + k * (1 + rnd()), y + h); q.lineTo(x, y + h - k); q.lineTo(x, y + k); q.closePath();
    g.fillStyle = color; g.fill(q);
    g.fillStyle = rnd() < .5 ? 'rgba(255,245,225,' + .1 * rnd() + ')' : 'rgba(5,4,16,' + .16 * rnd() + ')'; g.fill(q);
    g.save(); g.clip(q);
    g.strokeStyle = 'rgba(255,248,230,.3)'; g.lineWidth = T * .05; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y); g.lineTo(x + w, y); g.stroke();
    g.strokeStyle = 'rgba(5,4,16,.35)'; g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.stroke();
    g.restore();
  }
  function crack(g, T, rnd) {
    let x = T * (.2 + .5 * rnd()), y = T * (.15 + .3 * rnd());
    g.strokeStyle = 'rgba(8,6,18,.45)'; g.lineWidth = T * .022; g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 4; i++) { x += T * (rnd() - .4) * .25; y += T * .13; g.lineTo(x, y); } g.stroke();
  }

  /* peças isométricas prontas: losangos do piso e blocos de parede (altos e rebaixados) */
  let atlas = null, key = '';
  function tiles(floor, a) {
    if (key === floor + ':' + a) return atlas;
    key = floor + ':' + a;
    const L = REALMS[floor - 1], rnd = random(floor * 977 + 5), T = Math.max(32, Math.round(a * 1.25)), H = Math.round(a * 1.35), LOW = Math.round(a * .3);
    const square = fn => { const c = make(T, T); fn(c.getContext('2d')); return c; };
    const ground = i => square(g => {
      if (L.cave) {
        g.fillStyle = L.floor; g.fillRect(0, 0, T, T); speckle(g, T, rnd, 60, .2);
        for (let k = 0; k < 2 + i % 3; k++) { const x = rnd() * T, y = rnd() * T, z = T * (.03 + .06 * rnd()); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + z * .3, y + z * .5, z * 1.3, z, 0, 0, 7); g.fill(); g.fillStyle = L.face; g.beginPath(); g.ellipse(x, y, z * 1.2, z * .9, 0, 0, 7); g.fill(); }
      } else {
        g.fillStyle = L.gap; g.fillRect(0, 0, T, T);
        const h = T / 2, n = i % 5;
        if (n === 0) slab(g, T, rnd, 0, 0, T, T, L.floor);
        else if (n === 1) { slab(g, T, rnd, 0, 0, T, h, L.floor); slab(g, T, rnd, 0, h, T * .45, h, L.floor); slab(g, T, rnd, T * .45, h, T * .55, h, L.floor); }
        else if (n === 2) { slab(g, T, rnd, 0, 0, T * .6, T, L.floor); slab(g, T, rnd, T * .6, 0, T * .4, h, L.floor); slab(g, T, rnd, T * .6, h, T * .4, h, L.floor); }
        else if (n === 3) { slab(g, T, rnd, 0, 0, h, h, L.floor); slab(g, T, rnd, h, 0, h, h, L.floor); slab(g, T, rnd, 0, h, T, h, L.floor); }
        else { slab(g, T, rnd, 0, 0, T * .4, T, L.floor); slab(g, T, rnd, T * .4, 0, T * .6, T, L.floor); }
        speckle(g, T, rnd, 30, .18);
      }
      if (i % 3 === 1) crack(g, T, rnd);
      g.fillStyle = 'rgba(0,0,0,' + .22 * rnd() + ')'; g.beginPath(); g.ellipse(rnd() * T, rnd() * T, T * .5, T * .3, rnd() * 3, 0, 7); g.fill();
      if (L.grass && i % 2 === 0) for (let k = 0; k < 14; k++) { g.fillStyle = L.grass + '88'; g.beginPath(); g.ellipse(rnd() * T, rnd() * T, T * .07, T * .04, rnd() * 3, 0, 7); g.fill(); }
    });
    const bricks = () => square(g => {
      g.fillStyle = L.gap; g.fillRect(0, 0, T, T);
      const rows = 4, h = T / rows;
      for (let q = 0; q < rows; q++) { const off = L.cave ? rnd() * .5 : (q % 2 ? .25 : 0); for (let x = -off; x < 1; x += .5) slab(g, T, rnd, x * T, q * h, T * .5, h, L.face); }
      speckle(g, T, rnd, 26, .2);
      const s = g.createLinearGradient(0, 0, 0, T); s.addColorStop(0, 'rgba(255,225,185,.1)'); s.addColorStop(.3, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = s; g.fillRect(0, 0, T, T);
    });
    const cap = () => square(g => { g.fillStyle = L.top; g.fillRect(0, 0, T, T); speckle(g, T, rnd, 34, .16); g.strokeStyle = 'rgba(255,225,185,.16)'; g.lineWidth = T * .05; g.strokeRect(0, 0, T, T); });
    const put = (g, img, m) => { g.setTransform(m[0] / T, m[1] / T, m[2] / T, m[3] / T, m[4], m[5]); g.drawImage(img, 0, 0); };
    const flat = i => { const c = make(2 * a + 2, a + 2), g = c.getContext('2d'); put(g, ground(i), [a + 1, a / 2 + .5, -a - 1, a / 2 + .5, a + 1, 0]); return c; };
    const block = h => {
      const c = make(2 * a + 2, a + h + 2), g = c.getContext('2d');
      put(g, bricks(), [a + 1, a / 2, 0, h, 0, a / 2]);
      put(g, bricks(), [a + 1, -a / 2, 0, h, a, a]); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, 0, T, T);
      put(g, cap(), [a + 1, a / 2 + .5, -a - 1, a / 2 + .5, a + 1, 0]);
      const d = make(c.width, c.height), q = d.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#050406'; q.fillRect(0, 0, d.width, d.height);
      c.dark = d; return c;
    };
    const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
    return (atlas = { H, LOW, floor: many(10, flat), tall: many(6, () => block(H)), low: many(4, () => block(LOW)) });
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
  root.Scene = { REALMS, tiles, aurora, landscape, make };
})(globalThis);
