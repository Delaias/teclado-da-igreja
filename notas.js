// Leitor de notas: texto -> eventos [t, duração, [midi], esquerda?]. Usado pela página e pelo teste.js.
const NOMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const PT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };

const emPortugues = txt => txt.replace(/(?<![A-Za-zÀ-ú])([A-G])([#b]?)(?=(?:maj|dim|aug|sus|add|m|M)?\d*(?:M(?![a-z]))?(?![A-Za-zÀ-ú]))/g,
  (_, n, a) => PT[n] + a);

// some o número da oitava só na tela: "G#5" -> "G#", mas "G#m7" fica igual
const semOitava = txt => txt.replace(/(?<![A-Za-z])([A-G][#b]?)\d/g, '$1');

// Cada pedaço da frase: nota ("G#", "Bb4", "A#~B"), notas juntas ("G#+B+D#") ou, depois de "Acordes:", cifra.
function pedacos(texto) {
  const acordes = /^\s*acordes:/i.test(texto);
  const corpo = texto.replace(/^\s*acordes:/i, '');
  const re = acordes ? /\S+/g
    : /(?<![A-Za-zÀ-ú])[A-G][#b]?\d?(?:\+[A-G][#b]?\d?)*(?![A-Za-zÀ-ú0-9#])/g;
  const achados = [...corpo.matchAll(re)].filter(m => !acordes || eAcorde(m[0]));
  return { acordes, lista: achados.map(m => ({ txt: m[0], liga: corpo[m.index + m[0].length] === '~' })) };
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
      const a = notasDoAcorde(p.txt);
      ev.push([t, d * 0.95, a.notas], [t, d * 0.95, [a.baixo], 1]);
    } else {
      const notas = p.txt.split('+').map(n => (anterior = midiDe(n, anterior)));
      ev.push([t, d * 0.95, notas]);
    }
    t += d;
  });
  return ev;
}

/* ---------- acordes e tom ---------- */
// "C#m7(b5)/E" -> notas na mão direita a partir do Dó central e o baixo uma oitava abaixo
function notasDoAcorde(nome) {
  const m = String(nome).replace(/^\((?=[A-G])/, '').match(/^([A-G][#b]?)(.*)$/);
  if (!m) return null;
  let q = m[2], baixo = m[1];
  const barra = q.match(/\/([A-G][#b]?)\)?$/);
  if (barra) { baixo = barra[1]; q = q.slice(0, barra.index); }
  const tem = re => re.test(q);
  let terca = tem(/^(m(?!aj)|min|dim|º|°)/) ? 3 : 4;
  let quinta = tem(/dim|º|°|b5|5-/) ? 6 : tem(/aug|#5|5\+|^\+/) ? 8 : 7;
  if (tem(/sus2/)) terca = 2; else if (tem(/sus|^4|\(4|\/4|^7\/4/)) terca = 5;
  const i = [0, terca, quinta];
  if (tem(/^5$/)) i.splice(1, 1);
  if (tem(/maj7|7M|M7|maj9/)) i.push(11);
  else if (tem(/7/)) i.push(tem(/^(dim|º|°)/) ? 9 : 10);
  else if (tem(/13/)) i.push(10);
  if (tem(/6/)) i.push(9);
  if (tem(/b9|9-/)) i.push(13); else if (tem(/#9|9\+/)) i.push(15); else if (tem(/9/)) i.push(14);
  if (tem(/11/)) i.push(tem(/#11|11\+/) ? 18 : 17);
  if (tem(/13/)) i.push(21);
  return { notas: i.map(x => 60 + classe(m[1]) + x), baixo: 48 + classe(baixo) };
}

const girar = (nota, n) => NOMES[(classe(nota) + n % 12 + 12) % 12];

// frase de notas ou "Acordes: ..." no novo tom; número de oitava acompanha
function transporTexto(texto, n) {
  if (!n) return texto;
  const [, prefixo = '', corpo] = String(texto).match(/^(\s*acordes:)?([\s\S]*)$/i);
  return prefixo + corpo.replace(/(?<![A-Za-zÀ-ú])([A-G][#b]?)(\d)?/g, (tudo, nota, num) => {
    if (prefixo || num === undefined) return girar(nota, n) + (num || '');
    const midi = 12 * (+num + 1) + classe(nota) + n;
    return NOMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  });
}

// linha de acordes: cada um continua na sua coluna, sobre a mesma sílaba
function transporCifra(linha, n) {
  if (!n) return linha;
  let fora = '';
  for (const m of linha.matchAll(/\S+/g)) {
    const acorde = m[0].replace(/(?<![A-Za-z])[A-G][#b]?/g, x => girar(x, n));
    fora = fora.padEnd(Math.max(m.index, fora ? fora.length + 1 : 0)) + acorde;
  }
  return fora;
}

// "G#m" + 5 -> "C#m"
const transporTom = (tom, n) => String(tom).replace(/^([A-G][#b]?)/, x => (n ? girar(x, n) : x));
// meios tons para o som e o teclado: o caminho mais curto, sem fugir de oitava
const desvio = n => ((n % 12) + 17) % 12 - 5;

/* ---------- cifra colada (acordes em cima da letra) ---------- */
const ACORDE = /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|º|°)?\d{0,2}(?:(?:sus|add|maj|M|b|#|\+|-)\d{0,2})*(?:\([^)\s]*\))?(?:\/(?:[A-G][#b]?|\d{1,2}[+-]?))?$/;
const ENFEITE = /^(?:\||-+|%|\(|\)|\(?\d+x\)?|x\d+|\/)$/i;
const eAcorde = t => ACORDE.test(t.replace(/^\((?=[A-G])/, '').replace(/^([^(]*)\)$/, '$1'));
function eLinhaDeAcordes(linha) {
  const t = linha.trim().split(/\s+/);
  return t.some(eAcorde) && t.every(x => eAcorde(x) || ENFEITE.test(x));
}

const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// "[Intro] G#m E", "Refrão:", "Coro (2x)" -> { nome, resto }
function tituloDeParte(linha) {
  let m = linha.match(/^\s*\[([^\]]{1,40})\]\s*(.*)$/);
  if (m) return { nome: m[1].trim(), resto: m[2] };
  m = linha.match(/^\s*((?:intro(?:du[cç][aã]o)?|verso|estrofe|pr[eé][- ]?refr[aã]o|refr[aã]o|coro|ponte|especial|solo|final)(?:\s+\d)?)\s*(?:\(?\d+x\)?)?\s*(?::\s*(.*))?$/i);
  return m ? { nome: m[1].trim(), resto: m[2] || '' } : null;
}
// nomes diferentes para a mesma parte
function chaveDaParte(nome) {
  const n = semAcento(nome);
  const achou = [['pre', /pre[- ]?refrao/], ['refrao', /refrao|coro/], ['intro', /intro/], ['verso', /verso|estrofe|parte/],
    ['especial', /ponte|especial/], ['final', /final|outro/]].find(([, re]) => re.test(n));
  return achou ? achou[0] : n.trim();
}

// texto colado -> [{ h: parte } | { c: acordes, t: letra }]; linha em branco vira { c:'', t:'' }
function lerCifra(texto) {
  const brutas = String(texto).replace(/\r/g, '').replace(/\t/g, '    ').split('\n').slice(0, 800).map(l => l.trimEnd());
  const fora = [];
  const juntar = (c, t) => {
    // tira o recuo comum, sem desalinhar o acorde da sílaba
    const recuo = Math.min(...[c, t].filter(x => x.trim()).map(x => x.length - x.trimStart().length));
    fora.push({ c: c.slice(recuo).slice(0, 300), t: t.slice(recuo).slice(0, 300) });
  };
  for (let i = 0; i < brutas.length; i++) {
    let l = brutas[i];
    const titulo = tituloDeParte(l);
    if (titulo) {
      fora.push({ h: titulo.nome });
      if (!titulo.resto.trim()) continue;
      l = titulo.resto.trim();
    }
    if (eLinhaDeAcordes(l)) {
      const prox = brutas[i + 1];
      if (prox && prox.trim() && !tituloDeParte(prox) && !eLinhaDeAcordes(prox)) { juntar(l, prox); i++; }
      else juntar(l, '');
    } else if (l.trim()) juntar('', l);
    else if (fora.length && (fora[fora.length - 1].t || fora[fora.length - 1].c)) fora.push({ c: '', t: '' });
  }
  return fora;
}

// divide o par em palavras; cada pedaço leva o acorde que cai nele, assim quebra sem desalinhar
function palavrasDaCifra(c, t) {
  const acordes = new Map([...c.matchAll(/\S+/g)].map(m => [m.index, m[0]]));
  const cortes = new Set([0, ...acordes.keys()]);
  for (const m of t.matchAll(/\s+(?=\S)/g)) cortes.add(m.index + m[0].length);
  const pontos = [...cortes].sort((a, b) => a - b);
  const palavras = [];
  let nova = true;
  pontos.forEach((ini, i) => {
    const texto = t.slice(ini, pontos[i + 1] ?? t.length);
    const acorde = acordes.get(ini) || '';
    if (!texto && !acorde) return;
    if (nova) palavras.push([]);
    palavras[palavras.length - 1].push({ acorde, texto });
    nova = /\s$/.test(texto) || !texto;
  });
  return palavras;
}

if (typeof module !== 'undefined') module.exports = { NOMES, emPortugues, semOitava, pedacos, midiDe, eventosDoTexto,
  eLinhaDeAcordes, tituloDeParte, chaveDaParte, lerCifra, palavrasDaCifra,
  notasDoAcorde, transporTexto, transporCifra, transporTom, desvio };
