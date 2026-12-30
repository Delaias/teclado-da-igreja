// node teste.js
const assert = require('assert');
const { emPortugues, semOitava, pedacos, eventosDoTexto, eLinhaDeAcordes, tituloDeParte, chaveDaParte, lerCifra, palavrasDaCifra,
  notasDoAcorde, transporTexto, transporCifra, transporTom, desvio } = require('./notas.js');

const midis = (t) => eventosDoTexto(t).filter(e => !e[3]).map(e => e[2]);
assert.deepStrictEqual(pedacos('G# D# - A#~B A# G# G# E -/ B').lista.map(p => p.txt),
  ['G#', 'D#', 'A#', 'B', 'A#', 'G#', 'G#', 'E', 'B']);
assert.deepStrictEqual(midis('G#5 D#5 A#5~B5'), [[80], [75], [82], [83]]);
assert.deepStrictEqual(midis('B4 C#'), [[71], [73]]);        // oitava mais perto
assert.deepStrictEqual(midis('Bb4'), [[70]]);
assert.deepStrictEqual(midis('C5+E5+G5'), [[72, 76, 79]]);
assert.deepStrictEqual(midis('Acordes: G#m7 E'), [[68, 71, 75, 78], [64, 68, 71]]);
assert.deepStrictEqual(midis('Acordes: F#/A# F#sus4'), [[66, 70, 73], [66, 71, 73]]);
assert.strictEqual(eventosDoTexto('Acordes: F#/A#')[1][2][0], 58);
assert.strictEqual(emPortugues('F#/A# F#sus4'), 'Fá#/Lá# Fá#sus4');
assert.deepStrictEqual(midis('uma linha qualquer'), []);      // palavra não vira nota
assert.strictEqual(eventosDoTexto('C D', 10, 14)[1][0], 12);
assert.strictEqual(emPortugues('G# D# A#~B'), 'Sol# Ré# Lá#~Si');
assert.strictEqual(semOitava('G#5 D#4 G#m7'), 'G# D# G#m7');

// cifra colada (texto inventado)
for (const l of ['G#m7  E  B/D#  F#4', 'C G/B Am7 F7M | (2x)', 'Bb A7(9) D° E7/9 Csus4 ( G )']) assert(eLinhaDeAcordes(l), l);
for (const l of ['linha de teste', 'A linha de teste', 'E o teste', '', '| |']) assert(!eLinhaDeAcordes(l), l);
assert.deepStrictEqual(tituloDeParte('[Intro] G  D'), { nome: 'Intro', resto: 'G  D' });
assert.strictEqual(tituloDeParte('Refrão 2:').nome, 'Refrão 2');
assert.strictEqual(tituloDeParte('final de um teste'), null);
assert.strictEqual(chaveDaParte('Primeira Parte'), 'verso');
assert.strictEqual(chaveDaParte('Pré-Refrão'), 'pre');
assert.deepStrictEqual(lerCifra('[Intro] G D\n\n[Refrão]\n  C      G\n  linha de teste\nsem acorde\nEm  D'),
  [{ h: 'Intro' }, { c: 'G D', t: '' }, { c: '', t: '' }, { h: 'Refrão' }, { c: 'C      G', t: 'linha de teste' },
    { c: '', t: 'sem acorde' }, { c: 'Em  D', t: '' }]);
const pal = palavrasDaCifra('C    G        D', 'linha de teste');
assert.deepStrictEqual(pal.map(p => p.map(x => x.acorde + '|' + x.texto)), [['C|linha', 'G| '], ['|de '], ['|teste', 'D|']]);
assert.strictEqual(pal.flat().map(x => x.texto).join(''), 'linha de teste');

// tom: G#m -> C#m (5 meios tons acima)
assert.strictEqual(transporTom('G#m', 5), 'C#m');
assert.strictEqual(transporTexto('G# D# - A#~B A# G# G# E', 5), 'C# G# - D#~E D# C# C# A');
assert.strictEqual(transporTexto('Acordes: G#m7 E B F#/A# F#sus4', 5), 'Acordes: C#m7 A E B/D# Bsus4');
assert.strictEqual(transporTexto('B4 C5', 1), 'C5 C#5');
assert.strictEqual(transporTexto('G# E', -12), 'G# E');
assert.strictEqual(transporCifra('G#m7      E/G#  Bb7', 5), 'C#m7      A/C#  D#7');
assert.strictEqual(transporCifra('E    B', 1), 'F    C');
assert.strictEqual(emPortugues(transporTexto('G#', 5)), 'Dó#');
assert.strictEqual(desvio(5), 5); assert.strictEqual(desvio(7), -5); assert.strictEqual(desvio(-1), -1);
const acorde = n => [...notasDoAcorde(n).notas, notasDoAcorde(n).baixo];
assert.deepStrictEqual(acorde('C'), [60, 64, 67, 48]);
assert.deepStrictEqual(acorde('C#m7'), [61, 64, 68, 71, 49]);
assert.deepStrictEqual(acorde('C7M'), [60, 64, 67, 71, 48]);
assert.deepStrictEqual(acorde('C9'), [60, 64, 67, 74, 48]);
assert.deepStrictEqual(acorde('Bm7(b5)'), [71, 74, 77, 81, 59]);
assert.deepStrictEqual(acorde('D/F#'), [62, 66, 69, 54]);
assert.deepStrictEqual(acorde('Gsus4'), [67, 72, 74, 55]);

assert.deepStrictEqual(pedacos('Acordes: C7M - Dm7(b5) Gadd9 A7/9 | E°').lista.map(p => p.txt), ['C7M', 'Dm7(b5)', 'Gadd9', 'A7/9', 'E°']);
assert.strictEqual(emPortugues('C7M Gadd9 Bb6'), 'Dó7M Soladd9 Sib6');

// músicas do arquivo: texto e tempos têm de bater
for (const s of require('./songs.json').songs)
  for (const sec of s.sections) for (const f of sec.phrases) {
    const n = pedacos(f.text).lista.length;
    assert.strictEqual(f.ev.filter(e => !e[3]).length, n, `${sec.name} / ${f.name}: texto x eventos`);
    assert(f.id, `${f.name}: sem id`);
    for (const [t, d] of f.ev) assert(t >= f.start - 0.2 && t < f.end && d > 0, `${f.name}: tempo ${t}`);
  }
console.log('ok');
