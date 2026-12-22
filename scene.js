/* Cenário: texturas do piso e das paredes, aurora e a paisagem da abertura. */
(function (root) {
  'use strict';
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  function random(seed) { let r = seed | 0; return () => { r = Math.imul(r ^ (r >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((r ^ (r >>> 13)) >>> 0) / 4294967296; }; }

  /* piso, topo e face da parede, luz ambiente, cor das tochas, partículas, força da aurora */
  const REALMS = [
    { floor: '#8f8a78', gap: '#4d4a43', top: '#3c4640', face: '#66695e', amb: '#69789c', fire: '#ffb066', air: 'snow', sky: .3, snowcap: 1 },
    { floor: '#a9ad84', gap: '#5f6b48', top: '#4b6343', face: '#7e8a66', amb: '#94a59b', fire: '#fff0b0', air: 'spark', sky: .32, grass: '#7fb560' },
    { floor: '#746a68', gap: '#352f34', top: '#2b262c', face: '#544a4e', amb: '#59567c', fire: '#ff9a55', air: '', sky: 0, crystal: '#b083ff', cave: 1 },
    { floor: '#83895a', gap: '#48522f', top: '#3a5230', face: '#6a6a48', amb: '#82947c', fire: '#ffc070', air: 'spark', sky: .28, grass: '#93c455' },
    { floor: '#8695a0', gap: '#4a5966', top: '#3b4c5c', face: '#64798a', amb: '#7288b0', fire: '#ffb066', air: 'snow', sky: .35, snowcap: 1, cave: 1 },
    { floor: '#86b0c0', gap: '#477184', top: '#2e5468', face: '#5488a0', amb: '#6a92bd', fire: '#8fe8ff', air: 'snow', sky: .4, crystal: '#8fe8ff', snowcap: 1, cave: 1 },
    { floor: '#6f5049', gap: '#2f1c1c', top: '#2c1a1c', face: '#59353a', amb: '#87595a', fire: '#ff7a35', air: 'ember', sky: 0 },
    { floor: '#6f6c80', gap: '#35334a', top: '#29273c', face: '#4b4966', amb: '#625f96', fire: '#6fffc0', air: 'spark', sky: .2, crystal: '#6fffc0', cave: 1 },
    { floor: '#c2ad78', gap: '#75602f', top: '#6a4f24', face: '#a58242', amb: '#a49bb0', fire: '#ffd27a', air: 'snow', sky: .45 }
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

  let atlas = null, key = '';
  function tiles(floor, T) {
    if (key === floor + ':' + T) return atlas;
    key = floor + ':' + T;
    const L = REALMS[floor - 1], rnd = random(floor * 977 + 5), out = { floor: [], face: [], top: [] };
    const tile = fn => { const c = make(T, T); fn(c.getContext('2d')); return c; };
    for (let i = 0; i < 10; i++) out.floor.push(tile(g => {
      if (L.cave) {
        g.fillStyle = L.floor; g.fillRect(0, 0, T, T);
        speckle(g, T, rnd, 46, .16);
        for (let k = 0; k < 2 + i % 3; k++) { const x = rnd() * T * .8 + T * .1, y = rnd() * T * .8 + T * .1, r = T * (.03 + .05 * rnd()); g.fillStyle = 'rgba(5,4,16,.35)'; g.beginPath(); g.ellipse(x, y + r * .5, r * 1.3, r, 0, 0, 7); g.fill(); g.fillStyle = L.face; g.beginPath(); g.ellipse(x, y, r * 1.2, r * .9, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(x - r * .3, y - r * .3, r * .6, r * .35, 0, 0, 7); g.fill(); }
      } else {
        g.fillStyle = L.gap; g.fillRect(0, 0, T, T);
        const h = T / 2, n = i % 5;
        if (n === 0) slab(g, T, rnd, 0, 0, T, T, L.floor);
        else if (n === 1) { slab(g, T, rnd, 0, 0, T, h, L.floor); slab(g, T, rnd, 0, h, T * .45, h, L.floor); slab(g, T, rnd, T * .45, h, T * .55, h, L.floor); }
        else if (n === 2) { slab(g, T, rnd, 0, 0, T * .6, T, L.floor); slab(g, T, rnd, T * .6, 0, T * .4, h, L.floor); slab(g, T, rnd, T * .6, h, T * .4, h, L.floor); }
        else if (n === 3) { slab(g, T, rnd, 0, 0, h, h, L.floor); slab(g, T, rnd, h, 0, h, h, L.floor); slab(g, T, rnd, 0, h, T, h, L.floor); }
        else { slab(g, T, rnd, 0, 0, T * .4, T, L.floor); slab(g, T, rnd, T * .4, 0, T * .6, T, L.floor); }
        speckle(g, T, rnd, 16, .12);
      }
      if (i % 4 === 1) crack(g, T, rnd);
      if (L.grass && i % 2 === 0) for (let k = 0; k < 9; k++) { const x = rnd() * T, y = T * (.3 + .7 * rnd()); g.strokeStyle = L.grass; g.lineWidth = T * .025; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - T * .1, x + T * (rnd() - .5) * .14, y - T * .16); g.stroke(); }
      if (L.snowcap && i === 3) { g.fillStyle = 'rgba(232,244,252,.5)'; [[.42, .66, .34, .13], [.6, .6, .24, .12], [.3, .6, .18, .09], [.78, .7, .12, .05]].forEach(([a, b, c, d]) => { g.beginPath(); g.ellipse(a * T, b * T, c * T, d * T, 0, 0, 7); g.fill(); }); }
    }));
    for (let i = 0; i < 6; i++) out.top.push(tile(g => {
      g.fillStyle = L.top; g.fillRect(0, 0, T, T); speckle(g, T, rnd, 26, .12);
      if (L.grass) { g.fillStyle = L.grass + '55'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(rnd() * T, rnd() * T, T * .14, T * .08, 0, 0, 7); g.fill(); } }
    }));
    for (let i = 0; i < 6; i++) out.face.push(tile(g => {
      const top = T * .3;
      g.fillStyle = L.gap; g.fillRect(0, top, T, T - top);
      g.save(); g.beginPath(); g.rect(0, top, T, T - top); g.clip();
      const rows = 3, h = (T - top) / rows;
      for (let r = 0; r < rows; r++) { const off = L.cave ? rnd() * .5 : (r % 2 ? .25 : 0); for (let x = -off; x < 1; x += .5) slab(g, T, rnd, x * T, top + r * h, T * .5, h, L.face); }
      const s = g.createLinearGradient(0, top, 0, T); s.addColorStop(0, 'rgba(255,245,225,.16)'); s.addColorStop(.35, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(4,3,14,.6)'); g.fillStyle = s; g.fillRect(0, top, T, T);
      g.restore();
      g.fillStyle = L.snowcap ? '#dfeef7' : L.grass || 'rgba(255,240,215,.4)';
      if (L.snowcap || L.grass) { g.beginPath(); g.moveTo(0, top - T * .07); g.lineTo(T, top - T * .07); g.lineTo(T, top + T * .05); for (let x = 1; x >= 0; x -= .125) g.lineTo(x * T, top + T * (.04 + .1 * (x > 0 && x < 1 ? rnd() : .1))); g.fill(); }
      else g.fillRect(0, top - T * .03, T, T * .03);
    }));
    return (atlas = out);
  }

  /* aurora: colunas de luz numa tela pequena, ampliada com suavização */
  const AW = 160, AH = 80, sky = make(AW, AH), strips = ['#5dffb0', '#46d6ff', '#a46bff'].map(c => {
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
  function mountains(w, h, hor) {
    const c = make(w, h), g = c.getContext('2d'), rnd = random(41);
    for (let i = 0; i < 190; i++) { g.fillStyle = 'rgba(230,244,255,' + (.25 + .7 * rnd()) + ')'; const z = Math.max(1, w / 900) * (rnd() < .1 ? 2 : 1); g.fillRect(rnd() * w, rnd() * hor * .85, z, z); }
    [['#1a3349', .52, .3], ['#112537', .34, .24], ['#0b1826', .17, .15]].forEach(([col, base, amp], n) => {
      const pts = [], step = Math.max(26, h * (.1 - n * .02));
      for (let x = -step; x <= w + step; x += step * (.6 + .7 * rnd())) pts.push([x, hor - h * .62 * (base * .35 + amp * rnd() * (.55 + .6 * Math.abs(Math.sin(x / w * 5 + n * 2))))]);
      g.fillStyle = col; g.beginPath(); g.moveTo(0, hor); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(w, hor); g.fill();
      if (n < 2) pts.forEach((p, i) => {
        const q = pts[i + 1], o = pts[i - 1]; if (!q || !o || p[1] > q[1] || p[1] > o[1]) return;
        const d = Math.min(q[1], o[1]) - p[1]; if (d < 6) return;
        const f = Math.min(.55, h * .05 / d), L = (b) => [p[0] + (b[0] - p[0]) * f, p[1] + (b[1] - p[1]) * f], a = L(o), z = L(q);
        g.fillStyle = n ? 'rgba(170,205,225,.45)' : 'rgba(190,222,238,.5)'; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(...a); g.lineTo(p[0] - (p[0] - a[0]) * .3, a[1] - (a[1] - p[1]) * .25); g.lineTo(p[0], Math.max(a[1], z[1])); g.lineTo(p[0] + (z[0] - p[0]) * .4, z[1] - (z[1] - p[1]) * .3); g.lineTo(...z); g.fill();
      });
    });
    g.fillStyle = '#07111b';
    for (let x = 0; x < w; x += h * .018 * (.6 + rnd())) { const t = h * (.02 + .045 * rnd()); g.beginPath(); g.moveTo(x - t * .3, hor + 1); g.lineTo(x, hor - t); g.lineTo(x + t * .3, hor + 1); g.fill(); }
    return c;
  }
  function ship(g, x, y, k, t) {
    g.save(); g.translate(x, y + Math.sin(t / 900) * 3 * k); g.rotate(Math.sin(t / 1300) * .02); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
    const P = d => new Path2D(d), w = Math.sin(t / 1100) * 3;
    g.strokeStyle = '#2a1812'; g.lineWidth = 6; g.stroke(P('M0 -8V-190')); g.lineWidth = 5; g.stroke(P('M-78 -176H78'));
    const sail = P(`M-74 -174H74Q${88 + w} -110 ${70 + w} -52Q0 ${-28 + w} ${-70 + w} -52Q${-58 + w} -110 -74 -174Z`);
    g.fillStyle = '#e9dcc0'; g.fill(sail); g.save(); g.clip(sail); g.fillStyle = '#a5321f'; for (let i = -74; i < 90; i += 42) g.fillRect(i, -180, 21, 170);
    const l = g.createLinearGradient(-70, 0, 90, 0); l.addColorStop(0, 'rgba(10,20,40,.55)'); l.addColorStop(.45, 'rgba(255,210,150,.12)'); l.addColorStop(1, 'rgba(10,20,40,.4)'); g.fillStyle = l; g.fillRect(-90, -180, 190, 170);
    g.restore(); g.strokeStyle = '#1a0f0e'; g.lineWidth = 2.5; g.stroke(sail); g.lineWidth = 1.5; g.stroke(P('M0 -190L-126 -34M0 -190L126 -34'));
    const hull = P('M-150 -70C-158 -84 -140 -92 -134 -78C-128 -50 -100 -22 -60 -16H60C100 -22 126 -50 134 -92C136 -108 152 -116 164 -106L176 -100L162 -94C152 -92 150 -80 148 -68C138 -20 100 26 50 28H-50C-100 26 -140 -20 -150 -70Z');
    const b = g.createLinearGradient(0, -40, 0, 30); b.addColorStop(0, '#7c4a2b'); b.addColorStop(1, '#26140f'); g.fillStyle = b; g.fill(hull); g.stroke(hull);
    g.strokeStyle = 'rgba(20,10,8,.6)'; g.lineWidth = 2; g.stroke(P('M-128 -36C-104 -4 -80 4 -50 6H50C80 4 106 -8 130 -40')); g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(156, -103, 2.4, 0, 7); g.fill();
    for (let i = -3; i <= 3; i++) { const X = i * 27; g.fillStyle = i % 2 ? '#c9a24a' : '#a63527'; g.beginPath(); g.arc(X, -14, 13, 0, 7); g.fill(); g.strokeStyle = '#1a0f0e'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ccd6da'; g.beginPath(); g.arc(X, -14, 4, 0, 7); g.fill(); g.stroke(); }
    const f = 1 + .08 * Math.sin(t / 90), q = g.createRadialGradient(-96, -56, 0, -96, -56, 90 * f); q.addColorStop(0, 'rgba(255,180,90,.75)'); q.addColorStop(1, 'rgba(255,140,60,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(-200, -160, 210, 210);
    g.restore();
  }
  function landscape(cv, t, wide) {
    const w = cv.width, h = cv.height, g = cv.getContext('2d'), hor = h * (wide ? .66 : .3);
    if (stillKey !== w + 'x' + h) { still = mountains(w, h, hor); stillKey = w + 'x' + h; }
    const s = g.createLinearGradient(0, 0, 0, hor); s.addColorStop(0, '#060b1c'); s.addColorStop(.6, '#0d2438'); s.addColorStop(1, '#23566a');
    g.globalCompositeOperation = 'source-over'; g.fillStyle = s; g.fillRect(0, 0, w, hor + 1);
    g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'lighter'; g.drawImage(aurora(t), 0, -hor * .1, w, hor * 1.05); g.globalCompositeOperation = 'source-over';
    g.drawImage(still, 0, 0);
    const a = g.createLinearGradient(0, hor, 0, h); a.addColorStop(0, '#174254'); a.addColorStop(wide ? .5 : .2, '#0a1c2b'); a.addColorStop(1, '#070f1a'); g.fillStyle = a; g.fillRect(0, hor, w, h - hor);
    for (let i = 0; i < 46; i++) { const d = (i * .618) % 1, y = hor + (h - hor) * d * (wide ? 1 : .35), x = ((i * .37 + Math.sin(t / 2600 + i) * .012) % 1) * w; g.fillStyle = 'rgba(120,255,200,' + .16 * (1 - d) + ')'; g.fillRect(x, y, w * .05 * (.4 + d), Math.max(1, h * .0022)); }
    const k = wide ? Math.min(w / 1000, h / 560) : Math.min(w / 640, h / 1300), x = w * (wide ? .76 : .62), y = hor + (wide ? h * .12 : 34 * k);
    g.fillStyle = 'rgba(255,170,90,.16)'; for (let i = 0; i < 7; i++) g.fillRect(x - 100 * k + Math.sin(t / 500 + i) * 9 * k, y + (30 + i * 11) * k, (130 - i * 14) * k, 3 * k);
    ship(g, x, y, k, t);
  }
  root.Scene = { REALMS, tiles, aurora, landscape, make };
})(globalThis);
