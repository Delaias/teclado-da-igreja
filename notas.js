// Leitor de notas: texto -> eventos [t, duração, [midi], esquerda?]. Usado pela página e pelo teste.js.
const NOMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const PT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };

const emPortugues = txt => txt.replace(/(?<![A-Za-zÀ-ú])([A-G])([#b]?)(?=\d?(?:sus4|m7|m|7)?(?![A-Za-zÀ-ú]))/g,
  (_, n, a) => PT[n] + a);

// some o número da oitava só na tela: "G#5" -> "G#", mas "G#m7" fica igual
const semOitava = txt => txt.replace(/(?<![A-Za-z])([A-G][#b]?)\d/g, '$1');

// Cada pedaço da frase: nota ("G#", "Bb4", "A#~B"), notas juntas ("G#+B+D#") ou, depois de "Acordes:", cifra.
function pedacos(texto) {
  const acordes = /^\s*acordes:/i.test(texto);
  const corpo = texto.replace(/^\s*acordes:/i, '');
  const re = acordes
    ? /(?<![A-Za-zÀ-ú])[A-G][#b]?(?:sus4|m7|m|7)?(?:\/[A-G][#b]?)?(?![A-Za-z#])/g
    : /(?<![A-Za-zÀ-ú])[A-G][#b]?\d?(?:\+[A-G][#b]?\d?)*(?![A-Za-zÀ-ú0-9#])/g;
  return { acordes, lista: [...corpo.matchAll(re)].map(m => ({ txt: m[0], liga: corpo[m.index + m[0].length] === '~' })) };
}

const classe = n => (BASE[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 12) % 12;

// sem número, usa a oitava mais perto da nota anterior
function midiDe(n, anterior) {
  const oit = n.match(/\d$/);
  const pc = classe(n);
  if (oit) return 12 * (+oit[0] + 1) + pc;
  let m = 12 * Math.round((anterior - pc) / 12) + pc;
  return Math.min(96, Math.max(36, m));
}

function eventosDoTexto(texto, inicio, fim) {
  const { acordes, lista } = pedacos(texto);
  const peso = lista.map(p => (p.liga ? 0.25 : 1));
  const total = peso.reduce((a, b) => a + b, 0);
  if (!total) return [];
  const temTempo = Number.isFinite(inicio) && Number.isFinite(fim) && fim > inicio;
  const passo = temTempo ? (fim - inicio) / total : acordes ? 1.6 : 0.6;
  let t = temTempo ? inicio : 0, anterior = 76;
  const ev = [];
  lista.forEach((p, i) => {
    const d = passo * peso[i];
    if (acordes) {
      const [, r, q, baixo] = p.txt.match(/^([A-G][#b]?)([^/]*)(?:\/(.+))?$/);
      const raiz = 60 + classe(r);
      const terca = q === 'sus4' ? 5 : q.startsWith('m') ? 3 : 4;
      const notas = [0, terca, 7].concat(q.endsWith('7') ? [10] : []).map(x => raiz + x);
      ev.push([t, d * 0.95, notas], [t, d * 0.95, [48 + classe(baixo || r)], 1]);
    } else {
      const notas = p.txt.split('+').map(n => (anterior = midiDe(n, anterior)));
      ev.push([t, d * 0.95, notas]);
    }
    t += d;
  });
  return ev;
}

if (typeof module !== 'undefined') module.exports = { NOMES, emPortugues, semOitava, pedacos, midiDe, eventosDoTexto };
