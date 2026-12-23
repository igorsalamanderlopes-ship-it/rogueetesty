/* Motor do jogo em tempo real. Sem DOM, sem Math.random e sem relógio: a mesma semente
   com os mesmos comandos gera sempre a mesma run. O navegador usa para jogar e para
   retomar uma run guardada; a GitHub Action usa para conferir a pontuação.
   Ao mudar qualquer regra aqui, aumente VERSION. */
(function (root) {
  'use strict';
  const VERSION = 5, TICK = 30; /* passos de simulação por segundo */
  const W = 31, H = 21, N = W * H;
  const WALL = 0, FLOOR = 1, STAIRS = 2, LAVA = 3, WELL = 4, DRYWELL = 5;
  const DX = [0, 1, 0, -1, 1, 1, -1, -1], DY = [-1, 0, 1, 0, -1, 1, 1, -1];
  /* 16 direções no plano do mapa, valores fixos para dar o mesmo resultado em qualquer máquina */
  const C16 = [1, .9239, .7071, .3827, 0, -.3827, -.7071, -.9239, -1, -.9239, -.7071, -.3827, 0, .3827, .7071, .9239];
  const DIRX = i => C16[i], DIRY = i => C16[(i + 12) % 16];
  /* comandos: 0 a 33 são um passo de tempo (direção 0 a 16, mais 17 se estiver atacando) */
  const A = { SKILL: 34, SKILL2: 35, DASH: 36, POTION: 37, PICK: 38, EQUIP: 41, SCRAP: 42, FUSE: 43, TALENT: 44 };
  const MAX_TICKS = TICK * 60 * 45;

  const REALMS = [
    { name: 'Midgard', note: 'O inverno chegou à terra dos homens.', cave: 0, mobs: ['draugr', 'lobo', 'corvo'] },
    { name: 'Alfheim', note: 'Luz clara: você enxerga mais longe.', cave: 0, vision: 1, mobs: ['lobo', 'corvo', 'arqueiro'] },
    { name: 'Svartalfheim', note: 'Túneis escuros. Fafnir guarda a passagem.', cave: 1, vision: -1, boss: 'fafnir', mobs: ['anao', 'arqueiro', 'draugr'] },
    { name: 'Vanaheim', note: 'Terra fértil: há mais poções por aqui.', cave: 0, potions: 2, mobs: ['lobo', 'arqueiro', 'troll'] },
    { name: 'Jotunheim', note: 'Poucos inimigos, todos enormes.', cave: 1, fewer: 4, mobs: ['troll', 'jotun', 'jotun'] },
    { name: 'Niflheim', note: 'O frio aperta mais cedo. Nidhogg rói as raízes.', cave: 1, cold: -25, boss: 'nidhogg', mobs: ['espectro', 'lobo', 'jotun'] },
    { name: 'Muspelheim', note: 'Pisar na lava queima.', cave: 0, lava: 1, mobs: ['brasa', 'brasa', 'anao', 'troll'] },
    { name: 'Helheim', note: 'Aqui os mortos podem se levantar de novo.', cave: 1, undead: 1, mobs: ['draugr', 'espectro', 'espectro', 'valquiria'] },
    { name: 'Asgard', note: 'Fenrir quebrou as correntes.', cave: 0, boss: 'fenrir', mobs: ['valquiria', 'jotun', 'brasa'] }
  ];

  /* spd em casas por segundo, r raio, wind preparo do golpe e rest descanso em passos */
  const MOBS = {
    draugr: { name: 'Draugr', hp: 18, atk: 6, def: 0, xp: 4, ai: 'melee', spd: 2, r: .3, wind: 13, rest: 26 },
    lobo: { name: 'Lobo', hp: 11, atk: 5, def: 0, xp: 3, ai: 'melee', spd: 3.9, r: .3, wind: 9, rest: 24 },
    corvo: { name: 'Corvo', hp: 7, atk: 4, def: 0, xp: 2, ai: 'swoop', spd: 3.4, r: .24, wind: 8, rest: 34 },
    arqueiro: { name: 'Elfo negro', hp: 13, atk: 6, def: 0, xp: 5, ai: 'archer', spd: 2.2, r: .28, wind: 16, rest: 42 },
    anao: { name: 'Anão ferreiro', hp: 24, atk: 7, def: 1, xp: 6, ai: 'melee', spd: 1.9, r: .32, wind: 15, rest: 26 },
    troll: { name: 'Troll', hp: 36, atk: 13, def: 0, xp: 8, ai: 'smash', spd: 1.7, r: .4, wind: 24, rest: 30 },
    jotun: { name: 'Jotun', hp: 46, atk: 14, def: 1, xp: 11, ai: 'sweep', spd: 1.6, r: .42, wind: 28, rest: 32 },
    espectro: { name: 'Espectro', hp: 18, atk: 7, def: 0, xp: 7, ai: 'ghost', spd: 2.1, r: .3, wind: 12, rest: 28 },
    brasa: { name: 'Brasa viva', hp: 15, atk: 15, def: 0, xp: 7, ai: 'burst', spd: 3.3, r: .32, wind: 26, rest: 0 },
    valquiria: { name: 'Valquíria caída', hp: 30, atk: 8, def: 1, xp: 11, ai: 'melee', spd: 3.2, r: .32, wind: 11, rest: 22 },
    fafnir: { name: 'Fafnir', hp: 300, atk: 13, def: 1, xp: 30, ai: 'fafnir', boss: 1, spd: 2, r: .42, wind: 14, rest: 24 },
    nidhogg: { name: 'Nidhogg', hp: 1150, atk: 22, def: 2, xp: 50, ai: 'nidhogg', boss: 1, spd: 1.8, r: .42, wind: 15, rest: 24 },
    fenrir: { name: 'Fenrir', hp: 3200, atk: 33, def: 3, xp: 100, ai: 'fenrir', boss: 1, spd: 3.3, r: .42, wind: 12, rest: 22 }
  };

  /* cd em segundos. any: usa qualquer arma corpo a corpo */
  const CLASSES = {
    b: { name: 'Berserker', hp: 60, atk: 6, def: 0, spd: 3.9, weapon: 'machado', any: 1, cd: [8, 7], skill: ['Fúria', 'Salto'], tip: 'Força bruta de perto',
      desc: ['Gira atingindo todos ao redor e ataca 40% mais rápido por 3 segundos', 'Salta sobre o inimigo mais próximo e esmaga a área'] },
    s: { name: 'Escudeira', hp: 68, atk: 5, def: 1, spd: 3.7, weapon: 'espada', any: 1, cd: [12, 7], skill: ['Muralha', 'Investida'], tip: 'Defesa e contra-ataque',
      desc: ['Por 3 segundos nada fere você, e quem ataca toma o golpe de volta', 'Avança com o escudo, ferindo e atordoando quem estiver no caminho'] },
    v: { name: 'Völva', hp: 46, atk: 5, def: 0, spd: 3.8, weapon: 'cajado', cd: [7, 9], skill: ['Galdr', 'Nevasca'], tip: 'Bolas de energia à distância',
      desc: ['Raios caem sobre até 4 inimigos à vista', 'Explosão de gelo que fere e congela ao redor'] },
    c: { name: 'Caçadora', hp: 48, atk: 5, def: 0, spd: 4.1, weapon: 'arco', cd: [7, 10], skill: ['Leque', 'Chuva de flechas'], tip: 'Flechas rápidas e distância',
      desc: ['Dispara 7 flechas em leque', 'Flechas caem por 2 segundos sobre o alvo mais próximo'] },
    a: { name: 'Sombra', hp: 54, atk: 6, def: 0, spd: 4.3, weapon: 'adagas', cd: [6, 8], skill: ['Bote', 'Roda de facas'], tip: 'Adagas velozes e críticos',
      desc: ['Surge atrás do inimigo mais próximo e golpeia com dano triplo', 'Lança 12 facas em todas as direções'] },
    f: { name: 'Ferreiro', hp: 66, atk: 6, def: 1, spd: 3.5, weapon: 'martelo', any: 1, cd: [9, 12], skill: ['Trovão', 'Anel de brasas'], tip: 'Martelo pesado que atordoa',
      desc: ['Bate no chão, fere e atordoa todos em volta', 'Brasas giram ao seu redor por 5 segundos'] },
    n: { name: 'Filha de Hel', hp: 46, atk: 5, def: 0, spd: 3.7, weapon: 'cajado', cd: [12, 8], skill: ['Erguer mortos', 'Praga'], tip: 'Mortos lutam por você',
      desc: ['Dois mortos lutam ao seu lado por 15 segundos', 'Todos os inimigos à vista queimam e ficam lentos'] }
  };

  /* rec: passos entre golpes. arc: cosseno mínimo entre a mira e o alvo. mult: % do ataque */
  const WEAPONS = {
    machado: { name: 'Machado', desc: 'Arco largo, acerta vários', rec: 20, range: 1.5, arc: -.2, mult: 110 },
    espada: { name: 'Espada', desc: 'Rápida, +12% de crítico', rec: 14, range: 1.45, arc: .45, mult: 88, crit: 12 },
    lanca: { name: 'Lança', desc: 'Longa, atravessa em linha', rec: 17, range: 2.3, line: .42, mult: 100 },
    martelo: { name: 'Martelo', desc: 'Lento e forte, empurra e interrompe', rec: 26, range: 1.5, arc: .2, mult: 165, knock: 1 },
    adagas: { name: 'Adagas', desc: 'Muito rápidas, +10% de crítico', rec: 9, range: 1.2, arc: .5, mult: 60, crit: 10 },
    cajado: { name: 'Cajado', desc: 'Lança bolas de energia', rec: 16, shot: 'bola', v: 9.5, mult: 88, life: 26 },
    arco: { name: 'Arco', desc: 'Flechas velozes que atravessam um inimigo', rec: 14, shot: 'flecha', v: 13.5, mult: 78, life: 20, pierce: 1 }
  };
  const MELEE = ['machado', 'espada', 'lanca', 'martelo'];

  /* ---------- itens ---------- */
  const RARITY = ['Comum', 'Mágico', 'Raro', 'Lendário'];
  const SLOTS = { weapon: 'Arma', helm: 'Elmo', armor: 'Armadura', boots: 'Botas', ring: 'Anel', charm: 'Amuleto' };
  const SLOT_IDS = Object.keys(SLOTS), BAG = 12;
  const BASES = {
    weapon: ['de ferro', 'de guerra', 'das runas'], helm: ['Capuz de lã', 'Elmo de ferro', 'Elmo alado'], armor: ['Gibão de couro', 'Cota de malha', 'Couraça rúnica'],
    boots: ['Botas de pele', 'Botas de ferro', 'Grevas rúnicas'], ring: ['Anel de cobre', 'Anel de prata', 'Anel de ouro'], charm: ['Dente de lobo', 'Pingente de osso', 'Olho de âmbar']
  };
  const AFFIX = {
    atk: { text: v => '+' + v + ' de ataque', of: 'da Fúria', roll: (s, f) => 1 + ri(s, 2) + (f >> 2) },
    def: { text: v => '+' + v + ' de defesa', of: 'do Carvalho', roll: (s, f) => 1 + (f >> 3) },
    hp: { text: v => '+' + v + ' de vida máxima', of: 'do Urso', roll: (s, f) => 6 + f * 2 + ri(s, 6) },
    crit: { text: v => '+' + v + '% de crítico', of: 'do Corvo', roll: s => 5 + ri(s, 6) },
    dodge: { text: v => '+' + v + '% de esquiva', of: 'da Raposa', roll: s => 3 + ri(s, 4) },
    leech: { text: v => 'Cada inimigo vencido cura ' + v, of: 'de Hel', roll: s => 1 + ri(s, 2) },
    haste: { text: v => 'Ataca ' + v + '% mais rápido', of: 'da Tempestade', roll: s => 7 + ri(s, 8) },
    spd: { text: v => 'Anda ' + v + '% mais rápido', of: 'do Lobo', roll: s => 4 + ri(s, 5) },
    cdr: { text: v => 'Habilidades recarregam ' + v + '% mais rápido', of: 'das Nornas', roll: s => 6 + ri(s, 7) },
    silver: { text: v => '+' + v + '% de prata', of: 'da Cobiça', roll: s => 20 + ri(s, 31) },
    fogo: { text: v => 'Fogo: golpes queimam por ' + v + ' por segundo', of: 'das Brasas', el: 1, roll: (s, f) => 2 + (f >> 1) },
    gelo: { text: v => 'Gelo: ' + v + '% de chance de deixar lento', of: 'da Geada', el: 1, roll: s => 25 + ri(s, 20) },
    raio: { text: v => 'Raio: ' + v + '% de chance de saltar para outro inimigo', of: 'do Trovão', el: 1, roll: s => 20 + ri(s, 16) }
  };
  const AFFIX_IDS = Object.keys(AFFIX);
  const LEGENDS = {
    weapon: { name: 'Partidor de Raízes', text: '20% dos golpes acertam duas vezes' }, helm: { name: 'Fronte da Profecia', text: 'Habilidades causam 30% a mais' },
    armor: { name: 'Pele do Primeiro Inverno', text: 'Quem fere você sofre 6 de dano' }, boots: { name: 'Passos de Cinza', text: 'A esquiva deixa um rastro de fogo' },
    ring: { name: 'Elo Partido', text: 'Recupera 1 de vida a cada 2 segundos' }, charm: { name: 'Olho Oferecido', text: 'Dano dobrado em inimigo com a vida cheia' }
  };
  /* conjuntos: bônus com 2 e com 3 peças em uso */
  const SETS = {
    matilha: { name: 'Matilha', two: 'Anda 12% mais rápido', three: 'Ataca 25% mais rápido' },
    guarda: { name: 'Guarda de Asgard', two: '+3 de defesa', three: 'Sofre 25% menos dano' },
    cinzas: { name: 'Cinzas de Surt', two: '+4 de ataque', three: 'Inimigos vencidos explodem' }
  };
  const SET_IDS = Object.keys(SETS);
  /* combinações de elementos presentes nas peças em uso */
  const COMBOS = {
    estilhaco: { of: ['fogo', 'gelo'], name: 'Estilhaço', text: 'Inimigo queimando e lento sofre 50% a mais' },
    tempestade: { of: ['fogo', 'raio'], name: 'Tempestade de fogo', text: 'O raio também incendeia e fere em dobro' },
    tundra: { of: ['gelo', 'raio'], name: 'Tundra viva', text: 'O raio congela o alvo por 1 segundo' }
  };

  const RUNES = {
    uruz: { name: 'Uruz', desc: '+15 de vida máxima' }, tiwaz: { name: 'Tiwaz', desc: '+2 de ataque' }, isa: { name: 'Isa', desc: '+1 de defesa' },
    sowilo: { name: 'Sowilo', desc: '+8% de crítico' }, thurisaz: { name: 'Thurisaz', desc: 'Quem fere você sofre 3 de dano' }, ansuz: { name: 'Ansuz', desc: 'Habilidades recarregam 12% mais rápido' },
    kenaz: { name: 'Kenaz', desc: 'Golpes queimam por 2 por segundo' }, hagalaz: { name: 'Hagalaz', desc: '+20% de chance de deixar lento' }, algiz: { name: 'Algiz', desc: '+6% de esquiva' },
    berkano: { name: 'Berkano', desc: 'Cada inimigo vencido cura 1' }, dagaz: { name: 'Dagaz', desc: 'O frio demora 25 segundos a mais' }, fehu: { name: 'Fehu', desc: '+50% de prata' },
    raido: { name: 'Raido', desc: 'Anda 6% mais rápido' }, laguz: { name: 'Laguz', desc: 'Ataca 8% mais rápido' }
  };
  const RUNE_IDS = Object.keys(RUNES);

  /* ---------- talentos: 3 ramos, 1 ponto por nível, cada linha pede 2 pontos no ramo acima ---------- */
  const BRANCHES = ['Guerra', 'Sobrevivência', 'Classe'];
  const TALENTS = [
    { id: 'forca', b: 0, row: 0, max: 5, name: 'Força', desc: '+1 de ataque por ponto' },
    { id: 'olho', b: 0, row: 1, max: 3, name: 'Olho do corvo', desc: '+5% de crítico por ponto' },
    { id: 'ritmo', b: 0, row: 2, max: 3, name: 'Ritmo de batalha', desc: 'Ataca 7% mais rápido por ponto' },
    { id: 'fome', b: 0, row: 3, max: 2, name: 'Fome de guerra', desc: 'Cada inimigo vencido cura 1 por ponto' },
    { id: 'ira', b: 0, row: 4, max: 1, name: 'Última ira', desc: '40% mais dano com menos da metade da vida' },
    { id: 'vigor', b: 1, row: 0, max: 5, name: 'Vigor', desc: '+8 de vida máxima por ponto' },
    { id: 'passo', b: 1, row: 1, max: 3, name: 'Passo leve', desc: 'Anda 5% mais rápido por ponto' },
    { id: 'pele', b: 1, row: 2, max: 3, name: 'Pele de ferro', desc: '+1 de defesa por ponto' },
    { id: 'folego', b: 1, row: 3, max: 2, name: 'Fôlego', desc: 'Esquiva recarrega 20% mais rápido por ponto' },
    { id: 'volta', b: 1, row: 4, max: 1, name: 'Ainda não', desc: 'Uma vez por run, volta à vida com 40%' },
    { id: 'poder', b: 2, row: 0, max: 3, name: '', desc: '' },
    { id: 'segunda', b: 2, row: 1, max: 1, name: '', desc: '' },
    { id: 'mente', b: 2, row: 2, max: 3, name: 'Mente afiada', desc: 'Habilidades recarregam 8% mais rápido por ponto' },
    { id: 'poder2', b: 2, row: 3, max: 3, name: '', desc: '' },
    { id: 'mestre', b: 2, row: 4, max: 1, name: '', desc: '' }
  ];
  const MASTERY = {
    b: ['Sede de sangue', 'Durante a Fúria, cada golpe certeiro cura 1'], s: ['Bastião', 'Muralha dura 5 segundos e cura 20% da vida'], v: ['Trindade', 'Cada ataque lança 3 bolas de energia'],
    c: ['Olho de águia', 'Dispara 2 flechas que atravessam todos'], a: ['Sem rastro', 'Vencer um inimigo recarrega o Bote e a esquiva'], f: ['Martelo do céu', 'Cada quarto golpe solta um trovão ao redor'],
    n: ['Cortejo de Hel', 'Ergue 4 mortos em vez de 2']
  };
  /* nome e descrição do talento já na versão da classe */
  function talentInfo(cls, i) {
    const t = TALENTS[i], c = CLASSES[cls], o = { ...t };
    if (t.id === 'poder') { o.name = c.skill[0] + ' maior'; o.desc = '+20% de dano de ' + c.skill[0] + ' por ponto' + (cls === 's' ? ' devolvido' : cls === 'n' ? ' dos mortos' : ''); }
    if (t.id === 'segunda') { o.name = c.skill[1]; o.desc = 'Nova habilidade. ' + c.desc[1]; o.active = 1; }
    if (t.id === 'poder2') { o.name = c.skill[1] + ' maior'; o.desc = '+25% de dano de ' + c.skill[1] + ' por ponto'; }
    if (t.id === 'mestre') { o.name = MASTERY[cls][0]; o.desc = MASTERY[cls][1]; }
    return o;
  }

  const at = (x, y) => y * W + x, cell = v => Math.floor(v + .5), cellOf = o => at(cell(o.x), cell(o.y));
  const inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;

  /* mulberry32, só com inteiros */
  function rnd(s) {
    s.r = (s.r + 0x6D2B79F5) | 0;
    let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }
  const ri = (s, n) => rnd(s) % n;
  const chance = (s, pct) => ri(s, 100) < pct;
  const pick = (s, a) => a[ri(s, a.length)];

  function newGame(seed, cls) {
    if (!Object.prototype.hasOwnProperty.call(CLASSES, cls)) throw new Error('classe inválida');
    const c = CLASSES[cls];
    const s = {
      seed: seed >>> 0, r: seed | 0, cls, floor: 0, time: 0, turn: 0, ft: 0, over: false, won: false, cause: '',
      map: null, seen: null, vis: null, flow: null, at: -1, mobs: [], items: [], graves: [], shots: [], fields: [], allies: [], nextId: 1, locked: false,
      pending: null, runesDue: 0, silver: 0, kills: 0, points: 0, log: [], msgs: [], ev: [], st: null,
      hero: {
        x: 0, y: 0, r: .27, hp: c.hp, max: c.hp, weapon: c.weapon, gear: {}, bag: [], tal: TALENTS.map(() => 0), pts: 0, runes: {}, lvl: 1, xp: 0, pot: 1,
        cd: [0, 0], cdMax: [1, 1], dash: 0, rush: 0, rx: 0, ry: 0, inv: 0, wall: 0, fury: 0, rec: 0, hitT: 0, ax: 1, ay: 0, combo: 0, revived: 0, face: 0
      }
    };
    for (const k of SLOT_IDS) s.hero.gear[k] = null;
    recalc(s);
    descend(s);
    return s;
  }

  const say = (s, t) => { s.msgs.push(t); if (s.msgs.length > 30) s.msgs.shift(); };
  const need = lvl => 8 + lvl * 6;
  const coldLimit = s => (120 + (REALMS[s.floor - 1].cold || 0) + 25 * (s.hero.runes.dagaz || 0)) * TICK;
  const tal = (s, id) => s.hero.tal[TALENTS.findIndex(t => t.id === id)];
  const mobAt = (s, x, y) => s.mobs.find(m => m.hp > 0 && cell(m.x) === x && cell(m.y) === y);
  const walk = (s, x, y) => inside(x, y) && s.map[at(x, y)] !== WALL;
  const canGo = (s, x, y, d) => walk(s, x + DX[d], y + DY[d]) && (d < 4 || (walk(s, x + DX[d], y) && walk(s, x, y + DY[d])));
  const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  const score = s => s.points * 5 + s.silver + (s.floor - 1) * 250 + (s.won ? 2000 + Math.max(0, 3000 - s.turn * 3) : 0);

  /* soma equipamento, conjuntos, combinações, runas e talentos */
  function recalc(s) {
    const h = s.hero, c = CLASSES[s.cls], q = { atk: c.atk, def: c.def, hp: c.hp + (h.lvl - 1) * 4, crit: 5, dodge: 0, leech: 0, haste: 0, spd: 0, cdr: 0, silver: 0, fogo: 0, gelo: 0, raio: 0, thorn: 0, leg: {}, sets: {}, combos: {} };
    const w = h.gear.weapon;
    h.weapon = w ? w.w : c.weapon;
    for (const k of SLOT_IDS) {
      const g = h.gear[k]; if (!g) continue;
      if (k === 'weapon' || k === 'ring') q.atk += g.pow; else if (k === 'charm') q.hp += g.pow * 4; else q.def += g.pow;
      for (const a in g.aff) q[a] += g.aff[a];
      if (g.rar === 3) q.leg[k] = 1;
      if (g.set) q.sets[g.set] = (q.sets[g.set] || 0) + 1;
    }
    const R = h.runes, T = id => tal(s, id);
    q.atk += 2 * (R.tiwaz || 0) + T('forca'); q.def += (R.isa || 0) + T('pele'); q.hp += 15 * (R.uruz || 0) + 8 * T('vigor');
    q.crit += 8 * (R.sowilo || 0) + 5 * T('olho') + (WEAPONS[h.weapon].crit || 0); q.dodge += 6 * (R.algiz || 0); q.leech += (R.berkano || 0) + T('fome');
    q.haste += 8 * (R.laguz || 0) + 7 * T('ritmo'); q.spd += 6 * (R.raido || 0) + 5 * T('passo'); q.cdr += 12 * (R.ansuz || 0) + 8 * T('mente'); q.silver += 50 * (R.fehu || 0);
    q.fogo += 2 * (R.kenaz || 0); q.gelo += 20 * (R.hagalaz || 0); q.thorn += 3 * (R.thurisaz || 0) + (q.leg.armor ? 6 : 0);
    if (q.sets.matilha >= 2) q.spd += 12; if (q.sets.matilha >= 3) q.haste += 25;
    if (q.sets.guarda >= 2) q.def += 3; if (q.sets.cinzas >= 2) q.atk += 4;
    for (const k in COMBOS) if (COMBOS[k].of.every(e => q[e] > 0)) q.combos[k] = 1;
    q.dodge = Math.min(45, q.dodge); q.cdr = Math.min(60, q.cdr); q.haste = Math.min(120, q.haste); q.spd = Math.min(50, q.spd);
    const up = q.hp - h.max; h.max = q.hp; h.hp = Math.min(h.max, h.hp + Math.max(0, up)); s.st = q;
  }

  /* ---------- geração ---------- */
  function carveRooms(s, m) {
    const rooms = [];
    for (let i = 0; i < 90 && rooms.length < 9; i++) {
      const w = 4 + ri(s, 5), h = 3 + ri(s, 4), x = 1 + ri(s, W - w - 2), y = 1 + ri(s, H - h - 2);
      if (rooms.some(o => x <= o.x + o.w && x + w >= o.x && y <= o.y + o.h && y + h >= o.y)) continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
      for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) m[at(a, b)] = FLOOR;
    }
    const link = (p, q) => {
      let x = p.cx, y = p.cy;
      const horizontal = ri(s, 2);
      const goX = () => { while (x !== q.cx) { m[at(x, y)] = FLOOR; x += x < q.cx ? 1 : -1; } };
      const goY = () => { while (y !== q.cy) { m[at(x, y)] = FLOOR; y += y < q.cy ? 1 : -1; } };
      if (horizontal) { goX(); goY(); } else { goY(); goX(); }
      m[at(x, y)] = FLOOR;
    };
    for (let i = 1; i < rooms.length; i++) link(rooms[i - 1], rooms[i]);
    for (let i = 0; i < 2; i++) link(pick(s, rooms), pick(s, rooms));
    return at(rooms[0].cx, rooms[0].cy);
  }
  function carveCave(s, m) {
    let x = W >> 1, y = H >> 1, n = 0;
    for (let i = 0; i < 20000 && n < 255; i++) {
      if (m[at(x, y)] === WALL) { m[at(x, y)] = FLOOR; n++; }
      const d = ri(s, 4), a = x + DX[d], b = y + DY[d];
      if (inside(a, b)) { x = a; y = b; }
      if (i % 220 === 219) { const o = floors(m); const p = pick(s, o); x = p % W; y = (p / W) | 0; }
    }
    return pick(s, floors(m));
  }
  const floors = m => { const o = []; for (let i = 0; i < N; i++) if (m[i] === FLOOR) o.push(i); return o; };

  function distances(map, from) {
    const d = new Int16Array(N).fill(-1), q = [from];
    d[from] = 0;
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      for (let k2 = 0; k2 < 8; k2++) {
        const o = DX[k2] + DY[k2] * W;
        if (map[c + o] === WALL || d[c + o] >= 0 || (k2 > 3 && (map[c + DX[k2]] === WALL || map[c + DY[k2] * W] === WALL))) continue;
        d[c + o] = d[c] + 1; q.push(c + o);
      }
    }
    return d;
  }

  function spawn(s, kind, p, awake) {
    const k = MOBS[kind], f = s.floor - 1, hp = k.boss ? k.hp : Math.round(k.hp * (100 + 62 * f) / 100);
    const m = { id: s.nextId++, kind, x: p % W, y: (p / W) | 0, r: k.r, hp, max: hp, atk: k.atk + (k.boss ? 0 : f * 3), def: k.def + (k.boss ? 0 : f >> 2), awake: !!awake, rest: 0, cd: 60, burn: 0, bt: 0, slow: 0, stun: 0, charge: null, phase: 0, stuck: 0, kx: 0, ky: 0 };
    s.mobs.push(m);
    return m;
  }

  function forge(s, slot, min, exact) {
    const f = s.floor, n = ri(s, 100), rar = exact != null ? exact : Math.max(min || 0, n < 45 ? 0 : n < 78 ? 1 : n < 95 ? 2 : 3), tier = Math.min(2, ((f - 1) / 3) | 0);
    const g = { slot, rar, pow: 0, aff: {}, w: '', name: '', set: '' };
    if (slot === 'weapon') { const c = CLASSES[s.cls]; g.w = c.any ? pick(s, MELEE) : c.weapon; g.pow = 1 + f; g.name = WEAPONS[g.w].name + ' ' + BASES.weapon[tier]; }
    else { g.name = BASES[slot][tier]; g.pow = slot === 'ring' ? 1 + (f >> 2) : slot === 'charm' ? 1 + (f >> 1) : slot === 'armor' ? 1 + (f >> 2) : (f + 2) >> 2; }
    const pool = AFFIX_IDS.filter(k => !AFFIX[k].el || slot === 'weapon' || slot === 'ring' || slot === 'charm'), of = [];
    for (let i = 0; i < rar + (rar === 3 ? 0 : 0); i++) { const k = pool.splice(ri(s, pool.length), 1)[0]; g.aff[k] = AFFIX[k].roll(s, f); of.push(AFFIX[k].of); }
    if (of.length) g.name += ' ' + of.slice(0, 2).join(' e ');
    if (rar === 2 && chance(s, 45)) { g.set = pick(s, SET_IDS); g.name = BASES[slot][tier]; if (g.w) g.name = WEAPONS[g.w].name; g.name += ' (' + SETS[g.set].name + ')'; }
    if (rar === 3) g.name = LEGENDS[slot].name;
    return g;
  }
  const worth = g => g ? g.pow * 3 + g.rar * 5 + (g.set ? 2 : 0) : -1;
  const scrap = g => 6 + g.pow * 4 + g.rar * 14;

  function drop(s, x, y, boss) {
    if (!boss && !chance(s, 17)) return;
    const n = boss ? 2 : 1;
    for (let i = 0; i < n; i++) {
      let cx = cell(x), cy = cell(y);
      const ok = (a, b) => walk(s, a, b) && s.map[at(a, b)] === FLOOR && !s.items.some(o => o.x === a && o.y === b);
      if (!ok(cx, cy)) { const d = [0, 1, 2, 3, 4, 5, 6, 7].find(k => ok(cx + DX[k], cy + DY[k])); if (d === undefined) return; cx += DX[d]; cy += DY[d]; }
      const g = forge(s, pick(s, SLOT_IDS), boss ? 2 : 0);
      s.items.push({ kind: 'gear', v: 0, x: cx, y: cy, g });
      s.ev.push({ t: 'loot', x: cx, y: cy, rar: g.rar });
    }
  }

  function descend(s) {
    s.floor++; s.ft = 0; s.mobs = []; s.items = []; s.graves = []; s.shots = []; s.fields = [];
    const R = REALMS[s.floor - 1], m = new Uint8Array(N), h = s.hero;
    const start = R.cave ? carveCave(s, m) : carveRooms(s, m);
    s.map = m; s.seen = new Uint8Array(N); s.vis = new Uint8Array(N); s.at = -1;
    h.x = start % W; h.y = (start / W) | 0; h.rush = 0; h.hitT = 0;
    const d = distances(m, start);
    let far = start;
    for (let i = 0; i < N; i++) if (d[i] > d[far]) far = i;
    s.locked = !!R.boss;
    if (s.floor < 9) m[far] = STAIRS;
    const spots = floors(m).filter(i => d[i] > 6 && i !== far);
    const take = () => spots.length ? spots.splice(ri(s, spots.length), 1)[0] : start;
    if (R.boss) { let b = spots[0]; for (const i of spots) if (d[i] > d[b]) b = i; spots.splice(spots.indexOf(b), 1); spawn(s, R.boss, b); }
    const n = 10 + s.floor - (R.fewer || 0) - (R.boss ? 2 : 0);
    for (let i = 0; i < n; i++) spawn(s, pick(s, R.mobs), take());
    const put = (kind, v) => { const p = take(); s.items.push({ kind, v, x: p % W, y: (p / W) | 0 }); return s.items[s.items.length - 1]; };
    for (let i = 0; i < 1 + ri(s, 2) + (R.potions || 0); i++) put('potion', 1);
    for (let i = 0; i < 4; i++) put('silver', 8 + ri(s, 10) + s.floor * 4);
    for (let i = 0; i < 2; i++) put('gear', 0).g = forge(s, i ? pick(s, SLOT_IDS) : 'weapon', 0);
    m[take()] = WELL;
    if (R.lava) for (let i = 0; i < 26; i++) {
      const p = take();
      if (p === start) break;
      m[p] = LAVA; /* a lava nunca fecha o caminho até a saída */
      if (distances(m.map(c => c === LAVA ? WALL : c), start)[far] < 0) m[p] = FLOOR;
    }
    if (s.floor > 1) { heal(s, Math.ceil(h.max / 5)); s.runesDue++; }
    for (const a of s.allies) { a.x = h.x; a.y = h.y; }
    say(s, R.name + '. ' + R.note);
    s.ev.push({ t: 'floor' });
    look(s);
  }

  /* ---------- visão ---------- */
  function los(s, x0, y0, x1, y1) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx - dy;
    while (x0 !== x1 || y0 !== y1) {
      const e2 = 2 * e;
      if (e2 > -dy) { e -= dy; x0 += sx; }
      if (e2 < dx) { e += dx; y0 += sy; }
      if (x0 === x1 && y0 === y1) return true;
      if (s.map[at(x0, y0)] === WALL) return false;
    }
    return true;
  }
  const vision = s => 7 + (REALMS[s.floor - 1].vision || 0);
  function look(s) {
    const r = vision(s), hx = cell(s.hero.x), hy = cell(s.hero.y);
    s.at = at(hx, hy); s.flow = distances(s.map, s.at); s.vis.fill(0);
    for (let y = Math.max(0, hy - r); y <= Math.min(H - 1, hy + r); y++)
      for (let x = Math.max(0, hx - r); x <= Math.min(W - 1, hx + r); x++) {
        const a = x - hx, b = y - hy;
        if (a * a + b * b <= r * r + 1 && los(s, hx, hy, x, y)) { s.vis[at(x, y)] = 1; s.seen[at(x, y)] = 1; }
      }
  }
  const sees = (s, m) => s.vis[at(cell(m.x), cell(m.y))] === 1;
  const threat = s => s.mobs.some(m => m.awake && sees(s, m));

  /* linha de tiro de verdade: percorre o trajeto, não só as casas das pontas */
  function fire(s, a, b) {
    const d = dist(a, b), n = Math.ceil(d / .2), x = (b.x - a.x) / (d || 1) * .12, y = (b.y - a.y) / (d || 1) * .12;
    for (let i = 1; i < n; i++) { const X = a.x + (b.x - a.x) * i / n, Y = a.y + (b.y - a.y) * i / n; if (!walk(s, cell(X - y), cell(Y + x)) || !walk(s, cell(X + y), cell(Y - x))) return false; }
    return true;
  }

  /* ---------- movimento livre com colisão ---------- */
  function hits(s, x, y, r) { return !walk(s, cell(x - r), cell(y - r)) || !walk(s, cell(x + r), cell(y - r)) || !walk(s, cell(x - r), cell(y + r)) || !walk(s, cell(x + r), cell(y + r)); }
  function slide(s, o, vx, vy, help) {
    const r = Math.min(o.r, .3), x = o.x, y = o.y;
    if (vx && !hits(s, o.x + vx, o.y, r)) o.x += vx;
    else if (vx && help && Math.abs(vy) < Math.abs(vx) * .8) nudge(s, o, 1, vx, r); /* encosta na quina: ajeita para entrar no corredor */
    if (vy && !hits(s, o.x, o.y + vy, r)) o.y += vy;
    else if (vy && help && Math.abs(vx) < Math.abs(vy) * .8) nudge(s, o, 0, vy, r);
    return Math.abs(o.x - x) + Math.abs(o.y - y);
  }
  function nudge(s, o, alongX, v, r) {
    const cx = cell(o.x), cy = cell(o.y), g = v > 0 ? 1 : -1, sp = Math.abs(v);
    const open = k => alongX ? walk(s, cx + g, cy + k) && walk(s, cx, cy + k) : walk(s, cx + k, cy + g) && walk(s, cx + k, cy);
    const off = alongX ? o.y - cy : o.x - cx;
    const goal = open(0) ? 0 : off > .12 && open(1) ? 1 : off < -.12 && open(-1) ? -1 : null;
    if (goal === null) return;
    const d = goal - off, m = Math.max(-sp, Math.min(sp, d));
    if (alongX) { if (!hits(s, o.x, o.y + m, r)) o.y += m; } else if (!hits(s, o.x + m, o.y, r)) o.x += m;
  }

  /* ---------- combate ---------- */
  function heal(s, v) {
    const h = s.hero, g = Math.min(v, h.max - h.hp);
    if (g > 0) { h.hp += g; if (g > 1) s.ev.push({ t: 'heal', v: g }); }
  }
  function hurtMob(s, m, dmg, tag) {
    if (m.hp <= 0) return;
    dmg = Math.max(1, Math.round(dmg)); m.hp -= dmg; m.awake = true;
    s.ev.push({ t: 'hit', x: m.x, y: m.y, id: m.id, v: dmg, tag });
    if (m.hp > 0) return;
    const k = MOBS[m.kind], q = s.st, h = s.hero, xp = m.risen ? 1 : k.xp;
    s.kills++; s.points += xp; h.xp += xp;
    s.ev.push({ t: 'die', x: m.x, y: m.y, id: m.id, kind: m.kind });
    if (q.leech) heal(s, q.leech);
    if (!m.risen) drop(s, m.x, m.y, k.boss && s.floor < 9);
    if (s.cls === 'a' && tal(s, 'mestre')) { h.cd[0] = 0; h.dash = 0; }
    if (REALMS[s.floor - 1].undead && !m.risen && walk(s, cell(m.x), cell(m.y)) && chance(s, 30)) s.graves.push({ x: cell(m.x), y: cell(m.y), t: 110 });
    if (q.sets.cinzas >= 3) { s.ev.push({ t: 'boom', x: m.x, y: m.y, r: 1.4, fire: 1 }); for (const o of s.mobs) if (o.hp > 0 && dist(o, m) < 1.4 + o.r) hurtMob(s, o, q.atk * .8, 'burn'); }
    if (k.boss) {
      s.locked = false; say(s, k.name + ' caiu.');
      if (s.floor === 9) { s.won = true; s.over = true; s.cause = 'Fenrir foi vencido'; }
      else say(s, 'A passagem para ' + REALMS[s.floor].name + ' está aberta.');
    }
    while (h.xp >= need(h.lvl)) { h.xp -= need(h.lvl); h.lvl++; h.pts++; recalc(s); s.ev.push({ t: 'level' }); say(s, 'Nível ' + h.lvl + '. Você ganhou 1 ponto de talento.'); }
  }
  /* golpe do herói: pct é a força em % do ataque */
  function strike(s, m, pct, tag, plain) {
    if (m.hp <= 0) return;
    const q = s.st, h = s.hero, full = m.hp === m.max;
    let d = (q.atk + ri(s, 3) - 1) * pct / 100;
    const crit = chance(s, q.crit);
    if (crit) d *= 2;
    if (q.leg.charm && full) d *= 2;
    if (q.leg.helm && tag === 'skill') d *= 1.3;
    if (tal(s, 'ira') && h.hp * 2 < h.max) d *= 1.4;
    if (q.combos.estilhaco && m.burn && m.slow) d *= 1.5;
    if (q.fogo) { m.burn = Math.max(m.burn, q.fogo); m.bt = 90; }
    if (q.gelo && chance(s, Math.min(80, q.gelo))) m.slow = 75;
    if (s.cls === 'b' && h.fury && tal(s, 'mestre')) heal(s, 1);
    hurtMob(s, m, d - m.def, crit ? 'crit' : tag);
    if (plain) return;
    if (q.raio && chance(s, Math.min(70, q.raio))) {
      const o = s.mobs.filter(e => e !== m && e.hp > 0 && sees(s, e) && dist(e, m) < 3.5).sort((a, b) => dist(a, m) - dist(b, m) || a.id - b.id)[0];
      if (o) {
        s.ev.push({ t: 'arc', x: m.x, y: m.y, x2: o.x, y2: o.y });
        if (q.combos.tempestade) { o.burn = Math.max(o.burn, q.fogo); o.bt = 90; }
        if (q.combos.tundra) o.stun = Math.max(o.stun, 30);
        strike(s, o, q.combos.tempestade ? 100 : 50, 'bolt', true);
      }
    }
    if (q.leg.weapon && chance(s, 20)) strike(s, m, pct * .7, tag, true);
  }
  function hurtHero(s, raw, m, name, pure) {
    const h = s.hero, q = s.st;
    if (s.over) return;
    if (!pure) {
      if (h.wall > 0) { s.ev.push({ t: 'block' }); if (m && m.hp > 0) strike(s, m, 120 + 24 * tal(s, 'poder'), 'thorn', true); return; }
      if (h.inv > 0) return;
      if (chance(s, q.dodge)) { s.ev.push({ t: 'dodge' }); h.inv = 6; return; }
    }
    let d = pure ? raw : Math.max(1, raw + ri(s, 3) - 1 - q.def);
    if (!pure && q.sets.guarda >= 3) d = Math.max(1, Math.round(d * .75));
    h.hp -= d; if (!pure) h.inv = 8;
    s.ev.push({ t: 'hurt', v: d });
    if (m && m.hp > 0 && q.thorn) hurtMob(s, m, q.thorn, 'thorn');
    if (h.hp <= 0 && !s.over) {
      if (tal(s, 'volta') && !h.revived) { h.revived = 1; h.hp = Math.ceil(h.max * .4); h.inv = 60; s.ev.push({ t: 'revive' }); say(s, 'Ainda não. Você volta a ficar de pé.'); return; }
      h.hp = 0; s.over = true; s.cause = name;
    }
  }

  const near = (s, range) => s.mobs.filter(m => m.hp > 0 && sees(s, m) && dist(m, s.hero) - m.r <= range).sort((a, b) => dist(a, s.hero) - dist(b, s.hero) || a.id - b.id);
  function aimAt(s, o) { const h = s.hero, d = dist(h, o) || 1; h.ax = (o.x - h.x) / d; h.ay = (o.y - h.y) / d; }
  function shoot(s, kind, ax, ay, v, pct, life, pierce, tag, turn) {
    const h = s.hero;
    /* turn gira a mira em passos de 22,5 graus divididos por 2 */
    s.shots.push({ id: s.nextId++, kind, x: h.x + ax * .35, y: h.y + ay * .35, vx: ax * v / TICK, vy: ay * v / TICK, r: .2, pct, life, pierce: pierce || 0, tag, mine: 1, hit: [] });
  }
  const rot = (x, y, c, n) => [x * c - y * n, x * n + y * c];

  function swing(s) { /* começa um ataque comum, mirando sozinho no mais próximo */
    const h = s.hero, w = WEAPONS[h.weapon], t = near(s, w.shot ? 7 : w.range + .9).find(m => !w.shot || fire(s, h, m));
    if (t) aimAt(s, t); else { h.ax = DIRX(h.face); h.ay = DIRY(h.face); }
    h.rec = Math.max(5, Math.round(w.rec * 100 / (100 + s.st.haste + (h.fury ? 40 : 0)))); h.hitT = Math.min(5, h.rec - 1);
    s.ev.push({ t: 'swing', x: h.x, y: h.y, ax: h.ax, ay: h.ay, w: h.weapon });
  }
  function land(s) { /* o golpe acontece alguns passos depois do início */
    const h = s.hero, w = WEAPONS[h.weapon], M = tal(s, 'mestre');
    if (w.shot) {
      if (s.cls === 'v' && M) { for (const n of [0, .22, -.22]) { const [a, b] = rot(h.ax, h.ay, n ? .9755 : 1, n); shoot(s, 'bola', a, b, w.v, n ? 60 : w.mult, w.life, 0, 'ball'); } }
      else if (s.cls === 'c' && M) { for (const n of [.06, -.06]) { const [a, b] = rot(h.ax, h.ay, .9982, n); shoot(s, 'flecha', a, b, w.v, 70, w.life, 9, 'ball'); } }
      else shoot(s, w.shot, h.ax, h.ay, w.v, w.mult, w.life, w.pierce, 'ball');
      return;
    }
    for (const m of s.mobs) {
      if (m.hp <= 0) continue;
      const dx = m.x - h.x, dy = m.y - h.y, d = Math.sqrt(dx * dx + dy * dy) || .01, along = dx * h.ax + dy * h.ay, side = Math.abs(dx * h.ay - dy * h.ax);
      if (d - m.r > w.range || !(w.line ? along > 0 && side < w.line + m.r * .6 : along / d >= w.arc || d < .55) || !los(s, cell(h.x), cell(h.y), cell(m.x), cell(m.y))) continue;
      strike(s, m, w.mult, 'hit');
      if (w.knock && !MOBS[m.kind].boss) { m.kx = dx / d * .16; m.ky = dy / d * .16; if (chance(s, 50)) { m.charge = null; m.stun = Math.max(m.stun, 12); } }
    }
    if (s.cls === 'f' && M && ++h.combo % 4 === 0) quake(s, 1.7, 80, 15);
  }
  function quake(s, r, pct, stun) {
    const h = s.hero; s.ev.push({ t: 'boom', x: h.x, y: h.y, r });
    for (const m of s.mobs) if (m.hp > 0 && dist(m, h) - m.r < r) { strike(s, m, pct, 'skill'); m.stun = Math.max(m.stun, MOBS[m.kind].boss ? stun >> 1 : stun); m.charge = MOBS[m.kind].boss ? m.charge : null; }
  }

  function useSkill(s, n) {
    const h = s.hero, c = s.cls, M = tal(s, 'mestre');
    if (h.cd[n] > 0 || h.rush > 0 || (n && !tal(s, 'segunda'))) return false;
    const up = n ? 100 + 25 * tal(s, 'poder2') : 100 + 20 * tal(s, 'poder'), t = near(s, 7);
    if (n === 0) {
      if (c === 'b') { h.fury = 90; quake(s, 1.7, 1.8 * up, 0); s.ev.push({ t: 'fury' }); }
      else if (c === 's') { h.wall = M ? 150 : 90; if (M) heal(s, Math.ceil(h.max / 5)); s.ev.push({ t: 'wall' }); }
      else if (c === 'v') { if (!t.length) return false; for (const m of t.slice(0, 4)) { s.ev.push({ t: 'bolt', x: m.x, y: m.y }); strike(s, m, 1.7 * up, 'skill'); } }
      else if (c === 'c') { if (t[0]) aimAt(s, t[0]); else { h.ax = DIRX(h.face); h.ay = DIRY(h.face); } for (const [q, k] of [[1, 0], [.9848, .1736], [.9848, -.1736], [.9397, .342], [.9397, -.342], [.866, .5], [.866, -.5]]) { const [a, b] = rot(h.ax, h.ay, q, k); shoot(s, 'flecha', a, b, 13, 1.1 * up, 20, 1, 'skill'); } }
      else if (c === 'a') {
        const m = near(s, 5.5)[0]; if (!m) return false;
        const d = dist(m, h) || 1, bx = m.x + (m.x - h.x) / d * .75, by = m.y + (m.y - h.y) / d * .75, ox = h.x, oy = h.y;
        if (!hits(s, bx, by, .27)) { h.x = bx; h.y = by; } else if (!hits(s, m.x, m.y, .27)) { h.x = m.x; h.y = m.y; }
        s.ev.push({ t: 'blink', x: ox, y: oy }); aimAt(s, m); h.inv = Math.max(h.inv, 12); strike(s, m, 3 * up, 'skill');
      } else if (c === 'f') quake(s, 2.3, 1.6 * up, 45);
      else { for (let i = 0; i < (M ? 4 : 2); i++) s.allies.push({ id: s.nextId++, x: h.x + (i % 2 ? .4 : -.4) * (hits(s, h.x + (i % 2 ? .4 : -.4), h.y, .2) ? 0 : 1), y: h.y, r: .28, t: 450, rest: 10 + i * 5, pct: .55 * up }); s.ev.push({ t: 'raise', x: h.x, y: h.y }); }
    } else {
      if (c === 'b') { const m = near(s, 6)[0]; if (!m) return false; const ox = h.x, oy = h.y; if (!hits(s, m.x, m.y, .27)) { h.x = m.x; h.y = m.y; } s.ev.push({ t: 'blink', x: ox, y: oy, jump: 1 }); h.inv = Math.max(h.inv, 14); quake(s, 1.7, 1.7 * up, 20); }
      else if (c === 's') { if (t[0] && dist(t[0], h) < 5) aimAt(s, t[0]); else { h.ax = DIRX(h.face); h.ay = DIRY(h.face); } h.rush = 11; h.rx = h.ax * .4; h.ry = h.ay * .4; h.bash = up; h.bashed = []; h.inv = Math.max(h.inv, 13); s.ev.push({ t: 'dash', x: h.x, y: h.y }); }
      else if (c === 'v') { s.ev.push({ t: 'nova', x: h.x, y: h.y, r: 2.7 }); for (const m of s.mobs) if (m.hp > 0 && dist(m, h) - m.r < 2.7) { m.slow = 120; m.stun = Math.max(m.stun, MOBS[m.kind].boss ? 15 : 50); strike(s, m, 1.1 * up, 'skill'); } }
      else if (c === 'c') { if (!t[0]) return false; s.fields.push({ kind: 'flechas', x: t[0].x, y: t[0].y, r: 1.7, t: 60, every: 10, pct: .55 * up }); }
      else if (c === 'a') for (let i = 0; i < 12; i++) { const k = i * 16 / 12, a = Math.floor(k), f = k - a, x = DIRX(a) * (1 - f) + DIRX((a + 1) % 16) * f, y = DIRY(a) * (1 - f) + DIRY((a + 1) % 16) * f; shoot(s, 'faca', x, y, 10, 1.2 * up, 14, 1, 'skill'); }
      else if (c === 'f') s.fields.push({ kind: 'brasas', x: h.x, y: h.y, r: 1.6, t: 150, every: 12, pct: .45 * up, follow: 1 });
      else { if (!t.length) return false; s.ev.push({ t: 'nova', x: h.x, y: h.y, r: 6, dark: 1 }); for (const m of t) { m.burn = Math.max(m.burn, Math.round(s.st.atk * .5 * up / 100)); m.bt = 150; m.slow = 150; hurtMob(s, m, s.st.atk * .5, 'bolt'); } }
    }
    s.ev.push({ t: 'skill', c, n, x: h.x, y: h.y, ax: h.ax, ay: h.ay, list: t }); /* só para o desenho */
    h.cdMax[n] = Math.round(CLASSES[c].cd[n] * TICK * 100 / (100 + s.st.cdr * 1.4)); h.cd[n] = h.cdMax[n];
    return true;
  }

  /* ---------- objetos do chão ---------- */
  function touch(s) {
    const h = s.hero, calm = !threat(s);
    for (let i = s.items.length - 1; i >= 0; i--) {
      const o = s.items[i], d = dist(o, h);
      if (o.skip && d > 1) o.skip = 0;
      if (d > .62 || o.skip) continue;
      if (o.kind === 'potion') { if (h.pot >= 4) continue; h.pot++; say(s, 'Poção guardada.'); }
      else if (o.kind === 'silver') { const v = Math.floor(o.v * (100 + s.st.silver) / 100); s.silver += v; say(s, '+' + v + ' de prata.'); }
      else {
        const g = o.g;
        if (!h.gear[g.slot]) { h.gear[g.slot] = g; recalc(s); say(s, g.name + ' em uso.'); }
        else if (h.bag.length < BAG) { h.bag.push(g); say(s, g.name + ' na mochila.'); }
        else { o.skip = 1; say(s, 'Mochila cheia.'); s.ev.push({ t: 'full' }); continue; }
      }
      s.items.splice(i, 1); s.ev.push({ t: 'item', kind: o.kind });
    }
    const c = s.map[cellOf(h)], d = Math.max(Math.abs(h.x - cell(h.x)), Math.abs(h.y - cell(h.y)));
    if (c === LAVA && h.rush <= 0 && s.time % 15 === 0) hurtHero(s, 3, null, 'Lava de Muspelheim', true);
    if (c !== WELL) h.well = 0;
    if (c === WELL && !h.well && calm && !s.over) { h.well = 1; s.pending = { type: 'well' }; }
    if (c !== STAIRS) h.gate = 0;
    if (c === STAIRS && d < .42) { if (!s.locked) return true; if (!h.gate) { h.gate = 1; say(s, 'A passagem está selada. Vença o guardião.'); } }
    return false;
  }
  const wellCost = s => 40 + s.floor * 10;
  function offer(s) {
    const cap = { algiz: 4, ansuz: 3, hagalaz: 3, isa: 4 }, pool = RUNE_IDS.filter(r => (s.hero.runes[r] || 0) < (cap[r] || 9)), opts = [];
    while (opts.length < 3) opts.push(pool.splice(ri(s, pool.length), 1)[0]);
    s.runesDue--; s.pending = { type: 'rune', opts };
  }
  function choose(s, i) {
    const p = s.pending, h = s.hero;
    if (p.type === 'rune') { const id = p.opts[i]; h.runes[id] = (h.runes[id] || 0) + 1; recalc(s); say(s, 'Runa ' + RUNES[id].name + ' gravada.'); s.pending = null; return true; }
    if (i === 0) { const c = Math.ceil(h.max * 3 / 10); if (h.hp <= c) return false; h.hp -= c; s.map[cellOf(h)] = DRYWELL; s.runesDue++; }
    else if (i === 1) { if (s.silver < wellCost(s)) return false; s.silver -= wellCost(s); heal(s, h.max); s.map[cellOf(h)] = DRYWELL; say(s, 'O poço curou suas feridas.'); }
    s.pending = null;
    return true;
  }

  /* ---------- mochila, forja e talentos: não gastam tempo ---------- */
  const branchPts = (s, b) => TALENTS.reduce((n, t, i) => n + (t.b === b ? s.hero.tal[i] : 0), 0);
  function canLearn(s, i) { const t = TALENTS[i]; return !!t && s.hero.pts > 0 && s.hero.tal[i] < t.max && branchPts(s, t.b) >= t.row * 2; }
  const fuseList = (s, rar) => s.hero.bag.map((g, i) => [g, i]).filter(([g]) => g.rar === rar).slice(0, 3);
  function manage(s, a, p) {
    const h = s.hero, g = h.bag[p];
    if (a === A.EQUIP) { if (!g) return false; const old = h.gear[g.slot]; h.gear[g.slot] = g; if (old) h.bag[p] = old; else h.bag.splice(p, 1); recalc(s); return true; }
    if (a === A.SCRAP) { if (!g) return false; h.bag.splice(p, 1); s.silver += scrap(g); return true; }
    if (a === A.FUSE) {
      const l = p < 3 ? fuseList(s, p) : []; if (l.length < 3) return false;
      const slot = l[ri(s, 3)][0].slot; for (const [, i] of l.reverse()) h.bag.splice(i, 1);
      const n = forge(s, slot, 0, p + 1); h.bag.push(n); say(s, 'A forja criou: ' + n.name + '.'); return true;
    }
    if (a === A.TALENT) { if (!canLearn(s, p)) return false; h.tal[p]++; h.pts--; recalc(s); return true; }
    return false;
  }

  /* ---------- inimigos ---------- */
  const inZone = (z, o, r) => {
    const dx = o.x - z.x, dy = o.y - z.y;
    if (!z.len) return dx * dx + dy * dy <= (z.r + r) * (z.r + r);
    const along = dx * z.dx + dy * z.dy; return along > -r && along < z.len + r && Math.abs(dx * z.dy - dy * z.dx) < z.r + r;
  };
  function prep(s, m, z, t, dmg, extra) { m.charge = Object.assign({ z, t, T: t, dmg }, extra); if (z) s.ev.push({ t: 'warn', id: m.id }); }
  function spit(s, m, kind, ax, ay, v, dmg, life) { s.shots.push({ id: s.nextId++, kind, x: m.x + ax * .3, y: m.y + ay * .3, vx: ax * v / TICK, vy: ay * v / TICK, r: .16, dmg, life, name: MOBS[m.kind].name, mine: 0 }); }
  function summon(s, m, kind, n) {
    const o = []; for (let y = cell(m.y) - 2; y <= cell(m.y) + 2; y++) for (let x = cell(m.x) - 2; x <= cell(m.x) + 2; x++) if (walk(s, x, y) && !mobAt(s, x, y)) o.push(at(x, y));
    for (let i = 0; i < n && o.length; i++) spawn(s, kind, o.splice(ri(s, o.length), 1)[0], true).risen = 1;
    s.ev.push({ t: 'howl', x: m.x, y: m.y });
  }
  function resolve(s, m) {
    const c = m.charge, h = s.hero, k = MOBS[m.kind]; m.charge = null; m.rest = k.rest;
    const dx = h.x - m.x, dy = h.y - m.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (c.kind === 'bite') { s.ev.push({ t: 'lunge', id: m.id, dx: dx / d, dy: dy / d }); if (d <= m.r + h.r + .55) hurtHero(s, m.atk, m, k.name); return; }
    if (c.kind === 'arrow') { if (fire(s, m, h)) spit(s, m, 'seta', dx / d, dy / d, 6.5, m.atk, 40); return; }
    if (c.kind === 'fan') { for (const [q, n] of [[1, 0], [.9, .436], [.9, -.436]]) { const [a, b] = rot(dx / d, dy / d, q, n); spit(s, m, 'veneno', a, b, 5, m.atk, 50); } return; }
    if (c.leap) { m.x = c.z.x; m.y = c.z.y; }
    s.ev.push({ t: 'slam', z: c.z, fire: !!c.fire });
    if (inZone(c.z, h, h.r * .7)) hurtHero(s, c.dmg, m, k.name);
    if (c.die) { m.hp = 0; s.ev.push({ t: 'die', x: m.x, y: m.y, id: m.id, kind: m.kind }); }
  }
  function chase(s, m, sp, away) {
    const h = s.hero, ghost = MOBS[m.kind].ai === 'ghost', cx = cell(m.x), cy = cell(m.y);
    let gx = h.x, gy = h.y;
    if (!ghost && !away && (m.stuck > 0 || !los(s, cx, cy, cell(h.x), cell(h.y)))) { /* sem linha reta: segue o caminho mais curto */
      let v = s.flow[at(cx, cy)]; if (m.stuck > 0) m.stuck--;
      for (let d = 0; d < 8; d++) if (canGo(s, cx, cy, d)) { const n = s.flow[at(cx + DX[d], cy + DY[d])]; if (n >= 0 && n < v) { v = n; gx = cx + DX[d]; gy = cy + DY[d]; } }
    }
    let dx = gx - m.x, dy = gy - m.y; const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (away) { dx = -dx; dy = -dy; }
    dx = dx / d * sp; dy = dy / d * sp;
    if (ghost) { m.x = Math.max(1, Math.min(W - 2, m.x + dx)); m.y = Math.max(1, Math.min(H - 2, m.y + dy)); return; }
    if (slide(s, m, dx, dy, true) < sp * .35 && !away) m.stuck = 14;
  }
  function act(s, m) {
    const h = s.hero, k = MOBS[m.kind], ai = k.ai, dx = h.x - m.x, dy = h.y - m.y, d = Math.sqrt(dx * dx + dy * dy) || .01, ux = dx / d, uy = dy / d;
    const touchR = m.r + h.r + .22, sp = k.spd / TICK * (m.slow ? .5 : 1), clear = fire(s, m, h);
    if (m.cd > 0) m.cd--;
    if (m.rest > 0) m.rest--;
    const bite = () => { if (d <= touchR && m.rest <= 0) { prep(s, m, null, k.wind, m.atk, { kind: 'bite' }); return true; } return false; };
    const go = () => { if (d > touchR * .85) chase(s, m, sp); };
    if (ai === 'melee' || ai === 'ghost') return bite() || go();
    if (ai === 'swoop') { if (bite()) return; if (m.rest > 12) return chase(s, m, sp, true); return go(); }
    if (ai === 'archer') {
      if (clear && d < 6.5 && m.rest <= 0) return prep(s, m, null, k.wind, m.atk, { kind: 'arrow' });
      if (clear && d < 2.6) return chase(s, m, sp, true);
      if (!clear || d > 5) go(); return;
    }
    if (ai === 'smash' || ai === 'sweep') {
      const big = ai === 'sweep';
      if (d <= (big ? 1.5 : 1.35) && m.rest <= 0) return prep(s, m, { x: m.x + ux * (big ? .8 : .95), y: m.y + uy * (big ? .8 : .95), r: big ? 1.25 : .9 }, k.wind, m.atk);
      return go();
    }
    if (ai === 'burst') { if (d < 1.1) return prep(s, m, { x: m.x, y: m.y, r: 1.6 }, k.wind, m.atk, { die: 1, fire: 1 }); return go(); }
    if (ai === 'fafnir') {
      if (m.cd <= 0 && clear && d < 6.5) { m.cd = 105; return prep(s, m, { x: m.x, y: m.y, dx: ux, dy: uy, len: 7, r: .55 }, 27, m.atk + 5, { fire: 1 }); }
      return bite() || go();
    }
    if (ai === 'nidhogg') {
      if (m.phase < 3 && m.hp * 4 < m.max * (4 - m.phase)) { m.phase++; say(s, 'Nidhogg chama os mortos.'); return summon(s, m, 'draugr', 3); }
      if (m.cd <= 0 && d < 2.4) { m.cd = 95; return prep(s, m, { x: m.x, y: m.y, r: 2.1 }, 27, m.atk + 5); }
      if (m.cd <= 0 && clear && d < 8) { m.cd = 70; return prep(s, m, null, 16, m.atk, { kind: 'fan' }); }
      return bite() || go();
    }
    if (m.phase < 2 && m.hp * 3 < m.max * (3 - m.phase)) { m.phase++; say(s, 'Fenrir uiva e a matilha responde.'); return summon(s, m, 'lobo', 3); }
    if (m.cd <= 0 && clear && d > 1.6 && d < 7) { m.cd = m.phase === 2 ? 80 : 115; return prep(s, m, { x: h.x, y: h.y, r: 1.45 }, m.phase === 2 ? 23 : 28, m.atk + 6, { leap: 1 }); }
    return bite() || go();
  }

  function world(s) {
    const h = s.hero;
    for (const m of s.mobs.slice()) {
      if (s.over) return;
      if (m.hp <= 0) continue;
      if (m.bt > 0) { m.bt--; if (m.bt % 30 === 0) hurtMob(s, m, m.burn, 'burn'); if (!m.bt) m.burn = 0; if (m.hp <= 0) continue; }
      if (m.slow > 0) m.slow--;
      if (m.kx || m.ky) { slide(s, m, m.kx, m.ky); m.kx *= .8; m.ky *= .8; if (Math.abs(m.kx) + Math.abs(m.ky) < .02) m.kx = m.ky = 0; }
      if (m.stun > 0) { m.stun--; continue; }
      if (m.charge) { if (--m.charge.t <= 0) resolve(s, m); continue; }
      if (!m.awake) { if (sees(s, m) && dist(m, h) <= 6.3) { m.awake = true; m.rest = 12; s.ev.push({ t: 'wake', id: m.id }); } continue; }
      act(s, m);
    }
    /* ninguém ocupa o mesmo lugar */
    const L = s.mobs;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (a.hp <= 0 || !a.awake) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j], R = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y; if (b.hp <= 0 || Math.abs(dx) > R || Math.abs(dy) > R) continue;
        const d = Math.sqrt(dx * dx + dy * dy) || .01; if (d >= R) continue;
        const p = (R - d) * .25, x = dx / d * p, y = dy / d * p; slide(s, a, -x, -y); slide(s, b, x, y);
      }
      const dx = a.x - h.x, dy = a.y - h.y, d = Math.sqrt(dx * dx + dy * dy) || .01, R = a.r + h.r;
      if (d < R && h.rush <= 0) { const p = (R - d) * .5, boss = MOBS[a.kind].boss; slide(s, a, dx / d * p * (boss ? .2 : 1), dy / d * p * (boss ? .2 : 1)); slide(s, h, -dx / d * p * (boss ? 1 : .5), -dy / d * p * (boss ? 1 : .5)); }
    }
    for (const a of s.allies) {
      a.t--; if (a.rest > 0) a.rest--;
      const t = s.mobs.filter(m => m.hp > 0 && m.awake && dist(m, h) < 8).sort((x, y) => dist(x, a) - dist(y, a) || x.id - y.id)[0], o = t || h, d = dist(o, a);
      if (t && d < t.r + .75) { if (a.rest <= 0) { a.rest = 24; s.ev.push({ t: 'lunge', id: a.id, dx: (t.x - a.x) / (d || 1), dy: (t.y - a.y) / (d || 1) }); strike(s, t, a.pct, 'ally', true); } }
      else if (d > 1) { if (!los(s, cell(a.x), cell(a.y), cell(o.x), cell(o.y)) && dist(a, h) > 5) { a.x = h.x; a.y = h.y; } else slide(s, a, (o.x - a.x) / d * .12, (o.y - a.y) / d * .12, true); }
    }
    s.allies = s.allies.filter(a => a.t > 0);
    for (const b of s.shots) {
      b.life--; b.x += b.vx; b.y += b.vy;
      if (!walk(s, cell(b.x), cell(b.y))) { b.life = 0; s.ev.push({ t: 'puff', x: b.x, y: b.y, kind: b.kind }); continue; }
      if (b.mine) { for (const m of s.mobs) if (m.hp > 0 && !b.hit.includes(m.id) && dist(m, b) < m.r + b.r + .12) { b.hit.push(m.id); s.ev.push({ t: 'puff', x: b.x, y: b.y, kind: b.kind }); strike(s, m, b.pct, b.tag); if (b.pierce-- <= 0) { b.life = 0; break; } } }
      else if (dist(h, b) < h.r + b.r) { b.life = 0; s.ev.push({ t: 'puff', x: b.x, y: b.y, kind: b.kind }); hurtHero(s, b.dmg, null, b.name); }
      if (s.over) return;
    }
    s.shots = s.shots.filter(b => b.life > 0);
    for (const f of s.fields) { f.t--; if (f.follow) { f.x = h.x; f.y = h.y; } if (f.t % f.every === 0) for (const m of s.mobs) if (m.hp > 0 && dist(m, f) - m.r < f.r) strike(s, m, f.pct, f.kind === 'flechas' ? 'ball' : 'burn', true); }
    s.fields = s.fields.filter(f => f.t > 0);
    s.mobs = s.mobs.filter(m => m.hp > 0);
    if (s.over) return;
    for (const g of s.graves) if (--g.t === 0) { spawn(s, 'draugr', at(g.x, g.y), true).risen = 1; say(s, 'Um morto se levanta.'); }
    s.graves = s.graves.filter(g => g.t > 0);
    const late = s.ft - coldLimit(s);
    if (late === -450) say(s, 'O vento aumenta. O frio está chegando.');
    if (late >= 0 && late % 60 === 0) hurtHero(s, 2 + (s.floor >> 1) + ((late / 600) | 0), null, 'Frio do Fimbulvetr', true);
  }

  function tick(s, dir, atk) {
    const h = s.hero, q = s.st;
    s.time++; s.ft++; s.turn = (s.time / TICK) | 0;
    for (const k of ['dash', 'inv', 'wall', 'fury', 'rec']) if (h[k] > 0) h[k]--;
    for (let i = 0; i < 2; i++) if (h.cd[i] > 0) h.cd[i]--;
    if (dir) h.face = dir - 1;
    if (h.hitT > 0 && --h.hitT === 0) land(s);
    if (atk && h.rec <= 0 && h.rush <= 0) swing(s);
    if (h.rush > 0) {
      h.rush--; slide(s, h, h.rx, h.ry, true);
      if (h.bash) for (const m of s.mobs) if (m.hp > 0 && !h.bashed.includes(m.id) && dist(m, h) < m.r + .75) { h.bashed.push(m.id); strike(s, m, 1.5 * h.bash, 'skill'); m.stun = Math.max(m.stun, MOBS[m.kind].boss ? 12 : 40); m.kx = h.rx * .5; m.ky = h.ry * .5; }
      if (!h.rush) h.bash = 0;
    } else if (dir) {
      const v = CLASSES[s.cls].spd * (100 + q.spd) / 100 / TICK * (h.hitT > 0 ? .4 : h.rec > 0 ? .72 : 1);
      slide(s, h, DIRX(dir - 1) * v, DIRY(dir - 1) * v, true);
    }
    if (cellOf(h) !== s.at) look(s);
    if (!s.over) world(s);
    if (s.over) return;
    if (s.ft < coldLimit(s) && s.time % 180 === 0) heal(s, 1);
    if (q.leg.ring && s.time % 60 === 0) heal(s, 1);
    if (touch(s)) return descend(s);
    if (!s.pending && s.runesDue > 0 && !s.over && !threat(s)) offer(s);
  }

  /* Executa um comando. Devolve false se ele não for possível agora (nada muda). */
  function step(s, a, p) {
    if (s.over || !Number.isInteger(a) || a < 0) return false;
    s.ev = [];
    if (a < 34) {
      if (s.pending || s.time >= MAX_TICKS) return false;
      tick(s, a % 17, a >= 17);
      const l = s.log[s.log.length - 1];
      if (l && l[0] === a) l[1]++; else s.log.push([a, 1]);
      return true;
    }
    const h = s.hero; let ok = false;
    if (a >= A.PICK && a < A.PICK + 3) ok = !!s.pending && choose(s, a - A.PICK);
    else if (a >= A.EQUIP && a <= A.TALENT) ok = manage(s, a, p);
    else if (s.pending) return false;
    else if (a === A.SKILL || a === A.SKILL2) ok = useSkill(s, a - A.SKILL);
    else if (a === A.DASH) {
      if (h.dash > 0 || h.rush > 0) return false;
      const d = h.face; h.rush = 7; h.bash = 0; h.rx = DIRX(d) * .34; h.ry = DIRY(d) * .34; h.inv = Math.max(h.inv, 10); h.dash = Math.round(66 * (100 - 20 * tal(s, 'folego')) / 100); ok = true;
      s.ev.push({ t: 'dash', x: h.x, y: h.y });
      if (s.st.leg.boots) s.fields.push({ kind: 'brasas', x: h.x + h.rx * 3, y: h.y + h.ry * 3, r: 1.1, t: 60, every: 15, pct: 45 });
    } else if (a === A.POTION && h.pot && h.hp < h.max) { h.pot--; heal(s, Math.ceil(h.max * .45)); ok = true; }
    if (ok) { s.log.push(a >= A.EQUIP ? [a, p] : [a, 0]); s.mobs = s.mobs.filter(m => m.hp > 0); }
    return ok;
  }

  /* ---------- registro da run: comando e, se houver, duração ou número ---------- */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function encode(log) {
    let o = '';
    for (const [a, n] of log) {
      o += B64[a];
      if (a < 34) { let v = n; while (v > 31) { o += B64[32 + (v & 31)]; v >>= 5; } o += B64[v]; } else if (a >= A.EQUIP) o += B64[n];
    }
    return o;
  }
  function decode(str) {
    const o = [], v = [...str].map(c => { const n = B64.indexOf(c); if (n < 0) throw new Error('registro inválido'); return n; });
    for (let i = 0; i < v.length;) {
      const a = v[i++];
      if (a < 34) { let n = 0, k = 0, c; do { c = v[i++]; if (c === undefined || k > 20) throw new Error('registro inválido'); n += (c & 31) << k; k += 5; } while (c > 31); o.push([a, n]); }
      else if (a >= A.EQUIP) { if (v[i] === undefined) throw new Error('registro inválido'); o.push([a, v[i++]]); } else o.push([a, 0]);
    }
    return o;
  }
  /* refaz a run até o ponto gravado */
  function restore(seed, cls, str) {
    const s = newGame(seed, cls);
    for (const [a, n] of decode(str)) for (let i = 0; i < (a < 34 ? n : 1); i++) if (!step(s, a, n)) throw new Error('comando impossível na run');
    return s;
  }
  function replay(seed, cls, str) { const s = restore(seed, cls, str); if (!s.over) throw new Error('a run não terminou'); return s; }

  root.Engine = {
    VERSION, TICK, W, H, WALL, FLOOR, STAIRS, LAVA, WELL, DRYWELL, DX, DY, DIRX, DIRY, A, REALMS, MOBS, CLASSES, WEAPONS, RUNES, RARITY, SLOTS, SLOT_IDS, BAG, AFFIX, LEGENDS, SETS, COMBOS, BRANCHES, TALENTS,
    newGame, step, score, need, coldLimit, wellCost, encode, decode, restore, replay, at, cell, walk, mobAt, distances, canGo, dist, near, threat, sees, vision, inZone, fire, talentInfo, canLearn, branchPts, fuseList, scrap, worth, tal, los
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
