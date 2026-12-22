/* Sprites originais em texto. Linhas de 8 colunas são espelhadas para 16. */
(function (root) {
  'use strict';
  const COLORS = {
    k: '#1c1312', r: '#b23a2a', R: '#7c2119', w: '#f3e9d4', s: '#dca77e', g: '#a3adb0', G: '#6b7579', y: '#dba53f',
    b: '#4c84a1', B: '#2c5168', n: '#7b5033', N: '#4d3021', d: '#4a4648', D: '#302c2f', i: '#c5e7ee', I: '#86bccb',
    v: '#6d8a50', V: '#435a36', o: '#f0812f', p: '#cfc6b1', P: '#9b917d', u: '#6a4a6e', U: '#44304b'
  };
  const S = {
    b: `....kkkk
...knnkk
...knnnn
...kNnnn
...kNkkk
...kksss
...kskss
...kyyss
..kkyyyy
.kNNkyyy
kNnNNkyy
kskNnNNk
kskrrrrr
.kkRrrrr
..kNNkkk
..kkkk..`,
    s: `....kkkk
...kgggg
...kgGgg
...kGGGG
..kykkkk
..kyksss
..kykkss
..kyksss
.kkbkkss
.kbbbbkk
.kbgbbbb
.kskbbbb
.kskyyyy
..kBBBBB
..kNNkkk
..kkkk..`,
    v: `....kkkk
...kuuuu
..kuuUUU
..kuUUUU
..kuUkkk
..kuwsss
..kuwkss
..kuwsss
..kuuwss
.kuuUwkk
.kuUuuyy
.kskuuuu
.kkkuUuu
..kuuUuu
..kuuuUu
..kkkkkk`,
    draugr: `....kkkk
...kpppp
..kppppp
..kpkkpp
..kpkIpp
..kppppk
...kpwkw
....kppp
..kkGkkk
.kGGdGGG
.kpkdGPG
.kpkddGG
kpkkRRRR
kk.kdDdd
...kPkkk
..kkkk..`,
    lobo: `................
................
..........k..k..
.........kGkkGk.
.........kGGGGGk
.kk......kGykGGk
kGGk....kGGGGGGk
kGGGkkkkGGGgggkk
.kGGGGGGGGGgwkk.
..kGGGGGGGGggk..
..kGGggGGGggk...
..kGGkggggGGk...
..kGk.kkkkkGk...
..kGk.....kGk...
.kGGk....kGGk...
.kkkk....kkkk...`,
    corvo: `................
................
................
..........kkk...
.........kddDk..
.........kdrdkkk
.........kddyyyk
.k......kdddkkk.
kDkkkkkkddddk...
.kDDDDddDDddk...
..kkDDDDDDddk...
....kDDDdddk....
.....kkkddk.....
.......kyk......
.......kyk......
......kkkkk.....`,
    arqueiro: `......kk
....kkvv
...kvvvv
..kvvVVV
..kvVkkk
kkkvkddd
kddkkidd
.kkkvddd
...kvVdd
..kvvVkk
.kvVvvyy
.kdkvvvv
.kdkVvvv
..kkvVvv
...kNNkk
...kkkk.`,
    anao: `........
........
....kkkk
...kGggg
..kGGGgg
..kyyyyy
..kskkss
..ksssss
.kkroooo
kGkrrooo
kGkkrroo
kskRkrro
kskRRkrr
.kkRRRkr
..kNNNkk
..kkkkk.`,
    troll: `..kk....
.kvvkkkk
.kvvvvvv
..kvvvvv
..kvkkvv
..kvkyvv
.kkvvvVV
kvvkvwkk
kvvvkkvv
kvVvvvvv
kvkVvvpp
kvkkvppp
kvvkNNNN
kkkkNnNn
..kvvvkk
.kkkkkk.`,
    jotun: `...kiikk
..kiIiii
..kIIIII
..kIIkkI
..kIIkwI
..kIiiII
.kkiiiii
kIIkiiii
kIIIkiii
kIBIIkii
kIkBIIII
kIkkIIII
kIIkBBBB
kkkkBNBN
..kIIIkk
.kkkkkk.`,
    espectro: `....kkkk
...kiiii
..kiiiii
..kikkii
..kikkii
..kiiiii
..kiiikk
.kiiiikk
.kiIiiii
kiikIiii
kikkIiii
.k.kIIii
...kIiIi
...kIkIi
....k.kI
.......k`,
    brasa: `........
.....k..
....kok.
....kook
...krook
..kroooo
..kroyoo
.kroyyyy
.krokkyy
.krokwyy
.kroyyyw
.krooykk
..krooyy
..kkrroo
...kkkrr
.....kkk`,
    valquiria: `..kk....
.kwwkkkk
.kwkyyyy
..kyygyy
..kykkkk
..kypppp
..kyrkpp
..kypppp
kkkyyppp
kwwkykkk
kwwwkggg
kPwwkGgg
kPPkkyyy
.kPkRRRR
..kkRRkk
...kkkk.`,
    fafnir: `.kk..........kk.
kvvk...kk...kvvk
kvVvk.kyyk.kvVvk
kvVVvkvvvvkvVVvk
kvVVkvvvvvvkVVvk
kvVkvkkvvkkvkVvk
.kkkvkyvvykvkkk.
...kvvvvvvvvk...
...kvvkvvkvvk...
..kkvkwkkwkvkk..
.kvvkkkkkkkkvvk.
.kvVvyyyyyyvVvk.
kvvkvvyyyyvvkvvk
kvk.kvvvvvvk.kvk
kkkkVvkkkkvVkkkk
...kkkk..kkkk...`,
    nidhogg: `...kk......kk...
..kuk......kuk..
..kuukkkkkkuuk..
.kuUuuuuuuuuUuk.
.kuukkuuuukkuuk.
.kuukikuukikuuk.
.kuuuuuuuuuuuuk.
..kuuUkuukUuuk..
..kwkwkwwkwkwk..
...kkkkkkkkkk...
...kuuuuuuuuk...
kkkuuppppppuukkk
kuUuukppppkuuUuk
kUukkuuuuuukkuUk
.kkkUuukkuuUkkk.
...kkkk..kkkk...`,
    fenrir: `.kk..........kk.
kDDk........kDDk
kDdDk......kDdDk
kDddDkkkkkkDddDk
.kDddddddddddDk.
.kDdkkddddkkdDk.
.kDdkrkddkrkdDk.
kDddddddddddddDk
kDdddGGkkGGdddDk
kDDdGGkkkkGGdDDk
.kDdGwkwwkwGdDk.
.kDdGkRrrRkGdDk.
..kDkwkrrkwkDk..
..kDDkwkkwkDDk..
...kDDkkkkDDk...
....kkk..kkk....`,
    potion: `........
........
........
........
......kk
......kn
.....kkk
....kyyy
...kyyww
...kyyyy
...kkkkk
...kNnNn
...kNnNn
....kkkk
........
........`,
    silver: `................
................
................
................
................
................
......kkkk......
.....kgwwgk.....
.....kGggGkkk...
...kkkkkkkgwgk..
..kgwwgkkGggGk..
..kGggGkkkkkkk..
..kkkkkkgwwgk...
.......kGggGk...
........kkkk....
................`,
    weapon: `............kkk.
............kgk.
.......kkkkkkgk.
......kgggGknk..
.....kwggGGnk...
.....kwggGnGk...
.....kwggnGGk...
......kwnkGGk...
.......nk.kk....
......nk........
.....nk.........
....nk..........
...nk...........
..rk............
..kk............
................`,
    armor: `........
........
........
...kkkkk
..krrrrw
.krrrwwr
.krrwrrr
.krwrrkk
.krwrkgg
.krwrkgg
.krrwrkk
..krrwrr
...krrww
....kkkk
........
........`
  };
  const cache = {};
  function sprite(id, flash) {
    const key = id + (flash || '');
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    S[id].split('\n').forEach((row, y) => {
      const full = row.length === 8 ? row + [...row].reverse().join('') : row;
      [...full].forEach((ch, x) => {
        if (ch === '.') return;
        g.fillStyle = flash || COLORS[ch];
        g.fillRect(x, y, 1, 1);
      });
    });
    return (cache[key] = c);
  }

  /* runas em traços, caixa de 10 x 16 */
  const RUNE_PATHS = {
    uruz: 'M2 15V1L8 5V15', tiwaz: 'M5 15V1M1 5L5 1L9 5', isa: 'M5 1V15', sowilo: 'M8 1L2 6L8 9L2 15',
    thurisaz: 'M3 1V15M3 4L8 8L3 12', ansuz: 'M3 15V1L8 5M3 6L8 10', kenaz: 'M8 2L2 8L8 14', hagalaz: 'M2 1V15M8 1V15M2 6L8 10',
    algiz: 'M5 1V15M1 3L5 8L9 3', berkano: 'M2 1V15L8 11.5L2 8L8 4.5L2 1', dagaz: 'M1 2V14L9 2V14L1 2', fehu: 'M3 15V1M3 7L9 2M3 12L9 7',
    mannaz: 'M1 15V1L9 7M9 15V1L1 7', laguz: 'M3 15V1L8 5', raido: 'M3 15V1L8 4L3 8L8 15'
  };
  const runeSvg = id => '<svg class="rune" viewBox="-1 -1 12 18" aria-hidden="true"><path d="' + RUNE_PATHS[id] + '"/></svg>';
  root.Art = { S, sprite, RUNE_PATHS, runeSvg };
})(globalThis);
