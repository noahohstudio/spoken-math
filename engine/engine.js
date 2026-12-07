// SpokenMath: reads math the way people say it. Spoken words in; every way to read them out, ranked.
//
// "Three minus five over two" could be 3 − 5/2 or (3 − 5)/2. People don't reliably say which, so this never asks
// for pauses or command words. It lists every reading the words allow, then weighs four kinds of evidence:
//   1. Grouping words people already use: "all over", "the quantity", "end root", "power". These settle it outright.
//   2. Order of operations, the default when nothing else speaks. Each wider reading costs a little.
//   3. Pauses, as a hint: a pause that falls at a reading's big boundary counts for it. A missing pause never counts
//      against anything.
//   4. Context: a known formula from the field you're working in, or a recognisable piece of one.
// When the best reading still isn't clearly ahead, it asks (the check) instead of guessing.
//
// Pipeline: normalize → lex → enumerate readings (a Pratt parser whose scope choices vary per token) → score → LaTeX,
// paired with the words that made each part (\htmlClass{p pN}). Runs in the browser and in Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SpokenMath = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // ── Words ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const DENOMS = { half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4, fifth: 5, fifths: 5,
    sixth: 6, sixths: 6, eighth: 8, eighths: 8, tenth: 10, tenths: 10 };
  const ORDS = { second: '2', third: '3', fourth: '4', fifth: '5', sixth: '6', seventh: '7', eighth: '8', ninth: '9', tenth: '10',
    nth: 'n', kth: 'k', ith: 'i', jth: 'j', mth: 'm' };
  // What recognizers type for a spoken letter or number (Chrome's habits, and plain homophones)
  const SOUNDS = {
    won: 'one', too: 'two', for: 'four', fore: 'four', ate: 'eight',
    ay: 'a', bee: 'b', be: 'b', see: 'c', sea: 'c', cee: 'c', dee: 'd', eff: 'f', gee: 'g', jee: 'g', aitch: 'h', eye: 'i',
    jay: 'j', kay: 'k', el: 'l', ell: 'l', em: 'm', en: 'n', pee: 'p', pea: 'p', cue: 'q', queue: 'q', are: 'r', ar: 'r',
    ess: 's', es: 's', tea: 't', tee: 't', you: 'u', vee: 'v', ex: 'x', why: 'y', zee: 'z', zed: 'z',
    ada: 'eta', ayda: 'eta', ita: 'eta', etta: 'eta', lamda: 'lambda', lamba: 'lambda', mew: 'mu', mue: 'mu', moo: 'mu',
    new: 'nu', knew: 'nu', pie: 'pi', pye: 'pi', row: 'rho', roe: 'rho', fi: 'phi', fee: 'phi', fie: 'phi', fye: 'phi',
    sigh: 'psi', kai: 'chi', tao: 'tau', sign: 'sine', sin: 'sine', cos: 'cosine', tan: 'tangent', cinch: 'sinh',
    naught: 'naught', nought: 'naught', knot: 'naught',
    route: 'root', roots: 'root', data: 'theta', thetta: 'theta', ova: 'over', ovah: 'over',
  };
  const GREEK = { alpha: '\\alpha', beta: '\\beta', gamma: '\\gamma', delta: '\\Delta', epsilon: '\\varepsilon', zeta: '\\zeta',
    eta: '\\eta', theta: '\\theta', iota: '\\iota', kappa: '\\kappa', lambda: '\\lambda', mu: '\\mu', nu: '\\nu', xi: '\\xi',
    pi: '\\pi', rho: '\\rho', sigma: '\\sigma', tau: '\\tau', upsilon: '\\upsilon', phi: '\\phi', chi: '\\chi', psi: '\\psi',
    omega: '\\omega', infinity: '\\infty' };
  const GREEK_CAP = { gamma: '\\Gamma', delta: '\\Delta', theta: '\\Theta', lambda: '\\Lambda', xi: '\\Xi', pi: '\\Pi',
    sigma: '\\Sigma', phi: '\\Phi', psi: '\\Psi', omega: '\\Omega' };
  const GREEK_LOW = { delta: '\\delta' };
  const FUNCS = { sine: '\\sin', cosine: '\\cos', cosign: '\\cos', tangent: '\\tan', secant: '\\sec', sec: '\\sec', cosecant: '\\csc',
    csc: '\\csc', cotangent: '\\cot', cot: '\\cot', arcsine: '\\arcsin', arcsin: '\\arcsin', arccosine: '\\arccos', arccos: '\\arccos',
    arctangent: '\\arctan', arctan: '\\arctan', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', log: '\\log', logarithm: '\\log',
    ln: '\\ln', exp: '\\exp', det: '\\det', determinant: '\\det' };
  const FILLER = new Set(['the', 'um', 'uh', 'umm', 'uhh', 'er', 'erm', 'like', 'so', 'okay', 'ok', 'well', 'then', 'and', 'just',
    'an', 'thing', 'mm', 'hmm', 'th']);
  const KEEP_CAPS = new Set(['eta', 'pi', 'ln', 'log', 'sin', 'cos', 'tan', 'sec', 'cot', 'csc', 'exp', 'det', 'ok', 'phi', 'psi',
    'chi', 'tau', 'rho', 'mu', 'nu', 'xi', 'and', 'the', 'of', 'to', 'by', 'is', 'as']);
  const MERGES = new Set(['mc', 'pv', 'nrt', 'ir', 'mgh', 'mv', 'ma', 'bc', 'kq', 'rt', 'xy', 'dt']);

  // Phrases, longest first. Each becomes one token: the unit the words-under-the-formula pair with.
  const PHRASES = [];
  const add = (k, props, ...list) => list.forEach((s) => PHRASES.push({ w: s.split(' '), k, props }));
  add('REL', { op: '\\le' }, 'is less than or equal to', 'less than or equal to', 'is at most');
  add('REL', { op: '\\ge' }, 'is greater than or equal to', 'greater than or equal to', 'is at least');
  add('REL', { op: '<' }, 'is less than', 'less than', 'is smaller than', 'smaller than', 'is lower than', 'lower than');
  add('REL', { op: '>' }, 'is greater than', 'greater than', 'is more than', 'more than', 'is bigger than', 'bigger than', 'is larger than',
    'larger than', 'is higher than', 'higher than');
  add('REL', { op: '\\ne' }, 'is not equal to', 'not equal to', 'does not equal', 'not equals');
  add('REL', { op: '\\approx' }, 'is approximately equal to', 'approximately equal to', 'approximately equals', 'is approximately',
    'approximately', 'is about', 'roughly equals');
  add('REL', { op: '\\propto' }, 'is proportional to', 'proportional to');
  add('REL', { op: '=' }, 'or equivalently', 'which is the same as', 'is defined as', 'is defined to be', 'is given by', 'comes out to', 'comes out as', 'works out to', 'works out as',
    'turns out to be', 'is just', 'is equal to', 'is equals', 'equals to', 'equal to', 'is equal', 'equals', 'equal', 'is');
  add('PM', {}, 'plus or minus', 'plus minus');
  add('MP', {}, 'minus or plus');
  add('PLUS', {}, 'plus');
  add('MINUS', {}, 'minus', 'take away');
  add('NEG', {}, 'the negative of', 'negative of', 'negative', 'the opposite of');
  add('TIMES', {}, 'times', 'multiplied by');
  add('DOT', {}, 'dot');
  add('CROSS', {}, 'cross');
  add('OVER', { all: true }, 'all over', 'all divided by', 'all of that over', 'all that over', 'the whole thing over',
    'whole thing over', 'everything over', 'all of this over', 'all this over', 'all of it over');
  add('OVER', {}, 'divided by', 'over');
  add('SQ', { v: '2', all: true }, 'all squared', 'all of that squared', 'the whole thing squared', 'all that squared');
  add('SQ', { v: '3', all: true }, 'all cubed', 'all of that cubed', 'the whole thing cubed');
  add('SQ', { v: '2' }, 'squared');
  add('SQ', { v: '3' }, 'cubed');
  add('POW', { all: true }, 'all to the power of', 'all to the', 'all raised to the', 'all of that to the', 'the whole thing to the');
  add('POW', {}, 'to the power of', 'raised to the power of', 'raised to the', 'to the power', 'raised to', 'to the');
  add('POWEND', {}, 'power');
  add('FACT', {}, 'factorial');
  add('PRIME', { n: 2 }, 'double prime');
  add('PRIME', { n: 1 }, 'prime');
  add('ENDROOT', {}, 'end root', 'end the root', 'close root', 'end square root', 'end radical', 'end of root');
  add('SQRT', { n: '3' }, 'the cube root of', 'cube root of', 'cube root');
  add('SQRT', { n: '4' }, 'the fourth root of', 'fourth root of');
  add('SQRT', { n: 'n' }, 'the nth root of', 'nth root of', 'the n th root of');
  add('SQRT', { n: null }, 'the square root of', 'square root of', 'the square root', 'square root', 'the root of', 'root of', 'root');
  add('CLOSE', {}, 'end quantity', 'close quantity', 'end the quantity', 'close paren', 'close parenthesis', 'close parentheses',
    'right paren', 'close bracket', 'end paren', 'end parenthesis', 'end fraction', 'end the fraction', 'end absolute value',
    'close absolute value', 'end absolute', 'end magnitude');
  add('QUANT', { kind: 'quantity' }, 'the quantity', 'quantity');
  add('QUANT', { kind: 'paren' }, 'open paren', 'open parenthesis', 'open parentheses', 'left paren', 'open bracket');
  add('QUANT', { kind: 'frac' }, 'start fraction', 'begin fraction', 'the fraction', 'fraction');
  add('ABS', {}, 'the absolute value of', 'absolute value of', 'absolute value', 'the magnitude of', 'magnitude of');
  add('SUB', {}, 'sub', 'subscript', 'underscore');
  add('NAUGHT', {}, 'naught', 'not');
  add('ACC', { acc: 'bar' }, 'bar');
  add('ACC', { acc: 'hat' }, 'hat');
  add('ACC', { acc: 'tilde' }, 'tilde');
  add('ACC', { acc: 'vec' }, 'vector');
  add('ACCPRE', { acc: 'vec' }, 'the vector');
  add('CHOOSE', {}, 'choose');
  // Sets and probability: union, intersection, complement, expected value, variance
  add('CUP', {}, 'union with', 'union', 'cup');
  add('CAP', {}, 'intersected with', 'intersect with', 'intersection with', 'intersection', 'intersect', 'cap');
  add('COMPPRE', {}, 'the complement of', 'complement of');
  add('COMP', {}, 'complement', 'compliment');
  add('FUNC', { tex: '\\operatorname{Var}' }, 'the variance of', 'variance of', 'var of', 'variance');
  add('FUNC', { tex: '\\mathbb{E}' }, 'the expected value of', 'expected value of', 'the expectation of', 'expectation of', 'expected value');
  add('GIVEN', {}, 'given');
  add('DEG', {}, 'degrees', 'degree');
  add('PCT', {}, 'percent');
  add('OF', {}, 'of');
  add('FROM', {}, 'from');
  add('TO', {}, 'to', 'up to');
  add('AS', {}, 'as');
  add('APPROACH', {}, 'approaches', 'goes to', 'tends to', 'tends toward', 'going to', 'approaching', 'heads to');
  add('INT', {}, 'the integral', 'integral', 'the definite integral');
  add('SUM', { op: '\\sum' }, 'the sum', 'sum', 'the summation', 'summation');
  add('SUM', { op: '\\prod' }, 'the product from', 'product from');
  add('LIM', {}, 'the limit', 'limit', 'lim');
  add('VAR', { name: '\\hbar', tex: '\\hbar' }, 'h bar');
  add('FUNC', { tex: '\\cos' }, 'co sign', 'co sine');
  add('FUNC', { tex: '\\arcsin' }, 'arc sine', 'inverse sine');
  add('FUNC', { tex: '\\arccos' }, 'arc cosine', 'inverse cosine');
  add('FUNC', { tex: '\\arctan' }, 'arc tangent', 'inverse tangent');
  add('FUNC', { tex: '\\sinh' }, 'hyperbolic sine');
  add('FUNC', { tex: '\\cosh' }, 'hyperbolic cosine');
  add('FUNC', { tex: '\\tanh' }, 'hyperbolic tangent');
  add('FUNC', { tex: '\\ln' }, 'natural log', 'natural logarithm', 'the natural log', 'l n');
  add('FUNC', { tex: '\\det' }, 'the determinant of', 'determinant of');
  add('FRACW', { n: '1', d: '2' }, 'a half', 'one half', 'half');
  PHRASES.sort((a, b) => b.w.length - a.w.length);
  const BY_FIRST = new Map();
  for (const p of PHRASES) { if (!BY_FIRST.has(p.w[0])) BY_FIRST.set(p.w[0], []); BY_FIRST.get(p.w[0]).push(p); }

  // ── 1. Normalize: symbols to words, a recognizer's merges split, homophones mapped, pauses marked ─────────────────
  const SYM = [
    [/(\d),(\d{3})/g, '$1$2'], [/\.\.\.|…/g, ' , '], [/[;:—]/g, ' , '], [/,/g, ' , '],
    [/±/g, ' plus or minus '], [/∓/g, ' minus or plus '], [/≤|<=/g, ' less than or equal to '], [/≥|>=/g, ' greater than or equal to '],
    [/≠|!=/g, ' not equal to '], [/≈/g, ' approximately equals '], [/</g, ' less than '], [/>/g, ' greater than '], [/=/g, ' equals '],
    [/\+/g, ' plus '], [/[−–-]/g, ' minus '], [/[×*]/g, ' times '], [/·/g, ' dot '], [/[÷/]/g, ' over '], [/\^/g, ' to the '],
    [/²/g, ' squared '], [/³/g, ' cubed '], [/√/g, ' square root of '], [/∛/g, ' cube root of '], [/π/g, ' pi '], [/∞/g, ' infinity '],
    [/θ/g, ' theta '], [/μ/g, ' mu '], [/λ/g, ' lambda '], [/σ/g, ' sigma '], [/Δ/g, ' delta '], [/η/g, ' eta '],
    [/\(/g, ' open paren '], [/\)/g, ' close paren '], [/_/g, ' sub '], [/!/g, ' factorial '], [/%/g, ' percent '], [/°/g, ' degrees '],
    [/([A-Za-z])['’]/g, '$1 prime '], [/['’"“”?]/g, ' '], [/\.(?!\d)/g, ' '],
  ];
  const isLetterWord = (w) => /^[a-z]$/.test(w) || w in GREEK;

  function splitWord(raw) {
    // A recognizer's merges: "2x" → 2 x, "4ac" → 4 a c, "x2" → x 2, "PV" → P V, "nRT" → n R T, "dx" → d x, "dydx"
    let m;
    if ((m = /^(\d+(?:\.\d+)?)([a-zA-Z]{1,3})$/.exec(raw))) {
      const rest = m[2].toLowerCase();
      if (rest in GREEK || rest in ONES || FILLER.has(rest)) return [m[1], m[2]];
      return [m[1], ...m[2].split('')];
    }
    if ((m = /^(\d+)(st|nd|rd|th)$/i.exec(raw))) return [m[1] + 'th'];
    if ((m = /^([a-zA-Z])(\d)$/.exec(raw))) return [m[1], m[2]];
    if ((m = /^d([a-z])d([a-z])$/i.exec(raw))) return ['d', m[1], 'd', m[2]];
    if (/^d[xytuvrswzqp]$/.test(raw)) return ['d', raw[1]];
    if (/^[A-Z]{2,4}$/.test(raw) && !KEEP_CAPS.has(raw.toLowerCase())) return raw.split('');
    if (/^[a-z][A-Z]{1,3}$/.test(raw)) return raw.split('');
    if (MERGES.has(raw.toLowerCase()) && !KEEP_CAPS.has(raw.toLowerCase())) return raw.split('');
    return [raw];
  }

  // input: a typed string ("," and "…" are pauses), or speech: {words: [{w, t}]} with arrival times in ms
  function normalize(input, cfg) {
    const out = [];
    const pushRaw = (text, pause, ms) => {
      let s = ' ' + text + ' ';
      for (const [re, rep] of SYM) s = s.replace(re, rep);
      let first = true;
      for (const piece of s.split(/\s+/).filter(Boolean)) {
        for (const raw of splitWord(piece)) {
          if (raw === ',') { out.push({ w: ',', raw: ',', pause: true, ms: null }); continue; }
          let w = raw.toLowerCase();
          const typedCap = cfg.typed && /^[A-Z]$/.test(raw);
          if (w in SOUNDS) w = SOUNDS[w];
          out.push({ w, raw, cap: typedCap, pause: first && pause, ms: first ? ms : null });
          first = false;
        }
      }
    };
    if (typeof input === 'string') pushRaw(input, false, null);
    else {
      const ws = input.words || [];
      ws.forEach((x, k) => {
        const gap = k > 0 && x.t != null && ws[k - 1].t != null ? x.t - ws[k - 1].t : null;
        pushRaw(x.w, gap != null && gap >= cfg.pauseMs, gap);
      });
    }
    // typed pauses (",") mark the next word
    for (let k = 0; k < out.length; k++) if (out[k].w === ',' && out[k + 1]) out[k + 1].pause = true;
    return out;
  }

  // ── 2. Lex ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const PREFIXY = new Set(['REL', 'PLUS', 'MINUS', 'PM', 'MP', 'NEG', 'TIMES', 'DOT', 'CROSS', 'OVER', 'POW', 'SUB', 'QUANT', 'FROM',
    'TO', 'OF', 'APPROACH', 'AS', 'GIVEN', 'CHOOSE', 'FUNC', 'SQRT', 'ABS', 'INT', 'SUM', 'LIM', 'DOP', 'CUP', 'CAP', 'COMPPRE']);

  function lex(words, cfg) {
    const toks = [], ignored = [];
    let i = 0, pend = null, intOpen = 0;
    const W = (k) => (words[k] ? words[k].w : undefined);
    const letterAt = (k) => {
      const w = W(k);
      if (w === undefined) return null;
      if (/^[a-z]$/.test(w)) { const nm = words[k].cap ? w.toUpperCase() : w; return { name: nm, tex: nm }; }
      if (w in GREEK && w !== 'infinity') return { name: GREEK[w], tex: GREEK[w] };
      return null;
    };
    function push(k, props, i0, i1) {
      const t = Object.assign({ k }, props);
      t.i = toks.length; t.w0 = i0; t.w1 = i1;
      t.text = words.slice(i0, i1).map((x) => x.raw).filter((x) => x !== ',').join(' ');
      const pw = pend || (words[i0] && words[i0].pause ? words[i0] : null);
      t.pause = !!pw; t.pauseMs = pw && pw.ms != null ? pw.ms : null;
      pend = null; toks.push(t); return t;
    }
    const carry = (k) => { if (words[k].pause && !pend) pend = words[k]; };

    function readNumber(k) {
      let w = W(k);
      if (w === undefined) return null;
      const digit = (x) => (x in ONES && ONES[x] < 10) || x === 'oh' || /^\d$/.test(x || '');
      const dval = (x) => (/^\d$/.test(x) ? x : x === 'oh' ? '0' : String(ONES[x]));
      if (w === 'point' && digit(W(k + 1)) && W(k + 1) !== 'oh') {
        // "point five": no leading zero said
        let d = '', j = k + 1; while (digit(W(j))) { d += dval(W(j)); j++; }
        return { v: '0.' + d, len: j - k };
      }
      if (/^\d+(\.\d+)?$/.test(w)) {
        let v = w, len = 1;
        if (W(k + 1) === 'point' && /^\d+$/.test(W(k + 2) || '')) { v += '.' + W(k + 2); len = 3; }
        return { v, len };
      }
      if (!(w in ONES) && !(w in TENS)) return null;
      let total = 0, cur = 0, len = 0;
      for (;;) {
        const x = W(k + len);
        if (x in ONES && (len === 0 || cur % 10 === 0 && cur >= 20 && ONES[x] < 10)) { cur += ONES[x]; len++; if (ONES[x] >= 10) break; continue; }
        if (x in TENS && cur === 0) { cur += TENS[x]; len++; continue; }
        if (x === 'hundred' && cur > 0) { cur *= 100; len++; continue; }
        if (x === 'thousand' && cur > 0) { total += cur * 1000; cur = 0; len++; continue; }
        break;
      }
      let v = String(total + cur);
      if (W(k + len) === 'point') {
        let d = '', j = k + len + 1;
        while (digit(W(j))) { d += dval(W(j)); j++; }
        if (d) { v += '.' + d; len = j - k; }
      }
      return { v, len };
    }

    // "d y d x", "d y over d x", "d squared y d x squared", "d by d x", "partial f partial x"
    function tryDeriv(k0) {
      const isP = W(k0) === 'partial';
      if (W(k0) !== 'd' && !isP) return null;
      const D = isP ? 'partial' : 'd';
      const two = (j) => W(j) === 'squared' || W(j) === '2' || W(j) === 'two';
      const sep = (j) => (W(j) === 'by' || W(j) === 'over' ? 1 : 0);
      let k = k0 + 1, order = 1;
      if (two(k)) { order = 2; k++; }
      let j = k + sep(k);
      if (W(j) === D && letterAt(j + 1)) {
        let len = j + 2 - k0; if (order === 2 && two(j + 2)) len++;
        return { k: 'DOP', x: letterAt(j + 1), order, partial: isP, len };
      }
      const y = letterAt(k);
      if (y) {
        let j2 = k + 1; j2 += sep(j2);
        if (W(j2) === D && letterAt(j2 + 1)) {
          let len = j2 + 2 - k0; if (order === 2 && two(j2 + 2)) len++;
          return { k: 'DFRAC', y, x: letterAt(j2 + 1), order, partial: isP, len };
        }
      }
      return null;
    }

    while (i < words.length) {
      const w = W(i);
      if (w === ',') { if (!pend) pend = words[i]; i++; continue; }

      // the differential that ends an integral: "… d x"
      if (w === 'd' && intOpen > 0 && letterAt(i + 1) && !['d', 'by', 'over'].includes(W(i + 2)) || (w === 'd' && intOpen > 0 && letterAt(i + 1) && i + 2 >= words.length)) {
        push('DVAR', { v: letterAt(i + 1) }, i, i + 2); intOpen--; i += 2; continue;
      }
      const dv = tryDeriv(i);
      if (dv) { push(dv.k, dv, i, i + dv.len); i += dv.len; continue; }
      if (w === 'derivative' || (w === 'the' && W(i + 1) === 'derivative')) {
        const s = w === 'the' ? i + 1 : i;
        if (W(s + 1) === 'of') { push('DOP', { x: { name: 'x', tex: 'x' }, order: 1, partial: false, assumed: true }, i, s + 2); i = s + 2; continue; }
      }
      // "capital T", "big sigma", "lowercase delta"
      if (['capital', 'big', 'uppercase', 'upper'].includes(w)) {
        const k = W(i + 1) === 'case' ? i + 2 : i + 1;
        const x = W(k);
        if (x && /^[a-z]$/.test(x)) { push('VAR', { name: x.toUpperCase(), tex: x.toUpperCase() }, i, k + 1); i = k + 1; continue; }
        if (x in GREEK_CAP) { push('VAR', { name: GREEK_CAP[x], tex: GREEK_CAP[x] }, i, k + 1); i = k + 1; continue; }
      }
      if (['lowercase', 'lower', 'small', 'little'].includes(w)) {
        const k = W(i + 1) === 'case' ? i + 2 : i + 1;
        const x = W(k);
        if (x && /^[a-z]$/.test(x)) { push('VAR', { name: x, tex: x }, i, k + 1); i = k + 1; continue; }
        if (x in GREEK) { const tex = GREEK_LOW[x] || GREEK[x]; push('VAR', { name: tex, tex }, i, k + 1); i = k + 1; continue; }
      }
      // "log base two of"
      if (w === 'log' && W(i + 1) === 'base') {
        const n = readNumber(i + 2), l = letterAt(i + 2);
        if (n || l) { const len = 2 + (n ? n.len : 1); push('FUNC', { tex: '\\log', base: n ? n.v : l.tex }, i, i + len); i += len; continue; }
      }
      // numbers, and "one half", "two thirds"
      const num = readNumber(i);
      if (num) {
        const after = W(i + num.len), prev = toks[toks.length - 1];
        if (after in DENOMS && (!(prev && prev.k === 'POW') || /s$/.test(after) || num.v === '1') && !num.v.includes('.')) {
          push('FRACW', { n: num.v, d: String(DENOMS[after]) }, i, i + num.len + 1); i += num.len + 1; continue;
        }
        push('NUM', { v: num.v }, i, i + num.len); i += num.len; continue;
      }
      // phrases, longest first
      const cands = BY_FIRST.get(w);
      let hit = null;
      if (cands) for (const p of cands) if (p.w.every((x, k) => W(i + k) === x)) { hit = p; break; }
      if (hit) {
        const t = push(hit.k, Object.assign({}, hit.props), i, i + hit.w.length);
        i += hit.w.length;
        if (t.k === 'INT') intOpen++;
        if (t.k === 'POW') {
          // "to the third", "to the nth power", "to the 4th"
          let o = W(i), ord = null, len = 1;
          if (o in TENS && W(i + 1) in ORDS && /^\d$/.test(ORDS[W(i + 1)])) { ord = String(TENS[o] + +ORDS[W(i + 1)]); len = 2; }
          else if (o in TENS && W(i + 1) === 'first') { ord = String(TENS[o] + 1); len = 2; }
          else if (o in ORDS) ord = ORDS[o];
          else if (/^\d+th$/.test(o || '')) ord = o.replace('th', '');
          else if (letterAt(i) && W(i + 1) === 'th') { ord = letterAt(i).name; len = 2; }
          if (ord != null) {
            push(/^\d+$/.test(ord) ? 'NUM' : 'VAR', /^\d+$/.test(ord) ? { v: ord } : { name: ord, tex: ord }, i, i + len);
            i += len;
            const pw = W(i) === 'power';
            push('POWEND', { synthetic: !pw }, i, pw ? i + 1 : i);
            if (pw) i++;
          }
        }
        continue;
      }
      if (w in FUNCS) { push('FUNC', { tex: FUNCS[w] }, i, i + 1); i++; continue; }
      if (w in GREEK) { push('VAR', { name: GREEK[w], tex: GREEK[w] }, i, i + 1); i++; continue; }
      if (/^[a-z]$/.test(w)) { const nm = words[i].cap ? w.toUpperCase() : w; push('VAR', { name: nm, tex: nm }, i, i + 1); i++; continue; }
      if (FILLER.has(w)) { carry(i); i++; continue; }
      ignored.push(words[i].raw); carry(i); i++;
    }
    return { toks: post(toks), ignored };
  }

  // ── Lexer clean-up: unary minus, functions that swallow "of" and "squared", "q one" as q₁, matching closers ───────
  function post(toks) {
    let out = [];
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k], prev = out[out.length - 1], next = toks[k + 1];
      if ((t.k === 'MINUS') && (!prev || PREFIXY.has(prev.k))) t.k = 'NEG';
      if (t.k === 'FUNC') {
        if (next && next.k === 'SQ' && !next.all && toks[k + 2] && ['VAR', 'NUM', 'OF', 'QUANT', 'SUBV'].includes(toks[k + 2].k)) {
          t.pow = next.v; t.text += ' ' + next.text; t.w1 = next.w1; k++;
        }
        if (toks[k + 1] && toks[k + 1].k === 'OF') { t.of = true; t.text += ' ' + toks[k + 1].text; t.w1 = toks[k + 1].w1; k++; }
      }
      if (t.k === 'SQRT' && toks[k + 1] && toks[k + 1].k === 'OF') { t.text += ' ' + toks[k + 1].text; t.w1 = toks[k + 1].w1; k++; }
      // a letter said with a digit is a subscript: "q one" → q₁, "x 2" → x₂
      if (t.k === 'VAR' && next && next.k === 'NUM' && /^\d$/.test(next.v) && !next.pause && !['\\pi', '\\infty'].includes(t.name)
        && !(prev && (prev.k === 'POW' || prev.k === 'SUB'))) {
        t.k = 'SUBV'; t.sub = next.v; t.text += ' ' + next.text; t.w1 = next.w1; k++;
      }
      out.push(t);
    }
    // closers pair with their openers; an unpaired closer is dropped
    const stack = [], drop = new Set();
    out.forEach((t, k) => {
      if (t.k === 'QUANT' || t.k === 'ABS') stack.push(k);
      if (t.k === 'CLOSE') { if (stack.length) { const o = stack.pop(); out[o].closed = true; } else drop.add(k); }
    });
    const pair = (open, close) => {
      const st = [];
      out.forEach((t, k) => {
        if (t.k === open) st.push(k);
        if (t.k === close) { if (st.length) out[st.pop()].closed = true; else drop.add(k); }
      });
    };
    pair('SQRT', 'ENDROOT');
    pair('POW', 'POWEND');
    out = out.filter((_, k) => !drop.has(k));
    // the first "over" inside "start fraction … end fraction" is that fraction's bar
    const fs = [];
    out.forEach((t) => {
      if (t.k === 'QUANT' || t.k === 'ABS') fs.push({ t, used: false });
      else if (t.k === 'CLOSE') fs.pop();
      else if (t.k === 'OVER' && fs.length && fs[fs.length - 1].t.kind === 'frac' && !fs[fs.length - 1].used) { t.inFrac = true; fs[fs.length - 1].used = true; }
    });
    // "the quantity a plus b over c": the first "over", "squared" or "to the" after an unclosed quantity takes the group
    // which one: the first that comes after a pause, or else the last before the equals sign
    out.forEach((t, k) => {
      if (t.k !== 'QUANT' || t.closed || t.kind !== 'quantity') return;
      const ops = [];
      for (let j = k + 1; j < out.length; j++) {
        const x = out[j];
        if (x.k === 'REL' || x.k === 'QUANT') break;
        if (x.k === 'OVER' || x.k === 'SQ' || x.k === 'POW') ops.push(x);
      }
      const pick = ops.find((x) => x.pause) || ops[ops.length - 1];
      if (pick) pick.afterQuant = true;
    });
    out.forEach((t, k) => { t.i = k; t.laterPause = out.slice(k + 1).some((x) => x.pause); });
    return out;
  }

  // Scope choices per token. t: tight (order of operations), m: one more term, w: wide (to the end of its group),
  // p: to the next pause, c: closed by a word ("end root", "power", "end quantity").
  function options(t, side) {
    switch (t.k) {
      case 'OVER': return side === 'L' ? (t.all || t.inFrac ? ['w'] : ['t', 'w']) : (t.inFrac ? ['w'] : ['t', 'm', 'w']);
      case 'SQ': return t.all ? ['w'] : ['t', 'w'];
      case 'POW': return side === 'L' ? (t.all ? ['w'] : ['t', 'w']) : (t.closed ? ['c'] : ['t', 'm', 'w']);
      case 'SQRT': return t.closed ? ['c'] : ['t', 'm', 'w'];
      case 'QUANT': case 'ABS': return t.closed ? ['c'] : t.laterPause ? ['w', 'p'] : ['w'];
      case 'LIM': return ['w', 'm', 't'];
      default: return ['t', 'm', 'w'];
    }
  }

  // ── 3. Parse: one reading per set of choices ───────────────────────────────────────────────────────────────────
  const OPS = new Set(['REL', 'PLUS', 'MINUS', 'PM', 'MP', 'TIMES', 'DOT', 'CROSS', 'CHOOSE', 'GIVEN', 'OVER', 'SQ', 'POW', 'FACT',
    'PRIME', 'NAUGHT', 'ACC', 'DEG', 'PCT', 'SUB', 'OF', 'CUP', 'CAP', 'COMP']);
  const STARTS = new Set(['NUM', 'VAR', 'SUBV', 'FRACW', 'QUANT', 'ABS', 'SQRT', 'FUNC', 'INT', 'SUM', 'LIM', 'DFRAC', 'DOP', 'ACCPRE', 'DVAR', 'COMPPRE']);
  const BIG = new Set(['SQRT', 'FUNC', 'INT', 'SUM', 'LIM', 'DOP']);
  const ADD = new Set(['PLUS', 'MINUS', 'PM', 'MP']);
  const CLOSERS = new Set(['CLOSE', 'ENDROOT', 'POWEND']);
  const BAD = { bad: true };
  const OPTEX = { PLUS: '+', MINUS: '-', PM: '\\pm', MP: '\\mp', TIMES: '\\times', DOT: '\\cdot', CROSS: '\\times', CUP: '\\cup', CAP: '\\cap' };

  function parse(tokens, choose, cfg) {
    let pos = 0;
    const st = { intDepth: 0, pauseStop: false, noOf: false };
    // bounds of an integral, sum or limit end at "of", which there opens the body rather than applying a function
    const bound = (rbp) => { const saved = st.noOf; st.noOf = true; try { return expr(rbp); } finally { st.noOf = saved; } };
    const M = (t, side = '') => choose(t, side);
    const mk = (type, tok, props) => Object.assign({ t: type, tok: tok ? tok.i : -1, extra: [] }, props);
    const peek = (k) => tokens[pos] && tokens[pos].k === k;
    const hole = () => mk('hole', null, {});
    const expect = (k) => { if (!peek(k)) { if (cfg.partial && pos >= tokens.length) return null; throw BAD; } return tokens[pos++]; };

    function lbpOf(n) {
      switch (n.k) {
        case 'REL': return 10;
        case 'OVER': return M(n, 'L') === 'w' ? 15 : 60;
        case 'GIVEN': return 22;
        case 'PLUS': case 'MINUS': case 'PM': case 'MP': case 'CUP': return 40;
        case 'TIMES': case 'DOT': case 'CROSS': case 'CAP': return 50;
        case 'CHOOSE': return 55;
        case 'SQ': return M(n) === 'w' ? 15 : 80;
        case 'POW': return M(n, 'L') === 'w' ? 15 : 80;
        case 'FACT': case 'DEG': case 'PCT': return 80;
        case 'PRIME': case 'COMP': return 92;
        case 'SUB': case 'NAUGHT': case 'ACC': return 95;
        case 'OF': return st.noOf ? 0 : 90;
        case 'DVAR': return st.intDepth > 0 ? 0 : 70;
      }
      if (STARTS.has(n.k)) return n.pause && cfg.pauses ? 45 : BIG.has(n.k) ? 62 : 70;
      return 0;
    }

    function expr(rbp) {
      const t = tokens[pos];
      if (!t) { if (cfg.partial) return hole(); throw BAD; }
      pos++;
      let left = nud(t);
      for (;;) {
        const n = tokens[pos];
        if (!n) break;
        if (st.pauseStop && n.pause && !CLOSERS.has(n.k)) break;
        const lb = lbpOf(n);
        if (lb <= rbp) break;
        if (OPS.has(n.k)) { pos++; left = led(n, left); }
        else left = mk('mul', null, { a: left, b: expr(lb) });
      }
      return left;
    }

    function scoped(o, tight, wide = 15) {
      if (o === 't') return expr(tight);
      if (o === 'w') return expr(wide);
      if (o === 'm') {
        // the tight scope, then one more + or − term: "x plus h", "n minus one", "b squared minus four a c"
        const l = expr(tight), n = tokens[pos];
        if (!n || !ADD.has(n.k) || (st.pauseStop && n.pause)) throw BAD;
        pos++;
        return mk('bin', n, { op: OPTEX[n.k], a: l, b: expr(Math.max(tight, 41)) });
      }
      throw BAD;
    }

    function attachWide(g) {
      for (;;) {
        const n = tokens[pos];
        if (!n) return g;
        if (n.k === 'SQ' && M(n) === 'w') { pos++; g = mk('pow', n, { a: g, b: mk('num', null, { v: n.v }), sq: true }); continue; }
        if (n.k === 'POW' && M(n, 'L') === 'w') { pos++; g = ledPow(n, g); continue; }
        if (n.k === 'OVER' && M(n, 'L') === 'w') { pos++; g = ledOver(n, g); continue; }
        return g;
      }
    }

    function ledOver(t, left) { return mk('frac', t, { num: left, den: scoped(M(t, 'R'), 60, 15) }); }
    function ledPow(t, left) {
      const o = M(t, 'R');
      let b;
      if (o === 'c') { b = expr(5); const e = expect('POWEND'); return mk('pow', t, { a: left, b, extra: e ? [e.i] : [] }); }
      b = scoped(o, 65, 15);
      return mk('pow', t, { a: left, b });
    }

    function nud(t) {
      switch (t.k) {
        case 'NUM': return mk('num', t, { v: t.v });
        case 'VAR': return mk('var', t, { name: t.name, tex: t.tex });
        case 'SUBV': return mk('sub', t, { a: mk('var', null, { name: t.name, tex: t.tex }), b: mk('num', null, { v: t.sub }) });
        case 'FRACW': return mk('frac', t, { num: mk('num', null, { v: t.n }), den: mk('num', null, { v: t.d }), word: true });
        case 'NEG': return mk('neg', t, { a: expr(70) });
        case 'PM': case 'MP': return mk('pmpre', t, { op: OPTEX[t.k], a: expr(70) });
        case 'PLUS': return expr(70);
        case 'DFRAC': return mk('dfrac', t, { y: t.y, x: t.x, order: t.order, partial: t.partial });
        case 'DVAR': return mk('dvar', t, { v: t.v });
        case 'ACCPRE': return mk('acc', t, { acc: t.acc, a: expr(96) });
        case 'COMPPRE': return mk('comp', t, { a: expr(92) });
        case 'QUANT': case 'ABS': {
          const o = M(t), saved = st.pauseStop;
          st.pauseStop = o === 'p' ? true : o === 'c' ? false : saved;
          const inner = o === 'c' ? expr(5) : expr(t.kind === 'frac' ? 12 : 15);
          st.pauseStop = saved;
          if (o === 'p' && !(tokens[pos] && tokens[pos].pause)) throw BAD;
          let g = mk(t.k === 'ABS' ? 'abs' : 'group', t, { a: inner, kind: t.kind });
          if (o === 'c') { const e = expect('CLOSE'); if (e) g.extra.push(e.i); }
          if (o !== 'c' && t.k === 'QUANT') g = attachWide(g);
          return g;
        }
        case 'SQRT': {
          const o = M(t);
          const idx = t.n ? (/^\d+$/.test(t.n) ? mk('num', null, { v: t.n }) : mk('var', null, { name: t.n, tex: t.n })) : null;
          if (o === 'c') {
            const saved = st.pauseStop; st.pauseStop = false;
            const a = expr(5); st.pauseStop = saved;
            const e = expect('ENDROOT'); return mk('sqrt', t, { a, n: idx, extra: e ? [e.i] : [] });
          }
          return mk('sqrt', t, { a: scoped(o, 65, 15), n: idx });
        }
        case 'FUNC': return mk('func', t, { name: t.tex, pow: t.pow, base: t.base, of: t.of, a: scoped(M(t), 65, 15) });
        case 'INT': {
          const ex = [];
          let lo = null, hi = null;
          if (peek('FROM')) { ex.push(pos++); lo = bound(20); const e = expect('TO'); if (e) ex.push(e.i); hi = bound(20); }
          if (peek('OF')) ex.push(pos++);
          st.intDepth++;
          const a = expr(12);
          st.intDepth--;
          let dv = null;
          if (peek('DVAR')) { dv = tokens[pos].v; ex.push(pos++); }
          return mk('int', t, { lo, hi, a, dv, extra: ex });
        }
        case 'SUM': {
          const ex = [];
          let lo = null, hi = null;
          if (peek('FROM')) { ex.push(pos++); lo = bound(5); const e = expect('TO'); if (e) ex.push(e.i); hi = bound(20); }
          if (peek('OF')) ex.push(pos++);
          return mk('sum', t, { op: t.op, lo, hi, a: scoped(M(t), 65, 12), extra: ex });
        }
        case 'LIM': {
          const ex = [];
          if (peek('AS')) ex.push(pos++);
          const v = bound(75);
          const e = expect('APPROACH'); if (e) ex.push(e.i);
          const to = bound(75);
          if (peek('OF')) ex.push(pos++);
          return mk('lim', t, { v, to, a: scoped(M(t), 65, 12), extra: ex });
        }
        case 'DOP': {
          const ex = [];
          if (peek('OF')) ex.push(pos++);
          return mk('dop', t, { x: t.x, order: t.order, partial: t.partial, a: scoped(M(t), 65, 12), extra: ex });
        }
      }
      if (cfg.partial && OPS.has(t.k)) { pos--; return led(tokens[pos++], hole()); }
      throw BAD;
    }

    function led(t, left) {
      switch (t.k) {
        case 'REL': return mk('rel', t, { op: t.op, a: left, b: expr(10) });
        case 'PLUS': case 'MINUS': case 'PM': case 'MP': return mk('bin', t, { op: OPTEX[t.k], a: left, b: expr(40) });
        case 'TIMES': case 'DOT': case 'CROSS': return mk('bin', t, { op: OPTEX[t.k], times: t.k, a: left, b: expr(50) });
        case 'CHOOSE': return mk('choose', t, { a: left, b: expr(55) });
        case 'CUP': return mk('bin', t, { op: '\\cup', a: left, b: expr(40) });
        case 'CAP': return mk('bin', t, { op: '\\cap', a: left, b: expr(50) });
        case 'COMP': return mk('comp', t, { a: left });
        case 'GIVEN': return mk('given', t, { a: left, b: expr(22) });
        case 'OVER': return ledOver(t, left);
        case 'SQ': return mk('pow', t, { a: left, b: mk('num', null, { v: t.v }), sq: true });
        case 'POW': return ledPow(t, left);
        case 'FACT': return mk('fact', t, { a: left });
        case 'PRIME': return mk('prime', t, { a: left, n: t.n });
        case 'NAUGHT': return mk('sub', t, { a: left, b: mk('num', null, { v: '0' }) });
        case 'ACC': return mk('acc', t, { acc: t.acc, a: left });
        case 'DEG': return mk('deg', t, { a: left });
        case 'PCT': return mk('pct', t, { a: left });
        case 'SUB': return mk('sub', t, { a: left, b: scoped(M(t), 96, 15) });
        case 'OF': {
          if (!['var', 'sub', 'prime', 'acc'].includes(left.t) || (left.t === 'var' && /^\\(pi|infty)$/.test(left.name))) throw BAD;
          const o = M(t);
          let a = scoped(o, 65, 15);
          // "P of A union B" is P(A ∪ B): a union of a probability and a set means nothing, so the sets stay inside
          if (o !== 'w') while (peek('CUP') || peek('CAP')) { const s = tokens[pos++]; a = mk('bin', s, { op: OPTEX[s.k], a, b: expr(65) }); }
          // "P of X equals k equals …": with a second "equals" still to come, the first one is inside: P(X = k)
          if (o === 't' && peek('REL') && tokens[pos].op === '=' && tokens.slice(pos + 1).some((x) => x.k === 'REL' && x.op === '=')) {
            const r = tokens[pos++]; a = mk('rel', r, { op: '=', a, b: expr(65) });
          }
          if (o === 't' && peek('GIVEN')) { const g = tokens[pos++]; a = mk('given', g, { a, b: expr(65) }); }
          return mk('apply', t, { f: left, a });
        }
      }
      throw BAD;
    }

    const tree = expr(0);
    if (pos < tokens.length) throw BAD;
    return tree;
  }

  // Every reading: a depth-first walk over the choices the parse actually consults.
  function enumerate(tokens, cfg, limit = 4000) {
    const out = [];
    let prefix = [];
    for (let guard = 0; guard < limit; guard++) {
      const trail = [], memo = new Map();
      let k = 0;
      const choose = (t, side) => {
        const key = t.i + side;
        if (memo.has(key)) return memo.get(key);
        const opts = options(t, side);
        const c = k < prefix.length ? prefix[k] : 0;
        trail.push({ t, side, n: opts.length, c, opt: opts[c] }); k++;
        memo.set(key, opts[c]);
        return opts[c];
      };
      let tree = null;
      try { tree = parse(tokens, choose, cfg); } catch (e) { if (!e || !e.bad) throw e; }
      if (tree) out.push({ tree, trail: trail.map(({ t, side, opt }) => ({ t, side, opt })) });
      let j = trail.length - 1;
      while (j >= 0 && trail[j].c + 1 >= trail[j].n) j--;
      if (j < 0) break;
      prefix = trail.slice(0, j).map((x) => x.c).concat(trail[j].c + 1);
    }
    return out;
  }

  // ── 4. LaTeX ────────────────────────────────────────────────────────────────────────────────────────────────────
  const kidsOf = (n) => ['a', 'b', 'num', 'den', 'lo', 'hi', 'n', 'f', 'v', 'to'].map((k) => n[k]).filter((x) => x && typeof x === 'object' && x.t);

  function prec(n) {
    switch (n.t) {
      case 'rel': return 10;
      case 'given': return 22;
      case 'bin': return n.times || n.op === '\\cap' ? 50 : 40;
      case 'neg': case 'pmpre': return 45;
      case 'mul': return 70;
      case 'group': return n.kind === 'paren' ? 100 : prec(n.a);
      case 'func': return 65;
      case 'int': case 'sum': case 'lim': case 'dop': return 30;
      default: return 100;
    }
  }
  const strip = (n) => (n.t === 'group' && n.kind !== 'paren' ? strip(n.a) : n);
  const simpleArg = (n) => {
    n = strip(n);
    if (['num', 'var', 'sub', 'acc', 'dvar'].includes(n.t)) return true;
    if (n.t === 'pow') return simpleArg(n.a) && ['num', 'var'].includes(strip(n.b).t);
    if (n.t === 'mul') return simpleArg(n.a) && simpleArg(n.b);
    return false;
  };

  function toTex(root, paired) {
    const P = (n, s) => (paired && n.tok >= 0 ? `\\htmlClass{p p${n.tok}}{${s}}` : s);
    const PB = (n, s) => (paired && n.tok >= 0 ? `\\mathbin{${P(n, s)}}` : s);
    const PR = (n, s) => (paired && n.tok >= 0 ? `\\mathrel{${P(n, s)}}` : s);
    const paren = (n, s) => (n.t === 'group' && n.tok >= 0 ? P(n, `\\left(${s}\\right)`) : `\\left(${s}\\right)`);
    const wrapIf = (n, cond) => {
      const inner = n.t === 'group' ? T(strip(n)) : T(n);
      if (n.t === 'group' && n.kind === 'paren') return T(n);
      return cond ? paren(n, inner) : (n.t === 'group' ? P(n, inner) : inner);
    };
    const atomic = (n) => { n = strip(n); return ['num', 'var', 'sub', 'acc', 'apply', 'abs', 'dfrac', 'hole', 'prime'].includes(n.t) && !(n.t === 'num' && n.v.startsWith('-')); };
    function T(n) {
      switch (n.t) {
        case 'num': return P(n, n.v);
        case 'var': return P(n, n.tex);
        case 'hole': return paired ? '\\htmlClass{hole}{\\square}' : '\\square';
        case 'group':
          if (n.kind === 'paren') return P(n, `\\left(${T(n.a)}\\right)`);
          return P(n, T(n.a));
        case 'rel': return `${T(n.a)} ${PR(n, n.op)} ${T(n.b)}`;
        case 'given': return `${T(n.a)} ${PR(n, '\\mid')} ${T(n.b)}`;
        case 'bin': {
          let op = n.op;
          if (n.times === 'TIMES') {
            const b = strip(n.b), a = strip(n.a);
            op = (a.t === 'num' && (b.t === 'num' || (b.t === 'pow' && strip(b.a).t === 'num'))) ? '\\times' : '\\cdot';
          }
          const p = prec(n);
          const L = wrapIf(n.a, prec(n.a) < p);
          const rb = strip(n.b);
          const bigR = ['int', 'sum', 'lim', 'dop'].includes(rb.t);
          const R = wrapIf(n.b, (prec(n.b) < p && !bigR) || (prec(n.b) === p && (n.op === '-' || n.op === '\\pm' || n.op === '\\mp')) || rb.t === 'neg' || rb.t === 'pmpre');
          return `${L} ${PB(n, op)} ${R}`;
        }
        case 'mul': {
          const a = strip(n.a), b = strip(n.b);
          const bigOp = (x) => ['int', 'sum', 'lim', 'dop'].includes(x.t);
          const L = wrapIf(n.a, (prec(n.a) < 70 && a.t !== 'neg' && a.t !== 'func' && !bigOp(a)) || (a.t === 'func' && !BIGLIKE(b)) || bigOp(a));
          const R = wrapIf(n.b, (prec(n.b) < 65 && !bigOp(b)) || b.t === 'neg' || b.t === 'pmpre');
          const needDot = /[\d.]$/.test(stripMarks(L)) && /^[\d.]/.test(stripMarks(R));
          return needDot ? `${L} \\cdot ${R}` : `${L} ${R}`;
        }
        case 'neg': return `${P(n, '-')}${wrapIf(n.a, prec(n.a) <= 45)}`;
        case 'pmpre': return `${P(n, n.op)}${wrapIf(n.a, prec(n.a) <= 45)}`;
        case 'frac': return P(n, `\\frac{${T(strip(n.num))}}{${T(strip(n.den))}}`);
        case 'pow': {
          const base = wrapIf(n.a, !atomic(n.a));
          const e = T(strip(n.b));
          return `${base}^{${P(n, e)}}`;
        }
        case 'sub': {
          const base = wrapIf(n.a, !atomic(n.a));
          const s = T(strip(n.b));
          return n.tok >= 0 && n.a.tok < 0 ? P(n, `${base}_{${s}}`) : `${base}_{${P(n, s)}}`;
        }
        case 'sqrt': return P(n, n.n ? `\\sqrt[${T(n.n)}]{${T(strip(n.a))}}` : `\\sqrt{${T(strip(n.a))}}`);
        case 'abs': return P(n, `\\left|${T(strip(n.a))}\\right|`);
        case 'func': {
          let name = n.name + (n.base ? `_{${n.base}}` : '') + (n.pow ? `^{${n.pow}}` : '');
          const arg = strip(n.a);
          if (n.name === '\\mathbb{E}') return `${P(n, name)}\\left[${T(arg)}\\right]`;
          if (n.name === '\\operatorname{Var}') return `${P(n, name)}\\left(${T(arg)}\\right)`;
          const body = simpleArg(arg) && !n.of ? ` ${T(arg)}` : simpleArg(arg) ? ` ${T(arg)}` : `\\left(${T(arg)}\\right)`;
          return `${P(n, name)}${body}`;
        }
        case 'apply': return P(n, `${T(n.f)}\\left(${T(strip(n.a))}\\right)`);
        case 'choose': return P(n, `\\binom{${T(strip(n.a))}}{${T(strip(n.b))}}`);
        case 'fact': return `${wrapIf(n.a, !atomic(n.a))}${P(n, '!')}`;
        case 'prime': return `${T(n.a)}${P(n, n.n === 2 ? "''" : "'")}`;
        case 'comp': return `${wrapIf(n.a, !atomic(n.a))}^{${P(n, 'c')}}`;
        case 'acc': return P(n, `\\${n.acc}{${T(strip(n.a))}}`);
        case 'deg': return `${T(n.a)}${P(n, '^{\\circ}')}`;
        case 'pct': return `${T(n.a)}${P(n, '\\%')}`;
        case 'dvar': return P(n, `d${n.v.tex}`);
        case 'dfrac': {
          const d = n.partial ? '\\partial ' : 'd';
          const o = n.order === 2 ? '^{2}' : '';
          return P(n, `\\frac{${d}${o}${n.partial ? ' ' : ''}${n.y.tex}}{${d}${n.x.tex}${o}}`);
        }
        case 'dop': {
          const d = n.partial ? '\\partial' : 'd';
          const o = n.order === 2 ? '^{2}' : '';
          const body = strip(n.a);
          return `${P(n, `\\frac{${d}${o}}{${d} ${n.x.tex}${o}}`)} ${wrapIf(n.a, prec(body) < 70 && body.t !== 'func')}`;
        }
        case 'int': {
          const lim = n.lo ? `_{${T(strip(n.lo))}}^{${T(strip(n.hi))}}` : '';
          const dv = n.dv ? ` \\, ${paired ? `\\htmlClass{p p${n.extra[n.extra.length - 1]}}{d${n.dv.tex}}` : `d${n.dv.tex}`}` : '';
          return `${P(n, `\\int${lim}`)} ${T(n.a)}${dv}`;
        }
        case 'sum': {
          const lim = n.lo ? `_{${T(strip(n.lo))}}^{${T(strip(n.hi))}}` : '';
          return `${P(n, `${n.op}${lim}`)} ${wrapIf(n.a, prec(n.a) <= 40)}`;
        }
        case 'lim': return `${P(n, `\\lim_{${T(n.v)} \\to ${T(n.to)}}`)} ${wrapIf(n.a, prec(n.a) <= 40)}`;
      }
      return '';
    }
    return T(root).replace(/\s+/g, ' ').trim();
  }
  const BIGLIKE = (n) => ['func', 'sqrt', 'int', 'sum', 'lim', 'dop'].includes(n.t);
  const stripMarks = (s) => s.replace(/\\htmlClass\{[^}]*\}\{/g, '').replace(/\\math(bin|rel)\{/g, '').replace(/[{}]/g, '').trim();

  // ── 4b. The other formats you can say: plain text (symbols that paste anywhere) and code (Python) ────────────────
  const UNI = { alpha: 'α', beta: 'β', gamma: 'γ', Gamma: 'Γ', delta: 'δ', Delta: 'Δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
    theta: 'θ', Theta: 'Θ', iota: 'ι', kappa: 'κ', lambda: 'λ', Lambda: 'Λ', mu: 'μ', nu: 'ν', xi: 'ξ', Xi: 'Ξ', pi: 'π', Pi: 'Π', rho: 'ρ',
    sigma: 'σ', Sigma: 'Σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', Phi: 'Φ', chi: 'χ', psi: 'ψ', Psi: 'Ψ', omega: 'ω', Omega: 'Ω',
    infty: '∞', hbar: 'ℏ', partial: '∂', nabla: '∇', ell: 'ℓ' };
  const uni = (tex) => String(tex).replace(/\\([A-Za-z]+)/g, (m, g) => UNI[g] || g).replace(/\\mathbf\{?|[{}\\]/g, '');
  const SUPS = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '−': '⁻', '-': '⁻', n: 'ⁿ', i: 'ⁱ', '(': '⁽', ')': '⁾' };
  const SUBS = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '−': '₋', '-': '₋', a: 'ₐ', e: 'ₑ', o: 'ₒ',
    x: 'ₓ', h: 'ₕ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', p: 'ₚ', s: 'ₛ', t: 'ₜ', i: 'ᵢ', j: 'ⱼ', r: 'ᵣ', u: 'ᵤ', v: 'ᵥ' };
  const script = (s, map) => ([...s].length && [...s].every((c) => map[c]) ? [...s].map((c) => map[c]).join('') : null);
  const VULGAR = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '1/8': '⅛' };
  const OPU = { '+': '+', '-': '−', '\\pm': '±', '\\mp': '∓', '\\times': '×', '\\cdot': '·', '\\cup': '∪', '\\cap': '∩' };
  const RELU = { '=': '=', '<': '<', '>': '>', '\\le': '≤', '\\ge': '≥', '\\ne': '≠', '\\approx': '≈', '\\propto': '∝' };
  const ACCU = { hat: '̂', bar: '̄', vec: '⃗', dot: '̇', ddot: '̈', tilde: '̃' };
  const plainAtomic = (n) => { n = strip(n); return ['num', 'var', 'sub', 'acc', 'apply', 'abs', 'hole', 'prime', 'fact', 'dvar', 'choose'].includes(n.t) && !(n.t === 'num' && /^-/.test(n.v)); };

  function toPlain(root) {
    const W = (n, cond) => { if (n.t === 'group' && n.kind === 'paren') return PL(n); const s = PL(strip(n)); return cond ? `(${s})` : s; };
    const texBit = (s, map, ch) => { const u = uni(s); return script(u, map) || `${ch}${u}`; };
    const lim = (n) => {
      if (!n.lo) return '';
      const lo = PL(strip(n.lo)), hi = PL(strip(n.hi));
      return (script(lo, SUBS) || `_(${lo})`) + (script(hi, SUPS) || `^(${hi})`);
    };
    function PL(n) {
      switch (n.t) {
        case 'num': return String(n.v).replace(/^-/, '−');
        case 'var': return uni(n.tex);
        case 'hole': return '□';
        case 'group': return n.kind === 'paren' ? `(${PL(n.a)})` : PL(n.a);
        case 'rel': return `${PL(n.a)} ${RELU[n.op] || uni(n.op)} ${PL(n.b)}`;
        case 'given': return `${PL(n.a)} | ${PL(n.b)}`;
        case 'bin': {
          let op = OPU[n.op] || n.op;
          if (n.times === 'TIMES') { const a = strip(n.a), b = strip(n.b); op = a.t === 'num' && (b.t === 'num' || (b.t === 'pow' && strip(b.a).t === 'num')) ? '×' : '·'; }
          const p = prec(n), rb = strip(n.b);
          return `${W(n.a, prec(n.a) < p)} ${op} ${W(n.b, prec(n.b) < p || (prec(n.b) === p && ['-', '\\pm', '\\mp'].includes(n.op)) || rb.t === 'neg' || rb.t === 'pmpre')}`;
        }
        case 'mul': {
          const a = strip(n.a), b = strip(n.b);
          const L = W(n.a, (prec(n.a) < 70 && a.t !== 'neg' && a.t !== 'func') || (a.t === 'frac' && !VULGAR[`${PL(a.num)}/${PL(a.den)}`]));
          const R = W(n.b, prec(n.b) < 65 || b.t === 'neg' || b.t === 'pmpre' || b.t === 'frac');
          const sep = /\d$/.test(L) && /^\d/.test(R) ? '·' : (a.t === 'func' || b.t === 'func' || b.t === 'int' || b.t === 'sum') ? ' ' : '';
          return L + sep + R;
        }
        case 'neg': return '−' + W(n.a, prec(n.a) <= 45);
        case 'pmpre': return (OPU[n.op] || '±') + W(n.a, prec(n.a) <= 45);
        case 'frac': {
          const nu = strip(n.num), de = strip(n.den), v = VULGAR[`${PL(nu)}/${PL(de)}`];
          if (v && nu.t === 'num' && de.t === 'num') return v;
          return `${W(n.num, !plainAtomic(nu) && !['pow', 'sqrt'].includes(nu.t))} / ${W(n.den, !plainAtomic(de) && !['pow', 'sqrt'].includes(de.t))}`;
        }
        case 'pow': {
          const base = W(n.a, !plainAtomic(n.a)), e = PL(strip(n.b));
          return base + (script(e, SUPS) || `^${plainAtomic(n.b) ? e : `(${e})`}`);
        }
        case 'sub': {
          const base = W(n.a, !plainAtomic(n.a)), s = PL(strip(n.b));
          return base + (script(s, SUBS) || `_${/^[\p{L}\p{N}]+$/u.test(s) ? s : `(${s})`}`);
        }
        case 'sqrt': {
          const a = strip(n.a), inner = PL(a);
          const rad = n.n ? ({ 3: '∛', 4: '∜' }[PL(n.n)] || `${script(PL(n.n), SUPS) || PL(n.n)}√`) : '√';
          return rad + (plainAtomic(a) || a.t === 'pow' ? inner : `(${inner})`);
        }
        case 'abs': return `|${PL(strip(n.a))}|`;
        case 'func': {
          if (n.name === '\\mathbb{E}') return `E[${PL(strip(n.a))}]`;
          if (n.name === '\\operatorname{Var}') return `Var(${PL(strip(n.a))})`;
          let name = n.name.replace(/^\\/, '').replace(/^operatorname\{?|\}$/g, '');
          if (n.base) name += texBit(n.base, SUBS, '_');
          if (n.pow) name += texBit(n.pow, SUPS, '^');
          const arg = strip(n.a);
          return name + (simpleArg(arg) ? ' ' + PL(arg) : `(${PL(arg)})`);
        }
        case 'apply': return `${PL(n.f)}(${PL(strip(n.a))})`;
        case 'choose': return `C(${PL(strip(n.a))}, ${PL(strip(n.b))})`;
        case 'fact': return W(n.a, !plainAtomic(n.a)) + '!';
        case 'prime': return PL(n.a) + (n.n === 2 ? '″' : '′');
        case 'comp': return W(n.a, !plainAtomic(n.a)) + 'ᶜ';
        case 'acc': { const s = PL(strip(n.a)); return [...s].length === 1 && ACCU[n.acc] ? s + ACCU[n.acc] : `${n.acc}(${s})`; }
        case 'deg': return PL(n.a) + '°';
        case 'pct': return PL(n.a) + '%';
        case 'dvar': return 'd' + uni(n.v.tex);
        case 'dfrac': { const d = n.partial ? '∂' : 'd', o = n.order === 2 ? '²' : ''; return `${d}${o}${uni(n.y.tex)}/${d}${uni(n.x.tex)}${o}`; }
        case 'dop': { const d = n.partial ? '∂' : 'd', o = n.order === 2 ? '²' : ''; return `${d}${o}/${d}${uni(n.x.tex)}${o} ${W(n.a, prec(strip(n.a)) < 70)}`; }
        case 'int': return `∫${lim(n)} ${PL(n.a)}${n.dv ? ' d' + uni(n.dv.tex) : ''}`;
        case 'sum': return `${n.op === '\\prod' ? '∏' : '∑'}${lim(n)} ${W(n.a, prec(n.a) <= 40)}`;
        case 'lim': return `lim(${PL(n.v)}→${PL(n.to)}) ${W(n.a, prec(n.a) <= 40)}`;
      }
      return '';
    }
    return PL(root).replace(/\s+/g, ' ').trim();
  }

  // Python: math for numbers, sympy (sp) for calculus. Names follow the Dictionary's example (eta = 1 - t_c / t_h).
  function toCode(root) {
    let pm = false;
    const ident = (tex) => {
      const t = String(tex);
      if (t === 'e') return 'math.e';
      if (t === '\\pi') return 'math.pi';
      if (t === '\\infty') return 'math.inf';
      return t.replace(/\\mathbf\{?|[{}]/g, '').replace(/\\([A-Za-z]+)/g, '$1');
    };
    const isName = (n) => { n = strip(n); return n.t === 'var' || n.t === 'sub' || n.t === 'acc' || n.t === 'prime'; };
    const codeAtomic = (n) => { n = strip(n); return ['num', 'var', 'sub', 'acc', 'apply', 'abs', 'hole', 'prime', 'fact', 'choose', 'sqrt', 'func', 'dfrac', 'int', 'sum', 'lim'].includes(n.t) && !(n.t === 'num' && /^-/.test(n.v)); };
    const W = (n, cond) => { const s = C(strip(n)); return cond ? `(${s})` : s; };
    const FN = { '\\sin': 'math.sin', '\\cos': 'math.cos', '\\tan': 'math.tan', '\\arcsin': 'math.asin', '\\arccos': 'math.acos', '\\arctan': 'math.atan',
      '\\sinh': 'math.sinh', '\\cosh': 'math.cosh', '\\tanh': 'math.tanh', '\\ln': 'math.log', '\\exp': 'math.exp', '\\det': 'np.linalg.det' };
    const bound = (s) => s.replace(/math\.inf/g, 'sp.oo');
    function C(n) {
      switch (n.t) {
        case 'num': return String(n.v);
        case 'var': return ident(n.tex);
        case 'hole': return '_';
        case 'group': return n.kind === 'paren' ? `(${C(n.a)})` : C(n.a);
        case 'rel': return `${C(n.a)} ${{ '=': '==', '<': '<', '>': '>', '\\le': '<=', '\\ge': '>=', '\\ne': '!=', '\\approx': '==' }[n.op] || '=='} ${C(n.b)}`;
        case 'given': return `${C(n.a)}_given_${C(n.b)}`.toLowerCase();
        case 'bin': {
          if (n.op === '\\pm' || n.op === '\\mp') pm = true;
          const op = { '+': '+', '-': '-', '\\pm': '+', '\\mp': '-', '\\times': '*', '\\cdot': '*', '\\cup': '|', '\\cap': '&' }[n.op] || n.op;
          const p = prec(n), rb = strip(n.b);
          return `${W(n.a, prec(n.a) < p)} ${op} ${W(n.b, prec(n.b) < p || (prec(n.b) === p && ['-', '\\pm', '\\mp'].includes(n.op)) || rb.t === 'neg')}`;
        }
        case 'mul': return `${W(n.a, prec(n.a) < 70 && strip(n.a).t !== 'neg')} * ${W(n.b, prec(n.b) < 65 || strip(n.b).t === 'neg')}`;
        case 'neg': return '-' + W(n.a, prec(n.a) <= 45);
        case 'pmpre': pm = true; return W(n.a, prec(n.a) <= 45);
        case 'frac': return `${W(n.num, !codeAtomic(n.num))} / ${W(n.den, !codeAtomic(n.den))}`;
        case 'pow': {
          const a = strip(n.a);
          if (a.t === 'var' && a.tex === 'e') return `math.exp(${C(strip(n.b))})`;
          return `${W(n.a, !codeAtomic(n.a) || a.t === 'func')}**${W(n.b, !codeAtomic(n.b) || /^-/.test(C(strip(n.b))))}`;
        }
        case 'sub': return `${C(strip(n.a))}_${C(strip(n.b))}`.toLowerCase();
        case 'sqrt': return n.n ? `${W(n.a, !codeAtomic(n.a))}**(1 / ${C(n.n)})` : `math.sqrt(${C(strip(n.a))})`;
        case 'abs': return `abs(${C(strip(n.a))})`;
        case 'func': {
          const arg = C(strip(n.a));
          let call;
          if (n.name === '\\mathbb{E}') call = `np.mean(${arg})`;
          else if (n.name === '\\operatorname{Var}') call = `np.var(${arg})`;
          else if (n.name === '\\log') call = n.base ? `math.log(${arg}, ${uni(n.base)})` : `math.log10(${arg})`;
          else if (n.name === '\\sec' || n.name === '\\csc' || n.name === '\\cot') call = `1 / math.${{ '\\sec': 'cos', '\\csc': 'sin', '\\cot': 'tan' }[n.name]}(${arg})`;
          else call = `${FN[n.name] || n.name.replace(/^\\/, '')}(${arg})`;
          return n.pow ? `${/^1 \//.test(call) ? `(${call})` : call}**${uni(n.pow)}` : call;
        }
        case 'apply': {
          const a = strip(n.a);
          if (a.t === 'given') return `${C(n.f)}_${C(a.a)}_given_${C(a.b)}`.toLowerCase();
          return `${C(n.f)}(${C(a)})`;
        }
        case 'choose': return `math.comb(${C(strip(n.a))}, ${C(strip(n.b))})`;
        case 'fact': return `math.factorial(${C(strip(n.a))})`;
        case 'prime': return `${C(n.a)}${n.n === 2 ? '_double_prime' : '_prime'}`;
        case 'comp': return `(omega - ${C(strip(n.a))})`;
        case 'acc': return `${C(strip(n.a))}_${n.acc}`;
        case 'deg': return `math.radians(${C(n.a)})`;
        case 'pct': return `(${C(n.a)} / 100)`;
        case 'dvar': return `d${ident(n.v.tex)}`;
        case 'dfrac': return `sp.diff(${ident(n.y.tex)}, ${ident(n.x.tex)}${n.order === 2 ? ', 2' : ''})`;
        case 'dop': return `sp.diff(${C(strip(n.a))}, ${ident(n.x.tex)}${n.order === 2 ? ', 2' : ''})`;
        case 'int': {
          const v = n.dv ? ident(n.dv.tex) : 'x';
          return n.lo ? `sp.integrate(${C(n.a)}, (${v}, ${bound(C(strip(n.lo)))}, ${bound(C(strip(n.hi)))}))` : `sp.integrate(${C(n.a)}, ${v})`;
        }
        case 'sum': {
          const fn = n.op === '\\prod' ? 'sp.product' : 'sp.summation';
          if (!n.lo) return `${fn}(${C(n.a)})`;
          const lo = strip(n.lo);
          const [v, start] = lo.t === 'rel' ? [C(lo.a), C(lo.b)] : ['i', C(lo)];
          return `${fn}(${C(n.a)}, (${v}, ${bound(start)}, ${bound(C(strip(n.hi)))}))`;
        }
        case 'lim': return `sp.limit(${C(n.a)}, ${C(n.v)}, ${bound(C(n.to))})`;
      }
      return '';
    }
    const r = strip(root);
    // "x equals …" reads as an assignment; any other relation stays a comparison
    const out = r.t === 'rel' && r.op === '=' && isName(r.a) ? `${C(strip(r.a))} = ${C(r.b)}` : C(r);
    return out.replace(/\s+/g, ' ').trim() + (pm ? '  # ±: use - for the other root' : '');
  }

  // What gets typed, in the format you asked for (or the default)
  // LaTeX the way a person types it: x^2 not x^{2}, 4ac not 4 a c (commands keep their space)
  function tidyTex(s) {
    s = s.replace(/([_^])\{([A-Za-z0-9])\}/g, '$1$2');
    return s.replace(/(?<![_^])(\\[A-Za-z]+|[A-Za-z0-9])( +)(?=[A-Za-z0-9])/g, (m, a) => (a.startsWith('\\') ? m : a));
  }
  function formatOut(reading, format) {
    if (format === 'latex') return tidyTex(reading.tex);
    if (format === 'plain') return toPlain(reading.tree);
    if (format === 'code') return toCode(reading.tree);
    return reading.tex;   // an equation: the app makes a native one from it
  }

  // ── 5. Equivalence: structure first, then value at three random points ─────────────────────────────────────────
  function canon(n, ci) {
    if (!n) return '∅';
    const nm = (s) => (ci ? String(s).toLowerCase() : String(s));
    switch (n.t) {
      case 'num': return 'n' + parseFloat(n.v);
      case 'var': return 'v' + nm(n.name);
      case 'group': return canon(n.a, ci);
      case 'mul': case 'bin':
        if (n.t === 'mul' || n.times) {
          const fs = [];
          const walk = (x) => { x = strip(x); if (x.t === 'mul' || (x.t === 'bin' && x.times)) { walk(x.a); walk(x.b); } else fs.push(canon(x, ci)); };
          walk(n);
          return '×(' + fs.sort().join(',') + ')';
        }
        return n.op + '(' + canon(n.a, ci) + ',' + canon(n.b, ci) + ')';
      default: {
        const extra = [n.op, n.name && nm(n.name), n.acc, n.v && n.v.name ? nm(n.v.name) : n.v, n.order, n.partial, n.pow, n.base,
          n.x && nm(n.x.tex), n.y && nm(n.y.tex), n.dv && nm(n.dv.tex)].filter((x) => x != null && x !== false).join('|');
        return n.t + '[' + extra + '](' + kidsOf(n).map((k) => canon(k, ci)).join(',') + ')';
      }
    }
  }
  function hashStr(s) { let h = 2166136261; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); } return h >>> 0; }
  const val = (key, seed) => 0.6 + (hashStr(key + '#' + seed) % 100003) / 100003 * 1.8;
  const FN = { '\\sin': Math.sin, '\\cos': Math.cos, '\\tan': Math.tan, '\\sec': (x) => 1 / Math.cos(x), '\\csc': (x) => 1 / Math.sin(x),
    '\\cot': (x) => 1 / Math.tan(x), '\\arcsin': (x) => Math.asin(x / 3), '\\arccos': (x) => Math.acos(x / 3), '\\arctan': Math.atan,
    '\\sinh': Math.sinh, '\\cosh': Math.cosh, '\\tanh': Math.tanh, '\\ln': Math.log, '\\log': Math.log10, '\\exp': Math.exp };
  function evaluate(n, seed, ci) {
    const E = (x) => evaluate(x, seed, ci);
    switch (n.t) {
      case 'num': return parseFloat(n.v);
      case 'var': return val('v' + (ci ? n.name.toLowerCase() : n.name), seed);
      case 'group': return E(n.a);
      case 'bin': { if (n.op === '\\cup' || n.op === '\\cap') return val(canon(n, ci), seed); const a = E(n.a), b = E(n.b); return n.op === '+' || n.op === '\\pm' ? a + b : n.op === '-' || n.op === '\\mp' ? a - b : a * b; }
      case 'mul': return E(n.a) * E(n.b);
      case 'neg': return -E(n.a);
      case 'pmpre': return E(n.a);
      case 'frac': return E(n.num) / E(n.den);
      case 'pow': return Math.pow(E(n.a), E(n.b));
      case 'sqrt': return Math.pow(E(n.a), 1 / (n.n ? E(n.n) : 2));
      case 'abs': return Math.abs(E(n.a));
      case 'func': {
        const f = FN[n.name];
        if (!f) return val(canon(n, ci), seed);
        let r = f(E(n.a));
        if (n.base) r = Math.log(E(n.a)) / Math.log(parseFloat(n.base) || val('v' + n.base, seed));
        return n.pow ? Math.pow(r, parseFloat(n.pow)) : r;
      }
      case 'apply': { const f = val(canon(n.f, ci), seed), x = E(n.a); return Math.sin(x * f * 1.7) + x * 0.37 + f; }
      case 'given': return E(n.a) * 1.31 + E(n.b) * 0.53;
      case 'deg': return E(n.a) * Math.PI / 180;
      case 'pct': return E(n.a) / 100;
      case 'hole': return NaN;
      case 'rel': return NaN;
      default: return val(canon(n, ci), seed);
    }
  }
  function sig(n, ci) {
    if (n.t === 'rel') return 'rel' + n.op + '[' + sig(n.a, ci) + '][' + sig(n.b, ci) + ']';
    const v = [1, 2, 3].map((s) => evaluate(n, s, ci));
    if (v.some((x) => !isFinite(x))) return 'S:' + canon(n, ci);
    return v.map((x) => x.toPrecision(7)).join(',');
  }
  function compare(a, b) {
    if (!a || !b) return 'miss';
    a = strip(a); b = strip(b);
    if (canon(a, true) === canon(b, true)) return 'exact';
    if (sig(a, true) === sig(b, true)) return 'equal';
    if (a.t === 'rel' && b.t === 'rel' && a.op === b.op && a.op === '=' && sig(a.a, true) === sig(b.b, true) && sig(a.b, true) === sig(b.a, true)) return 'equal';
    return 'miss';
  }

  // ── 6. Known formulas: the context prior ───────────────────────────────────────────────────────────────────────
  let LIB = [];
  const CHUNKY = new Set(['frac', 'sqrt', 'pow', 'apply', 'func', 'sum', 'int', 'lim']);
  function walk(n, fn) { fn(n); kidsOf(n).forEach((k) => walk(k, fn)); }
  const size = (n) => { let c = 0; walk(n, () => c++); return c; };
  // A known formula said with other letters ("y equals negative q plus or minus …") is still that formula: the same
  // tree with every letter renamed in order of first use. Constants (e, i, pi) keep their names.
  const KEEP_NAMES = new Set(['e', 'i', '\\pi', '\\infty']);
  function shapeOf(tree) {
    // rename the letters in place for the signature, then put them back
    const map = new Map(), was = [];
    walk(tree, (n) => {
      if (n.t !== 'var' || KEEP_NAMES.has(String(n.name).toLowerCase())) return;
      const key = String(n.name).toLowerCase();
      if (!map.has(key)) map.set(key, 'q' + map.size);
      was.push([n, n.name]); n.name = map.get(key);
    });
    try { return sig(strip(tree), true); } finally { was.forEach(([n, name]) => { n.name = name; }); }
  }
  function setLibrary(items) {
    LIB = [];
    for (const it of items) {
      if (!it.canon) continue;
      const r = interpret(it.canon, { context: false, pauses: false, typed: true, cleanSpeech: false });
      if (!r.top) continue;
      it.tree = r.top.tree;
      const chunks = new Set();
      walk(it.tree, (n) => { if (CHUNKY.has(n.t) && size(n) >= 6 && !(n.t === 'pow' && n.sq)) chunks.add(sig(n, true)); });
      const casing = {};
      walk(it.tree, (n) => { if (n.t === 'var') { const k = n.name.toLowerCase(); casing[k] = casing[k] && casing[k] !== n.name ? '?' : n.name; } });
      if (it.known !== false) LIB.push({ id: it.id, name: it.name, field: it.field, tree: it.tree, sig: sig(strip(it.tree), true), chunks, casing,
        shape: size(it.tree) >= 8 ? shapeOf(it.tree) : null });
    }
    return LIB;
  }

  // ── 7. Score: mode cost, pauses, context, plausibility. Softmax; ask when the best isn't clearly ahead ────────────
  const DEFAULTS = { typed: false, partial: false, pauses: true, pauseMs: 350, context: true, field: 'All', over: 'term', rootPrior: 0.6,
    unsure: 'ask', askBelow: 0.7, temp: 0.5, wide: 0.3, widePost: 0.6, against: 0.8, pauseW: 1.2 };

  function modeCost(c, cfg) {
    const { t, side, opt } = c;
    if (opt === 'c' || opt === 'p') return 0;
    if (t.k === 'OVER' && side === 'L') {
      if (t.all || t.inFrac) return 0;
      if (t.afterQuant) return opt === 'w' ? 0 : cfg.against;
      return (opt === 'w') === (cfg.over === 'all') ? 0 : cfg.wide;
    }
    if (t.afterQuant && (t.k === 'SQ' || (t.k === 'POW' && side === 'L'))) return opt === 'w' ? 0 : cfg.against;
    if (t.k === 'OVER' && t.inFrac) return 0;
    if ((t.k === 'SQ' || t.k === 'POW') && t.all && (side === 'L' || t.k === 'SQ')) return 0;
    if (t.k === 'SQ' || (t.k === 'POW' && side === 'L')) return opt === 'w' ? cfg.widePost : 0;
    if (t.k === 'QUANT' || t.k === 'ABS') return 0;
    if (t.k === 'LIM') return opt === 'w' ? 0 : cfg.wide;
    if (t.k === 'SUB') return opt === 't' ? 0 : opt === 'm' ? 0.4 : 0.6;
    return opt === 't' ? 0 : cfg.wide;
  }
  const q = (t) => `‘${t.text}’`;
  function modeReason(c, cfg) {
    const { t, side, opt } = c;
    if (t.k === 'OVER' && side === 'L') return opt === 'w' ? `${q(t)} takes everything before it` : t.afterQuant ? `${q(t)} ignores ‘the quantity’` : `${q(t)} takes only the term before it`;
    if (t.k === 'OVER') return opt === 'w' ? `${q(t)} takes everything after it` : `${q(t)} takes the next two terms`;
    if (t.k === 'SQ') return `${q(t)} covers everything before it`;
    if (t.k === 'POW' && side === 'L') return `${q(t)} raises everything before it`;
    if (t.k === 'POW') return opt === 'w' ? 'the exponent runs to the end' : 'the exponent takes two terms';
    if (t.k === 'SQRT') return opt === 'w' ? 'the root runs to the end' : 'the root takes two terms';
    if (t.k === 'SUB') return 'the subscript runs on';
    if (t.k === 'LIM') return 'the limit takes only the next term';
    return opt === 'w' ? `${q(t)} takes everything after it` : `${q(t)} takes two terms`;
  }

  function annotate(tree, nTok) {
    const owner = new Array(nTok).fill(null);
    // depth counts structure only: groups, limits, sums, integrals and d/dx wrap a part without splitting it
    const CLEAR = new Set(['rel', 'group', 'lim', 'sum', 'int', 'dop']);
    (function go(n, parent, depth) {
      n.parent = parent; n.depth = depth;
      if (n.tok >= 0) owner[n.tok] = n;
      (n.extra || []).forEach((k) => { owner[k] = n; });
      kidsOf(n).forEach((k) => go(k, n, depth + (CLEAR.has(n.t) ? 0 : 1)));
    })(tree, null, 0);
    return owner;
  }
  // how many words-worth of content a part holds; a limit's, sum's or integral's own words and bounds don't count
  const WRAP = new Set(['lim', 'sum', 'int', 'dop']);
  function spans(n) {
    let c = WRAP.has(n.t) ? 0 : [n.tok, ...(n.extra || [])].filter((k) => k >= 0).length;
    for (const k of kidsOf(n)) { spans(k); if (!WRAP.has(n.t) || k === n.a) c += k.span; }
    n.span = c;
  }
  // a chain of + and − (or of ×) is one flat list: every boundary in it is as big as the chain
  const chainOf = (n) => (n.t === 'bin' && !n.times ? 'add' : n.t === 'mul' || (n.t === 'bin' && n.times) ? 'mul' : null);
  function climb(x) {
    while (x && x.parent && chainOf(x) && chainOf(x.parent) === chainOf(x) && x.parent.a === x) x = x.parent;
    return x;
  }
  function lca(a, b) {
    if (!a || !b) return null;
    const seen = new Set();
    for (let x = a; x; x = x.parent) seen.add(x);
    for (let x = b; x; x = x.parent) if (seen.has(x)) return x;
    return null;
  }
  function plausibility(tree) {
    const out = [];
    walk(tree, (n) => {
      const isOne = (x) => x && strip(x).t === 'num' && parseFloat(strip(x).v) === 1;
      if (n.t === 'pow' && isOne(n.a)) out.push(['− squares a bare 1', -1.5]);
      if (n.t === 'sqrt' && isOne(n.a)) out.push(['− takes the root of a bare 1', -1.5]);
      if (n.t === 'frac' && isOne(n.den) && !n.word) out.push(['− divides by 1', -1.5]);
      if (n.t === 'frac' && canon(n.num) === canon(n.den)) out.push(['− divides a thing by itself', -1.5]);
      if (n.t === 'pow' && chainOf(n.a) === 'mul') out.push([n.sq ? '− squares a whole product' : '− raises a whole product', -0.6]);
      if (n.t === 'pow' && WRAP.has(strip(n.a).t)) out.push(['− raises a whole derivative, sum or limit', -0.6]);
      if (n.t === 'apply') { let inner = false; walk(n.a, (y) => { if (y !== n.a && y.t === 'apply' && canon(y.f, true) === canon(n.f, true)) inner = true; if (y === n.a && y.t === 'apply' && canon(y.f, true) === canon(n.f, true)) inner = true; }); if (inner) out.push(['− puts P of something inside another P', -1.5]); }
      if (n.t === 'bin' && (n.op === '\\cup' || n.op === '\\cap') && [n.a, n.b].some((x) => ['apply', 'num', 'frac'].includes(strip(x).t))) out.push(['− takes a union or intersection of a number', -1.5]);
      if (n.t === 'sub') { let deep = false; walk(n.b, (y) => { if (['frac', 'pow', 'sqrt', 'func', 'apply', 'int', 'sum', 'lim'].includes(y.t)) deep = true; }); if (deep) out.push(['− puts a fraction or power in a subscript', -1.0]); }
    });
    return out;
  }
  function casingOf(tree, lib) {
    walk(tree, (n) => { if (n.t === 'var') { const c = lib.casing[n.name.toLowerCase()]; if (c && c !== '?') { n.name = c; n.tex = c; } } });
  }

  // A root followed by a sum that runs on to the end of its part of the formula is far more often meant to cover the
  // whole sum: "the square root of b squared minus four a c" is √(b² − 4ac), even when the recognizer turns b into p and
  // no known formula can help. So the reading where the root stops short pays a little, when another reading lets the
  // same root reach exactly to that end. A pause right after the root still wins.
  const tokSpan = (n) => { let hi = -1; walk(n, (x) => { if (x.tok > hi) hi = x.tok; (x.extra || []).forEach((e) => { if (e > hi) hi = e; }); }); return hi; };
  // where each root's reach ends, counting a power or factorial put straight on the root ("the root of a, squared")
  const rootEnds = (tree) => {
    const m = new Map();
    const go = (x, outer) => {
      if (x.t === 'sqrt' && x.tok >= 0) m.set(x.tok, tokSpan(outer || x));
      const post = (k) => (['pow', 'fact', 'prime'].includes(x.t) && k === x.a ? (outer || x) : null);
      kidsOf(x).forEach((k) => go(k, post(k)));
    };
    go(tree, null);
    return m;
  };
  const BOUNDARY = new Set(['REL', 'CLOSE', 'ENDROOT', 'POWEND', 'GIVEN']);
  function rootPrior(r, all, tokens, cfg) {
    if (!cfg.rootPrior) return 0;
    const mine = r._roots || (r._roots = rootEnds(r.tree));
    let cost = 0;
    for (const [i, end] of mine) {
      const next = tokens[end + 1];
      if (!next || !ADD.has(next.k) || (cfg.pauses && next.pause)) continue;
      let stop = end + 1;
      while (stop < tokens.length && !BOUNDARY.has(tokens[stop].k) && !(tokens[stop].k === 'OVER' && tokens[stop].all)) stop++;
      if (all.some((o) => o !== r && (o._roots || (o._roots = rootEnds(o.tree))).get(i) === stop - 1)) cost -= cfg.rootPrior;
    }
    return cost;
  }

  function rank(results, tokens, cfg) {
    // one entry per distinct LaTeX, the cheapest way of getting there
    const byTex = new Map();
    for (const r of results) {
      const tex = toTex(r.tree, false);
      const cost = r.trail.reduce((s, c) => s + modeCost(c, cfg), 0);
      const prev = byTex.get(tex);
      if (!prev || cost < prev.cost) byTex.set(tex, { tree: r.tree, trail: r.trail, cost, tex });
    }
    const R = [...byTex.values()];
    // pauses: how big a piece each pause separates. A pause is a boundary; the reading that puts a bigger boundary
    // there fits it better. Measured as the span (in tokens) of the smallest part that holds both sides of the pause.
    const gaps = cfg.pauses ? tokens.filter((t) => t.i > 0 && t.pause).map((t) => t.i) : [];
    for (const r of R) {
      const owner = annotate(r.tree, tokens.length);
      spans(r.tree);
      r.spans = gaps.map((g) => { const x = climb(lca(owner[g - 1], owner[g])); return x ? Math.max(1, x.span) : 1; });
    }
    const maxS = gaps.map((_, k) => Math.max(...R.map((r) => r.spans[k])));
    const libs = cfg.context ? LIB.filter((l) => cfg.field === 'All' || l.field === cfg.field) : [];
    for (const r of R) {
      r.reasons = [];
      r.parts = { mode: -r.cost, pause: 0, context: 0, plaus: 0 };
      for (const c of r.trail) { const k = modeCost(c, cfg); if (k > 0) r.reasons.push({ s: -1, text: modeReason(c, cfg) }); }
      if (r.cost === 0) r.reasons.unshift({ s: 0, text: 'order of operations' });
      gaps.forEach((g, k) => {
        const d = Math.log2(maxS[k] / r.spans[k]);
        r.parts.pause -= cfg.pauseW * d;
        const word = q(tokens[g]);
        if (d < 0.05 && R.some((o) => o.spans[k] < maxS[k])) r.reasons.push({ s: 1, text: `fits the pause before ${word}` });
        if (d >= 0.05) r.reasons.push({ s: -1, text: `the pause before ${word} splits a group` });
      });
      if (libs.length) {
        const s = sig(strip(r.tree), true);
        const full = libs.find((l) => l.sig === s);
        const alike = full ? null : (() => { const sh = shapeOf(r.tree); return libs.find((l) => l.shape && l.shape === sh); })();
        if (full) { r.parts.context = 3; r.known = full; r.reasons.push({ s: 1, text: `known: ${full.name}` }); }
        else if (alike) { r.parts.context = 2; r.part = alike; r.reasons.push({ s: 1, text: `shaped like ${alike.name}` }); }
        else {
          let hits = 0, name = null;
          walk(r.tree, (n) => {
            if (hits >= 2 || !CHUNKY.has(n.t) || size(n) < 6 || (n.t === 'pow' && n.sq)) return;
            const ns = sig(n, true), l = libs.find((x) => x.chunks.has(ns));
            if (l) { hits++; name = name || l.name; r.part = r.part || l; }
          });
          if (hits) { r.parts.context = hits * (cfg.field === 'All' ? 0.5 : 1); r.reasons.push({ s: 1, text: `part of ${name}` }); }
        }
      }
      for (const [text, v] of plausibility(r.tree)) { r.parts.plaus += v; r.reasons.push({ s: -1, text: text.slice(2) }); }
      const rp = rootPrior(r, R, tokens, cfg); if (rp) { r.parts.plaus += rp; r.reasons.push({ s: -1, text: 'a root before a sum usually covers the sum' }); }
      r.score = r.parts.mode + r.parts.pause + r.parts.context + r.parts.plaus;
    }
    // readings that come to the same value are one reading: merge them, keep the best-written one
    R.sort((a, b) => b.score - a.score);
    const groups = new Map();
    for (const r of R) {
      let key;
      try { key = sig(strip(r.tree), false); } catch (e) { key = r.tex; }
      if (key.includes('NaN') || key.startsWith('S:')) key = 'T:' + r.tex;
      if (!groups.has(key)) groups.set(key, { ...r, same: [] });
      else groups.get(key).same.push(r.tex);
    }
    const out = [...groups.values()];
    const mx = Math.max(...out.map((r) => r.score));
    const den = R.reduce((s, r) => s + Math.exp((r.score - mx) / cfg.temp), 0);
    for (const g of out) {
      const members = R.filter((r) => r.tex === g.tex || g.same.includes(r.tex));
      g.p = members.reduce((s, r) => s + Math.exp((r.score - mx) / cfg.temp), 0) / den;
    }
    out.sort((a, b) => b.p - a.p);
    for (const r of out) {
      if (r.known) casingOf(r.tree, r.known);
      r.tex = toTex(r.tree, false);
      r.paired = toTex(r.tree, true);
    }
    return out;
  }

  // ── 8. The whole thing ──────────────────────────────────────────────────────────────────────────────────────────
  // ── Speech cleanup: what people say around and inside a formula that isn't math. Hedges and fillers ("so I think
  // it's", "you know", "kind of"), stutters and restarts ("x x", "x equals… x equals") and corrections ("y, no, x";
  // "b squared, I mean, b cubed") come out before reading, so they can't turn into math: "I" read as i, the apostrophe
  // in "it's" as a prime, "kind of" as "of". What came out is returned as res.cleaned.
  const SPEECH_DROP = ["so i think it's", 'so i think it is', "i think it's", 'i think it is', 'i think', 'i guess', 'i believe', 'you know',
    'kind of', 'sort of', 'or something like that', 'something like that', 'or something', 'like that', 'let me think', 'let me see',
    'hold on', 'so basically', 'basically', "it's", 'it is', "that's", 'that is', 'literally', 'okay so', 'ok so', 'alright', 'all right',
    'hmm', 'uhm', 'umm',
    // sign-offs
    "i'm pretty sure", 'im pretty sure', 'pretty sure', "i'm not sure", 'im not sure', "i'm sure", "i don't know", 'i dont know', 'or whatever',
    'and so on', 'and stuff', 'if i remember right', 'if i remember correctly', 'if i remember', 'if i recall', 'i suppose', 'yeah', 'yep',
    "that's it", 'that is it', 'all the way', 'real quick', 'by the way'].map((p) => p.split(' '));
  const CORRECT = ['no wait', 'scratch that', 'or rather', 'i meant', 'i mean', 'no', 'sorry', 'wait', 'actually', 'oops'].map((p) => p.split(' '));
  const SOLO_FILLER = new Set(['um', 'uh', 'umm', 'uhh', 'er', 'erm', 'like', 'so', 'well', 'okay', 'ok']);
  const OPWORDS = new Set(['plus', 'minus', 'times', 'over', 'squared', 'cubed', 'equals', 'is', 'root', 'choose', 'factorial', 'prime', 'sub', 'sine', 'cosine', 'tangent', 'log']);
  const kindOf = (w) => { w = SOUNDS[w] || w; return /^\d+(\.\d+)?$/.test(w) || w in ONES ? 'num' : /^[a-z]$/.test(w) || w in GREEK ? 'letter' : OPWORDS.has(w) ? 'op' : 'word'; };
  const same = (w) => SOUNDS[w] || w;   // "ex" and "x" are the same word said twice

  // ── Reading what's said around a formula, and structure said after its parts ──────────────────────────────────
  // Where relations sit in the words, and where the side of the equation holding word i begins. "from i equals one"
  // in a sum's bounds isn't a side.
  const RELW = PHRASES.filter((p) => p.k === 'REL').map((p) => p.w);
  const relLen = (a, i) => {
    if (!a[i]) return 0;
    if (/^[=<>≤≥≠≈]$/.test(a[i].raw)) return 1;
    const p = RELW.find((w) => w.every((x, k) => a[i + k] && same(a[i + k].n) === x));
    return p && !(a[i - 2] && ['from', 'sum', 'product'].includes(a[i - 2].n)) ? p.length : 0;
  };
  const sideStart = (a, i) => { let s = 0; for (let j = 0; j < i;) { const L = relLen(a, j); if (L) { s = j + L; j += L; } else j++; } return s; };
  const groupStart = (a, i) => { const side = sideStart(a, i); for (let j = i - 1; j >= side; j--) if (['times', 'into'].includes(a[j].n)) return j + 1; return side; };
  const phraseAt = (a, i, w) => w.every((x, k) => a[i + k] && same(a[i + k].n) === x);
  const text = (a, s, e) => a.slice(s, e).map((x) => String(x.raw).replace(/[,…]+$/, '')).join(' ');
  // a pause just before a[i]: a comma, or a gap in the speech that isn't a dropped word's time
  const pauseBefore = (a, i, items) => {
    const p = a[i - 1], c = a[i];
    if (!p || !c) return false;
    if (/[,…]$/.test(String(p.raw)) || p.raw === ',') return true;
    if (!(p.x && c.x && p.x.t != null && c.x.t != null)) return false;
    if (items.slice(p.k + 1, c.k).some((x) => !x.keep)) return false;
    return c.x.t - p.x.t >= DEFAULTS.pauseMs;
  };
  const WEAK = new Set(['OF', 'TO', 'FROM', 'AS']);
  // the lexer's view of some words: how many real math tokens, and how many words it couldn't use. Articles and
  // pronouns that sound like letters ("a", "i", "you", "be", "see") and words that sound like numbers ("for", "to")
  // don't count.
  function mathIn(ws, relWeak) {
    if (!ws.length) return { strong: 0, ignored: 0 };
    const t = ws.map((x) => String(x.raw).replace(/['’](s|ve|re|ll|d|m|t)\b/gi, '')).join(' ');
    const lx = lex(normalize(t, DEFAULTS), DEFAULTS);
    const strong = lx.toks.filter((k) => !WEAK.has(k.k) && !(relWeak && k.k === 'REL') && !(k.k === 'VAR' && (/^(a|i|you|u)$/i.test(k.text) || (k.text.length > 1 && /^[a-z]$/.test(SOUNDS[k.text.toLowerCase()] || ''))))
      && !(k.k === 'NUM' && /^(for|to|too|won)$/i.test(k.text))).length;
    return { strong, ignored: lx.ignored.length };
  }
  // wrap words s..e-1 (prefix on the first, suffix on the last)
  const wrap = (rewrite, a, s, e, pre, post) => { if (pre) rewrite(a[s], pre + ' ' + a[s].raw); if (post) rewrite(a[e - 1], a[e - 1].raw + ' ' + post); };

  // ── Structure said after the parts. People often say the pieces first and the structure after: "…, and that
  // whole thing is squared", "…, then take the square root of all that", "…, and you integrate that from 0 to 3",
  // "…, that's all in the exponent", "m1 plus m2 in parentheses", "and the x minus h is the whole exponent",
  // "tan x plus tan y on top, one minus tan x tan y on the bottom", "x minus three, squared". The words that say it
  // come out, and the structure goes where it belongs.
  const PAREN = new Set(['parentheses', 'parenthesis', 'parens', 'paren', 'brackets', 'bracket']);
  const LEAD = new Set(['and', 'then', 'you', 'we', 'now', 'just', 'are', 'also', 'so']);
  const THATN = new Set(['thing', 'sum', 'product', 'fraction', 'expression', 'total', 'ratio', 'difference', 'numerator', 'integral',
    'part', 'quantity', 'result', 'term', 'bracket', 'exponent', 'denominator', 'bottom', 'top']);
  // "that", "it", "all of that", "that whole thing", "the whole sum", "the total", "that entire fraction": its length, or 0
  function thatAt(a, i) {
    let j = i;
    if (a[j] && a[j].n === 'all') { j++; if (a[j] && a[j].n === 'of') j++; }
    if (!a[j]) return 0;
    const w = a[j].n.replace(/'s$/, '');
    let k = j + 1;
    if (a[k] && ['whole', 'entire'].includes(a[k].n)) k++;
    if (a[k] && a[k].n === 'top' && a[k + 1] && THATN.has(a[k + 1].n.replace(/'s$/, ''))) k++;
    if (['that', 'this', 'the', 'it', 'everything', 'those', 'these'].includes(w) && a[k] && THATN.has(a[k].n.replace(/'s$/, ''))) return k + 1 - i;
    if (['that', 'this', 'it', 'everything', 'those', 'them', 'these'].includes(w) && k === j + 1) return j + 1 - i;
    return 0;
  }
  const VERBS = [
    ['take the derivative of', 'deriv'], ['the derivative of', 'deriv'], ['derivative of', 'deriv'], ['differentiate', 'deriv'],
    ...['x', 't', 'y', 'u', 's', 'r', 'z'].flatMap((L) => [[`take d d ${L} of`, 'deriv:' + L], [`taking d d ${L} of`, 'deriv:' + L], [`d d ${L} of`, 'deriv:' + L],
      [`d by d ${L} of`, 'deriv:' + L], [`take d by d ${L} of`, 'deriv:' + L]]),
    ['multiply', 'mul'], ['taking the derivative of', 'deriv'], ['flip', 'recip'], ['negate', 'neg'], ['make', 'make'], ['add', 'addup'],
    ['take the integral of', 'int'], ['the integral of', 'int'], ['integrate', 'int'],
    ['take the sum of', 'sum'], ['add up', 'sum'], ['sum up', 'sum'], ['sum', 'sum'],
    ['divide', 'div'], ['subtract', 'sub'], ['take one over', 'recip'], ['one over', 'recip'], ['take the reciprocal of', 'recip'],
    ['raise', 'raise'], ['square', 'sq'], ['cube', 'cube'], ['take the limit of', 'lim'], ['the limit of', 'lim'],
    ['take the square root of', 'root'], ['take the root of', 'root'], ['the square root of', 'root'], ['square root of', 'root'],
    ['put a square root over', 'root'], ['put the square root over', 'root'], ['put a root over', 'root'], ['square root', 'root'],
    ['root of', 'root'], ['take the cube root of', 'cuberoot'], ['the cube root of', 'cuberoot'], ['cube root of', 'cuberoot'],
    ['take the negative log of', 'f:negative log of'], ['the negative log of', 'f:negative log of'], ['negative log of', 'f:negative log of'],
    ['take the natural log of', 'f:natural log of'], ['the natural log of', 'f:natural log of'], ['natural log of', 'f:natural log of'],
    ['take the log of', 'f:log of'], ['the log of', 'f:log of'], ['log of', 'f:log of'], ['the sine of', 'f:sine of'], ['sine of', 'f:sine of'],
    ['the cosine of', 'f:cosine of'], ['cosine of', 'f:cosine of'], ['the absolute value of', 'abs'], ['absolute value of', 'abs'],
  ].map(([p, kind]) => ({ w: p.split(' '), kind })).sort((x, y) => y.w.length - x.w.length);
  // after a "that": what's done to it. 'op' keeps its own words ("over two a", "times v one", "squared")
  const THEN = [
    ['integrated', 'int'], ['summed', 'sum'], ['differentiated', 'deriv'], ['divided by', 'op'], ['all over', 'op'], ['over', 'op'],
    ['raised to', 'op'], ['to the', 'op'], ['squared', 'op'], ['cubed', 'op'], ['times', 'op'], ['multiplied by', 'op'],
  ].map(([p, kind]) => ({ w: p.split(' '), kind }));
  const BE = new Set(['gets', 'is', 'goes', 'are', 'get', 'go', 'all']);
  // "from 0 to 3", "from n equals one to infinity": [start, end, text]
  function boundsAt(a, i) {
    if (!a[i] || a[i].n !== 'from') return null;
    let j = i + 1; while (a[j] && a[j].n !== 'to') j++;
    if (!a[j] || j === i + 1 || j - i > 7) return null;
    let e = j + 1; while (a[e] && e - j <= 3 && (kindOf(a[e].n) !== 'word' || ['infinity', 'negative', 'minus', 'pi'].includes(same(a[e].n)))) e++;
    if (e === j + 1) return null;
    const lo = j - 1 > i && a[j - 1].n === 'up' ? j - 1 : j;   // "from one up to n"
    return { s: i, e, lo: text(a, i + 1, lo), hi: text(a, j + 1, e) };
  }
  const varIn = (a, s, e) => { const ls = a.slice(s, e).map((x) => same(x.n)).filter((w) => /^[a-z]$/.test(w)); return ls.includes('x') ? 'x' : ls.includes('t') ? 't' : ls[0] || 'x'; };
  // apply an operation to the words s..e-1; extra words s2..e2 (the op's own words) come out
  function operate(ctx, a, s, e, kind, opS, opE, index) {
    const { drop, rewrite } = ctx;
    let b = null, cut = [opS, opE], tail = '';
    if (kind === 'int' || kind === 'sum') {
      b = boundsAt(a, opE);
      if (b) { cut = [opS, b.e]; if (index && !/\bequals?\b/.test(b.lo)) b.lo = index + ' equals ' + b.lo; }
      // "… with respect to x": the variable, said after
      if (b && a[b.e] && a[b.e].n === 'with' && a[b.e + 1] && a[b.e + 1].n === 'respect' && a[b.e + 2] && a[b.e + 2].n === 'to' && a[b.e + 3]) { cut = [opS, b.e + 4]; b.v = same(a[b.e + 3].n); }
    }
    if (kind === 'div' || kind === 'raise' || kind === 'mul') {
      // "divide that by X": X stays where it is; "raise that to the n" keeps "to the n"
      const k = a[opE] && (((kind === 'div' || kind === 'mul') && a[opE].n === 'by') || (kind === 'raise' && a[opE].n === 'to')) ? opE + (kind === 'raise' ? 0 : 1) : -1;
      if (k < 0) return false;
      cut = [opS, k];
      tail = kind === 'div' ? 'end quantity over' : kind === 'mul' ? 'end quantity times' : 'end quantity';
      // a divisor of several terms, up to the next step ("…, divide by m one plus m two, multiply by g")
      if (kind === 'div') {
        let k2 = k; while (a[k2] && kindOf(a[k2].n) === 'word' && mathIn([a[k2]]).strong === 0) k2++;   // "by the total mass, m one plus m two"
        let x = k2; while (a[x] && !relLen(a, x) && !['then', 'and', 'multiply', 'divide', 'add', 'subtract', 'square', 'take'].includes(a[x].n) && !(x > k2 && /[,…]$/.test(String(a[x - 1].raw)))) x++;
        if (x - k2 > 1) { rewrite(a[k2], 'the quantity ' + a[k2].raw); rewrite(a[x - 1], String(a[x - 1].raw).replace(/[,…]+$/, '') + ' end quantity'); }
      }
    }
    if (kind === 'sub') {
      // "subtract that from one": one minus (that)
      if (!(a[opE] && a[opE].n === 'from') || !a[opE + 1]) return false;
      let f = opE + 1; while (a[f] && (kindOf(a[f].n) !== 'word' || ['naught', 'sub', 'bar', 'hat', 'prime'].includes(a[f].n))) f++;
      if (f === opE + 1) return false;
      rewrite(a[s], text(a, opE + 1, f) + ' minus the quantity ' + a[s].raw);
      rewrite(a[e - 1], a[e - 1].raw + ' end quantity');
      drop(a.slice(opS, f), 'grouping');
      return true;
    }
    if (kind === 'lim') {
      // "take the limit of all that as n goes to infinity"
      if (!(a[opE] && a[opE].n === 'as')) return false;
      let f = opE + 1; while (a[f] && (kindOf(a[f].n) !== 'word' || ['goes', 'to', 'approaches', 'tends', 'infinity', 'negative'].includes(same(a[f].n)))) f++;
      wrap(rewrite, a, s, e, 'the limit as ' + text(a, opE + 1, f) + ' of the quantity', 'end quantity');
      drop(a.slice(opS, f), 'grouping');
      return true;
    }
    const v = kind.startsWith('deriv:') ? kind.slice(6) : (b && b.v) || varIn(a, s, e);
    if (kind.startsWith('deriv:')) kind = 'deriv';
    const PRE = {
      deriv: ['d by d ' + v + ' of the quantity', 'end quantity'], neg: ['negative the quantity', 'end quantity'],
      int: [b ? `the integral from ${b.lo} to ${b.hi} of the quantity` : 'the integral of the quantity', 'end quantity d ' + v],
      sum: [b ? `the sum from ${b.lo} to ${b.hi} of the quantity` : 'the sum of the quantity', 'end quantity'],
      div: ['the quantity', tail], raise: ['the quantity', tail], mul: ['the quantity', tail], recip: ['1 over the quantity', 'end quantity'],
      sq: ['the quantity', 'end quantity squared'], cube: ['the quantity', 'end quantity cubed'], op: ['the quantity', 'end quantity'],
      root: [/^(the )?(square |cube )?root\b/.test(a.slice(s, s + 4).map((x) => same(x.n)).join(' ')) ? '' : 'the square root of', 'end root'],
      cuberoot: ['the cube root of', 'end root'], abs: ['the absolute value of', 'end absolute value'],
    };
    const [pre, post] = kind.startsWith('f:') ? [kind.slice(2) + ' the quantity', 'end quantity'] : PRE[kind];
    wrap(rewrite, a, s, e, pre, post);
    drop(a.slice(cut[0], cut[1]), 'grouping');
    return true;
  }
  function opsOnThat(ctx) {
    for (let guard = 0; guard < 8; guard++) {
      const a = ctx.live(); let done = false;
      for (let i = 1; i < a.length && !done; i++) {
        let v = i; while (a[v] && LEAD.has(a[v].n)) v++;
        const s = sideStart(a, i);
        if (s >= i || mathIn(a.slice(s, i)).strong < 1) continue;
        // "take the derivative of that", "divide that by n", "square root of all that"
        // "and then you let n go to infinity": the limit of what came before
        if (a[v] && a[v].n === 'let' && a[v + 1] && /^[a-z]$/.test(same(a[v + 1].n)) && a[v + 2] && ['go', 'goes', 'tend', 'tends', 'approach', 'approaches'].includes(a[v + 2].n)) {
          let f = v + 3; if (a[f] && a[f].n === 'to') f++;
          const f0 = f; while (a[f] && f - f0 < 3 && (kindOf(a[f].n) !== 'word' || ['infinity', 'negative', 'minus'].includes(same(a[f].n)))) f++;
          if (f > f0) { wrap(ctx.rewrite, a, s, i, `the limit as ${same(a[v + 1].n)} approaches ${text(a, f0, f)} of the quantity`, 'end quantity'); ctx.drop(a.slice(i, f), 'grouping'); done = true; continue; }
        }
        // "ten choose three in front of all of that": a factor said after, in front of everything before it
        if (a[v] && a[v].n === 'in' && a[v + 1] && a[v + 1].n === 'front' && a[v + 2] && a[v + 2].n === 'of' && thatAt(a, v + 3)) {
          let xs = v; while (xs > s && !['then', 'and'].includes(a[xs - 1].n)) xs--;
          let ee = xs; while (ee > s && LEAD.has(a[ee - 1].n)) ee--;
          if (xs < v && ee > s) { ctx.rewrite(a[s], text(a, xs, v) + ' times the quantity ' + a[s].raw); ctx.rewrite(a[ee - 1], a[ee - 1].raw + ' end quantity'); ctx.drop(a.slice(ee, v + 3 + thatAt(a, v + 3)), 'grouping'); done = true; continue; }
        }
        const vb = VERBS.find((p) => phraseAt(a, v, p.w));
        if (vb) {
          const at = v + vb.w.length, L = thatAt(a, at);
          if (vb.kind === 'make') { if (L && a[at + L] && a[at + L].n === 'negative') done = operate(ctx, a, s, i, 'neg', i, at + L + 1); continue; }
          if (vb.kind === 'addup') {
            if (!L) continue;
            let j = at + L; if (a[j] && a[j].n === 'up') j++;
            let index = null; if (a[j] && a[j].n === 'for' && a[j + 1] && /^[a-z]$/.test(same(a[j + 1].n))) { index = same(a[j + 1].n); j += 2; }
            done = operate(ctx, a, s, i, 'sum', i, j, index); continue;
          }
          if (L) { done = operate(ctx, a, s, i, vb.kind, i, at + L); continue; }
          if ((vb.kind === 'div' || vb.kind === 'mul') && a[at] && a[at].n === 'by') { done = operate(ctx, a, s, i, vb.kind, i, at); continue; }   // "then divide by r"
        }
        // "that whole thing is squared", "that whole product gets integrated from 0 to infinity", "the total gets divided by n"
        const L = thatAt(a, v);
        if (!L) continue;
        let b = v + L; while (a[b] && BE.has(a[b].n) && !THEN.some((p) => phraseAt(a, b, p.w))) b++;
        const th = THEN.find((p) => phraseAt(a, b, p.w));
        if (!th) continue;
        if (th.kind === 'op') { done = operate(ctx, a, s, i, 'op', i, b); continue; }
        done = operate(ctx, a, s, i, th.kind, i, b + th.w.length);
      }
      // "x sub i summed from i equals one to n": no "that"
      if (!done) {
        for (let i = 1; i < a.length && !done; i++) {
          if (!['summed', 'integrated'].includes(a[i].n)) continue;
          const s = sideStart(a, i);
          if (s < i) done = operate(ctx, a, s, i, a[i].n === 'summed' ? 'sum' : 'int', i, i + 1);
        }
      }
      if (!done) break;
    }
  }

  // "and the x minus h is the whole exponent", "the whole k x minus omega t is inside the sine", "and that ratio is
  // all inside the log", "and the n minus k goes in parentheses", "and that entire fraction is the power on e"
  const CONTAIN = { parentheses: 'paren', parenthesis: 'paren', parens: 'paren', brackets: 'paren', bracket: 'paren', exponent: 'exp', power: 'exp',
    log: 'f', logarithm: 'f', ln: 'f', sine: 'f', cosine: 'f', tangent: 'f', root: 'root', radical: 'root' };
  const GLUE = new Set(['the', 'whole', 'entire', 'in', 'inside', 'into', 'up', 'all', 'on', 'under', 'of', 'is', 'goes', 'are', 'sits', 'lives', 'go', 'set', 'one', 'a']);
  const INTRO = new Set(['and', 'the', 'that', 'this', 'whole', 'entire', 'with', 'where', 'then', 'so']);
  function restated(ctx, items) {
    const { live, drop, rewrite } = ctx;
    for (let guard = 0; guard < 4; guard++) {
      const a = live(); let done = false;
      for (let c = 2; c < a.length && !done; c++) {
        const kind = CONTAIN[same(a[c].n)];
        if (!kind) continue;
        let v = c - 1; while (v > 0 && GLUE.has(a[v].n) && !['is', 'goes', 'are', 'sits', 'lives', 'go'].includes(a[v].n)) v--;
        if (!['is', 'goes', 'are', 'sits', 'lives', 'go'].includes(a[v].n)) continue;
        // what's restated: a "that" ("that ratio"), or words said earlier
        let start = -1, from = -1, to = -1;
        for (let L = Math.min(8, v - 1); L >= 1 && start < 0; L--) {
          const w = a.slice(v - L, v).map((x) => same(x.n));
          if (INTRO.has(a[v - L].n)) continue;
          let st = v - L; while (st > 0 && INTRO.has(a[st - 1].n)) st--;
          if (!(st < v - L || pauseBefore(a, v - L, items))) continue;
          for (let q = v - L - 1 - w.length; q >= 0; q--) if (w.every((x, z) => same(a[q + z].n) === x)) { start = st; from = q; to = q + w.length; break; }
        }
        if (start < 0) {
          let st = v - 1; while (st > 0 && INTRO.has(a[st - 1].n)) st--;
          if (thatAt(a, st) || thatAt(a, st + 1) || ['that', 'it'].includes(a[v - 1].n)) start = st;
          else continue;
        }
        const before = from >= 0 ? from : start;
        // the container's own words, nearest before the restated part
        if (kind === 'paren') {
          if (from < 0) { from = groupStart(a, start); to = start; }
          if (from >= to) continue;
          wrap(rewrite, a, from, to, 'open paren', 'close paren');
        } else if (kind === 'exp') {
          let j = -1; for (let q = before - 1; q > Math.max(0, before - 5); q--) if (a[q].n === 'the' && a[q - 1].n === 'to') { j = q; break; }
          if (j < 0) continue;
          if (from < 0) to = start;
          wrap(rewrite, a, j + 1, to, 'quantity', 'end quantity power');
        } else {
          let j = -1; for (let q = before - 1; q >= Math.max(0, before - (from < 0 ? 12 : 4)); q--) if (CONTAIN[same(a[q].n)] === kind || (kind === 'f' && ['log', 'ln', 'sine', 'cosine', 'tangent'].includes(same(a[q].n)))) { j = q; break; }
          if (j < 0) continue;
          const s = a[j + 1] && a[j + 1].n === 'of' ? j + 2 : j + 1;
          if (from < 0) to = start;
          if (s >= to) continue;
          if (kind === 'root') wrap(rewrite, a, s, to, '', 'end root'); else wrap(rewrite, a, s, to, 'the quantity', 'end quantity');
        }
        // the restatement comes out, and any plain English right after it ("before you do the factorial")
        let e = c + 1; if (kind === 'exp' && a[e] && a[e].n === 'on' && a[e + 1] && same(a[e + 1].n) === 'e') e += 2;
        let f = e; while (a[f] && !pauseBefore(a, f, items) && relLen(a, f) === 0) f++;
        const m = mathIn(a.slice(e, f));
        if (f > e && m.strong <= 1 && m.ignored >= 1) e = f;
        drop(a.slice(start, e), 'grouping');
        done = true;
      }
      if (!done) break;
    }
  }

  // "tan x plus tan y on top, and one minus tan x tan y on the bottom": a fraction
  const BOTTOM = [['on', 'the', 'bottom', 'part'], ['on', 'the', 'bottom'], ['on', 'bottom'], ['down', 'below'], ['at', 'the', 'bottom'], ['underneath'], ['below'], ['in', 'the', 'denominator']];
  const TOP = [['on', 'the', 'top'], ['on', 'top'], ['up', 'top'], ['in', 'the', 'numerator']];
  function topBottom(ctx) {
    const { live, drop, rewrite } = ctx;
    const a = live();
    const at = (list, i) => list.find((w) => w.every((x, z) => a[i + z] && a[i + z].n === x));
    let t = -1, tl = 0;
    for (let i = 1; i < a.length && t < 0; i++) { const m = at(TOP, i); if (m) { t = i; tl = m.length; } }
    if (t < 1) return;
    const s = sideStart(a, t);
    if (s >= t) return;
    let bS = t + tl; while (a[bS] && ['and', 'then', 'with', 'is'].includes(a[bS].n)) bS++;
    // the bottom's marker right away, its words after ("…, and down below, sigma over root n")
    const first = at(BOTTOM, bS);
    if (first) {
      let e = bS + first.length; while (e < a.length && !relLen(a, e)) e++;
      if (e <= bS + first.length) return;
      rewrite(a[s], 'the fraction ' + a[s].raw);
      rewrite(a[t - 1], a[t - 1].raw + ' over');
      rewrite(a[e - 1], a[e - 1].raw + ' end fraction');
      drop(a.slice(t, bS + first.length), 'grouping');
      return;
    }
    // or its words first, then the marker ("…, and one minus tan x tan y on the bottom")
    let b = -1, bl = 0;
    for (let i = bS + 1; i < Math.min(a.length, bS + 14) && b < 0; i++) { const m = at(BOTTOM, i); if (m) { b = i; bl = m.length; } }
    if (b < 0) return;
    rewrite(a[s], 'the fraction ' + a[s].raw);
    rewrite(a[t - 1], a[t - 1].raw + ' over');
    rewrite(a[b - 1], a[b - 1].raw + ' end fraction');
    drop(a.slice(t, bS), 'grouping'); drop(a.slice(b, b + bl), 'grouping');
  }

  // "x minus three, squared" / "…, that's squared too": a pause before "squared" squares the group just said
  const GROUPW = new Set(['plus', 'minus', 'squared', 'cubed', 'sub', 'naught', 'bar', 'hat', 'prime']);
  function pauseSquared(ctx, items) {
    const { live, drop, rewrite } = ctx;
    for (let guard = 0; guard < 4; guard++) {
      const a = live(); let done = false;
      for (let i = 2; i < a.length && !done; i++) {
        if (!['squared', 'cubed'].includes(a[i].n)) continue;
        let q = i; const extra = [];
        while (a[q - 1] && ['also', 'and'].includes(a[q - 1].n)) { q--; extra.push(a[q]); }
        if (!pauseBefore(a, q, items)) continue;
        let s = q - 1; while (s > 0 && !pauseBefore(a, s, items) && (kindOf(a[s - 1].n) !== 'word' || GROUPW.has(a[s - 1].n)) && !['times', 'over', 'to', 'the', 'of', 'negative', 'into', 'by'].includes(a[s - 1].n) && !relLen(a, s - 1)) s--;
        while (s < q - 1 && ['plus', 'minus', 'times'].includes(a[s].n)) s++;
        // only a sum or a difference: "m c … squared" is still m c², a pause there is just a pause
        if (q - s < 2 || !a.slice(s, q).some((x) => ['plus', 'minus'].includes(x.n))) continue;
        rewrite(a[s], 'the quantity ' + a[s].raw);
        rewrite(a[q - 1], String(a[q - 1].raw).replace(/[,…]+$/, '') + ' end quantity');
        if (extra.length) drop(extra, 'grouping');
        const tail = a[i + 1] && ['too', 'also'].includes(a[i + 1].n) ? [a[i + 1]] : a[i + 1] && a[i + 1].n === 'as' && a[i + 2] && a[i + 2].n === 'well' ? [a[i + 1], a[i + 2]] : [];
        if (tail.length) drop(tail, 'grouping');
        done = true;
      }
      if (!done) break;
    }
  }

  // "m1 plus m2 in parentheses", "times everything in the parentheses, …, close parentheses", a "close" with no open
  function parens(ctx) {
    const { live, drop, rewrite } = ctx;
    let a = live();
    for (let i = 1; i < a.length; i++) {
      let L = 0;
      if (a[i].n === 'in' && a[i + 1] && PAREN.has(a[i + 1].n)) L = 2;
      else if (a[i].n === 'in' && a[i + 1] && a[i + 1].n === 'the' && a[i + 2] && PAREN.has(a[i + 2].n)) L = 3;
      if (!L) continue;
      let s0 = i; if (a[s0 - 1] && a[s0 - 1].n === 'all') s0--;
      if (a[s0 - 1] && a[s0 - 1].n === 'everything') {
        drop(a.slice(s0 - 1, i + L - 1), 'grouping'); rewrite(a[i + L - 1], 'open paren');
      } else {
        const st = groupStart(a, s0);
        if (st >= s0) continue;
        rewrite(a[st], 'open paren ' + a[st].raw);
        drop(a.slice(s0, i + L - 1), 'grouping'); rewrite(a[i + L - 1], 'close paren');
      }
      a = live(); i = 0;
    }
    a = live();
    for (let i = 1; i < a.length; i++) {
      if (!(a[i].n === 'close' && a[i + 1] && PAREN.has(a[i + 1].n))) continue;
      const t = a.slice(sideStart(a, i), i).map((x) => String(x.raw).toLowerCase()).join(' ');
      const opens = (t.match(/\b(open|left) (paren|parenthesis|parentheses|bracket)|\bquantity\b/g) || []).length;
      const closes = (t.match(/\b(close|right|end) (paren|parenthesis|parentheses|bracket|quantity)\b/g) || []).length;
      if (opens > closes) continue;
      const st = groupStart(a, i);
      if (st < i) rewrite(a[st], 'open paren ' + a[st].raw);
    }
  }

  // "…, that's all in the exponent": the last "to the" takes everything after it
  const TAILW = new Set(['and', 'then', 'all', 'of', 'that', 'this', 'it', 'is', 'everything', "everything's", 'whole', 'thing', "thing's",
    'the', 'goes', 'up', 'in', 'put', 'now', 'a', 'entire']);
  function exponentTail(ctx) {
    const { live, drop, rewrite } = ctx;
    const a = live();
    const ex = a.findIndex((x, i) => x.n === 'exponent' && i >= a.length - 3 && a.slice(i + 1).every((y) => TAILW.has(y.n)));
    if (ex < 2) return;
    let s = ex; while (a[s - 1] && TAILW.has(a[s - 1].n)) s--;
    let j = -1; for (let q = s - 1; q > 0; q--) if (a[q].n === 'the' && a[q - 1].n === 'to') { j = q; break; }
    if (j > 0 && j + 1 < s && a.slice(s, ex).some((x) => x.n === 'in' || x.n === 'is')) {
      wrap(rewrite, a, j + 1, s, 'quantity', 'end quantity power');
      drop(a.slice(s), 'grouping');
    }
  }

  function afterTheFact(ctx, items) {
    exponentTail(ctx);
    restated(ctx, items);
    topBottom(ctx);
    pauseSquared(ctx, items);
    opsOnThat(ctx);
    parens(ctx);
  }

  // ── Words around the formula: a name or a lead-in before it ("ohm's law", "newton's second law says", "the force
  // is", "for the washer problem you end up with", "the probability that x equals k is …"), and what's said after it
  // ("…, coulomb's law", "…, but only for small angles", "…, and t has to be in kelvin"). Names, lead-ins and
  // comments come out; "the probability that … is" becomes P(…) =.
  const NAMEW = new Set(['law', 'laws', 'rule', 'formula', 'theorem', 'equation', 'identity', 'series', 'principle', 'inequality',
    'distribution', 'density', 'expansion', 'definition', 'relation', 'constant', 'approximation']);
  const LINK = [['says', 'that'], ['says'], ['states', 'that'], ['states'], ['gives', 'you'], ['gives', 'us'], ['gives'], ['tells', 'us'], ['is'],
    ['goes'], ['would', 'be'], ['will', 'be'], ['becomes']];
  const NOT_NAME = /^(it|that|there|what|let|he|she|who|here|thing|everything|[a-z])'s$/;
  const COMMENT = new Set(["that's", 'that', 'which', 'for', 'but', 'if', 'as', 'assuming', 'otherwise', 'so', 'because', 'since', 'when',
    'where', 'with', 'without', 'only', 'unless', 'though', 'although', 'remember', 'and', 'this', 'it', 'you', 'we', 'i', 'in', 'on', 'at',
    'or', 'except', 'provided', 'until', 'then', 'big', 'not', 'from', 'at', 'by', 'using', 'the']);
  const BECAUSE = new Set(['because', 'since', 'which', 'assuming', 'unless', 'although', 'though', 'otherwise', 'provided', 'where', 'whereas']);
  const LEADS = [['you', 'want'], ['we', 'want'], ['we', 'have'], ['so', 'you', 'have'], ['you', 'need'], ['you', 'end', 'up', 'with'], ['we', 'end', 'up', 'with'], ['end', 'up', 'with'], ['you', 'get'], ['we', 'get'], ['gives', 'you'], ['you', 'have']];
  function aroundIt({ live, drop, rewrite }, items) {
    // a name before it
    let a = live();
    let k = -1;
    // "as an equation, …" is a format, not a name
    const fmt = FORMATS.find((f) => f.words.every((w, z) => a[z] && fmtWord(a[z].n) === w));
    for (let j = fmt ? fmt.words.length : 0; j < Math.min(a.length, 6); j++) { if (relLen(a, j)) break; if (NAMEW.has(a[j].n)) { k = j; break; } }
    if (k >= 0) {
      let e = k + 1;
      // "the law of cosines", "newton's law of gravitation"
      while (a[e] && ['of', 'for'].includes(a[e].n) && a[e + 1] && mathIn([a[e + 1]]).strong === 0) {
        e += 2; let more = 0; while (more < 2 && a[e] && !['says', 'states', 'gives', 'is', 'tells'].includes(a[e].n) && mathIn([a[e]]).strong === 0 && kindOf(a[e].n) === 'word' && a[e].n !== 'p') { e++; more++; }
      }
      for (let q = e; q < Math.min(a.length, e + 4); q++) {
        const l = LINK.find((w) => w.every((x, z) => a[q + z] && a[q + z].n === x));
        if (l) { if (mathIn(a.slice(e, q)).strong === 0) e = q + l.length; break; }
      }
      if (mathIn(a.slice(e)).strong >= 2) { drop(a.slice(0, e), 'name'); a = live(); }
    }
    // what's after it stops before a format said at the end ("…, as LaTeX")
    const endFmt = () => { const f = FORMATS.find((x) => x.words.length < a.length && x.words.every((w, z) => fmtWord(a[a.length - x.words.length + z].n) === w)); return a.length - (f ? f.words.length : 0); };
    // a name after it
    let end = endFmt();
    for (let j = Math.max(2, end - 5); j < end; j++) {
      const named = /'s$|s'$/.test(a[j].n) && !NOT_NAME.test(a[j].n);
      const titled = NAMEW.has(a[end - 1].n) && ['the', 'by', 'from', 'using'].includes(a[j].n);
      if ((named || titled) && mathIn(a.slice(0, j)).strong >= 2) { drop(a.slice(j, end), 'name'); a = live(); break; }
    }
    // a comment after it: mostly plain English, starting at a pause or a word like "for", "but", "that's", "and"
    end = endFmt();
    for (let j = 2; j < end; j++) {
      if (!(COMMENT.has(a[j].n) || pauseBefore(a, j, items))) continue;
      const m = mathIn(a.slice(j, end), true), head = mathIn(a.slice(0, j)).strong;
      // mostly English; or a little math in a lot of English ("…, like under fifteen degrees or so, past that it drifts");
      // or a clause that explains ("…, because the radius is x squared")
      const english = (m.strong <= 1 && m.ignored >= 2 && m.ignored >= 2 * m.strong + 1) || (m.strong <= 3 && m.ignored >= 3 * m.strong + 2)
        || ((BECAUSE.has(a[j].n) || (a[j].n === 'as' && a[j + 1] && a[j + 1].n === 'long')) && m.strong <= 3 && m.ignored >= 1 && head >= 3);
      if (english && head >= 2) { drop(a.slice(j, end), 'comment'); a = live(); break; }
    }
    // "the probability that x equals k is …" → P(x = k) = …; "the probability of a is …" → P(a) = …
    for (let i = 0; i < a.length; i++) {
      let L = 0;
      if (a[i].n === 'the' && a[i + 1] && ['probability', 'chance'].includes(a[i + 1].n)) L = 2;
      else if (['probability', 'chance'].includes(a[i].n)) L = 1;
      if (!L) continue;
      let mode = 'that';
      if (a[i + L] && a[i + L].n === 'that') L++;
      else if (a[i + L] && a[i + L].n === 'of') { mode = 'of'; L++; }
      const from = i + L;
      const rels = []; for (let j = from; j < a.length;) { const r = relLen(a, j); if (r) { rels.push(j); j += r; } else j++; }
      const end = mode === 'of' ? rels[0] : rels[1];
      if (from >= a.length || end === from) break;
      if (L > 1) drop(a.slice(i + 1, from), 'probability');
      rewrite(a[i], 'P of the quantity');
      if (end != null) rewrite(a[end], 'end quantity ' + a[end].raw); else rewrite(a[a.length - 1], a[a.length - 1].raw + ' end quantity');
      a = live();
      break;
    }
    // a lead-in that's mostly plain English: "the force is …", "the distance between the two points is …", "for the
    // washer problem you end up with …". The formula's own left side ("compound interest, a equals") stays.
    for (let r = 0; r < Math.min(a.length - 1, 14); r++) {
      const ld = LEADS.find((w) => w.every((x, z) => a[r + z] && a[r + z].n === x));
      const L = ld ? ld.length : relLen(a, r);
      if (!L) continue;
      const rel = a.slice(r, r + L).map((x) => same(x.n)).join(' ');
      if (!ld && !/^(is|equals|equal|is equal to|is equals|equals to|equal to|is equal|is defined as|is defined to be|is given by|comes out to|comes out as|works out to|works out as|turns out to be|is just)$/.test(rel)) break;
      if (r + L >= a.length) break;
      const m = mathIn(a.slice(0, r));
      const own = r > 0 && (/^[a-z]$/.test(same(a[r - 1].n)) || same(a[r - 1].n) in GREEK || ['naught', 'prime', 'bar', 'hat'].includes(a[r - 1].n) || /^[a-z]\d$/.test(a[r - 1].n));
      if (r === 0 ? !!ld : (!own && ((m.strong === 0 && m.ignored > 0) || (m.strong <= 2 && m.ignored >= 2 * m.strong + 1)))) { drop(a.slice(0, r + L), 'lead-in'); break; }
      if (own && !ld) {
        // plain English before the formula's own left side: "for a mass on a spring omega equals …"
        let ls = r - 1; while (ls > 0 && (kindOf(a[ls - 1].n) !== 'word' || ['naught', 'sub', 'bar', 'hat', 'prime', 'of', 'capital', 'big', 'little'].includes(a[ls - 1].n))) ls--;
        while (ls < r - 1 && a[ls].n === 'of') ls++;
        // a format said first ("as plain text, …", "for my lab report, …") isn't a lead-in
        const f0 = FORMATS.find((f) => f.words.every((w, z) => a[z] && fmtWord(a[z].n) === w));
        const from = f0 ? f0.words.length : 0;
        const pre = mathIn(a.slice(from, ls));
        if (ls > from && pre.strong === 0 && pre.ignored > 0) drop(a.slice(from, ls), 'lead-in');
      }
      break;
    }
  }

  // ── Everyday words for math: "x minus mu by sigma" (over), "2 into pi" (times), "e of x" (the expected value),
  // "p of a or b" (union), "p of a and b" (intersect), "given not a" (complement), "the sum i equals 1 to n" (from)
  const MATHY = (w) => kindOf(w) !== 'word' || same(w) in GREEK || same(w) in FUNCS
    || ['squared', 'cubed', 'factorial', 'bar', 'hat', 'naught', 'prime', 'natural', 'log', 'ln', 'root', 'pi', 'square'].includes(same(w));
  // "to" heard for "two": after an operator and before something to multiply ("all over to a", "root to pi"), between a
  // letter and a function or a power ("n to sine theta to", "n to squared"). Never "to the", "goes to", "from 0 to 3".
  const AFTER_OP = new Set(['over', 'by', 'times', 'plus', 'minus', 'of', 'root', 'negative', 'into']);
  function TWO(p, q) {
    if (q && ['the', 'power', 'infinity'].includes(q.n)) return false;
    const pn = same(p.n), qn = q ? same(q.n) : null;
    const thing = qn && (/^[a-z]$/.test(qn) || qn in GREEK || qn in FUNCS || kindOf(qn) === 'num' || ['squared', 'cubed', 'pi'].includes(qn));
    if (AFTER_OP.has(pn) && thing) return true;
    if (['equals', 'is'].includes(pn) && qn && qn in FUNCS) return true;
    if (/^[a-z]$/.test(pn) || pn in GREEK) return !q || qn in FUNCS || ['squared', 'cubed'].includes(qn);
    return false;
  }
  function everyday({ live, rewrite }) {
    const a = live();
    // the last word: "… sine theta to"
    if (a.length > 2 && a[a.length - 1].n === 'to' && TWO(a[a.length - 2], null)) rewrite(a[a.length - 1], 'two');
    a.forEach((it, i) => {
      const p = a[i - 1], q = a[i + 1];
      if (!p || !q) return;
      if (it.n === 'by' && MATHY(p.n) && MATHY(q.n) && !['d', 'partial', 'divided', 'multiplied', 'divide', 'multiply'].includes(p.n) && same(q.n) !== 'd') rewrite(it, 'over');
      else if (it.n === 'into' && MATHY(p.n) && MATHY(q.n)) rewrite(it, 'times');
      else if (it.n === 'to' && TWO(p, q)) rewrite(it, 'two');
      else if (same(it.n) === 'e' && q.n === 'of' && a[i + 2] && /^[a-z]$/.test(same(a[i + 2].n)) && !(p && p.n === 'to')) rewrite(it, 'expected value');
      else if (it.n === 'sum' && /^[a-z]$/.test(same(q.n)) && a[i + 2] && ['equals', 'is', 'equal'].includes(a[i + 2].n)) rewrite(it, it.raw + ' from');
    });
    // inside P(…) and after "given": "or", "and", "not" are set words
    const letter = (x) => x && /^[a-z]$/.test(same(x.n));
    for (let i = 0; i < a.length; i++) {
      const open = (same(a[i].n) === 'p' && a[i + 1] && a[i + 1].n === 'of') || /^P of the quantity/.test(String(a[i].raw)) || a[i].n === 'given';
      if (!open) continue;
      for (let j = i + 1; j < Math.min(a.length, i + 10); j++) {
        if (j > i + 1 && relLen(a, j)) break;
        if (String(a[j].raw).toLowerCase() !== a[j].n) continue;   // already rewritten
        if (['or', 'and'].includes(a[j].n) && letter(a[j - 1]) && (letter(a[j + 1]) || (a[j + 1] && a[j + 1].n === 'not'))) rewrite(a[j], a[j].n === 'or' ? 'union' : 'intersect');
        else if (a[j].n === 'not' && letter(a[j + 1])) { rewrite(a[j], ''); rewrite(a[j + 1], a[j + 1].raw + ' complement'); }
      }
    }
  }

  function cleanSpeech(input) {
    const typed = typeof input === 'string';
    const items = typed ? (input.match(/\S+/g) || []).map((raw, k) => ({ raw, k })) : (input.words || []).map((x, k) => ({ raw: x.w, x, k }));
    // symbols a recognizer types ("+", "=", "²") stay; only words are matched against fillers and repeats
    items.forEach((it) => { it.n = String(it.raw).toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9.']/g, '') || String(it.raw); it.keep = !!String(it.raw).trim(); });
    const dropped = [];
    const live = () => items.filter((it) => it.keep);
    const seqAt = (a, i, seq) => seq.every((w, k) => a[i + k] && a[i + k].n === w);
    const drop = (its, why) => { if (!its.length) return; its.forEach((it) => { it.keep = false; }); dropped.push({ why, words: its.map((it) => it.raw).join(' ') }); };
    // corrections: the thing before the marker is replaced by the thing after it
    for (let a = live(), i = 0; i < a.length; i++) {
      const m = CORRECT.find((seq) => seqAt(a, i, seq)); if (!m) continue;
      const marker = a.slice(i, i + m.length), after = a[i + m.length];
      if (!after || i === 0) { drop(marker, 'filler'); a = live(); i = -1; continue; }
      const back = a.slice(Math.max(0, i - 4), i), j = back.map((it) => same(it.n)).lastIndexOf(same(after.n));
      if (j >= 0) drop(back.slice(j).concat(marker), 'correction');
      else if (['num', 'letter', 'op'].includes(kindOf(a[i - 1].n)) && kindOf(a[i - 1].n) === kindOf(after.n) && a[i - 1].n !== after.n) drop([a[i - 1]].concat(marker), 'correction');
      else drop(marker, 'filler');
      a = live(); i = -1;
    }
    // hedges and filler phrases
    for (let a = live(), i = 0; i < a.length; i++) {
      const p = SPEECH_DROP.filter((seq) => seqAt(a, i, seq)).sort((x, y) => y.length - x.length)[0];
      if (p) { drop(a.slice(i, i + p.length), 'filler'); a = live(); i = -1; }
    }
    const tail = live(); if (tail.length > 1 && /^right$/.test(tail[tail.length - 1].n)) drop([tail[tail.length - 1]], 'filler');
    // single fillers, so one in the middle of a phrase ("plus like or minus", "d uh y d x") doesn't break it
    live().forEach((it) => { if (SOLO_FILLER.has(it.n)) drop([it], 'filler'); });
    // stutters and restarts: a word or a few words said twice in a row
    for (let n = 4; n >= 1; n--) {
      for (let a = live(), i = 0; i + 2 * n <= a.length; i++) {
        // "negative negative x" is a real double negative, not a stutter
        if (a.slice(i, i + n).every((it, k) => same(it.n) === same(a[i + n + k].n)) && !(n === 1 && a[i].n === 'negative') && !(n === 1 && kindOf(a[i].n) === 'num' && a.slice(Math.max(0, i - 3), i).some((x) => x.n === 'point')) && !(n === 1 && a[i].n === 'd' && a[i + 2] && /^[a-z]$/.test(same(a[i + 2].n)) && !(a[i + 3] && a[i + 3].n === 'd'))) { drop(a.slice(i, i + n), n === 1 ? 'stutter' : 'restart'); a = live(); i = -1; }
      }
    }
    // "x square" for "x squared"
    const k = live(); k.forEach((it, i) => { if (it.n === 'square' && i > 0 && !(k[i + 1] && k[i + 1].n === 'root')) it.raw = 'squared'; });
    let changed = false;
    const ctx = { live, drop, seqAt, rewrite: (it, raw) => { it.raw = raw; changed = true; } };
    afterTheFact(ctx, items);
    aroundIt(ctx, items);
    everyday(ctx);
    const kept = live();
    if (!dropped.length && !changed && kept.every((it) => it.raw !== 'squared' || it.n === 'squared')) return { input, dropped };
    if (typed) {
      // keep a dropped word's comma or pause mark, so pauses stay where they were
      const out = items.map((it) => (it.keep ? it.raw : (String(it.raw).match(/[,…]+$/) || [''])[0])).filter(Boolean);
      return { input: out.join(' ').replace(/\s+,/g, ','), dropped };
    }
    // the time a dropped word took is taken out too, so a filler or a correction doesn't read as a pause
    let shift = 0, prev = null;
    const words = [];
    for (const it of items) {
      const t = it.x && it.x.t != null ? it.x.t : null;
      if (!it.keep) { if (t != null && prev != null) shift += t - prev; }
      else words.push(Object.assign({}, it.x, { w: it.raw }, t != null ? { t: t - shift } : {}));
      if (t != null) prev = t;
    }
    return { input: Object.assign({}, input, { words }), dropped };
  }

  // ── Say the format: "…, as LaTeX" or "as plain text, …". The engine hears the phrase at the start or the
  // end, drops it, and writes that one formula that way. Only a whole phrase at an edge counts, so "the limit as x
  // approaches 0" and the letters "a s" never match. Your own phrases can be added with setFormats.
  const FORMAT_LABEL = { latex: 'LaTeX', equation: 'an equation', plain: 'plain text', code: 'code' };
  const BUILTIN_FORMATS = [
    ['latex', 'as latex', 'in latex', 'as latex code', 'as la tech', 'as lay tech', 'as la tec', 'as la tek', 'as latech', 'as lay tek', 'as la tex', 'as tex'],
    ['equation', 'as an equation', 'as a equation', 'as equation', 'as a native equation', 'as an editable equation'],
    ['plain', 'as plain text', 'in plain text', 'as plain', 'as text', 'as unicode'],
    ['code', 'as code', 'as python', 'in python', 'as python code'],
  ];
  const fmtWord = (s) => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');
  let FORMATS = [];
  function setFormats(custom = []) {
    FORMATS = [];
    for (const [format, ...phrases] of BUILTIN_FORMATS) for (const p of phrases) FORMATS.push({ words: p.split(' '), format, phrase: p });
    for (const c of custom) {
      const ws = String(c.phrase).split(/\s+/).map(fmtWord).filter(Boolean);
      if (ws.length && FORMAT_LABEL[c.format]) FORMATS.push({ words: ws, format: c.format, phrase: c.phrase, custom: true, numbered: !!c.numbered });
    }
    FORMATS.sort((a, b) => b.words.length - a.words.length);   // longest first
    return FORMATS;
  }
  setFormats();
  function takeFormat(input, cfg) {
    // the words, each with where it sits in the input, so the formula keeps its own spacing and pauses
    let toks;
    if (typeof input === 'string') {
      toks = [];
      const re = /[^\s,.;:!?…]+/g; let m;
      while ((m = re.exec(input))) toks.push({ n: fmtWord(m[0]), s: m.index, e: m.index + m[0].length });
    } else toks = (input.words || []).map((x, k) => ({ n: fmtWord(x.w), k }));
    toks = toks.filter((t) => t.n);
    const same = (a, b) => a.length === b.length && a.every((w, i) => w === b[i]);
    const cut = (from, to, where, f) => {
      const said = typeof input === 'string' ? input.slice(toks[from].s, toks[to].e) : input.words.slice(toks[from].k, toks[to].k + 1).map((x) => x.w).join(' ');
      let rest;
      if (typeof input === 'string') rest = where === 'after' ? input.slice(0, toks[from].s).replace(/[\s,.;:…]+$/, '') : input.slice(toks[to].e).replace(/^[\s,.;:…]+/, '');
      else rest = { words: where === 'after' ? input.words.slice(0, toks[from].k) : input.words.slice(toks[to].k + 1) };
      return { input: rest, held: false, format: { format: f.format, label: FORMAT_LABEL[f.format], said, phrase: f.phrase, where, custom: !!f.custom, numbered: !!f.numbered } };
    };
    const ns = toks.map((t) => t.n);
    for (const f of FORMATS) {
      const L = f.words.length;
      if (ns.length > L && same(ns.slice(-L), f.words)) return cut(ns.length - L, ns.length - 1, 'after', f);
      if (ns.length > L && same(ns.slice(0, L), f.words)) return cut(0, L - 1, 'before', f);
      if (ns.length === L && same(ns, f.words)) return cut(0, L - 1, 'before', f);   // only the phrase: no formula
    }
    // While you're still talking, a phrase that's begun ("…, as", "as plain") is held back from the formula
    if (cfg.partial) {
      const begins = (ws) => FORMATS.some((f) => f.words.length > ws.length && same(f.words.slice(0, ws.length), ws));
      for (let k = Math.min(3, ns.length); k >= 1; k--) {
        const tail = ns.slice(-k);
        if ((tail[0] === 'as' || k >= 2) && begins(tail)) {
          const from = ns.length - k;
          const rest = typeof input === 'string' ? input.slice(0, toks[from].s).replace(/[\s,.;:…]+$/, '') : { words: input.words.slice(0, toks[from].k) };
          return { input: rest, held: true, format: null };
        }
      }
    }
    return { input, held: false, format: null };
  }

  // ── Telling the course: with field 'auto', nobody picks a course. The engine reads the words once with every
  // known formula in play, then weighs three kinds of evidence for each course: a known formula (or a big piece of one)
  // the words match, telltale words ("given", "choose", "integral", "the limit"), and the courses of the last few
  // formulas (opts.recent). If one course is clearly ahead, it reads the words again with that course's formulas at
  // full weight. If nothing stands out, it doesn't guess. res.field says what it decided and why.
  const COURSE_WORDS = {
    Probability: ['GIVEN', 'CHOOSE', 'CUP', 'CAP', 'COMP', 'COMPPRE'],
    Calculus: ['INT', 'LIM', 'DFRAC', 'DOP', 'DVAR'],
  };
  function guessField(input, opts, cfg) {
    const score = {}, src = {};
    const add = (k, v, how) => { if (!k || k === 'All' || !v) return; score[k] = (score[k] || 0) + v; src[k] = src[k] || {}; src[k][how] = (src[k][how] || 0) + v; };
    (cfg.recent || []).slice(-4).reverse().forEach((k, i) => add(k, [0.6, 0.4, 0.25, 0.15][i], 'recent'));
    const best = () => Object.entries(score).sort((a, b) => b[1] - a[1]);
    if (cfg.partial) {
      // while you're talking: lean on what came before, and don't read everything twice
      const [b] = best(), name = b && b[1] >= 0.6 ? b[0] : 'All';
      return { res: interpretCore(input, Object.assign({}, opts, { field: name })), field: { name, how: name === 'All' ? null : 'recent' } };
    }
    const base = interpretCore(input, Object.assign({}, opts, { field: 'All' }));
    base.readings.slice(0, 3).forEach((r) => { if (r.known) add(r.known.field, 3 * r.p, 'formula'); else if (r.part) add(r.part.field, r.p, 'formula'); });
    const kinds = new Set(base.tokens.map((t) => t.k));
    for (const [fld, ks] of Object.entries(COURSE_WORDS)) add(fld, Math.min(2, ks.filter((k) => kinds.has(k)).length), 'words');
    base.tokens.forEach((t, i) => {
      if (t.k === 'FUNC' && /mathbb\{E\}|Var/.test(t.tex || '')) add('Probability', 1, 'words');
      if (t.k === 'VAR' && /^p$/i.test(t.name || '') && base.tokens[i + 1] && base.tokens[i + 1].k === 'OF') add('Probability', 0.75, 'words');
    });
    const [b1, b2] = best();
    if (!b1 || b1[1] < 1 || (b2 && b1[1] - b2[1] < 0.5)) return { res: base, field: { name: 'All', how: null, scores: score } };
    const how = Object.entries(src[b1[0]]).sort((a, b) => b[1] - a[1])[0][0];
    return { res: interpretCore(input, Object.assign({}, opts, { field: b1[0] })), field: { name: b1[0], how, scores: score } };
  }

  function interpret(input, opts = {}) {
    const cfg = Object.assign({}, DEFAULTS, opts);
    const cl = cfg.cleanSpeech === false ? { input, dropped: [] } : cleanSpeech(input);
    const f = takeFormat(cl.input, cfg);
    let res;
    if (cfg.field === 'auto') { const g = guessField(f.input, opts, cfg); res = g.res; res.field = g.field; }
    else { res = interpretCore(f.input, opts); res.field = { name: cfg.field, how: 'chosen' }; }
    res.format = f.format; res.formatHeld = f.held; res.cleaned = cl.dropped;
    if (f.format) res.cues.unshift(`‘${f.format.said}’ sets the format: ${f.format.label}, for this formula only`);
    return res;
  }

  function interpretCore(input, opts = {}) {
    const cfg = Object.assign({}, DEFAULTS, opts);
    const words = normalize(input, cfg);
    let { toks: tokens, ignored } = lex(words, cfg);
    const base = { words, tokens, said: tokens.map((t) => t.text), ignored, cues: cues(tokens, cfg), readings: [], top: null, ask: false };
    if (!tokens.length) return base;
    let results = enumerate(tokens, cfg);
    if (!results.length && !cfg.partial) {
      // repair: drop words that couldn't fit ("of" after a number, a stray "from" or "to"), then try again; if that
      // isn't enough, drop the closing words too ("end quantity", "power")
      const all = tokens;
      for (const out of [['OF', 'FROM', 'TO', 'AS', 'APPROACH'], ['OF', 'FROM', 'TO', 'AS', 'APPROACH', 'POWEND', 'ENDROOT', 'CLOSE']]) {
        const keep = all.filter((t) => !out.includes(t.k));
        if (keep.length === all.length) continue;
        keep.forEach((t, k) => { t.i = k; });
        results = enumerate(keep, cfg);
        if (!results.length) continue;
        all.filter((t) => !keep.includes(t)).forEach((t) => ignored.push(t.text));
        tokens = keep; base.tokens = tokens; base.said = tokens.map((t) => t.text);
        break;
      }
      if (!results.length) all.forEach((t, k) => { t.i = k; });
    }
    if (!results.length) return Object.assign(base, { error: 'Couldn’t read that as math' });
    const readings = rank(results, tokens, cfg);
    const top = readings[0];
    const ask = cfg.unsure === 'ask' && !cfg.partial && readings.length > 1 && top.p < cfg.askBelow;
    return Object.assign(base, { readings, top, ask });
  }

  // The grouping words and pauses heard, for the inspector
  function cues(tokens, cfg) {
    const out = [];
    for (const t of tokens) {
      if (t.k === 'OVER' && t.all) out.push(`${q(t)} puts everything before it on top`);
      if (t.k === 'OVER' && t.inFrac) out.push(`${q(t)} is the bar of the fraction you opened`);
      if (t.k === 'SQ' && t.all) out.push(`${q(t)} covers everything before it`);
      if (t.k === 'POW' && t.all) out.push(`${q(t)} raises everything before it`);
      if (t.k === 'QUANT') out.push(t.closed ? `${q(t)} opens a group you closed` : `${q(t)} opens a group`);
      if (t.k === 'SQRT' && t.closed) out.push(`‘end root’ closes the root`);
      if (t.k === 'POW' && t.closed) out.push(`the exponent is closed`);
      if (t.k === 'SUBV') out.push(`${q(t)} reads as a subscript`);
      if (cfg.pauses && t.i > 0 && t.pause) out.push(`pause before ${q(t)}${t.pauseMs != null ? ` (${Math.round(t.pauseMs)} ms)` : ''}`);
    }
    return out;
  }

  // ── Read-back: any reading in words that leave one meaning (ClearSpeak's habits: "the quantity", "all over",
  // "end root", "power"). Used for Hear it, and for the check's "next time, say…".
  const SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const numWords = (v) => (/^\d+$/.test(v) && +v <= 12 ? SMALL[+v] : String(v));
  const nameOf = (tex) => {
    const g = /^\\([A-Za-z]+)$/.exec(tex);
    if (!g) return tex;
    if (g[1] === 'infty') return 'infinity';
    if (g[1] === 'varepsilon') return 'epsilon';
    if (g[1] === 'hbar') return 'h bar';
    return /^[A-Z]/.test(g[1]) && g[1] !== 'Delta' ? 'capital ' + g[1].toLowerCase() : g[1].toLowerCase();
  };
  const REL_WORDS = { '=': 'equals', '<': 'is less than', '>': 'is greater than', '\\le': 'is at most', '\\ge': 'is at least',
    '\\ne': 'does not equal', '\\approx': 'is approximately', '\\propto': 'is proportional to' };
  const OP_WORDS = { '+': 'plus', '-': 'minus', '\\pm': 'plus or minus', '\\mp': 'minus or plus', '\\times': 'times', '\\cdot': 'times', '\\cup': 'union', '\\cap': 'intersect' };
  const FN_WORDS = { '\\operatorname{Var}': 'the variance of', '\\mathbb{E}': 'the expected value of', '\\sin': 'sine', '\\cos': 'cosine', '\\tan': 'tangent', '\\sec': 'secant', '\\csc': 'cosecant', '\\cot': 'cotangent',
    '\\arcsin': 'arc sine', '\\arccos': 'arc cosine', '\\arctan': 'arc tangent', '\\sinh': 'hyperbolic sine', '\\cosh': 'hyperbolic cosine',
    '\\tanh': 'hyperbolic tangent', '\\log': 'log', '\\ln': 'natural log', '\\exp': 'exp', '\\det': 'the determinant of' };
  function speak(n, parent) {
    const x = strip(n);
    const S = (y) => speak(y, x);
    const plain = (y) => { y = strip(y); return ['num', 'var', 'sub', 'acc', 'dfrac', 'apply', 'abs', 'prime', 'hole'].includes(y.t) || (y.t === 'pow' && plain(y.a) && plain(y.b)) || (y.t === 'mul' && plain(y.a) && plain(y.b)); };
    const atom = (y) => { y = strip(y); return ['num', 'var', 'sub', 'acc', 'prime', 'hole'].includes(y.t); };
    switch (x.t) {
      case 'num': return numWords(x.v);
      case 'var': return nameOf(x.tex);
      case 'hole': return 'blank';
      case 'sub': return atom(x.b) ? `${S(x.a)} sub ${S(x.b)}` : `${S(x.a)} sub the quantity ${S(x.b)}, end quantity`;
      case 'rel': return `${S(x.a)} ${REL_WORDS[x.op] || 'equals'} ${S(x.b)}`;
      case 'given': return `${S(x.a)} given ${S(x.b)}`;
      case 'bin': {
        const r = strip(x.b), l = strip(x.a);
        const open = (y) => ['func', 'apply', 'sqrt', 'sub'].includes(y.t) || (y.t === 'pow' && !y.sq) || (y.t === 'frac' && !y.word) || (y.t === 'mul' && open(strip(y.b)));
        const comma = !x.times && open(l) ? ',' : '';
        const right = !WRAP.has(r.t) && ((prec(r) <= 40 && (x.op === '-' || x.op === '\\pm')) || (x.times && prec(r) < 50)) ? `the quantity ${S(x.b)}, end quantity` : S(x.b);
        const left = x.times && prec(strip(x.a)) < 50 ? `the quantity ${S(x.a)}, end quantity` : S(x.a);
        return `${left}${comma} ${OP_WORDS[x.op] || 'times'} ${right}`;
      }
      case 'mul': {
        const w = (y) => (prec(strip(y)) < 65 && !['int', 'sum', 'lim', 'dop'].includes(strip(y).t) ? `the quantity ${S(y)}, end quantity` : S(y));
        return `${w(x.a)} ${strip(x.b).t === 'num' ? 'times ' : ''}${w(x.b)}`;
      }
      case 'neg': return `negative ${prec(strip(x.a)) <= 45 ? `the quantity ${S(x.a)}, end quantity` : S(x.a)}`;
      case 'pmpre': return `plus or minus ${S(x.a)}`;
      case 'frac': {
        if (x.word) return `${numWords(strip(x.num).v)} ${{ 2: 'half', 3: 'third', 4: 'quarter' }[strip(x.den).v] || 'over ' + numWords(strip(x.den).v)}`;
        const inSum = parent && (parent.t === 'bin' && !parent.times || parent.t === 'neg');
        const top = plain(x.num) ? S(x.num) : `the quantity ${S(x.num)}, all`;
        const bottom = plain(x.den) ? S(x.den) : `the quantity ${S(x.den)}, end quantity`;
        return `${inSum && plain(x.num) ? 'the fraction ' : ''}${top} over ${bottom}${inSum && plain(x.num) ? ', end fraction' : ''}`;
      }
      case 'pow': {
        const base = atom(x.a) ? S(x.a) : `the quantity ${S(x.a)},`;
        if (x.sq) return `${base} ${strip(x.b).v === '3' ? 'cubed' : 'squared'}`;
        return atom(x.b) ? `${base} to the ${S(x.b)}` : `${base} to the ${S(x.b)} power`;
      }
      case 'sqrt': {
        const which = x.n ? (strip(x.n).v === '3' ? 'cube root' : `${S(x.n)}th root`) : 'square root';
        return atom(x.a) ? `the ${which} of ${S(x.a)}` : `the ${which} of ${S(x.a)}, end root`;
      }
      case 'abs': return `the absolute value of ${S(x.a)}, end absolute value`;
      case 'func': {
        const nm = (FN_WORDS[x.name] || x.name) + (x.pow ? (x.pow === '2' ? ' squared' : ` to the ${x.pow}`) : '') + (x.base ? ` base ${x.base}` : '');
        return plain(x.a) ? `${nm} ${S(x.a)}` : `${nm} of the quantity ${S(x.a)}, end quantity`;
      }
      case 'apply': {
        const a = strip(x.a);
        if (a.t === 'given' && atom(a.a) && atom(a.b)) return `${S(x.f)} of ${S(a.a)} given ${S(a.b)}`;
        return plain(a) && a.t !== 'mul' ? `${S(x.f)} of ${S(a)}` : `${S(x.f)} of the quantity ${S(a)}, end quantity`;
      }
      case 'choose': return `${S(x.a)} choose ${S(x.b)}`;
      case 'fact': return `${S(x.a)} factorial`;
      case 'prime': return `${S(x.a)} ${x.n === 2 ? 'double prime' : 'prime'}`;
      case 'comp': return `${S(x.a)} complement`;
      case 'acc': return `${S(x.a)} ${x.acc === 'vec' ? 'vector' : x.acc}`;
      case 'deg': return `${S(x.a)} degrees`;
      case 'pct': return `${S(x.a)} percent`;
      case 'dvar': return `d ${nameOf(x.v.tex)}`;
      case 'dfrac': {
        const d = x.partial ? 'partial' : 'd', o = x.order === 2 ? ' squared' : '';
        return `${d}${o} ${nameOf(x.y.tex)} ${d} ${nameOf(x.x.tex)}${o}`;
      }
      case 'dop': return `${x.partial ? 'partial' : 'd'} by ${x.partial ? 'partial' : 'd'} ${nameOf(x.x.tex)} of ${S(x.a)}`;
      case 'int': return `the integral${x.lo ? ` from ${S(x.lo)} to ${S(x.hi)}` : ''} of ${S(x.a)}${x.dv ? ` d ${nameOf(x.dv.tex)}` : ''}`;
      case 'sum': return `the ${x.op === '\\prod' ? 'product' : 'sum'}${x.lo ? ` from ${S(x.lo)} to ${S(x.hi)}` : ''} of ${S(x.a)}`;
      case 'lim': return `the limit as ${S(x.v)} approaches ${S(x.to)} of ${S(x.a)}`;
    }
    return '';
  }
  const readBack = (tree) => speak(tree, null).replace(/\bthe the\b/g, 'the').replace(/\s+/g, ' ').replace(/ ,/g, ',').replace(/,(\s*,)+/g, ',').replace(/,\s*$/, '').trim();

  // "the first one", "second", "two" → 0, 1; -1 if it isn't a choice
  function choice(text) {
    const s = ' ' + String(text).toLowerCase() + ' ';
    if (/\b(first|one|1|top|left)\b/.test(s)) return 0;
    if (/\b(second|two|2|other|right)\b/.test(s)) return 1;
    if (/\b(third|three|3)\b/.test(s)) return 2;
    return -1;
  }

  return { interpret, compare, setLibrary, setFormats, toTex, toPlain, toCode, formatOut, tidyTex, choice, readBack, normalize, lex, sig, canon, DEFAULTS,
    FORMAT_LABEL, get library() { return LIB; }, get formats() { return FORMATS; } };
});
