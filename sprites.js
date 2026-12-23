/* Arte original desenhada em vetor. Figuras de pé usam 64 x 88; bichos e itens, 64 x 64. Cada peça recebe luz e sombra
   automáticas, então o desenho fica nítido em qualquer tamanho de tela. */
(function (root) {
  'use strict';
  const INK = '#0b080b';
  let g;

  /* ---------- materiais: cada peça recebe a textura do que ela é ---------- */
  let CUR = '';
  const SKINS = ['#a97558', '#a8755a', '#9c6b4f', '#bb8b70', '#a89a94', '#c08d6c', '#b18a72', '#b07a58', '#b98363', '#c9cfc2', '#96684f', '#8b5f49', '#4b4d5c'];
  const PELT = { b: ['#4b3427', '#3e2a20', '#5a3f30', '#4a3326', '#4a2f22'], jotun: ['#5c5249'], anao: [], troll: ['#36261e'] };
  const BODY = { lobo: 'pelo', fenrir: 'pelo', corvo: 'pena', fafnir: 'escama', nidhogg: 'escama', troll: 'couro', jotun: 'couro', brasa: '', espectro: 'pano' };
  const memo = new Map();
  function material(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return '';
    const k = CUR + hex; if (memo.has(k)) return memo.get(k);
    const [a, b, c] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), hi = Math.max(a, b, c), lo = Math.min(a, b, c), sat = hi ? (hi - lo) / hi : 0, bone = sat > .1 && sat < .36 && a >= b && b > c && hi > 130;
    let m = 'pano';
    if (SKINS.includes(hex)) m = 'pele'; else if ((PELT[CUR] || []).includes(hex)) m = 'pelo'; else if (bone) m = 'osso';
    else if (CUR in BODY) m = BODY[CUR]; else if (sat < .2 && hi > 64) m = 'metal'; else if (a > b && b > c && sat > .3 && hi < 150) m = 'couro'; else if (a > 120 && b > 90 && c < 110 && sat > .4 && a - b < 70) m = 'metal';
    memo.set(k, m); return m;
  }
  /* desenhos repetidos em cinza, 128 pontos para 32 unidades da figura */
  const weave = {};
  function pattern(m) {
    if (weave[m]) return weave[m];
    const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); let s = m.length * 991 + m.charCodeAt(0); const n = () => (s = (s * 16807) % 2147483647) / 2147483647, dark = a => `rgba(6,3,8,${a})`, lite = a => `rgba(255,238,212,${a})`;
    /* repete nas bordas para a emenda não aparecer */
    const tile = (x, y, z, fn) => { for (const i of [0, x < z ? 128 : x > 128 - z ? -128 : 0]) for (const j of [0, y < z ? 128 : y > 128 - z ? -128 : 0]) { q.save(); q.translate(x + i, y + j); fn(); q.restore(); if (!i && !j) continue; } };
    if (m === 'metal') { for (let i = 0; i < 150; i++) { const x = n() * 128, y = n() * 128, l = 10 + n() * 34, k = n(); tile(x, y, 44, () => { q.strokeStyle = k < .5 ? dark(.05 + n() * .2) : lite(.05 + n() * .22); q.lineWidth = .6 + n(); q.beginPath(); q.moveTo(0, 0); q.lineTo(l, -l * .28); q.stroke(); }); } for (let i = 0; i < 16; i++) { const x = n() * 128, y = n() * 128, z = 3 + n() * 5; tile(x, y, 9, () => { const l = q.createRadialGradient(-z * .3, -z * .3, 0, 0, 0, z); l.addColorStop(0, dark(.3)); l.addColorStop(.8, lite(.16)); l.addColorStop(1, lite(0)); q.fillStyle = l; q.beginPath(); q.arc(0, 0, z, 0, 7); q.fill(); }); } }
    else if (m === 'pano') { for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) { const o = (x + y) / 4 % 2; q.fillStyle = o ? dark(.12 + n() * .16) : lite(.04 + n() * .12); q.fillRect(x, y, o ? 4 : 3, o ? 3 : 4); } for (let i = 0; i < 9; i++) { const x = n() * 128, w = 5 + n() * 9, l = q.createLinearGradient(x - w, 0, x + w, 0); l.addColorStop(0, dark(0)); l.addColorStop(.5, dark(.24)); l.addColorStop(.62, lite(.12)); l.addColorStop(1, lite(0)); q.fillStyle = l; q.fillRect(x - w, 0, 2 * w, 128); } }
    else if (m === 'couro') { for (let i = 0; i < 240; i++) { const x = n() * 128, y = n() * 128, z = 2.4 + n() * 4; tile(x, y, 8, () => { q.beginPath(); for (let k = 0; k < 6; k++) { const a = k * 1.047 + n() * .5, d = z * (.75 + n() * .4); k ? q.lineTo(Math.cos(a) * d, Math.sin(a) * d) : q.moveTo(d, 0); } q.closePath(); q.fillStyle = lite(.03 + n() * .08); q.fill(); q.strokeStyle = dark(.3); q.lineWidth = .9; q.stroke(); }); } for (let i = 0; i < 9; i++) { const x = n() * 128, y = n() * 128, a = n() * 3; tile(x, y, 26, () => { q.rotate(a); q.strokeStyle = lite(.28); q.lineWidth = 1; q.beginPath(); q.moveTo(-12, 0); q.quadraticCurveTo(0, 4, 13, 1); q.stroke(); q.strokeStyle = dark(.35); q.beginPath(); q.moveTo(-12, 1.6); q.quadraticCurveTo(0, 5.6, 13, 2.6); q.stroke(); }); } }
    else if (m === 'pelo') { for (let i = 0; i < 820; i++) { const x = n() * 128, y = n() * 128, l = 7 + n() * 11, b = (n() - .5) * 7, k = n(); tile(x, y, 19, () => { q.strokeStyle = k < .5 ? dark(.14 + n() * .3) : lite(.12 + n() * .34); q.lineWidth = .7 + n() * 1.1; q.lineCap = 'round'; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(b * .2, l * .5, b, l); q.stroke(); }); } }
    else if (m === 'pena') { for (let y = 0; y < 128; y += 10.667) for (let x = 0; x < 128; x += 16) { const X = x + (Math.round(y / 10.667) % 2 ? 8 : 0); tile(X, y, 18, () => { const l = q.createLinearGradient(0, 0, 0, 16); l.addColorStop(0, dark(.4)); l.addColorStop(1, 'rgba(140,170,255,.26)'); q.fillStyle = l; q.beginPath(); q.moveTo(-8, 0); q.quadraticCurveTo(-7, 13, 0, 17); q.quadraticCurveTo(7, 13, 8, 0); q.fill(); q.strokeStyle = dark(.5); q.lineWidth = 1; q.stroke(); q.beginPath(); q.moveTo(0, 1); q.lineTo(0, 15); q.stroke(); }); } }
    else if (m === 'escama') { for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 12.8) { const X = x + (y / 8 % 2 ? 6.4 : 0), k = n(); tile(X, y, 14, () => { const l = q.createLinearGradient(-5, 0, 5, 11); l.addColorStop(0, lite(.34 + k * .16)); l.addColorStop(.5, dark(.05)); l.addColorStop(1, dark(.44)); q.fillStyle = l; q.beginPath(); q.moveTo(-6.4, 0); q.quadraticCurveTo(-6, 8, 0, 11.5); q.quadraticCurveTo(6, 8, 6.4, 0); q.fill(); q.strokeStyle = dark(.62); q.lineWidth = 1.1; q.stroke(); }); } }
    else if (m === 'osso') { for (let i = 0; i < 46; i++) { const x = n() * 128, y = n() * 128, l = 6 + n() * 22; tile(x, y, 30, () => { q.strokeStyle = dark(.12 + n() * .24); q.lineWidth = .6 + n() * .8; q.beginPath(); q.moveTo(0, 0); q.lineTo((n() - .5) * 6, l * .5); q.lineTo((n() - .5) * 8, l); q.stroke(); }); } for (let i = 0; i < 60; i++) { q.fillStyle = dark(.1 + n() * .22); q.beginPath(); q.arc(n() * 128, n() * 128, .6 + n() * 1.6, 0, 7); q.fill(); } }
    else for (let i = 0; i < 380; i++) { q.fillStyle = n() < .5 ? dark(.06 + n() * .1) : lite(.05 + n() * .1); q.beginPath(); q.arc(n() * 128, n() * 128, .7 + n() * 1.8, 0, 7); q.fill(); }
    return (weave[m] = c);
  }
  const FORCE = { metal: .75, pano: .5, couro: .6, pelo: .62, pena: .7, escama: .62, osso: .6, pele: .45 };

  function paint(path, color, o) {
    /* tom um pouco mais claro e vivo, para compensar a sombra da textura */
    g.fillStyle = color; g.fill(path); if (!o.flat) { g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,232,205,.5)'; g.fill(path); g.restore(); }
    if (!o.flat) {
      g.save(); g.clip(path);
      const l = g.createLinearGradient(8, 10, 56, 50);
      l.addColorStop(0, 'rgba(255,226,186,.44)'); l.addColorStop(.36, 'rgba(255,222,176,0)'); l.addColorStop(.62, 'rgba(6,3,10,.2)'); l.addColorStop(1, 'rgba(6,3,10,.46)');
      g.fillStyle = l; g.fillRect(-10, -10, 84, 110);
      const m = o.mat || material(color);
      if (m) { g.save(); g.globalAlpha = FORCE[m]; g.scale(.25, .25); g.fillStyle = g.createPattern(pattern(m), 'repeat'); g.fillRect(-100, -120, 460, 560); g.restore(); }
      if (m === 'metal') { const b = g.createLinearGradient(10, 0, 58, 26); for (const [k, a] of [[0, 0], [.3, 0], [.38, .42], [.46, 0], [.66, 0], [.72, .2], [.78, 0], [1, 0]]) b.addColorStop(k, `rgba(255,248,232,${a})`); g.fillStyle = b; g.fillRect(-10, -10, 84, 110); }
      /* volume: sombra por dentro da borda e um fio de luz em cima, à esquerda */
      g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,2,8,.13)'; g.lineWidth = 6; g.stroke(path); g.strokeStyle = 'rgba(5,2,8,.2)'; g.lineWidth = 2.8; g.stroke(path);
      g.save(); g.translate(1.05, .95); g.strokeStyle = m === 'metal' ? 'rgba(255,246,226,.62)' : 'rgba(255,232,200,.34)'; g.lineWidth = .95; g.stroke(path); g.restore();
      g.restore();
    }
    if (o.line !== 0) { g.strokeStyle = o.ink || INK; g.lineWidth = o.line || 1.15; g.lineJoin = 'round'; g.stroke(path); }
  }
  function both(o, draw) {
    draw();
    if (o.m) { g.save(); g.translate(64, 0); g.scale(-1, 1); draw(); g.restore(); }
  }
  const p = (d, c, o) => { o = o || {}; both(o, () => paint(new Path2D(d), c, o)); };
  const e = (x, y, a, b, c, o) => { o = o || {}; both(o, () => { const q = new Path2D(); q.ellipse(x, y, a, b, (o.r || 0) * Math.PI / 180, 0, 7); paint(q, c, o); }); };
  const s = (d, c, w, o) => { o = o || {}; both(o, () => { g.strokeStyle = c; g.lineWidth = w || 1.5; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); }); };
  const glow = (x, y, r, c, o) => both(o || {}, () => {
    const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.slice(0, 7) + '00');
    g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  });
  const eyes = (x, y, r, c, halo) => { if (halo) glow(x, y, r * 3.4, halo, { m: 1 }); e(x, y, r, r, c, { m: 1, flat: 1, line: 0 }); };
  const M = { m: 1 }, F = { flat: 1, line: 0 }, FM = { flat: 1, line: 0, m: 1 };

  /* armas na mão direita da figura: punho perto de (52, 48) */
  let ORB = '#6fd4ff';
  const WEAPON = {
    machado() {
      p('M50.500 80L53 80L55 14L52.500 14Z', '#4d3020');
      p('M54 14C62 8 66 16 65 24C64 32 60 35 54 29C57 24 57 19 54 14Z', '#8d979c'); p('M53 15C46 11 43 17 43.500 22C44 27 48 30 53 28C51 24 51 19 53 15Z', '#727c82');
      s('M63.500 13Q67 24 60 32', '#dfe6e6', 1); s('M52 34L55 36M52 38L55 40M52 56L54.500 58M52 60L54.500 62', '#1f1310', 1.200);
    },
    lanca() { p('M51 84L53 84L55 14L53 14Z', '#553625'); p('M54.300 -4L58.500 8L55.500 17H53L50.500 8Z', '#98a3a8'); s('M54.300 0V15', '#4e585d', .9); p('M52 17H56.500V21H52Z', '#6f1d18'); s('M52 21L48 30M54 21L52 32M56 21L57 31', '#7d231c', 1.400); },
    martelo() { p('M50.500 80L53 80L55 26L52.500 26Z', '#4d3020'); p('M42 10L65 8L67 25L44 28Z', '#5c666c'); p('M42 10L65 8L62 4L45 6Z', '#808b91'); s('M46 10L48 27M61 9L63 25', '#30383c', 1.800); s('M54 12V23M54 12L58 16', '#ff8a3c', 1.100); },
    cajado() {
      p('M51 84L53.500 84L55 18L52.500 18Z', '#4a3428'); s('M53.500 22C46 20 45 8 52 5M53.500 22C62 20 63 8 56 5', '#5b4232', 2.600);
      glow(54, 11, 15, ORB + 'aa'); e(54, 11, 5, 5, ORB); e(52.500, 9.500, 1.700, 1.500, '#ffffff', F);
    },
    arco() { s('M50 18C64 30 64 64 50 78', '#24160f', 3.600); s('M50 18C64 30 64 64 50 78', '#8a6240', 1.800); s('M50 18L47 48L50 78', '#cfc4a8', .8); s('M40 48H64', '#a08c6c', 1.400); p('M68 48L62 45V51Z', '#b4bfc4', { line: .7 }); s('M42 45L39 48L42 51', '#8f2a20', 1.400); },
    adagas() { p('M49 52L52 52L57 30L54 26L50 32Z', '#aab5ba'); s('M54 29L51 50', '#e6eded', .7); p('M46 51H55V53.500H46Z', '#6e5a36'); p('M49 53H52V60H49Z', '#2c1a15'); p('M15 52L12 52L7 30L10 26L14 32Z', '#aab5ba'); s('M10 29L13 50', '#e6eded', .7); p('M18 51H9V53.500H18Z', '#6e5a36'); p('M15 53H12V60H15Z', '#2c1a15'); },
    espada() { p('M50 46L55 46L58 6L55.500 0L52.500 5Z', '#9aa5aa'); s('M54.800 6L52.500 44', '#4e585d', 1.100); s('M57 8L54.500 44', '#e2e9ea', .6); p('M44 45L61 47L60.500 50L44 48.500Z', '#8a6a34'); p('M50.500 49H54V58H50.500Z', '#2c1a15'); e(52.200, 60, 2.400, 2.400, '#8a6a34'); }
  };

  /* pernas e botas comuns às figuras humanas */
  const legs = (trouser, boot) => { p('M22 50L20 66L21 78H29L31 62L32 54Z', trouser, M); p('M19.500 65L20 79C17 81 16 83 17 84H29.500L30 66Z', boot, M); s('M20 70L29.500 71M20 75L29 76', 'rgba(0,0,0,.45)', 1, M); };

  const D = {
    /* ---- heróis ---- */
    b() {
      p('M12 80C10 58 11 34 20 25H44C53 34 54 58 52 80L46 75L41 81L36 74L32 80L27 74L22 81L17 75Z', '#4a3326');
      legs('#5b4638', '#3f2a1e');
      p('M21 27Q32 23 43 27L42 52Q32 56 22 52Z', '#6b4a35'); p('M24 28L31 50M40 28L33 50', '#0000', { flat: 1 }); s('M23 30L38 50M41 30L26 50', '#23150f', 2.600);
      p('M19 50H45L47 63L41 60L38 67L32 61L26 67L23 60L17 63Z', '#4a2f22'); p('M19 47H45V52H19Z', '#1f1411'); e(32, 49.500, 3.400, 3.400, '#9a7a40');
      p('M20 28C12 31 9 40 10 48L12 54L18 53L18 46L23 38Z', '#9c6b4f', M); p('M11 44L19 43L18.500 52L12 53Z', '#2b1c15', M); e(14.500, 55, 3.400, 3.300, '#a8755a', M);
      p('M8 34C7 24 16 20 24 23L27 30L20 37L14 34L11 39Z', '#4b3427', M); s('M11 32L9 36M15 30L13 35M19 29L18 35', '#1f1410', 1.200, M);
      p('M25 14C25 25 39 25 39 14C39 6 25 6 25 14Z', '#a97558');
      p('M25 16Q32 19 39 16C41 25 37 32 32 36C27 32 23 25 25 16Z', '#6e2f18'); s('M29 22L31 33M35 22L33 33M32 20V34', '#3a150b', .9); s('M29.500 19.800H34.500', '#2a0f0a', 1.200);
      p('M23 18C20 5 26 -1 32 -1C38 -1 44 5 41 18L38 11Q32 8 26 11Z', '#3e2a20'); e(25, 2, 3, 3, '#3e2a20', M); p('M28 5Q32 1 36 5L35 9Q32 11 29 9Z', '#5a3f30'); e(32, 5, 1.500, 1.100, '#0d090a', F); p('M28 9L29 13L30 9.500Z', '#d8ccb0', { m: 1, line: .5 });
      p('M26 12.500H30.500L30 15H27Z', '#120b0c', FM); eyes(28.600, 13.900, .75, '#ffd9a0'); s('M26 11.800L30.800 13', '#3a150b', 1.300, M);
    },
    s() {
      p('M15 80C12 60 14 38 21 26H43C50 38 52 60 49 80L42 76L32 81L22 76Z', '#4d1614');
      legs('#474d52', '#3b4146'); s('M21 60Q25 62 30 60', '#15181a', 1.200, M);
      p('M20 48L17 66L24 63L28 69L32 63L36 69L40 63L47 66L44 48Z', '#3e444a'); s('M20 55H44M19 60H45', '#171b1e', 1);
      p('M21 27Q32 23 43 27L41 50Q32 53 23 50Z', '#6d777d'); s('M32 27V50M24 34Q28 38 32 36Q36 38 40 34M25 42Q32 46 39 42', '#262c30', 1.200); p('M20 47H44V51H20Z', '#2c1a15'); e(32, 49, 2.600, 2.600, '#8a6a34');
      p('M43 28C51 31 55 40 54 47L55 53L49 54L48 46L41 38Z', '#4d555b'); e(52, 54, 3.300, 3.200, '#3b4146'); p('M39 27C42 20 53 22 55 33L46 36Z', '#79848a'); s('M42 27Q49 26 53 33', '#262c30', 1);
      p('M24 18C20 27 20 34 17 41L24 37L27 24ZM40 18C44 26 43 32 45 37L40 34L37 24Z', '#a5854d');
      p('M25.500 14C25.500 25 38.500 25 38.500 14C38.500 6 25.500 6 25.500 14Z', '#bb8b70'); s('M30 21H34', '#6a332a', 1);
      p('M24 14C22 0 42 0 40 14L39 20L36 15L33.500 14V20H30.500V14L28 15L25 20Z', '#79848a'); s('M25 11Q32 7 39 11', '#8a6a34', 1.700); s('M32 -1V13', '#8a6a34', 1.500);
      eyes(28.600, 16.200, .9, '#dfeaf0');
      e(13, 48, 12, 14, '#4e1a16'); s('M13 34V62M1 48H25', '#1f0f0d', 2); e(13, 48, 11.700, 13.700, 'rgba(0,0,0,0)', { flat: 1, ink: '#59636a', line: 2.200 }); e(13, 48, 4, 4.500, '#79848a'); s('M6 38L9 42M20 57L17 53', '#1f0f0d', 1);
    },
    v() {
      p('M13 84C15 60 15 38 21 26H43C49 38 49 60 51 84L45 81L39 85L32 82L25 85L19 81Z', '#241b2c');
      p('M23 28Q32 25 41 28L43 82Q32 86 21 82Z', '#3f3049'); s('M27 50L24 82M37 50L40 82M32 54V83', '#191220', 1.300); p('M29 28H35L36 80L32 84L28 80Z', '#54243a'); s('M32 34V38M30 44L34 48M34 44L30 48M32 54V60M30 57H34', '#c9a35c', 1);
      p('M21 46H43V50H21Z', '#1b1318'); s('M24 50V56M40 50V58', '#8a6a34', 1.200); e(24, 58, 2, 2.300, '#c8bfa8'); e(40, 60, 1.700, 2, '#c8bfa8');
      p('M22 28C13 32 9 42 9 52L20 54L25 38Z', '#2f2439', M); e(14.500, 54, 3, 3, '#a89a94', M); s('M12.500 56L11.500 59M14.500 57V60M16.500 56L17.500 59', '#a89a94', 1.100, M);
      p('M26 14C26 26 38 26 38 14C38 6 26 6 26 14Z', '#a89a94'); p('M26 13C22 24 25 34 24 42L29 36C27 28 28 20 29 12Z', '#b9b4b4', M);
      p('M20 32C16 10 25 -3 32 -4C39 -3 48 10 44 32C41 30 40 26 39 20C39 12 36 8 32 8C28 8 25 12 25 20C24 26 23 30 20 32Z', '#2f2439'); p('M22 10L12 -4L25 4ZM42 10L52 -4L39 4Z', '#a89a80');
      p('M26.500 13H37.500L37 17H27Z', '#120a14', F); glow(29.300, 15, 4, '#9ff0ffaa', M); eyes(29.300, 15, .9, '#d9fbff'); s('M30.500 20.500H33.500', '#4e2a34', 1); s('M28.500 18V22', '#6f1d18', 1, M);
      glow(9.500, 53, 9, '#7fd8ff66');
    },
    c() {
      p('M14 78C12 58 15 36 21 26H43C49 36 52 58 50 78L42 72L32 80L22 72Z', '#2c3a2a'); legs('#5a4a38', '#33261b');
      p('M22 27Q32 23 42 27L41 50L45 62L37 58L32 64L27 58L19 62L23 50Z', '#4b6340'); s('M24 30L40 47', '#231a12', 2.400); p('M21 46H43V50H21Z', '#231a12'); e(32, 48, 2.200, 2.200, '#a08a50');
      p('M22 28C14 31 12 40 12 47L18 50L25 38Z', '#42573a', M); p('M12 44L19 45L18.500 52L12 52Z', '#33261b', M); e(15, 54, 3, 3, '#c08d6c', M);
      p('M44 12L50 8L54 26L47 32Z', '#4a3223'); s('M46 11L45 3M49 10L49 1M51.500 11L53 3', '#cfc4a8', 1.300);
      p('M25.500 14C25.500 25 38.500 25 38.500 14C38.500 6 25.500 6 25.500 14Z', '#c08d6c'); p('M38 12C44 18 44 30 40 38L37 34C39 28 38 20 36 14Z', '#a8552a');
      p('M23 20C19 4 28 -2 32 -2C38 -2 46 5 41 19C40 12 37 8 32 8C27 8 24 12 23 20Z', '#3b4d33'); eyes(29.200, 14.500, .9, '#e9f5d8'); s('M27 12.300L30.500 13', '#5b2c14', 1, M); s('M30.500 20.500H33.500', '#6a332a', 1);
    },
    a() {
      p('M13 80C13 58 16 36 21 26H43C48 36 51 58 51 80L44 70L38 78L32 70L26 78L20 70Z', '#1a1b24'); legs('#2b2c38', '#181922');
      p('M22 27Q32 24 42 27L40 50Q32 53 24 50Z', '#343645'); s('M24 30L39 48M40 30L25 48', '#11121a', 2); p('M22 47H42V50.500H22Z', '#5b1a1a'); p('M36 50L39 62L42 50Z', '#5b1a1a');
      p('M22 28C13 31 10 40 10 48L16 51L25 38Z', '#262733', M); s('M12 42L18 44M11.500 46L17 48', '#5a5c70', 1.200, M); e(13.500, 53, 3, 3, '#20212b', M);
      p('M26 14C26 25 38 25 38 14C38 6 26 6 26 14Z', '#b18a72'); p('M25 15.500H39L38 24L32 28L26 24Z', '#5b1a1a');
      p('M21 24C17 6 26 -3 32 -4C38 -3 47 6 43 24C41 18 39 11 32 10.500C25 11 23 18 21 24Z', '#262733'); glow(29.200, 13.200, 4, '#ff5a4aaa', M); eyes(29.200, 13.200, .9, '#ffe0d0');
    },
    f() {
      p('M20 62L18 80H30L32 66Z', '#43352b', M); p('M17 73L16 84H30V74Z', '#2b211b', M);
      p('M13 66C11 48 15 37 22 33H42C49 37 53 48 51 66Q32 73 13 66Z', '#6b4a35'); p('M21 40H43L45 72L32 76L19 72Z', '#4a3021'); s('M24 45H40M22 58H42', '#1f1410', 1.500); p('M27 61H37V68H27Z', '#a08a50');
      p('M20 35C11 38 8 48 9 56L18 58L25 45Z', '#b07a58', M); s('M12 45L17 47M11 49L16 51', '#4f8fb0', 1.300, M); p('M9 52L18.500 53L18 60L9 59Z', '#33261b', M); e(13, 62, 4, 3.800, '#b07a58', M); p('M9 42C10 33 19 31 25 34L22 42L14 45Z', '#6f7a80', M);
      p('M23 27C23 38 41 38 41 27C41 17 23 17 23 27Z', '#b98363'); p('M22 29Q32 33 42 29C46 42 41 54 36 62L32 57L28 62C23 54 18 42 22 29Z', '#d9d2c2'); s('M26 37L29 55M38 37L35 55M32 36V56', '#8f887a', 1.100); p('M27 50H31V53.500H27ZM33 50H37V53.500H33Z', '#a08a50', { line: .7 });
      p('M22 27C20 14 44 14 42 27Q38 22 32 22Q26 22 22 27Z', '#8f887a'); p('M21 22Q32 15 43 22L43 26Q32 19 21 26Z', '#7a2a1c'); e(28.500, 25, 3, 2.700, '#2b1a12', M); e(28.500, 25, 1.900, 1.700, '#ffb347', FM); s('M31.500 25H32.500', '#a08a50', 1.200);
    },
    n() {
      p('M12 84C14 60 15 38 21 26H43C49 38 50 60 52 84L46 79L40 86L32 81L24 86L18 79Z', '#1a1e1c'); p('M23 28Q32 25 41 28L43 80Q32 84 21 80Z', '#2f3a35');
      s('M25 34Q32 38 39 34M26 39Q32 43 38 39M27 44Q32 47 37 44M32 30V48', '#bfb89f', 1.700); p('M21 49H43V53H21Z', '#141715'); e(32, 51, 3.200, 3.500, '#cfc8ae'); e(30.800, 50.500, .8, 1, '#0c0f0d', F); e(33.200, 50.500, .8, 1, '#0c0f0d', F); s('M27 58L25 80M37 58L39 80', '#151a18', 1.200);
      p('M22 28C13 32 9 42 9 52L20 54L25 38Z', '#232b27', M); e(14, 54.500, 3, 3, '#c9cfc2', M); s('M12 57L11 60M14 58V61M16 57L17 60', '#c9cfc2', 1, M);
      p('M26 14C26 26 38 26 38 14C38 6 26 6 26 14Z', '#c9cfc2'); p('M32 7V25C38 25 38 6 32 7Z', '#56665f', { line: 0 }); p('M25 12C19 26 21 38 20 48L27 38C27 28 27 20 29 10Z', '#0f1211', M);
      p('M23 14C21 2 28 -2 32 -2C36 -2 43 2 41 14Q32 5 23 14Z', '#0f1211'); p('M25 5L20 -8L28 1ZM30 1L32 -12L34 1Z', '#cfc8ae'); p('M39 5L44 -8L36 1Z', '#cfc8ae');
      glow(29.200, 15, 5, '#6fffb0cc', M); eyes(29.200, 15, 1, '#eafff2'); s('M30.500 21H33.500', '#33403a', 1); glow(13, 55, 9, '#4dff9a66');
    },
    /* ---- inimigos ---- */
    draugr() {
      p('M25 52L23 66L25 80H29L30 66L32 54Z', '#8c8672', M); e(26, 82, 4.500, 2.200, '#6d6858', M); s('M24 66H29.500', '#2a271f', 1.500, M);
      p('M20 46H44L46 66L41 60L38 70L33 61L28 71L24 61L18 67Z', '#3a2621');
      p('M22 27Q32 24 42 27L40 48Q32 51 24 48Z', '#403b38'); s('M25 33Q32 37 39 33M25.500 38Q32 42 38.500 38M26 43Q32 47 38 43', '#a39c84', 1.800); s('M32 29V48', '#a39c84', 1.800);
      p('M22 27C14 30 12 40 11 48L10 57L15 58L18 48L25 36Z', '#7d7864', M); s('M11 58L8 64M13 59L12 66M15 58L16 64', '#c8c0a4', 1.300, M); p('M14 30C15 22 23 21 27 26L24 34L16 36Z', '#4c4642', M); s('M16 28L13 20M20 25L19 17', '#59524d', 1.800, M);
      p('M24 13C24 2 40 2 40 13C40 18 38 19 37.500 22L36 28H28L26.500 22C26 19 24 18 24 13Z', '#aaa389'); s('M29 23V27M32 23.500V28M35 23V27M28 24.800H36', '#2a271f', .9);
      e(28.500, 14, 2.700, 3, '#0d0b0d', FM); glow(28.500, 14, 6, '#5fd8ffcc', M); eyes(28.500, 14, 1, '#dff9ff'); p('M32 17L33.500 20H30.500Z', '#0d0b0d', F);
      p('M23 12C21 -1 43 -1 41 12L36 9L32 11L28 9Z', '#50585c'); p('M23 9L13 3L15 -5L25 4Z', '#8d8468', M); s('M27 3L30 8M38 2L35 7', '#22272a', 1);
      p('M54 76L57 76L60 34L57 28L54 34Z', '#6b6257'); s('M50 62L61 64', '#3a2b20', 2.600);
    },
    lobo() {
      p('M12 40C4 36 0 28 3 20C8 26 13 28 18 34Z', '#3d4147');
      p('M10 38L14 32L17 34L21 28L25 31L30 26L35 29L42 28L47 44C41 50 20 50 12 47Z', '#33373d');
      p('M13 43L8 52L13 60H18L16 52L23 47ZM36 46L36 60H42L45 44Z', '#2b2f34'); p('M23 45L21 52L25 60H29L28 52L31 46ZM29 47L32 60H37L36 47Z', '#1f2226');
      p('M34 36L36 26L39 27L41 18L46 15C53 15 57 20 59 26L64 32L60 36L52 39L46 46L41 44L38 47Z', '#474c53'); s('M38 32L36 38M42 34L40 42M46 36L45 43', '#1b1e22', 1.200);
      p('M40 19L39 5L47 15ZM49 15L54 6L55 18Z', '#33373d'); e(63, 32, 1.700, 1.400, '#0b0809', F);
      p('M50 36L61 35.500L57 42L52 41Z', '#3a0f10'); p('M53 36L54.500 40L55.500 36ZM57 36L58 39.500L59 35.800ZM54 42L55 38.500L56 41.500Z', '#e0d8c0', { line: .4 }); glow(52.500, 24.500, 5, '#ff5a2ecc'); e(52.500, 24.500, 1.500, 1.100, '#ffc27a', F); s('M49 21.500L55 23', INK, 1.500);
    },
    corvo() {
      s('M30 48V58M36 48V58M26 60L30 57L34 60M32 60L36 57L41 60', '#5b4a35', 1.600);
      p('M4 40L12 38L10 33L20 34L26 40L22 50L12 54L14 49L5 50L10 45Z', '#111217'); p('M18 38C20 24 34 20 42 24C48 36 40 50 30 50C22 50 17 46 18 38Z', '#1d1f27');
      p('M20 33C28 27 38 33 39 43L35 46L34 50L30 48L27 52L23 48L15 52C17 46 18 40 20 33Z', '#0f1015'); s('M24 38L35 42M22 42L31 46', '#3b4050', 1);
      p('M34 24C32 12 40 8 46 10C54 12 54 22 48 28L45 26L43 31L40 27L36 31Z', '#1d1f27'); p('M50 14C57 14 62 18 63 24C59 21 54 22 49 22Z', '#4a443c'); glow(46, 16, 5, '#ff3a26cc'); e(46, 16, 1.500, 1.500, '#ffab8a', F);
    },
    arqueiro() {
      p('M16 80C14 58 15 36 21 26H43C49 36 50 58 48 80L41 74L32 81L23 74Z', '#171b1c'); legs('#23282b', '#15191b');
      p('M22 28Q32 24 42 28L41 54L45 64L36 60L32 66L28 60L19 64L23 54Z', '#283232'); s('M24 32L40 48M27 30L41 43', '#0c1010', 1.700); p('M21 48H43V51H21Z', '#0f0c0c'); e(32, 49.500, 2, 2, '#717b80');
      p('M22 28C14 32 12 40 12 48L18 51L25 38Z', '#1f2728', M); e(15, 52, 3, 3, '#4b4d5c', M); p('M15 30C17 23 24 22 27 26L23 33Z', '#3a4446', M);
      p('M26 14C26 25 38 25 38 14C38 6 26 6 26 14Z', '#4b4d5c'); p('M26 14L14 9L25 18Z', '#4b4d5c', M); p('M26 17Q32 20 38 17L37 26Q32 29 27 26Z', '#15191b');
      p('M20 30C16 9 25 -3 32 -4C39 -3 48 9 44 30C41 27 40 22 39 16C38 10 35 9 32 9C29 9 26 10 25 16C24 22 23 27 20 30Z', '#202829');
      glow(29.300, 14.500, 5, '#c58bffcc', M); eyes(29.300, 14.500, 1, '#f6ebff');
      s('M50 22C63 34 63 62 50 76', '#3b2a1e', 2.800); s('M50 22C63 34 63 62 50 76', '#7b5a3a', 1); s('M50 22L44 50L50 76', '#a9a08a', .7); s('M38 50H64', '#8b7d62', 1.300); p('M67 50L61 47V53Z', '#98a3a8', { line: .7 });
    },
    anao() {
      p('M20 62L18 80H30L32 66Z', '#2b2320', M); p('M17 74L16 84H30V75Z', '#1d1614', M);
      p('M13 66C11 48 15 38 22 35H42C49 38 53 48 51 66Q32 73 13 66Z', '#46302a'); p('M20 44H44V68L38 72H26L20 68Z', '#2f211b'); s('M22 60H42', '#120d0b', 1.600); p('M27 60H37V67H27Z', '#6e5a36');
      p('M20 37C10 41 8 50 9 58L18 60L25 46Z', '#8b5f49', M); p('M9 51L18 52L18 60L9 59Z', '#3b4146', M); e(13, 62, 4, 3.800, '#8b5f49', M); p('M8 45C8 35 18 33 24 36L22 45L13 49Z', '#5a646a', M); s('M11 42Q17 37 23 39', '#22272a', 1.200, M);
      p('M23 30C23 41 41 41 41 30C41 20 23 20 23 30Z', '#96684f');
      p('M22 32Q32 36 42 32C45 44 40 54 36 62L32 58L28 62C24 54 19 44 22 32Z', '#3b2c25'); s('M26 40L29 56M38 40L35 56M32 38V57', '#7a7167', 1.200); p('M27 52H31V55H27ZM33 52H37V55H33Z', '#8a6a34', { line: .7 });
      p('M21 31C18 14 46 14 43 31L39 28L35 29L34 35H30L29 29L25 28Z', '#5a646a'); s('M22 25Q32 20 42 25M32 16V30', '#8a6a34', 1.600); p('M24 21L15 12L27 16Z', '#8d8468', M);
      glow(28, 31, 4, '#ff8a3caa', M); eyes(28, 31, .9, '#ffd2a0'); g.save(); g.translate(2, 6); WEAPON.martelo(); g.restore();
    },
    troll() {
      p('M20 60L15 72L17 82H29L32 66Z', '#3f4838', M); s('M17 82V84.500M21 82.500V85M25 82.500V85', '#a39c84', 1.800, M);
      p('M9 52C6 32 16 18 32 18C48 18 58 32 55 52C54 66 45 70 32 70C19 70 10 66 9 52Z', '#4c5643'); p('M19 50C19 38 45 38 45 50C45 62 40 67 32 67C24 67 19 62 19 50Z', '#6b7159', { line: 0 }); s('M18 34Q25 40 31 36M46 34Q39 40 33 36M28 54L30 59M38 50L36 57', '#272d22', 1.300);
      p('M14 58H50L47 74L41 68L37 77L32 69L27 77L23 68L17 74Z', '#36261e'); s('M15 58H49', '#6b5a43', 2.400);
      p('M13 25C2 31 -2 46 1 60L2 68L12 68L13 58L21 38Z', '#434d3b', M); s('M3 68L1 75M6 69L6 76M10 68L12 75', '#b7ad90', 1.900, M); s('M4 46L10 48M3 52L10 54', '#272d22', 1.200, M);
      p('M18 18L6 8L21 10Z', '#434d3b', M); p('M18 18C17 3 47 3 46 18C47 28 41 32 32 32C23 32 17 28 18 18Z', '#5a6550'); p('M28 15H36L38 22Q32 25 26 22Z', '#6d785f'); e(30, 21, 1, .9, '#0f130c', FM);
      p('M21 25Q32 30 43 25Q41 33 32 33Q23 33 21 25Z', '#1a0c0d', { line: .9 }); p('M23 30L21.500 18L27 29Z', '#cfc4a2', { m: 1, line: .8 }); s('M29 27V30M32 28V31M35 27V30', '#cfc4a2', 1.300);
      p('M20 13L30 16V18H22Z', '#0f130c', FM); glow(26, 16.800, 5, '#ffb02ecc', M); eyes(26, 16.800, 1.100, '#ffe7a0'); s('M19 11.500L30 15.500', '#2a3225', 2.400, M); s('M26 5L22 -3M31 3L30 -5M37 4L41 -3', '#1f241b', 2);
      p('M54 84L60 84L66 34C64 26 58 26 55 34Z', '#4a3325'); s('M56 38L50 34M64 40L69 35M57 48L51 46', '#9a9184', 2);
    },
    jotun() {
      p('M20 58L16 72L18 82H30L32 64Z', '#33495a', M); p('M15 72L15 84H31V73Z', '#241d1c', M); s('M15 76H31', '#5b5148', 1.600, M);
      p('M10 50C7 30 17 20 32 20C47 20 57 30 54 50Q46 64 32 64Q18 64 10 50Z', '#466176'); s('M18 36Q25 42 31 38M46 36Q39 42 33 38M32 38V54M26 48H30M34 48H38M25 54H30M34 54H39', '#1d2c38', 1.300);
      p('M13 54H51L50 72L44 66L39 75L32 67L25 75L20 66L14 72Z', '#4e453e'); p('M13 53H51V57H13Z', '#1d1614'); e(32, 55, 3.600, 3.600, '#a39c84'); e(31, 54.500, .8, 1, '#0b0809', F); e(33.500, 54.500, .8, 1, '#0b0809', F);
      p('M14 26C4 31 0 44 2 58L3 66L12 66L13 56L21 40Z', '#3e586c', M); p('M1 52L13 53L13 62L2 62Z', '#241d1c', M); e(8, 67, 4.600, 4.400, '#3e586c', M);
      p('M4 34C4 22 14 18 25 22L22 34L12 40Z', '#5c5249', M); p('M8 26L1 14L13 21ZM15 21L13 9L20 20Z', '#a8cfe0', M);
      p('M22 14C21 2 43 2 42 14C42 23 38 26 32 26C26 26 22 23 22 14Z', '#5a7a90'); p('M22 17C26 21 29 18 32 18C35 18 38 21 42 17C44 28 38 38 36 44L33 37L31 46L28 37L25 42C22 34 20 26 22 17Z', '#a9c3cf'); s('M27 24L29 35M37 24L35 35M32 23V38', '#5a7886', 1);
      p('M25 11L31 13V15H26Z', '#0d151b', FM); glow(28.600, 13.200, 5, '#8fe8ffcc', M); eyes(28.600, 13.200, 1, '#f0fdff'); p('M22 8C22 -2 42 -2 42 8L37 6L32 9L27 6Z', '#3f4a51'); p('M23 5L10 -2L9 -12L15 -6L27 1Z', '#8d8468', M);
      g.save(); g.translate(4, 0); WEAPON.machado(); g.restore();
    },
    espectro() {
      glow(32, 40, 34, '#4fb8e044');
      p('M16 34C14 8 26 -2 32 -3C38 -2 50 8 48 34C49 52 54 66 58 84L50 74L47 85L41 72L36 86L31 73L25 85L21 72L14 83L13 72L6 80C12 64 15 52 16 34Z', '#2a3d4a', { ink: '#0c161d' }); s('M24 36L20 70M30 40L29 72M38 38L41 70', '#0f1b23', 1.500); s('M20 44L15 74M44 42L50 72', '#5f8ca0', .8);
      p('M18 32C8 36 2 46 1 56L12 52L22 44Z', '#344b59', { m: 1, ink: '#0c161d' }); s('M3 55L-2 63M6 54L3 64M9 53L9 62', '#9fc6d3', 1.500, M);
      p('M22 24C20 8 27 3 32 3C37 3 44 8 42 24C41 32 37 35 32 35C27 35 23 32 22 24Z', '#070c10', { line: 0, flat: 1 }); p('M26 16C26 9 38 9 38 16C38 20 36 21 36 25L34 29H30L28 25C28 21 26 20 26 16Z', '#8fb0ba', { line: 0 }); e(29.300, 17, 1.900, 2.300, '#05090c', FM); s('M30.500 25.500V28M32 25.500V28.500M33.500 25.500V28', '#05090c', .8); glow(29.300, 17, 6, '#7fe8ffdd', M); eyes(29.300, 17, .9, '#ffffff');
    },
    brasa() {
      glow(32, 44, 42, '#ff6a1e66');
      p('M32 -4C36 8 46 8 45 20C50 18 51 12 50 8C62 24 58 38 55 46C60 46 61 42 62 38C64 58 54 80 32 84C10 80 0 58 4 40C6 46 9 48 12 47C6 32 10 20 17 12C16 20 19 24 23 24C21 10 28 6 32 -4Z', '#7d1c0c', { ink: '#2a0805' });
      p('M33 12C36 22 46 26 45 38C50 38 52 34 52 30C58 50 50 74 32 78C14 74 6 54 14 38C17 44 20 44 22 42C20 30 29 24 33 12Z', '#d9481a', { line: 0 }); p('M32 28C42 40 48 48 43 62C38 74 26 74 21 62C17 48 25 42 32 28Z', '#ff9a34', { line: 0, flat: 1 });
      p('M24 44C24 34 40 34 40 44C40 50 38 51 37.500 55L35.500 60H28.500L26.500 55C26 51 24 50 24 44Z', '#2a0a06', { line: 0, flat: 1 }); p('M25.500 43L31 46L27 49ZM38.500 43L33 46L37 49Z', '#ffe9a0', F); s('M29 55V59M32 55.500V60M35 55V59', '#ffb347', 1.200);
      p('M8 60L16 56L20 64L12 68ZM52 56L58 62L50 68L46 62ZM26 76L36 74L38 82L28 83Z', '#1f1110');
    },
    valquiria() {
      p('M24 32C14 14 4 10 -2 -4C-6 18 -4 44 14 58L10 48L18 56L15 45L24 52Z', '#2b2a33', M); s('M0 6Q10 26 22 36M-1 18Q10 36 21 42M3 32Q12 44 21 48', '#5d5c6c', 1.100, M);
      legs('#393c45', '#2a2d35'); p('M21 48H43L49 72L41 68L37 76L32 69L27 76L23 68L15 72Z', '#3d1217');
      p('M22 28Q32 24 42 28L40 49Q32 52 24 49Z', '#5b606b'); s('M32 28V50M25 36Q32 42 39 36M26 43Q32 47 38 43', '#1f222a', 1.200); p('M22 47H42V51H22Z', '#6e5a36');
      p('M22 28C14 32 13 41 12 49L18 51L25 38Z', '#4a4e59', M); e(15, 52, 3, 3, '#7e8393', M); p('M14 32C15 23 23 22 27 27L23 34Z', '#6c727e', M); s('M16 27L11 21M20 24L18 17', '#6c727e', 1.700, M);
      p('M24 14C19 26 22 36 22 44L28 32ZM40 14C45 26 42 36 42 44L36 32Z', '#17161d'); p('M26 14C26 26 38 26 38 14C38 6 26 6 26 14Z', '#8a8fa0'); s('M28.500 17L27.500 24M35.500 17L36.500 24', '#1a0c0f', 1.100);
      p('M25 15C22 0 42 0 39 15L36 12L32 17L28 12Z', '#6e5a36'); p('M25 9L13 -8C17 0 18 6 24 13Z', '#4f4e5c', M); glow(29.200, 15.500, 5, '#ff2f36dd', M); eyes(29.200, 15.500, 1, '#ffd0c8');
      WEAPON.lanca();
    },
    /* ---- chefes ---- */
    fafnir() {
      p('M20 40C6 30 2 10 -6 -6C10 -2 24 8 29 28Z', '#2b2f22', M); s('M-3 -2Q12 14 25 34M-3 -2Q3 18 13 34M8 4Q18 14 25 26', '#59604a', 1.500, M);
      p('M44 74C60 80 70 68 63 54C60 64 54 64 46 62Z', '#3a4430'); p('M63 54L60 46L68 52Z', '#8d8468');
      p('M14 64C12 46 20 34 32 34C44 34 52 46 50 64C50 78 43 84 32 84C21 84 14 78 14 64Z', '#3a4430'); p('M23 52Q32 44 41 52L40 80Q32 84 24 80Z', '#6e5a36', { line: 1 }); s('M23 57H41M23 63H41M23.500 69H40.500M24 75H40', '#2a2013', 1.400);
      p('M14 60C6 62 4 72 6 80H22L24 68Z', '#333c2a', M); s('M7 80V85M12 81V86M17 80V85', '#c9bd98', 2.400, M); s('M16 50L20 52M15 56L19 58M17 44L22 47', '#1a2014', 1.400, M);
      p('M20 20L6 -2L12 -4L28 12Z', '#7d7358', M); p('M22 14L14 14L22 20Z', '#7d7358', M);
      p('M18 24C17 8 47 8 46 24C49 34 43 40 41 46Q32 51 23 46C21 40 15 34 18 24Z', '#465238'); p('M26 28Q32 23 38 28L40 40Q32 44 24 40Z', '#5a6748', { line: .9 }); e(29, 32, 1.300, 1, '#0d1009', FM);
      p('M21 38Q32 43 43 38L41 48Q32 54 23 48Z', '#240a08', { line: 1 }); glow(32, 46, 11, '#ff7a1ecc'); p('M23.500 39L25.500 46L27.500 40.500ZM29 41.500L30.300 46L31.600 42ZM26 50L27.500 45.500L29 51Z', '#ddd3b4', { m: 1, line: .5 });
      p('M20 22L30 26L22 29Z', '#0d1009', FM); glow(25, 25.500, 7, '#ff9a2edd', M); eyes(25, 25.500, 1.500, '#ffe9a0'); s('M25 24V27', '#2a1204', .9, M); s('M18 20L30 24.500', '#22291a', 2.800, M); p('M29 14L32 3L35 14Z', '#7d7358', { line: 1 });
    },
    nidhogg() {
      p('M6 82C-8 66 4 50 16 56L20 74Z', '#241d2b', M);
      p('M8 84C-2 78 4 64 18 62C8 44 18 32 32 32C46 32 56 44 46 62C60 64 66 78 56 84Q32 90 8 84Z', '#33283d'); p('M23 46Q32 40 41 46L44 83Q32 87 20 83Z', '#6a5e70', { line: 1 }); s('M23 52H41M22 59H42M22 66H42M21 73H43M20.500 79H43.500', '#1d1624', 1.500); s('M14 70L20 73M12 76L18 78M17 48L21 50', '#5b4a6a', 1.300, M);
      p('M18 18L-2 -6L6 20ZM46 18L66 -6L58 20Z', '#8b8778'); p('M13 22L-4 26L14 32Z', '#1c1522', M);
      p('M14 24C13 6 51 6 50 24C52 36 46 42 44 50Q32 57 20 50C18 42 12 36 14 24Z', '#40324c'); s('M20 12L24 18M44 12L40 18M30 9V16M34 9V16', '#1c1522', 1.400);
      p('M19 37Q32 45 45 37L42 52Q32 60 22 52Z', '#12070f', { line: 1 }); p('M20.500 38L23 50L26.500 41ZM27.500 42L29.500 49L31.500 42.500Z', '#d2cbb6', { m: 1, line: .6 }); p('M23.500 54L26 48.500L28.500 56Z', '#d2cbb6', { m: 1, line: .6 }); s('M28 56Q30 62 27 66M36 56Q35 61 37 64', '#54ff9a88', 1.300);
      p('M18 21L30 27L21 32Z', '#07040a', FM); glow(24, 26.500, 8, '#4dff9add', M); eyes(24, 26.500, 1.600, '#e4ffee'); s('M16 18L30.500 25', '#1c1522', 3, M); e(29, 34, 1.100, 1.700, '#07040a', FM); p('M29 10L32 -4L35 10L32 15Z', '#5b4a6a', { line: 1 }); p('M21 11L21 -2L27 9Z', '#5b4a6a', { m: 1, line: 1 });
    },
    fenrir() {
      p('M0 84C-4 58 6 44 14 38H50C58 44 68 58 64 84L56 78L50 86L42 80L32 86L22 80L14 86L8 78Z', '#17181d'); s('M6 60L2 74M12 52L9 70M52 52L55 70M58 60L62 74M20 62L18 78M44 62L46 78', '#34373f', 1.500);
      p('M10 62L4 84H22L22 66Z', '#1f2127', M); s('M5 84L3 88M11 85V89M17 84L18 88', '#c9bd98', 2.400, M);
      s('M12 60Q32 74 52 60', '#4c545a', 3.600); s('M12 60Q32 74 52 60', '#8b959a', 1); s('M18 64L13 76L17 86M46 64L52 74', '#6b757a', 2.400);
      p('M14 26L6 -6L27 12Z', '#24262d', M); p('M15 20L11 4L22 13Z', '#4a2b30', { m: 1, line: 0 });
      p('M10 34C8 12 22 6 32 6C42 6 56 12 54 34L62 44L53 46L55 54L46 53L44 60Q32 66 20 60L18 53L9 54L11 46L2 44Z', '#2b2e36'); s('M8 44L14 42M12 50L17 47M22 12L25 20M42 12L39 20M32 8V18', '#0f1013', 1.600); s('M4 43L12 36M60 43L52 36', '#5a606c', 1);
      p('M32 14L38 30L43 46Q32 52 21 46L26 30Z', '#454a55', { line: 0 }); p('M19 42Q32 35 45 42L43 58Q32 67 21 58Z', '#2a080b', { line: 1.200 }); p('M26 54Q32 50 38 54L36 62Q32 64 28 62Z', '#7a2226', { line: 0 });
      p('M20 42L23.500 54L27 41ZM28 40L29.500 46L31.500 40Z', '#ded5ba', { m: 1, line: .7 }); p('M22.500 58L25.500 49.500L28.500 60.500Z', '#ded5ba', { m: 1, line: .7 }); s('M24 55Q22 62 24 66M40 56Q42 62 41 68', '#c9d2d655', 1.200);
      p('M23 34Q32 27 41 34L38.500 41Q32 37.500 25.500 41Z', '#5a606c', { line: .9 }); p('M28 31.500H36L32 37Z', '#070608', F); s('M25 35L27 38M39 35L37 38', '#17181d', 1.100);
      p('M13 25L28 31L18 35Z', '#070608', FM); glow(21, 30.500, 9, '#ff3a16ee', M); eyes(21, 30.500, 1.800, '#ffe0a8'); s('M11 22L28.500 29', '#121317', 3.400, M);
    },
    /* ---- itens ---- */
    potion() { glow(32, 40, 24, '#ff3a2688'); p('M27 8H37V22C48 26 52 34 51 44C50 56 42 60 32 60C22 60 14 56 13 44C12 34 16 26 27 22Z', '#4a3a3a'); p('M17 38Q32 43 47 38Q50 57 32 57Q14 57 17 38Z', '#a01b14', { line: 0 }); s('M20 34Q22 28 28 26', '#e8dcd0', 1.600); p('M26 5H38V11H26Z', '#5b3f2b'); },
    helm() { p('M14 44C10 12 54 12 50 44L46 56L37 52V38H27V52L18 56Z', '#6f7a80'); p('M29 18H35V46L32 50L29 46Z', '#8a6a34'); s('M15 38Q32 28 49 38', '#8a6a34', 2.600); p('M15 26L2 10L22 16Z', '#a89a80', M); },
    boots() { p('M12 10H28V40L36 50V58H10V46Z', '#5a4030'); p('M36 14H52V42L60 52V58H34V48Z', '#6b4d39'); s('M12 18H28M12 26H28M36 22H52M36 30H52', '#1f1410', 2); p('M10 53H36V58H10ZM34 54H60V59H34Z', '#59636a'); },
    ring() { s('M32 22A17 17 0 1 0 32.100 22', '#3a2a10', 9); s('M32 22A17 17 0 1 0 32.100 22', '#c9a045', 5.500); p('M32 6L41 15L32 25L23 15Z', '#4f9cd8'); glow(30, 13, 8, '#dff2ffaa'); },
    silver() { for (const [x, y] of [[22, 46], [42, 47], [32, 38], [31, 52]]) { e(x, y, 10, 6.500, '#c9d6dc'); e(x, y - 1, 6, 3.500, '#eef6f9', { line: 0 }); } glow(38, 34, 9, '#ffffffcc'); },
    charm() { s('M14 10C14 34 24 38 32 40C40 38 50 34 50 10', '#6e5a36', 2.200); e(32, 47, 10, 11, '#8a6a34'); e(32, 47, 6, 7, '#7a1a16'); glow(30, 44, 6, '#ffb09a99'); },
    armor() { p('M18 10L28 14Q32 17 36 14L46 10L58 20L52 30L48 28L47 56Q32 62 17 56L16 28L12 30L6 20Z', '#59636a'); s('M32 18V57M18 30Q32 36 46 30M18 42Q32 48 46 42', '#1f2529', 1.600); s('M18 12L28 16Q32 19 36 16L46 12', '#8a6a34', 2); }
  };

  const LOW = { helm: 1, boots: 1, ring: 1, lobo: 1, corvo: 1, potion: 1, silver: 1, armor: 1, charm: 1 };
  /* chapisco leve que tira o aspecto liso das cores chapadas */
  const grain = document.createElement('canvas'); grain.width = grain.height = 192;
  { const q = grain.getContext('2d'), im = q.createImageData(192, 192); let r = 7; const n = () => (r = (r * 16807) % 2147483647) / 2147483647, soft = Array.from({ length: 49 * 49 }, n);
    for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) { const X = x >> 2, Y = y >> 2, u = (x & 3) / 4, v = (y & 3) / 4, a = soft[Y * 49 + X] * (1 - u) + soft[Y * 49 + X + 1] * u, b = soft[(Y + 1) * 49 + X] * (1 - u) + soft[(Y + 1) * 49 + X + 1] * u, k = (a * (1 - v) + b * v) * .7 + n() * .3 - .5, i = (y * 192 + x) * 4; im.data[i] = k > 0 ? 255 : 0; im.data[i + 1] = k > 0 ? 226 : 0; im.data[i + 2] = k > 0 ? 190 : 8; im.data[i + 3] = Math.min(90, Math.abs(k) * (k > 0 ? 110 : 230)); }
    q.putImageData(im, 0, 0); }

  /* fio de luz na borda: quente de um lado, frio do outro, separa a figura do fundo escuro */
  function rim(c, h) {
    const n = Math.max(.8, h / 130), side = (dx, dy, col, a) => {
      const m = document.createElement('canvas'); m.width = m.height = h; const q = m.getContext('2d');
      q.drawImage(c, 0, 0); q.globalCompositeOperation = 'destination-out'; q.drawImage(c, dx * n, dy * n); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, h, h);
      const g2 = c.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'source-atop'; g2.globalAlpha = a; g2.drawImage(m, 0, 0); g2.globalAlpha = 1;
    };
    side(1.2, 1, '#ffdca8', .6); side(-1.1, .3, '#7fb4ff', .38);
  }

  const cache = new Map();
  /* id: criatura ou item. h: altura em pixels. weapon: arma na mão do herói. A largura é 1,0 da altura. */
  function sprite(id, h, weapon, white) {
    h = Math.max(8, Math.round(h));
    const key = id + '|' + h + '|' + (weapon || '') + (white ? '|' + white : '');
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = h;
    g = c.getContext('2d'); CUR = id;
    const k = h / 104; g.scale(k, k); g.translate(20, 14);
    if (WEAPON[id]) { ORB = '#6fd4ff'; g.translate(-22, 4); WEAPON[id](); }
    else {
      ORB = id === 'n' ? '#5dff9a' : '#6fd4ff'; g.save(); if (LOW[id]) g.translate(0, 24); D[id](); if (weapon) { CUR = weapon; WEAPON[weapon](); } g.restore();
      g.globalCompositeOperation = 'source-atop'; g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(grain, 0, 0, h, h);
      const l = g.createLinearGradient(0, h * .5, 0, h); l.addColorStop(0, 'rgba(4,2,6,0)'); l.addColorStop(1, 'rgba(4,2,6,.2)'); g.fillStyle = l; g.fillRect(0, 0, h, h);
    }
    if (!white && !LOW[id] && !WEAPON[id] || id === 'lobo' && !white) rim(c, h);
    if (white) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = white === true || white === 1 ? '#fff' : white; g.fillRect(0, 0, h, h); }
    if (cache.size > 500) cache.clear();
    cache.set(key, c);
    return c;
  }

  /* runas em traços, caixa de 10 x 16 */
  const RUNE_PATHS = {
    uruz: 'M2 15V1L8 5V15', tiwaz: 'M5 15V1M1 5L5 1L9 5', isa: 'M5 1V15', sowilo: 'M8 1L2 6L8 9L2 15',
    thurisaz: 'M3 1V15M3 4L8 8L3 12', ansuz: 'M3 15V1L8 5M3 6L8 10', kenaz: 'M8 2L2 8L8 14', hagalaz: 'M2 1V15M8 1V15M2 6L8 10',
    algiz: 'M5 1V15M1 3L5 8L9 3', berkano: 'M2 1V15L8 11.5L2 8L8 4.5L2 1', dagaz: 'M1 2V14L9 2V14L1 2', fehu: 'M3 15V1M3 7L9 2M3 12L9 7',
    mannaz: 'M1 15V1L9 7M9 15V1L1 7', laguz: 'M3 15V1L8 5', raido: 'M3 15V1L8 4L3 8L8 15'
  };
  const runeSvg = id => '<svg class="rune" viewBox="-1 -1 12 18" aria-hidden="true"><path d="' + RUNE_PATHS[id] + '"/></svg>';
  root.Art = { D, WEAPON, sprite, RUNE_PATHS, runeSvg };
})(globalThis);
