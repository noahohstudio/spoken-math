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
    new: 'mu', knew: 'nu', pie: 'pi', pye: 'pi', row: 'rho', roe: 'rho', fi: 'phi', fee: 'phi', fie: 'phi', fye: 'phi',
    sigh: 'psi', kai: 'chi', tao: 'tau', sign: 'sine', sin: 'sine', cos: 'cosine', tan: 'tangent', cinch: 'sinh',
    naught: 'naught', nought: 'naught', knot: 'naught',
    route: 'root', roots: 'root', data: 'theta', thetta: 'theta', ova: 'over', ovah: 'over',
    alfa: 'alpha', bayta: 'beta', gama: 'gamma', zita: 'zeta', zayta: 'zeta', thayta: 'theta', yota: 'iota', kapa: 'kappa', cappa: 'kappa',
    myu: 'mu', noo: 'nu', gnu: 'nu', ksi: 'xi', zai: 'xi', omnicron: 'omicron', rhoe: 'rho', taw: 'tau', ipsilon: 'upsilon', chai: 'chi', ky: 'chi',
    kye: 'chi', psy: 'psi', sai: 'psi', omegas: 'omega', sigmas: 'sigma', lambdas: 'lambda', thetas: 'theta', deltas: 'delta',
  };
  const GREEK = { alpha: '\\alpha', beta: '\\beta', gamma: '\\gamma', delta: '\\Delta', epsilon: '\\varepsilon', zeta: '\\zeta',
    eta: '\\eta', theta: '\\theta', iota: '\\iota', kappa: '\\kappa', lambda: '\\lambda', mu: '\\mu', nu: '\\nu', xi: '\\xi',
    pi: '\\pi', rho: '\\rho', sigma: '\\sigma', tau: '\\tau', upsilon: '\\upsilon', phi: '\\phi', chi: '\\chi', psi: '\\psi',
    omega: '\\omega', omicron: 'o', varepsilon: '\\varepsilon', vartheta: '\\vartheta', varphi: '\\varphi', varsigma: '\\varsigma',
    varrho: '\\varrho', varpi: '\\varpi', digamma: '\\digamma', aleph: '\\aleph', ell: '\\ell', infinity: '\\infty' };
  const GREEK_CAP = { gamma: '\\Gamma', delta: '\\Delta', theta: '\\Theta', lambda: '\\Lambda', xi: '\\Xi', pi: '\\Pi',
    sigma: '\\Sigma', phi: '\\Phi', psi: '\\Psi', omega: '\\Omega', upsilon: '\\Upsilon', alpha: 'A', beta: 'B', epsilon: 'E', zeta: 'Z',
    eta: 'H', iota: 'I', kappa: 'K', mu: 'M', nu: 'N', omicron: 'O', rho: 'P', tau: 'T', chi: 'X' };
  const GREEK_LOW = { delta: '\\delta', epsilon: '\\epsilon', theta: '\\theta', phi: '\\phi', sigma: '\\sigma', pi: '\\pi' };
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
  add('REL', { op: '\\le' }, 'is less than or equal to', 'less than or equal to', 'is at most', 'at most', 'no more than');
  add('REL', { op: '\\ge' }, 'is greater than or equal to', 'greater than or equal to', 'is at least', 'at least', 'no less than');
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
  add('DEG', { unit: 'C' }, 'degrees celsius', 'degree celsius', 'degrees centigrade');
  add('DEG', { unit: 'F' }, 'degrees fahrenheit', 'degree fahrenheit');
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
  // Logic and sets (Dec 6, from trying "for every x such that x cubed equals nine" and "x containing all real numbers").
  // The speech cleanup turns "for every", "there exists" and the ways of saying a set into these words first.
  add('VAR', { name: '\\forall', tex: '\\forall' }, 'forall');
  add('VAR', { name: '\\exists', tex: '\\exists' }, 'exists');
  add('VAR', { name: '\\mathbb{R}', tex: '\\mathbb{R}' }, 'reals');
  add('VAR', { name: '\\mathbb{Z}', tex: '\\mathbb{Z}' }, 'integers');
  add('VAR', { name: '\\mathbb{N}', tex: '\\mathbb{N}' }, 'naturals');
  add('VAR', { name: '\\mathbb{Q}', tex: '\\mathbb{Q}' }, 'rationals');
  add('VAR', { name: '\\mathbb{C}', tex: '\\mathbb{C}' }, 'complexes');
  add('REL', { op: ',' }, 'such that');
  add('REL', { op: '\\in' }, 'element of');
  add('REL', { op: '\\implies' }, 'implies');
  add('REL', { op: '\\iff' }, 'if and only if', 'iff');
  // More of the niche (Dec 6): sets, geometry, logic, linear algebra, vector calculus, number theory, statistics, chemistry
  add('VAR', { name: '\\emptyset', tex: '\\emptyset' }, 'the empty set', 'empty set', 'the null set', 'null set');
  add('VAR', { name: 'I', tex: 'I' }, 'the identity matrix', 'identity matrix');
  add('REL', { op: '\\subseteq' }, 'is a subset of', 'subset of', 'is contained in the set', 'is included in');
  add('REL', { op: '\\subset' }, 'is a proper subset of', 'proper subset of', 'is strictly contained in');
  add('REL', { op: '\\supseteq' }, 'is a superset of', 'superset of');
  add('REL', { op: '\\notin' }, 'is not an element of', 'not an element of', 'is not in', 'is not a member of');
  add('REL', { op: '\\perp' }, 'is perpendicular to', 'perpendicular to', 'is orthogonal to', 'orthogonal to');
  add('REL', { op: '\\parallel' }, 'is parallel to', 'parallel to');
  add('REL', { op: '\\cong' }, 'is congruent to', 'congruent to', 'is isomorphic to', 'isomorphic to');
  add('REL', { op: '\\equiv' }, 'is equivalent to', 'equivalent to', 'is identically equal to', 'identically equals');
  add('REL', { op: '\\sim' }, 'is similar to', 'similar to', 'is distributed as', 'is distributed', 'distributed as', 'follows a', 'is asymptotic to');
  add('REL', { op: '\\ll' }, 'is much less than', 'much less than', 'much smaller than');
  add('REL', { op: '\\gg' }, 'is much greater than', 'much greater than', 'much bigger than', 'much larger than');
  add('REL', { op: '\\mapsto' }, 'maps to', 'is mapped to', 'goes to the');
  add('REL', { op: '\\therefore' }, 'therefore');
  add('REL', { op: '\\mid' }, 'divides', 'evenly divides');
  add('REL', { op: '\\rightarrow' }, 'yields', 'produces', 'reacts to form', 'react to form', 'reacts to give', 'reaction arrow');
  add('REL', { op: '\\rightleftharpoons' }, 'is in equilibrium with', 'in equilibrium with', 'equilibrium arrow', 'reversibly forms');
  add('BINOP', { tex: '\\circ', lbp: 50 }, 'composed with', 'compose');
  add('BINOP', { tex: '\\setminus', lbp: 40 }, 'set minus', 'without the set');
  add('BINOP', { tex: '\\bmod', lbp: 50 }, 'mod', 'modulo');
  add('BINOP', { tex: '\\land', lbp: 45 }, 'land', 'logical and');
  add('BINOP', { tex: '\\lor', lbp: 42 }, 'lor', 'logical or');
  add('BINOP', { tex: '\\oplus', lbp: 40 }, 'direct sum', 'xor', 'o plus');
  add('BINOP', { tex: '\\otimes', lbp: 50 }, 'tensor', 'tensor product', 'o times');
  add('BINOP', { tex: ',', lbp: 30 }, 'comma');
  add('POSTSUP', { sup: 'T' }, 'transpose', 'transposed');
  add('POSTSUP', { sup: '-1' }, 'inverse');
  add('POSTSUP', { sup: '\\dagger' }, 'dagger', 'adjoint', 'conjugate transpose');
  add('POSTSUP', { sup: '*' }, 'star', 'conjugate');
  add('ABS', { kind: 'floor' }, 'the floor of', 'floor of');
  add('ABS', { kind: 'ceil' }, 'the ceiling of', 'ceiling of', 'the ceil of', 'ceil of');
  add('ABS', { kind: 'norm' }, 'the norm of', 'norm of', 'the length of the vector');
  add('CLOSE', {}, 'end floor', 'end ceiling', 'end norm', 'end the norm', 'close floor', 'close ceiling');
  for (const [tex, ...ws] of [['\\nabla', 'the gradient of', 'gradient of', 'grad', 'nabla', 'del'], ['\\nabla \\cdot', 'the divergence of', 'divergence of', 'del dot'],
    ['\\nabla \\times', 'the curl of', 'curl of', 'del cross'], ['\\nabla^{2}', 'the laplacian of', 'laplacian of', 'del squared', 'the laplacian'],
    ['\\operatorname{Re}', 'the real part of', 'real part of'], ['\\operatorname{Im}', 'the imaginary part of', 'imaginary part of'],
    ['\\max', 'the max of', 'max of', 'the maximum of', 'maximum of'], ['\\min', 'the min of', 'min of', 'the minimum of', 'minimum of'],
    ['\\gcd', 'the gcd of', 'gcd of', 'the greatest common divisor of', 'greatest common divisor of'],
    ['\\operatorname{lcm}', 'the lcm of', 'lcm of', 'the least common multiple of', 'least common multiple of'],
    ['\\sup', 'the supremum of', 'supremum of', 'the sup of', 'sup of'], ['\\inf', 'the infimum of', 'infimum of', 'the inf of', 'inf of'],
    ['\\arg\\max', 'the arg max of', 'arg max of', 'argmax of', 'arg max'], ['\\arg\\min', 'the arg min of', 'arg min of', 'argmin of', 'arg min'],
    ['\\operatorname{tr}', 'the trace of', 'trace of'], ['\\operatorname{rank}', 'the rank of', 'rank of'], ['\\operatorname{span}', 'the span of', 'span of'],
    ['\\ker', 'the kernel of', 'kernel of', 'the null space of'], ['\\dim', 'the dimension of', 'dimension of', 'dim of'],
    ['\\operatorname{Cov}', 'the covariance of', 'covariance of', 'cov of'], ['\\operatorname{sgn}', 'the sign function of', 'signum of', 'sgn of'],
    ['\\angle', 'pangle'], ['\\triangle', 'ptriangle'], ['\\neg', 'lnot', 'logical not'], ['\\pmod', 'pmod'], ['\\therefore', 'ptherefore']]) add('FUNC', { tex }, ...ws);
  add('INT', { sym: '\\iint' }, 'the double integral', 'double integral', 'the surface integral', 'surface integral');
  add('INT', { sym: '\\iiint' }, 'the triple integral', 'triple integral', 'the volume integral', 'volume integral');
  add('INT', { sym: '\\oint' }, 'the closed integral', 'closed integral', 'the contour integral', 'contour integral', 'the closed line integral', 'closed line integral', 'the line integral around', 'the loop integral');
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

  // Units, read only right after a number (Dec 7): "nine point eight meters per second squared" is 9.8 m/s², "two angstroms"
  // is 2 Å. [LaTeX, plain, said forms]; a prefix like "kilo" is its own entry so "kilogram" isn't k·g.
  const UNITS = [];
  const unit = (tex, plain, ...ws) => ws.forEach((s) => UNITS.push({ w: s.split(' '), tex, plain }));
  const tx = (s) => `\\text{${s}}`, mu = (s) => `\\mu\\text{${s}}`;
  unit(tx('m'), 'm', 'meter', 'meters', 'metre', 'metres'); unit(tx('km'), 'km', 'kilometer', 'kilometers', 'kilometre', 'kilometres');
  unit(tx('cm'), 'cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'); unit(tx('mm'), 'mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres');
  unit(mu('m'), 'μm', 'micrometer', 'micrometers', 'micron', 'microns'); unit(tx('nm'), 'nm', 'nanometer', 'nanometers', 'nanometre', 'nanometres');
  unit(tx('pm'), 'pm', 'picometer', 'picometers'); unit(tx('Å'), 'Å', 'angstrom', 'angstroms');
  unit(tx('in'), 'in', 'inch', 'inches'); unit(tx('ft'), 'ft', 'foot', 'feet'); unit(tx('mi'), 'mi', 'mile', 'miles'); unit(tx('ly'), 'ly', 'light year', 'light years');
  unit(tx('g'), 'g', 'gram', 'grams'); unit(tx('kg'), 'kg', 'kilogram', 'kilograms', 'kilo', 'kilos'); unit(tx('mg'), 'mg', 'milligram', 'milligrams');
  unit(mu('g'), 'μg', 'microgram', 'micrograms'); unit(tx('lb'), 'lb', 'pound', 'pounds'); unit(tx('u'), 'u', 'atomic mass unit', 'atomic mass units', 'amu', 'amus');
  // not "sec" for seconds: that's the secant, and "one sec" is a pause
  unit(tx('s'), 's', 'second', 'seconds'); unit(tx('ms'), 'ms', 'millisecond', 'milliseconds'); unit(mu('s'), 'μs', 'microsecond', 'microseconds');
  unit(tx('ns'), 'ns', 'nanosecond', 'nanoseconds'); unit(tx('min'), 'min', 'minute', 'minutes'); unit(tx('h'), 'h', 'hour', 'hours'); unit(tx('yr'), 'yr', 'year', 'years');
  unit(tx('N'), 'N', 'newton', 'newtons'); unit(tx('kN'), 'kN', 'kilonewton', 'kilonewtons');
  unit(tx('J'), 'J', 'joule', 'joules'); unit(tx('kJ'), 'kJ', 'kilojoule', 'kilojoules'); unit(tx('cal'), 'cal', 'calorie', 'calories');
  unit(tx('kcal'), 'kcal', 'kilocalorie', 'kilocalories'); unit(tx('eV'), 'eV', 'electron volt', 'electron volts', 'electronvolt', 'electronvolts');
  unit(tx('keV'), 'keV', 'kilo electron volts', 'kilo electron volt'); unit(tx('MeV'), 'MeV', 'mega electron volts', 'mega electron volt');
  unit(tx('W'), 'W', 'watt', 'watts'); unit(tx('kW'), 'kW', 'kilowatt', 'kilowatts'); unit(tx('MW'), 'MW', 'megawatt', 'megawatts');
  unit(tx('Pa'), 'Pa', 'pascal', 'pascals'); unit(tx('kPa'), 'kPa', 'kilopascal', 'kilopascals'); unit(tx('atm'), 'atm', 'atmosphere', 'atmospheres', 'atm', 'atms');
  unit(tx('torr'), 'torr', 'torr'); unit(tx('mmHg'), 'mmHg', 'millimeters of mercury', 'millimetres of mercury');
  unit(tx('V'), 'V', 'volt', 'volts'); unit(tx('mV'), 'mV', 'millivolt', 'millivolts'); unit(tx('kV'), 'kV', 'kilovolt', 'kilovolts');
  unit(tx('A'), 'A', 'amp', 'amps', 'ampere', 'amperes'); unit(tx('mA'), 'mA', 'milliamp', 'milliamps', 'milliampere', 'milliamperes');
  unit('\\Omega', 'Ω', 'ohm', 'ohms'); unit('\\text{k}\\Omega', 'kΩ', 'kilohm', 'kilohms', 'kiloohm', 'kiloohms');
  unit(tx('C'), 'C', 'coulomb', 'coulombs'); unit(mu('C'), 'μC', 'microcoulomb', 'microcoulombs'); unit(tx('F'), 'F', 'farad', 'farads');
  unit(mu('F'), 'μF', 'microfarad', 'microfarads'); unit(tx('pF'), 'pF', 'picofarad', 'picofarads'); unit(tx('H'), 'H', 'henry', 'henries', 'henrys');
  unit(tx('T'), 'T', 'tesla', 'teslas'); unit(tx('Wb'), 'Wb', 'weber', 'webers'); unit(tx('Hz'), 'Hz', 'hertz'); unit(tx('kHz'), 'kHz', 'kilohertz');
  unit(tx('MHz'), 'MHz', 'megahertz'); unit(tx('GHz'), 'GHz', 'gigahertz'); unit(tx('K'), 'K', 'kelvin', 'kelvins');
  unit(tx('mol'), 'mol', 'mole', 'moles', 'mol', 'mols'); unit(tx('mmol'), 'mmol', 'millimole', 'millimoles'); unit(tx('M'), 'M', 'molar');
  unit(tx('mM'), 'mM', 'millimolar'); unit(tx('L'), 'L', 'liter', 'liters', 'litre', 'litres'); unit(tx('mL'), 'mL', 'milliliter', 'milliliters', 'millilitre', 'millilitres');
  unit(tx('rad'), 'rad', 'radian', 'radians'); unit(tx('dB'), 'dB', 'decibel', 'decibels'); unit(tx('Bq'), 'Bq', 'becquerel', 'becquerels');
  UNITS.push({ w: ['celsius'], tex: '^{\\circ}\\text{C}', plain: '°C', tight: true }, { w: ['fahrenheit'], tex: '^{\\circ}\\text{F}', plain: '°F', tight: true });
  UNITS.sort((a, b) => b.w.length - a.w.length);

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

    // "meters per second squared", "joules per mole kelvin", "newton meters", "square meters": one unit, as LaTeX and plain
    function readUnit(k0) {
      const at = (j) => UNITS.find((u) => u.w.every((x, q) => W(j + q) === x));
      const num = [], den = [];
      let k = k0, per = false;
      for (;;) {
        let j = k, exp = null;
        if (W(j) === 'per' && num.length) { per = true; j++; }
        if (W(j) === 'square' || W(j) === 'cubic') { exp = W(j) === 'square' ? '2' : '3'; j++; }
        const u = at(j);
        if (!u || (u.tight && (num.length || exp))) break;
        j += u.w.length;
        if (W(j) === 'squared' || W(j) === 'cubed') { exp = W(j) === 'squared' ? '2' : '3'; j++; }
        (per ? den : num).push({ u, exp });
        k = j;
        if (u.tight) break;
      }
      if (!num.length) return null;
      const one = (f, plain) => (plain ? f.u.plain + (f.exp ? (f.exp === '2' ? '²' : '³') : '') : f.u.tex + (f.exp ? `^{${f.exp}}` : ''));
      const side = (fs, plain) => fs.map((f) => one(f, plain)).join(plain ? '·' : '\\cdot ');
      const wrap = (fs, plain) => (fs.length > 1 ? (plain ? `(${side(fs, true)})` : `\\left(${side(fs)}\\right)`) : side(fs, plain));
      return { tex: side(num) + (den.length ? '/' + wrap(den) : ''), plain: side(num, true) + (den.length ? '/' + wrap(den, true) : ''),
        tight: num[0].u.tight, len: k - k0 };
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
      if (/^zzslot\d+$/.test(w) && cfg.slots && cfg.slots[+w.slice(6)]) {
        const sl = cfg.slots[+w.slice(6)];
        if (sl.rel) push('REL', { op: sl.tex }, i, i + 1); else push('VAR', { name: sl.tex, tex: sl.tex, plainText: sl.plain }, i, i + 1);
        i++; continue;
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
      // units right after a number: "ten meters per second", "three times ten to the eighth meters per second"
      const pt = toks[toks.length - 1];
      if ((pt && ['NUM', 'POWEND', 'FRACW'].includes(pt.k)) || W(i - 1) in ORDS) { const u = readUnit(i); if (u) { push('UNIT', u, i, i + u.len); i += u.len; continue; } }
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
      if (w in GREEK) {
        // "delta x", "delta H": a change (Δ); "a delta greater than zero", "delta sub i j": the letter (δ)
        let tex = GREEK[w];
        if (w === 'delta') { const nx = W(i + 1); if (!(nx && (/^[a-z]$/.test(nx) || (nx in GREEK && nx !== 'infinity')))) tex = '\\delta'; }
        push('VAR', { name: tex, tex }, i, i + 1); i++; continue;
      }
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
      // "n times n plus one" may be n(n + 1); costly, so it wins only when the plain reading makes no sense ("n·n + 1·2n")
      case 'TIMES': return ['t', 'm'];
      default: return ['t', 'm', 'w'];
    }
  }

  // ── 3. Parse: one reading per set of choices ───────────────────────────────────────────────────────────────────
  const OPS = new Set(['BINOP', 'POSTSUP', 'REL', 'PLUS', 'MINUS', 'PM', 'MP', 'TIMES', 'DOT', 'CROSS', 'CHOOSE', 'GIVEN', 'OVER', 'SQ', 'POW', 'FACT',
    'PRIME', 'NAUGHT', 'ACC', 'DEG', 'PCT', 'UNIT', 'SUB', 'OF', 'CUP', 'CAP', 'COMP']);
  const STARTS = new Set(['NUM', 'VAR', 'SUBV', 'FRACW', 'QUANT', 'ABS', 'SQRT', 'FUNC', 'INT', 'SUM', 'LIM', 'DFRAC', 'DOP', 'ACCPRE', 'DVAR', 'COMPPRE']);
  const BIG = new Set(['SQRT', 'FUNC', 'INT', 'SUM', 'LIM', 'DOP']);
  const ADD = new Set(['PLUS', 'MINUS', 'PM', 'MP']);
  const CLOSERS = new Set(['CLOSE', 'ENDROOT', 'POWEND']);
  const BAD = { bad: true };
  const OPTEX = { PLUS: '+', MINUS: '-', PM: '\\pm', MP: '\\mp', TIMES: '\\times', DOT: '\\cdot', CROSS: '\\times', CUP: '\\cup', CAP: '\\cap' };

  function parse(tokens, choose, cfg) {
    let pos = 0;
    const st = { intDepth: 0, pauseStop: false, noOf: false, inExp: 0 };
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
        case 'BINOP': return n.lbp || 50;
        case 'POSTSUP': return 92;
        case 'CHOOSE': return 55;
        case 'SQ': return M(n) === 'w' ? 15 : 80;
        case 'POW': return M(n, 'L') === 'w' ? 15 : 80;
        case 'FACT': case 'DEG': case 'PCT': return 80;
        // a unit after an exponent ("ten to the negative thirty four joule seconds") goes on the whole number, not in the exponent
        case 'UNIT': { const a = tokens[n.i - 2], b = tokens[n.i - 3]; return a && (a.k === 'POW' || (a.k === 'NEG' && b && b.k === 'POW')) ? 12 : 80; }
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
        // in an exponent, a factor with a power of its own starts the next factor: "lambda to the k e to the negative lambda"
        if (st.inExp && !OPS.has(n.k) && tokens[pos + 1] && tokens[pos + 1].k === 'POW') break;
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
        const g = mk('bin', n, { op: OPTEX[n.k], a: l, b: expr(Math.max(tight, 41)) });
        // a power on the whole of it: "over one plus r … to the n" is over (1 + r)^n
        const p2 = tokens[pos];
        if (p2 && p2.k === 'POW' && !p2.all && M(p2, 'L') === 'w' && !(st.pauseStop && p2.pause)) { pos++; return ledPow(p2, g); }
        return g;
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

    // "n minus one choose k minus one": C(1, k) means nothing, so the number goes with the letter before it, and a number
    // taken off one side of "choose" is taken off the other: C(n − 1, k − 1)
    function chooseFix(op, left, b) {
      if (b.t !== 'choose' || strip(b.a).t !== 'num' || strip(b.b).t === 'num' || !['PLUS', 'MINUS'].includes(op.k)) return null;
      // the whole sum before it goes on top ("n plus k minus one choose k" is C(n + k − 1, k)), back to an earlier
      // "choose" ("… choose k minus one plus n minus one choose k")
      if (left.t === 'bin' && !left.times && (left.op === '+' || left.op === '-')) {
        let big = false; walk(left.a, (y) => { if (!['var', 'sub', 'num', 'mul', 'bin'].includes(y.t)) big = true; });
        if (big) { const inner = chooseFix(op, left.b, b); return inner && Object.assign({}, left, { b: inner }); }
      }
      if (!['var', 'sub', 'mul', 'bin'].includes(strip(left).t)) return null;
      let bottom = b.b;
      if ((peek('PLUS') || peek('MINUS')) && tokens[pos + 1] && tokens[pos + 1].k === 'NUM' && !(tokens[pos + 2] && STARTS.has(tokens[pos + 2].k))) {
        const o = tokens[pos++], nn = nud(tokens[pos++]); bottom = mk('bin', o, { op: OPTEX[o.k], a: bottom, b: nn });
      }
      return Object.assign({}, b, { a: mk('bin', op, { op: OPTEX[op.k], a: left, b: b.a }), b: bottom });
    }
    function ledOver(t, left) { return mk('frac', t, { num: left, den: scoped(M(t, 'R'), 60, 15) }); }
    function ledPow(t, left) {
      const o = M(t, 'R');
      let b;
      if (o === 'c') { b = expr(5); const e = expect('POWEND'); return mk('pow', t, { a: left, b, extra: e ? [e.i] : [] }); }
      st.inExp++;
      try { b = scoped(o, 65, 15); } finally { st.inExp--; }
      return mk('pow', t, { a: left, b });
    }

    function nud(t) {
      switch (t.k) {
        case 'NUM': return mk('num', t, { v: t.v });
        case 'VAR': return mk('var', t, { name: t.name, tex: t.tex, plainText: t.plainText });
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
          else if (peek('OVER') && !tokens[pos].all) { ex.push(pos++); lo = bound(80); }   // "the double integral over D of …"
          if (peek('OF')) ex.push(pos++);
          st.intDepth++;
          const a = expr(12);
          st.intDepth--;
          let dv = null;
          if (peek('DVAR')) { dv = tokens[pos].v; ex.push(pos++); }
          return mk('int', t, { lo, hi, a, dv, sym: t.sym, extra: ex });
        }
        case 'SUM': {
          const ex = [];
          let lo = null, hi = null;
          if (peek('FROM')) { ex.push(pos++); lo = bound(5); const e = expect('TO'); if (e) ex.push(e.i); hi = bound(20); }
          else if (peek('OVER') && !tokens[pos].all) { ex.push(pos++); lo = bound(80); }   // "the sum over i of …"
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
        case 'PLUS': case 'MINUS': case 'PM': case 'MP': { const b = expr(40); return chooseFix(t, left, b) || mk('bin', t, { op: OPTEX[t.k], a: left, b }); }
        case 'TIMES': case 'DOT': case 'CROSS': return mk('bin', t, { op: OPTEX[t.k], times: t.k, a: left, b: t.k === 'TIMES' ? scoped(M(t, 'R'), 50) : expr(50) });
        case 'BINOP': return mk('bin', t, { op: t.tex, a: left, b: expr(t.lbp || 50) });
        case 'POSTSUP': return mk('pow', t, { a: left, b: /^-?\d+$/.test(t.sup) ? mk('num', null, { v: t.sup }) : mk('var', null, { name: t.sup, tex: t.sup }) });
        // the bottom of "choose" is one term: "n choose k p to the k" is C(n, k) p^k
        case 'CHOOSE': return mk('choose', t, { a: left, b: expr(70) });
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
        case 'DEG': return mk('deg', t, { a: left, unit: t.unit });
        case 'UNIT': return mk('unit', t, { a: left, unit: t.tex, plain: t.plain, tight: t.tight, said: t.text });
        case 'PCT': return mk('pct', t, { a: left });
        case 'SUB': return mk('sub', t, { a: left, b: scoped(M(t), 96, 15) });
        case 'OF': {
          const inverse = left.t === 'pow' && strip(left.b).t === 'num' && strip(left.b).v === '-1' && ['var', 'sub'].includes(strip(left.a).t);
          if (!inverse && (!['var', 'sub', 'prime', 'acc'].includes(left.t) || (left.t === 'var' && /^\\(pi|infty)$/.test(left.name)))) throw BAD;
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
        case 'named': return n.tex;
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
          // a spoken "times" next to brackets is written as the textbook does: (p − 1)(q − 1), n(n + 1)
          if (n.times === 'TIMES' && op === '\\cdot' && (/\\right\)$/.test(stripMarks(L)) || /^\\left\(/.test(stripMarks(R)) || bigR) && rb.t !== 'neg') return `${L} ${R}`;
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
        case 'abs': {
          const [l, r] = { floor: ['\\lfloor', '\\rfloor'], ceil: ['\\lceil', '\\rceil'], norm: ['\\|', '\\|'] }[n.kind] || ['|', '|'];
          return P(n, `\\left${l}${T(strip(n.a))}\\right${r}`);
        }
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
        case 'deg': return `${T(n.a)}${P(n, '^{\\circ}' + (n.unit ? `\\text{${n.unit}}` : ''))}`;
        case 'unit': return `${T(n.a)}${P(n, (n.tight ? '' : '\\,') + n.unit)}`;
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
          const lim = n.lo ? `_{${T(strip(n.lo))}}` + (n.hi ? `^{${T(strip(n.hi))}}` : '') : '';
          const dv = n.dv ? ` \\, ${paired ? `\\htmlClass{p p${n.extra[n.extra.length - 1]}}{d${n.dv.tex}}` : `d${n.dv.tex}`}` : '';
          return `${P(n, `${n.sym || '\\int'}${lim}`)} ${T(n.a)}${dv}`;
        }
        case 'sum': {
          const lim = n.lo ? `_{${T(strip(n.lo))}}` + (n.hi ? `^{${T(strip(n.hi))}}` : '') : '';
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
  const OPU = { '+': '+', '-': '−', '\\pm': '±', '\\mp': '∓', '\\times': '×', '\\cdot': '·', '\\cup': '∪', '\\cap': '∩', '\\circ': '∘', '\\setminus': '∖',
    '\\bmod': 'mod', '\\land': '∧', '\\lor': '∨', '\\oplus': '⊕', '\\otimes': '⊗', ',': ',' };
  const RELU = { '=': '=', '<': '<', '>': '>', '\\le': '≤', '\\ge': '≥', '\\ne': '≠', '\\approx': '≈', '\\propto': '∝', ',': ',', '\\in': '∈', '\\implies': '⇒', '\\iff': '⇔',
    '\\subseteq': '⊆', '\\subset': '⊂', '\\supseteq': '⊇', '\\notin': '∉', '\\perp': '⊥', '\\parallel': '∥', '\\cong': '≅', '\\equiv': '≡', '\\sim': '∼',
    '\\ll': '≪', '\\gg': '≫', '\\mapsto': '↦', '\\therefore': '∴', '\\mid': '|', '\\rightarrow': '→', '\\rightleftharpoons': '⇌' };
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
        case 'var': return n.plainText || uni(n.tex);
        case 'named': return n.plain || n.tex;
        case 'hole': return '□';
        case 'group': return n.kind === 'paren' ? `(${PL(n.a)})` : PL(n.a);
        case 'rel': return `${PL(n.a)} ${RELU[n.op] || (/^\\xright/.test(n.op) ? (/harpoons/.test(n.op) ? '⇌' : '→') : uni(n.op))} ${PL(n.b)}`;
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
        case 'abs': { const [l, r] = { floor: ['⌊', '⌋'], ceil: ['⌈', '⌉'], norm: ['‖', '‖'] }[n.kind] || ['|', '|']; return `${l}${PL(strip(n.a))}${r}`; }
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
        case 'deg': return PL(n.a) + '°' + (n.unit || '');
        case 'unit': return PL(n.a) + (n.tight ? '' : ' ') + n.plain;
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
        case 'named': return '# ' + n.name;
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
        case 'abs': return `${{ floor: 'math.floor', ceil: 'math.ceil', norm: 'np.linalg.norm' }[n.kind] || 'abs'}(${C(strip(n.a))})`;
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
        case 'deg': return n.unit ? C(n.a) : `math.radians(${C(n.a)})`;
        case 'unit': return C(n.a);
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
        const extra = [n.op, n.name && nm(n.name), n.acc, n.unit, n.v && n.v.name ? nm(n.v.name) : n.v, n.order, n.partial, n.pow, n.base,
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
      case 'deg': return n.unit ? E(n.a) : E(n.a) * Math.PI / 180;
      case 'unit': return E(n.a);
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
    unsure: 'ask', askBelow: 0.7, temp: 0.5, wide: 0.3, widePost: 0.6, against: 0.8, pauseW: 1.2, timesWide: 1.2 };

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
    if (t.k === 'TIMES') return opt === 't' ? 0 : cfg.timesWide;
    return opt === 't' ? 0 : cfg.wide;
  }
  // "n times n minus one times n minus two": once one "times" takes the next two terms, the others in the chain do too,
  // n(n − 1)(n − 2): only the first pays for it, and one that doesn't follow suit pays a little
  function timesAlike(trail, cfg) {
    const tm = trail.filter((c) => c.t.k === 'TIMES'), m = tm.filter((c) => c.opt === 'm').length;
    return m ? -cfg.timesWide * (m - 1) + 0.3 * (tm.length - m) : 0;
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
  // a mean (μ, μ₀, x̄) and a spread (σ, s, σ/√n, √n)
  const isMean = (x) => { x = strip(x); if (x.t === 'sub') x = strip(x.a); return (x.t === 'var' && x.name === '\\mu') || (x.t === 'acc' && /bar/.test(x.acc || '')); };
  const isSpread = (x) => { x = strip(x); if (x.t === 'frac') return isSpread(x.num); if (x.t === 'sqrt') return true; if (x.t === 'sub') x = strip(x.a); return x.t === 'var' && ['\\sigma', 's'].includes(x.name); };
  function plausibility(tree) {
    const out = [];
    walk(tree, (n) => {
      const isOne = (x) => x && strip(x).t === 'num' && parseFloat(strip(x).v) === 1;
      if (n.t === 'pow' && isOne(n.a)) out.push(['− squares a bare 1', -1.5]);
      if (n.t === 'sqrt' && isOne(n.a)) out.push(['− takes the root of a bare 1', -1.5]);
      if (n.t === 'frac' && isOne(n.den) && !n.word) out.push(['− divides by 1', -1.5]);
      // "f sub n equals f sub n minus one plus …": the left side said again on the right, give or take a number, is a
      // subscript that stopped early (f_n = f_{n−1} + f_{n−2}, x_{n+1} = x_n − …)
      if (n.t === 'rel' && n.op === '=') {
        const terms = (x, out = []) => { x = strip(x); if (x.t === 'bin' && !x.times && (x.op === '+' || x.op === '-')) { terms(x.a, out); terms(x.b, out); } else out.push(x); return out; };
        const L = terms(n.a), R = terms(n.b), atom = (x) => ['var', 'sub'].includes(x.t), num = (x) => x.t === 'num';
        if ((L.some(num) || R.some(num)) && L.some((x) => atom(x) && R.some((y) => atom(y) && canon(y) === canon(x)))) out.push(['− says the same term on both sides, give or take a number', -1.2]);
      }
      // "delta sub i j", "a sub i j": two index letters are one subscript, δ_ij, not δ_i times j
      const IDX = ['i', 'j', 'k', 'l', 'm', 'n'];
      if (n.t === 'mul') { const a = strip(n.a), b = strip(n.b); if (a.t === 'sub' && strip(a.b).t === 'var' && IDX.includes(strip(a.b).name) && b.t === 'var' && IDX.includes(b.name)) out.push(['− leaves an index letter out of the subscript', -1.0]); }
      if (n.t === 'pow' && isOne(n.b)) out.push(['− raises to the power 1', -1.5]);
      // "y sub n plus one equals …" is y_{n+1}: an equation rarely starts with a subscripted letter plus a number
      if (n.t === 'rel' && n.op === '=') { const l = strip(n.a); if (l.t === 'bin' && !l.times && (l.op === '+' || l.op === '-') && strip(l.a).t === 'sub' && strip(l.b).t === 'num') out.push(['− starts with a subscripted letter plus a number', -0.8]); }
      // money: "one plus r to the n" compounds, (1 + r)^n; 1 + r^n raises only the rate
      if (n.t === 'bin' && n.op === '+' && isOne(n.a)) { const b = strip(n.b); if (b.t === 'pow' && !b.sq && strip(b.a).t === 'var' && ['r', 'i'].includes(strip(b.a).name) && ['var', 'mul'].includes(strip(b.b).t)) out.push(['− raises only the rate, not 1 + r', -1.0]); }
      // "one over n minus one times the sum": 1/n − 1·Σ multiplies by a bare 1, which nobody writes
      if ((n.t === 'mul' || (n.t === 'bin' && n.times)) && (isOne(n.a) || isOne(n.b))) out.push(['− multiplies by a bare 1', -1.5]);
      if (n.t === 'frac' && canon(n.num) === canon(n.den)) out.push(['− divides a thing by itself', -1.5]);
      if (n.t === 'pow' && chainOf(n.a) === 'mul') out.push([n.sq ? '− squares a whole product' : '− raises a whole product', -0.6]);
      if (n.t === 'pow' && WRAP.has(strip(n.a).t)) out.push(['− raises a whole derivative, sum or limit', -0.6]);
      if (n.t === 'apply') { let inner = false; walk(n.a, (y) => { if (y !== n.a && y.t === 'apply' && canon(y.f, true) === canon(n.f, true)) inner = true; if (y === n.a && y.t === 'apply' && canon(y.f, true) === canon(n.f, true)) inner = true; }); if (inner) out.push(['− puts P of something inside another P', -1.5]); }
      if (n.t === 'bin' && (n.op === '\\cup' || n.op === '\\cap') && [n.a, n.b].some((x) => ['apply', 'num', 'frac'].includes(strip(x).t))) out.push(['− takes a union or intersection of a number', -1.5]);
      // stats: "x minus mu over sigma" is the z-score, (x − μ)/σ. Dividing only the mean by the spread (x − μ/σ) is
      // rarely meant (Dec 6, from typing "x minus mu by sigma all squared" into the live page)
      if (n.t === 'bin' && n.op === '-') { let f = strip(n.b); while (f.t === 'frac' && strip(f.num).t === 'frac') f = strip(f.num); if (f.t === 'frac' && isMean(f.num) && isSpread(f.den)) out.push(['− divides only the mean by the spread', -1.0]); }
      // and "… over sigma over root n" divides by the standard error, σ/√n, not by σ and then by √n
      if (n.t === 'frac' && strip(n.num).t === 'frac' && isSpread(strip(n.num).den) && !isMean(strip(n.num).num) && strip(n.den).t === 'sqrt') out.push(['− divides by the spread, then by a root, not by σ/√n', -0.8]);
      if (n.t === 'sub') { let deep = false; walk(n.b, (y) => { if (['frac', 'pow', 'sqrt', 'func', 'apply', 'int', 'sum', 'lim', 'sub'].includes(y.t)) deep = true; }); if (deep) out.push(['− puts a fraction, a power or another subscript in a subscript', -1.0]); }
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
      const cost = r.trail.reduce((s, c) => s + modeCost(c, cfg), 0) + timesAlike(r.trail, cfg);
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
  // Correction markers. "fix": the words after it replace part of what came before ("x plus, no, minus y"). "retract":
  // what came before is taken back ("scratch that", "never mind"), so with nothing better to go on the whole side goes.
  // "order": the same words again in a new order ("v over m … backwards … m over v").
  const MARKS = (kind, list) => list.map((p) => ({ w: p.split(' '), kind }));
  const CORRECT = [
    ...MARKS('fix', ['no wait', 'or rather', 'or no', 'i meant', 'i mean', 'no', 'sorry', 'wait', 'actually', 'oops', 'whoops', 'rather',
      'i should say', 'should be', 'that should be', 'it should be', 'make it', 'make that', 'change that to', 'change it to', 'excuse me',
      'pardon me', 'pardon', 'hold on', 'hang on', 'one sec', 'one second', 'nah']),
    ...MARKS('retract', ['scratch that', 'strike that', 'scrap that', 'cancel that', 'delete that', 'erase that', 'forget that', 'undo that',
      'forget it', 'let me start over', 'start over', 'let me try that again', 'let me try again', 'try that again', 'never mind', 'nevermind',
      'my bad', 'my mistake', 'wrong one', 'wrong letter', 'wrong', 'correction', 'nope', 'rewind', 'go back', "no that's not it",
      "that's not it", "that's wrong", "that's not right", 'let me rephrase', 'take that back']),
    ...MARKS('flip', ['flip that', 'flip it', 'flip those']),   // reordered words after it, or else the reciprocal ("flip that to get f")
    ...MARKS('order', ["i've got that upside down", 'got that upside down', 'upside down', 'backwards', 'the other way round',
      'the other way around', 'other way round', 'other way around', 'switch those', 'swap those', 'switch them', 'swap them', 'reversed']),
  ].sort((x, y) => y.w.length - x.w.length);
  // markers that are also ordinary words need a pause in front: "… rather …", "… one sec …", "… wrong …"
  const MARK_PAUSE = new Set(['rather', 'wrong', 'correction', 'make that', 'one sec', 'one second', 'pardon', 'backwards', 'reversed',
    'should be', 'upside down', 'go back']);
  // the kinds of word a correction swaps one for another, and the words around a correction
  const CW = {
    rel: new Set(['yields', 'gives', 'produces', 'forms', 'equals', 'is', 'are']),
    op: new Set(['plus', 'minus', 'times', 'over', 'divided']),
    post: new Set(['squared', 'cubed', 'prime', 'inverse', 'transpose', 'factorial', 'bar', 'hat', 'dot', 'star']),
    fn: new Set(['sine', 'cosine', 'tangent', 'secant', 'cosecant', 'cotangent', 'log', 'ln', 'exp', 'sinh', 'cosh', 'tanh', 'arcsine', 'arccosine',
      'arctangent', 'root', 'curl', 'divergence', 'gradient', 'determinant', 'trace', 'floor', 'ceiling']),
    notName: new Set(["it's", "that's", "there's", "what's", "let's", "he's", "she's", "here's", "who's", "i've", "we've", "you've"]),
    aside: new Set(["that's", 'thats', "it's"]),
    hesitate: new Set(['uh', 'um', 'er', 'erm', 'uhh', 'umm', 'uhm']),
    skip: new Set(['the', 'of']),
    lead: new Set(['write', 'type', 'show', 'give', 'me', 'put', 'enter', 'and', 'then', 'now']),
    pron: new Set(['his', 'her', 'their']),
  };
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
    // the bottom said first: "a fraction with sigma on the bottom and x minus mu on top"
    let b0 = -1, bl0 = 0;
    for (let i = s + 1; i < t && b0 < 0; i++) { const m = at(BOTTOM, i); if (m) { b0 = i; bl0 = m.length; } }
    if (b0 > s) {
      let s1 = s; if (['a', 'the'].includes(a[s1].n) && a[s1 + 1] && a[s1 + 1].n === 'fraction') s1 += 2;
      while (s1 < b0 && ['with', 'where', 'whose', 'that', 'has', 'having'].includes(a[s1].n)) s1++;
      let tS = b0 + bl0; while (a[tS] && ['and', 'then', 'with'].includes(a[tS].n)) tS++;
      if (s1 >= b0 || tS >= t) return;
      const said = (i, j) => a.slice(i, j).map((x) => x.raw).join(' ');
      rewrite(a[s], 'the fraction ' + said(tS, t) + ' over ' + said(s1, b0) + ' end fraction');
      drop(a.slice(s + 1, t + tl), 'grouping');
      return;
    }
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

  // "the quantity x all divided by four end quantity": a quantity around one letter can't be what "all" means, so the
  // "all" reaches past it, to everything said before (Dec 6: the four belongs outside the summation, or at least outside
  // the probability)
  function loneQuantity({ live, drop }) {
    const a = live();
    for (let i = 0; i + 4 < a.length; i++) {
      if (!(a[i].n === 'the' && a[i + 1].n === 'quantity')) continue;
      const x = i + 2, k = x + 1;
      const allOver = a[k] && a[k].n === 'all' && a[k + 1] && (a[k + 1].n === 'over' || (a[k + 1].n === 'divided' && a[k + 2] && a[k + 2].n === 'by'));
      if (!allOver) continue;
      let e = k; while (e < a.length && !(a[e].n === 'end' && a[e + 1] && a[e + 1].n === 'quantity')) e++;
      if (e >= a.length) continue;
      drop([a[i], a[i + 1]], 'grouping'); drop([a[e], a[e + 1]], 'grouping');
      return;
    }
  }
  function afterTheFact(ctx, items) {
    loneQuantity(ctx);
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
  const STRUCT = new Set(['set', 'interval', 'matrix', 'vector', 'piecewise', 'peacewise', 'piece', 'peace', 'cases']);
  function aroundIt({ live, drop, rewrite }, items) {
    // a name before it
    let a = live();
    if (a.some((x) => STRUCT.has(x.n))) return;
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
      // "… yields b with heat": what's over a reaction arrow, not a comment
      const over = CONDS.some(([ph]) => ph.length === end - j && ph.every((x, z) => a[j + z].n === x)) && a.some((x) => ['yields', 'produces', 'equilibrium', 'reacts', 'react', 'forms', 'gives'].includes(x.n));
      if (english && head >= 2 && !over) { drop(a.slice(j, end), 'comment'); a = live(); break; }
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
  // context rules: logic words among logic ("p and q implies r"), "congruent … mod n", two-argument functions
  const LOGIC_HINT = new Set(['implies', 'iff', 'therefore', 'tautology', 'contradiction', 'true', 'false', 'forall', 'exists']);
  const TWO_ARGS = new Set(['max', 'maximum', 'min', 'minimum', 'gcd', 'lcm', 'divisor', 'multiple', 'covariance', 'cov']);
  function context({ live, rewrite }) {
    const a = live();
    const ns = a.map((x) => x.n);
    const letters = ns.filter((w) => /^[a-z]$/.test(same(w)));
    const logic = ns.some((w) => LOGIC_HINT.has(w)) || (ns.includes('if') && ns.includes('only')) || (letters.length >= 2 && letters.every((w) => 'pqrs'.includes(w)) && ns.some((w) => ['and', 'or', 'not'].includes(w)));
    if (logic) a.forEach((x, i) => {
      const prev = a[i - 1], next = a[i + 1];
      if (x.n === 'and' && prev && next && !(prev.n === 'if' || next.n === 'only')) rewrite(x, 'land');
      else if (x.n === 'or' && prev && next) rewrite(x, 'lor');
      else if (x.n === 'not' && next && /^[a-z]$/.test(same(next.n))) rewrite(x, 'lnot');
    });
    if (ns.some((w) => w === 'mod' || w === 'modulo')) a.forEach((x, i) => {
      if (x.n === 'congruent') rewrite(x, 'equivalent');
      if ((x.n === 'mod' || x.n === 'modulo') && ns.slice(0, i).some((w) => w === 'congruent' || w === 'equivalent')) rewrite(x, 'pmod');
    });
    a.forEach((x, i) => {
      if (!TWO_ARGS.has(x.n)) return;
      for (let j = i + 1; j < Math.min(a.length, i + 8); j++) { if (relLen(a, j)) break; if (a[j].n === 'and') { rewrite(a[j], 'comma'); break; } }
    });
    // "max of a comma b", "n of mu comma sigma squared": everything after "of", up to the next relation, is the arguments
    a.forEach((x, i) => {
      if (!(x.n === 'comma' || x.raw === 'comma')) return;
      let o = i - 1; while (o > 0 && o > i - 7 && a[o].n !== 'of') o--;
      if (a[o] && a[o].n === 'of' && o + 1 < i && !/^the quantity/.test(String(a[o + 1].raw))) {
        let e = i + 1; while (e < a.length && !relLen(a, e)) e++;
        if (e > i + 1) { rewrite(a[o + 1], 'the quantity ' + a[o + 1].raw); rewrite(a[e - 1], a[e - 1].raw + ' end quantity'); }
      }
    });
    if (a[0] && a[0].n === 'therefore' && a.length > 1) rewrite(a[0], 'ptherefore');

  }

  // "the quantity p minus one times the quantity q minus one": a second quantity after "times" closes the first, (p − 1)(q − 1)
  function quantities({ live, rewrite }) {
    const a = live();
    for (let i = 1; i < a.length; i++) {
      if (!(a[i].n === 'quantity' && a[i - 1].n === 'the')) continue;
      for (let j = i + 1; j < a.length; j++) {
        if (a[j].n === 'quantity' && a[j - 1].n === 'end') break;
        if (a[j].n === 'quantity' && a[j - 1].n === 'the') {
          if (j - 3 > i && ['times', 'into'].includes(a[j - 2].n)) rewrite(a[j - 3], String(a[j - 3].raw).replace(/[,…]+$/, '') + ' end quantity');
          break;
        }
      }
    }
  }
  function everyday({ live, rewrite }) {
    context({ live, rewrite });
    const a = live();
    // the last word: "… sine theta to"
    if (a.length > 2 && a[a.length - 1].n === 'to' && TWO(a[a.length - 2], null)) rewrite(a[a.length - 1], 'two');
    a.forEach((it, i) => {
      const p = a[i - 1], q = a[i + 1];
      if (!p || !q) return;
      if (it.n === 'by' && MATHY(p.n) && MATHY(q.n) && !['d', 'partial', 'divided', 'multiplied', 'divide', 'multiply'].includes(p.n) && same(q.n) !== 'd') rewrite(it, 'over');
      else if (it.n === 'by' && p.n === 'all' && a[i - 2] && MATHY(a[i - 2].n) && MATHY(q.n)) rewrite(it, 'over');   // "x minus mu, all by sigma" is "all over"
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

  // ── Logic and sets: "for every x" (∀x), "there exists an x" (∃x), "such that", and a letter's set said many ways:
  // "x in the reals", "x is an element of the integers", "x containing all real numbers", "x is a natural number",
  // "for all real numbers x". They become words the lexer has (forall, exists, element of, reals …).
  const SET_NAMES = [[['real', 'numbers'], 'reals'], [['real', 'number'], 'reals'], [['reals'], 'reals'], [['real'], 'reals'],
    [['integers'], 'integers'], [['integer'], 'integers'], [['whole', 'numbers'], 'integers'],
    [['natural', 'numbers'], 'naturals'], [['natural', 'number'], 'naturals'], [['naturals'], 'naturals'],
    [['rational', 'numbers'], 'rationals'], [['rational', 'number'], 'rationals'], [['rationals'], 'rationals'],
    [['complex', 'numbers'], 'complexes'], [['complex', 'number'], 'complexes']];
  const MEMBER = [['is', 'an', 'element', 'of'], ['is', 'a', 'member', 'of'], ['an', 'element', 'of'], ['element', 'of'], ['is', 'contained', 'in'],
    ['contained', 'in'], ['belongs', 'to'], ['is', 'in'], ['in'], ['containing'], ['is', 'an'], ['is', 'a'], ['is'], ['over'], ['from'], ['ranging', 'over']];
  const LEADING = new Set(['all', 'the', 'any', 'a', 'an', 'some', 'every']);
  const isLetter = (x) => x && (/^[a-z]$/.test(same(x.n)) || same(x.n) in GREEK);
  // a set name at a[i], after "all", "the", "a": [where its words end, its lexer word], or null
  function setAt(a, i) {
    let j = i; while (a[j] && LEADING.has(a[j].n)) j++;
    const m = SET_NAMES.find(([w]) => w.every((x, z) => a[j + z] && a[j + z].n === x));
    return m ? { e: j + m[0].length, word: m[1] } : null;
  }
  function logic({ live, rewrite }) {
    const a = live();
    // "angle a b c", "triangle a b c": only before the letters that name it
    a.forEach((x, i) => {
      if (!['angle', 'triangle'].includes(x.n)) return;
      if (a[i + 1] && a[i + 2] && /^[a-z]$/.test(same(a[i + 1].n)) && /^[a-z]$/.test(same(a[i + 2].n))) { rewrite(x, 'p' + x.n); if (a[i - 1] && a[i - 1].n === 'the') rewrite(a[i - 1], ''); }
    });
    const blank = (i, j) => { for (let k = i; k < j; k++) rewrite(a[k], ''); };
    for (let i = 0; i < a.length; i++) {
      // a quantifier: "for every x", "for all real numbers x", "there exists an x", "there is some x"
      let q = null, L = 0;
      if (a[i].n === 'for' && a[i + 1] && ['every', 'all', 'any', 'each'].includes(a[i + 1].n)) { q = 'forall'; L = 2; }
      else if (a[i].n === 'there' && a[i + 1] && ['exists', 'exist'].includes(a[i + 1].n)) { q = 'exists'; L = 2; }
      else if (a[i].n === "there's" || (a[i].n === 'there' && a[i + 1] && ['is', 'are'].includes(a[i + 1].n))) { q = 'exists'; L = a[i].n === "there's" ? 1 : 2; }
      if (q) {
        let j = i + L; while (a[j] && ['a', 'an', 'some'].includes(a[j].n) && isLetter(a[j + 1])) j++;
        const pre = setAt(a, j);   // "for all real numbers x"
        const v = pre && isLetter(a[pre.e]) ? pre.e : j;
        if (isLetter(a[v])) {
          rewrite(a[i], q); blank(i + 1, v);
          let e = v + 1;
          if (pre && v === pre.e) rewrite(a[v], a[v].raw + ' element of ' + pre.word);
          // the separator after the quantified part: said ("such that", "with", a comma), or put in. A condition on the
          // letter comes first: "for every epsilon greater than zero, there exists …"
          const said = a[e] && ((a[e].n === 'such' && a[e + 1] && a[e + 1].n === 'that') || a[e].n === 'with');
          const cond = a[e] ? relLen(a, e) : 0;
          if (a[e] && a[e].n === 'with') rewrite(a[e], 'such that');
          else if (cond) {
            let k = e + cond; while (a[k] && !['for', 'there', "there's", 'such', 'with'].includes(a[k].n) && (kindOf(a[k].n) !== 'word' || same(a[k].n) in GREEK)) k++;
            if (a[k] && k > e + cond && !(a[k].n === 'such' || a[k].n === 'with')) rewrite(a[k - 1], String(a[k - 1].raw).replace(/,$/, '') + ' such that');
            if (a[k] && a[k].n === 'with') rewrite(a[k], 'such that');
          } else if (!said && a[e] && !MEMBER.some((w) => w.every((x, z) => a[e + z] && a[e + z].n === x) && setAt(a, e + w.length))) rewrite(a[v], a[v].raw + ' such that');
          i = v - 1;   // the letter itself may have a set next ("for all x in the reals")
        }
        continue;
      }
      // a letter's set: "x in the reals", "x containing all real numbers", "x is a natural number"
      if (!isLetter(a[i])) continue;
      const w = MEMBER.find((m) => m.every((x, z) => a[i + 1 + z] && a[i + 1 + z].n === x));
      if (!w) continue;
      const st = setAt(a, i + 1 + w.length);
      if (!st) continue;
      rewrite(a[i + 1], 'element of'); blank(i + 2, i + 1 + w.length);
      const j0 = i + 1 + w.length; rewrite(a[j0], st.word); blank(j0 + 1, st.e);
      // inside a quantifier ("for all x in the reals, …"), the separator comes after the set
      const back = a.slice(Math.max(0, i - 3), i).some((x) => ['forall', 'exists'].includes(String(x.raw).split(' ')[0]));
      const said = a[st.e] && ((a[st.e].n === 'such' && a[st.e + 1] && a[st.e + 1].n === 'that') || a[st.e].n === 'with');
      if (back && a[st.e] && !said) rewrite(a[st.e - 1], a[st.e - 1].raw + ' such that');
      if (back && a[st.e] && a[st.e].n === 'with') rewrite(a[st.e], 'such that');
      i = st.e - 1;
    }
  }

  const GREEK_SPLIT = { 'up silon': 'upsilon', 'ip silon': 'upsilon', 'o mega': 'omega', 'oh mega': 'omega', 'lamb da': 'lambda', 'lam da': 'lambda',
    'ep silon': 'epsilon', 'epsi lon': 'epsilon', 'omi cron': 'omicron', 'the ta': 'theta', 'zee ta': 'zeta', 'i ota': 'iota', 'eye ota': 'iota',
    'var phi': 'varphi', 'curly phi': 'varphi', 'var theta': 'vartheta', 'curly theta': 'vartheta', 'script theta': 'vartheta',
    'var epsilon': 'varepsilon', 'curly epsilon': 'varepsilon', 'var sigma': 'varsigma', 'final sigma': 'varsigma', 'var rho': 'varrho',
    'curly rho': 'varrho', 'var pi': 'varpi', 'script l': 'ell', 'script ell': 'ell', 'curly l': 'ell' };
  function cleanSpeech(input) {
    const typed = typeof input === 'string';
    const items = typed ? (input.match(/\S+/g) || []).map((raw, k) => ({ raw, k })) : (input.words || []).map((x, k) => ({ raw: x.w, x, k }));
    // symbols a recognizer types ("+", "=", "²") stay; only words are matched against fillers and repeats
    items.forEach((it) => { it.n = String(it.raw).toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9.']/g, '') || String(it.raw); it.keep = !!String(it.raw).trim(); });
    const dropped = [];
    const live = () => items.filter((it) => it.keep);
    const seqAt = (a, i, seq) => seq.every((w, k) => a[i + k] && a[i + k].n === w);
    const drop = (its, why) => { if (!its.length) return; its.forEach((it) => { it.keep = false; }); dropped.push({ why, words: its.map((it) => it.raw).join(' ') }); };
    // Corrections. A marker splits what was said into a slip (before it) and a fix (after it); the fix replaces the end
    // of the slip. How much of it, in this order:
    //   order    the fix says the slip's last words again, reordered ("v over m … backwards … m over v")
    //   restart  the fix starts by saying two or more of the slip's words again ("q equals m c t … q equals m c delta t")
    //   swap     the fix says a stretch of the slip again with one word changed ("two a c … four a c", "c cubed … c squared")
    //   inside   the fix says a stretch of the slip again after a word or two of its own ("m v squared over two … one half m v
    //            squared", "o two … two o two")
    //   anchor   the fix starts with a word said in the last few ("a y … a x plus b y")
    //   one      the fix's first word is the same kind as the slip's last ("cubed … squared", "gives … yields", "euler's … fermat's")
    //   whole    a retraction takes back the side it's on ("scratch that"); a short start with no relation in it gives way to a
    //            fresh one ("there exists … no … for all x …", "write newton's second … no … his law of universal gravitation")
    // Only the words since the last relation count as the slip, unless the fix has a relation of its own.
    const PAUSEW = /^(?:[,…]+|\.{3})$/;
    const gapAt = new Set(), unseen = new Set();
    {
      const L = live();
      L.forEach((it, i) => { if (i && pauseBefore(L, i, items)) gapAt.add(it.k); if (PAUSEW.test(String(it.raw)) && L[i + 1]) gapAt.add(L[i + 1].k); });
      // fillers ("so", "like", "um") go later anyway, so corrections look past them, and a pause before one counts for the
      // word after it; only a hesitation next to a pause ("… er …") stays, as a marker
      L.forEach((it, i) => {
        if (PAUSEW.test(String(it.raw))) { unseen.add(it.k); return; }
        if (!SOLO_FILLER.has(it.n) || (CW.hesitate.has(it.n) && i && L[i + 1] && (gapAt.has(it.k) || gapAt.has(L[i + 1].k)))) return;
        unseen.add(it.k); if (gapAt.has(it.k) && L[i + 1]) gapAt.add(L[i + 1].k);
      });
    }
    const spoken = () => live().filter((it) => !unseen.has(it.k));
    const gap = (it) => !!it && gapAt.has(it.k);
    const eqw = (x, y) => !!x && !!y && (x.n === y.n || (same(x.n) === same(y.n) && kindOf(x.n) === 'letter' && kindOf(y.n) === 'letter'));
    const fine = (a, k) => {
      const it = a[k]; if (!it) return null;
      if (relLen(a, k) || CW.rel.has(it.n)) return 'rel';
      const w = same(it.n), k0 = kindOf(it.n);
      if (k0 === 'num' || k0 === 'letter') return k0;
      if (w in ORDS || w === 'first') return 'ord';
      for (const kind of ['op', 'post', 'fn']) if (CW[kind].has(w)) return kind;
      if (/^[a-z]{3,}('s|s'|')$/.test(it.n) && !CW.notName.has(it.n)) return 'name';
      return 'word';
    };
    const compat = (p, q) => p === q || (['num', 'letter'].includes(p) && ['num', 'letter'].includes(q));
    const relIn = (a, i, j) => { for (let k = i; k < j; k++) if (fine(a, k) === 'rel') return true; return false; };
    const markAt = (a, i, chained) => {
      if (!a[i] || relLen(a, i)) return null;   // "no more than" is a relation
      const m = CORRECT.find((c) => seqAt(a, i, c.w) && (chained || !MARK_PAUSE.has(c.w.join(' ')) || gap(a[i])));
      // "make that negative" is something done to it, said after the fact
      if (m && m.w[0] === 'make' && a[i + 2] && ['negative', 'positive', 'into', 'an'].includes(a[i + 2].n)) return null;
      if (m) return { len: m.w.length, kind: m.kind };
      if (chained) return null;
      // "mu naught i … not i … j"
      if (a[i].n === 'not' && gap(a[i])) for (let L = 1; L <= 3 && L <= i; L++) if (a[i + 1 + L] && gap(a[i + 1 + L]) && a.slice(i + 1, i + 1 + L).every((x, t) => eqw(x, a[i - L + t]))) return { len: 1 + L, kind: 'fix' };
      // an aside between pauses: "j omega l … that's the inductor … one over j omega c"
      if (CW.aside.has(a[i].n) && i > 0 && gap(a[i])) for (let L = 1; L <= 4 && a[i + L]; L++) { if (gap(a[i + L])) return { len: L, kind: 'fix' }; if (kindOf(a[i + L].n) !== 'word' || fine(a, i + L) !== 'word') break; }
      // a hesitation next to a pause, then a restart: "two to the ninth … er … to the tenth", "k o h … er n a o h"
      if (CW.hesitate.has(a[i].n) && i > 0 && a[i + 1] && (gap(a[i]) || gap(a[i + 1]))) return { len: 1, kind: 'weak' };
      return null;
    };
    const slipStart = (a, e, f, kind) => {
      let fe = f; while (fe < a.length && !(fe > f && markAt(a, fe, true))) fe++;
      let lo = 0;
      if (!relIn(a, f, fe)) for (let k = 0; k < e; k++) if (fine(a, k) === 'rel') lo = Math.max(lo, k + Math.max(1, relLen(a, k)));
      if (lo >= e) return e;
      let c0 = lo; while (c0 < e && CW.lead.has(a[c0].n)) c0++;
      const kf = fine(a, f), kl = fine(a, e - 1);
      // a fix that goes on from something in the slip ("… all over three", "… plus b", "… squared") rather than starting afresh
      const goesOn = ['op', 'post', 'rel'].includes(kf) || ['all', 'to', 'sub', 'divided'].includes(a[f].n);
      // "the inverse instead": the fix's "the" doesn't count
      const f1 = a[f].n === 'the' && ['post', 'op', 'fn'].includes(fine(a, f + 1)) ? f + 1 : f, kf1 = fine(a, f1);
      const s = ((kind) => {
        // a sign, an operation or a relation left hanging, then another: "minus … no … plus", "gives … i should say yields"
        if (kf === 'op' && kl === 'op' && a[e - 1].n !== a[f].n) return e - 1;
        if (kf === 'rel') for (let k = lo; k < e; k++) if (fine(a, k) === 'rel' && k + Math.max(1, relLen(a, k)) === e && a[k].n !== a[f].n) return k;
        // a marker said with no pause around it ("p i mean v") is only trusted when the fix says a good part of the slip again
        const sure = kind !== 'fix' || gap(a[e]) || gap(a[f]);
        const run = (j, q, lenient) => {
          let x = j, y = q, L = 0;
          while (x < e && y < fe) {
            if (eqw(a[x], a[y])) { L++; x++; y++; } else if (lenient && CW.skip.has(a[x].n)) x++; else if (lenient && CW.skip.has(a[y].n)) y++; else break;
          }
          return { L, x };
        };
        if (kind === 'order' || kind === 'flip') for (let L = Math.min(fe - f, e - lo); L >= 2; L--) {
          const A = a.slice(e - L, e).map((x) => same(x.n)), B = a.slice(f, f + L).map((x) => same(x.n));
          if (A.slice().sort().join(' ') === B.slice().sort().join(' ') && A.join(' ') !== B.join(' ')) return e - L;
        }
        if (kind === 'flip') return e;   // "flip that" with nothing reordered is the reciprocal, read later
        // swap
        let sw = null;
        for (let s = lo; s <= e - 2 && !sw; s++) {
          const n = e - s; if (f + n > fe) continue;
          let d = -1, bad = false;
          for (let t = 0; t < n && !bad; t++) if (!eqw(a[s + t], a[f + t])) { if (d >= 0) bad = true; else d = t; }
          if (bad || d < 0) continue;
          const k1 = fine(a, s + d), k2 = fine(a, f + d);
          if (compat(k1, k2) && !(k1 === 'word' && n < 3)) sw = { s, L: n - 1 };
        }
        // restart
        if (kind !== 'weak') {
          let best = null;
          for (let j = lo; j < e; j++) { const r = run(j, f, false); if (r.L >= 2 && (!best || r.L >= best.L)) best = { j, L: r.L }; }
          if (best) return best.j;
        }
        const one = kf1 !== 'word' && kl === kf1 && a[e - 1].n !== a[f1].n;
        // a number said in words goes whole: "twenty four … no, five" is 5
        const whole1 = () => {
          let t = e - 1;
          if (kl === 'num') while (t > lo && (/^(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)$/.test(a[t - 1].n) ||
            (/^(?:hundred|thousand|million)$/.test(a[t].n) && fine(a, t - 1) === 'num'))) t--;
          return t;
        };
        // inside
        let b3 = null;
        for (let p = 1; p <= 2 && f + p < fe; p++) {
          if (relIn(a, f, f + p)) break;
          for (let j = lo; j < e; j++) {
            if (!eqw(a[j], a[f + p])) continue;
            const r = run(j, f + p, true);
            // a single word said again counts only at the slip's end, after a number or a letter of the fix's own ("x … two x")
            if (!(r.L >= 2 || (r.L >= 1 && r.x === e && sure && ['num', 'letter', 'fn', 'post'].includes(fine(a, f)))) || relIn(a, r.x, e)) continue;
            // a regroup ("no, all over t sub h") replaces only an ending it says again ("over two … no, all over two")
            if (a[f].n === 'all' && r.x !== e) continue;
            // what it says again, and whether it reaches the slip's end; slip words after it would go unexplained
            const sc = r.L + (r.x === e ? 1 : 0) - (e - r.x);
            if (sc >= 1 && (!b3 || sc > b3.sc || (sc === b3.sc && p === b3.p))) b3 = { j, L: r.L, p, sc, end: r.x === e };
          }
        }
        const inside = ({ j, p }) => {
          if (j - p >= lo && Array.from({ length: p }, (_, t) => compat(fine(a, j - p + t), fine(a, f + t))).every(Boolean)) return j - p;
          // a species or a product said again with a new front: "k o h … er … n a o h"
          let t = j; while (t > lo && ['letter', 'num'].includes(fine(a, t - 1))) t--;
          return ['letter', 'num'].includes(fine(a, j)) && t < j && j - t <= p ? t : j;
        };
        // after a hesitation ("… er …") only a restart that changes the last word ("to the ninth … er … to the tenth"), or
        // the end of the slip said again with a new front
        if (kind === 'weak') {
          if (sw && sw.L >= 2 && sw.s + sw.L === e - 1) return sw.s;
          if (!(b3 && b3.L >= 2 && b3.end && b3.p === 2 && ['letter', 'num'].includes(fine(a, b3.j)))) return e;
          let t = b3.j; while (t > lo && ['letter', 'num'].includes(fine(a, t - 1))) t--;
          return t < b3.j && b3.j - t <= 2 ? t : e;
        }
        // the one that says more of the slip again wins: "h two o … two h two o" is the whole of it inside, not "two o" swapped
        if (sw && (!b3 || sw.L + 1 >= b3.sc)) return sw.s;
        // "d x … no … y d x": one letter for another, then the formula goes on, beats "d x" said again after a "y"
        if (b3 && b3.p === 1 && one) return whole1();
        if (b3) return inside(b3);
        // anchor
        for (let j = e - 1; j >= Math.max(lo, e - 4); j--) if (eqw(a[j], a[f])) return j;
        // one
        if (one) return whole1();
        if (!sure) return e;
        // whole
        if (c0 >= e) return e;
        if (kind === 'retract' && !goesOn) return c0;
        const fresh = kf === 'name' || CW.pron.has(a[f].n) || (a[f].n === 'for' && a[f + 1] && ['all', 'every', 'each', 'any'].includes(a[f + 1].n)) ||
          (a[f].n === 'there' && a[f + 1] && ['exists', 'exist', 'is', 'are'].includes(a[f + 1].n));
        if (fresh && e - c0 <= 5 && !relIn(a, c0, e)) return c0;
        return e;
      })(kind);
      // a retraction leaves no stray factor in front: "a equals two pi r … nope … pi r squared" is pi r squared
      if (kind === 'retract' && s > c0 && s < e && ['num', 'letter'].includes(fine(a, s - 1)) && !goesOn) return c0;
      return s;
    };
    // "three x plus eight y equals twenty four … wait, sorry … five y": a term said again with a new number changes that
    // term where it was said, when the side after the relation has none like it
    const termSwap = (a, e, f) => {
      const n = a.length - f, tail = a.slice(f + 1);
      if (n < 2 || n > 3 || fine(a, f) !== 'num' || !tail.every((x, t) => fine(a, f + 1 + t) === 'letter')) return null;
      let r = -1; for (let k = 0; k < e; k++) if (fine(a, k) === 'rel') r = k + Math.max(1, relLen(a, k));
      if (r < 0 || a.slice(r, e).some((x) => tail.some((y) => eqw(x, y)))) return null;
      for (let s = r - 2; s >= 0; s--) {
        if (fine(a, s) !== 'num' || a[s].n === a[f].n || (s && fine(a, s - 1) === 'num') || !tail.every((y, t) => eqw(a[s + 1 + t], y))) continue;
        if (a[s + n] && fine(a, s + n) === 'letter') continue;
        return s;
      }
      return null;
    };
    const correct = (a, e, f, marker, kind) => {
      const ts = kind === 'fix' ? termSwap(a, e, f) : null;
      if (ts != null) {
        dropped.push({ why: 'correction', words: a[ts].raw });
        a[ts].raw = String(a[f].raw).replace(/[,…]+$/, '') + (String(a[ts].raw).match(/[,…]+$/) || [''])[0]; a[ts].n = a[f].n;
        drop(marker.concat(a.slice(f)), 'correction');
        return true;
      }
      const s = slipStart(a, e, f, kind);
      if (s >= e) { if (kind === 'flip') return false; drop(marker, 'filler'); return true; }
      const slip = a.slice(s, e);
      drop(slip.concat(marker, a[f] && a[f].n === 'the' && fine(a, f + 1) === 'post' ? [a[f]] : []), 'correction');
      // "newton's second … no … his law of universal gravitation"
      const nm = slip.find((x, k) => fine(slip, k) === 'name');
      if (nm && a[f] && CW.pron.has(a[f].n)) { a[f].raw = nm.raw; a[f].n = nm.n; }
      return true;
    };
    // "wait, sorry, five y instead of eight y": the fix names the words it replaces, wherever they were said, so only
    // those change. The fix runs back to a marker or a pause within four words, else it's as long as what it replaces.
    // "not" works the same after a marker: "wait, sorry, five y not eight y".
    for (let a = spoken(), i = 1; i + 1 < a.length; i++) {
      const io = a[i].n === 'instead' && a[i + 1].n === 'of' ? 2 : a[i].n === 'not' && !relLen(a, i) ? 1 : 0;
      if (!io || !a[i + io]) continue;
      let ye = i + io + 1; while (ye < a.length && ye < i + io + 4 && !gap(a[ye]) && !markAt(a, ye, true)) ye++;
      const endAt = {};
      for (let q = Math.max(0, i - 10); q < i; q++) { const m = markAt(a, q, true); if (m) endAt[q + m.len] = q; }
      let xb = -1;
      for (let p = i - 1; p >= Math.max(1, i - 4) && xb < 0; p--) if (p in endAt || gap(a[p])) xb = p;
      if (io === 1 && !(xb in endAt)) continue;
      // the longest stretch after "of" that was said before ("… instead of eight y equals twenty four" means "eight y")
      let Y = [], xs = -1, ms = -1, j = -1;
      for (let L = ye - i - io; L >= 1 && j < 0; L--) {
        Y = a.slice(i + io, i + io + L); xs = xb >= 0 ? xb : i - L; ms = xs;
        if (xs < 1) continue;
        for (;;) { if (ms in endAt) ms = endAt[ms]; else if (ms > 0 && CW.hesitate.has(a[ms - 1].n)) ms--; else break; }
        for (let s = ms - L; s >= 0 && j < 0; s--) if (Y.every((y, t) => eqw(a[s + t], y))) j = s;
      }
      const X = a.slice(xs, i);
      if (!X.length) continue;
      if (j < 0) {
        // what it replaces wasn't said ("three x plus five y instead of eight y equals …"): the aside goes, up to a sign or
        // a relation; after a marker it's left to the markers below
        if (io === 1 || xb >= 0) continue;
        let k = i + 2; while (k < a.length && k < i + 5 && !gap(a[k]) && !['rel', 'op'].includes(fine(a, k))) k++;
        if (k > i + 2) { drop(a.slice(i, k), 'correction'); a = spoken(); i = 0; }
        continue;
      }
      ye = i + io + Y.length;
      const old = a.slice(j, j + Y.length), last = old[old.length - 1], at = items.indexOf(last);
      const bare = (it) => String(it.raw).replace(/[,…]+$/, ''), mark = (String(last.raw).match(/[,…]+$/) || [''])[0];
      dropped.push({ why: 'correction', words: old.map((it) => it.raw).join(' ') });
      const put = X.map((w, t) => {
        if (t < old.length) { old[t].raw = bare(w); old[t].n = w.n; return old[t]; }
        const it = { raw: bare(w), n: w.n, k: 'x' + w.k, keep: true, x: last.x && Object.assign({}, last.x, { w: bare(w) }) };
        items.splice(at + t - old.length + 1, 0, it); return it;
      });
      old.slice(X.length).forEach((it) => { it.keep = false; });
      put[put.length - 1].raw += mark;
      drop(a.slice(ms, ye), 'correction');
      a = spoken(); i = 0;
    }
    // words that say a correction's reason: "no, the minus doesn't belong …", "oops, that's upside down …"
    const REASON = /n't$|^(?:belongs?|forgot|missed|meant|wanted|supposed|should|goes|there|here|was|were)$/;
    for (let a = spoken(), i = 0; i < a.length; i++) {
      // "the floor … the ceiling instead …": the fix comes before its marker, after a pause
      if (a[i].n === 'instead' && i > 1) {
        let p = i - 1; while (p > 0 && !gap(a[p])) p--;
        const b = a.filter((x) => x !== a[i]);
        if (p > 0) correct(b, p, p, [a[i]], 'fix'); else drop([a[i]], 'filler');
        a = spoken(); i = -1; continue;
      }
      const mk = markAt(a, i); if (!mk) continue;
      let e = i, f = i + mk.len, kind = mk.kind, flipAt = -1;
      const RANK = { weak: 0, fix: 1, flip: 2, order: 2, retract: 3 };
      const up = (k2) => { if (RANK[k2] > RANK[kind]) kind = k2 === 'flip' ? 'order' : k2; };
      // "uh no", "oh wait": the hesitation before belongs to the marker
      while (e > 0 && (CW.hesitate.has(a[e - 1].n) || ['well', 'so'].includes(a[e - 1].n) || (a[e - 1].n === 'oh' && gap(a[e - 1])))) e--;
      // what comes after it does too: "no no", "wait, wrong one", "actually just", "no, it's …", "no, that's cyclohexane …"
      for (;;) {
        const m2 = markAt(a, f, true);
        if (m2) { if (m2.kind === 'flip' && flipAt < 0) flipAt = f; f += m2.len; up(m2.kind); continue; }
        if (a[f] && (SOLO_FILLER.has(a[f].n) || a[f].n === 'just')) { f++; continue; }
        // a reason, up to the next pause
        let t = 1; while (t <= 6 && a[f + t] && !gap(a[f + t])) t++;
        const st = a[f + t] && t <= 6 ? a.slice(f, f + t) : null;
        if (st && (st.some((x) => REASON.test(x.n)) || (CW.aside.has(a[f].n) && st.every((x, k) => !k || (kindOf(x.n) === 'word' && fine(a, f + k) === 'word'))))) {
          st.forEach((x, k) => { const m3 = markAt(a, f + k, true); if (m3) up(m3.kind); });
          f += t; continue;
        }
        if (a[f] && CW.aside.has(a[f].n)) { f++; continue; }
        break;
      }
      const marker = a.slice(e, f);
      // "i mean" with no pause, next to another filler ("like i mean") or after a sign that wants more ("p of a times i
      // mean p of b"), is talk, not a correction
      const lv = live(), filler = (x) => !!x && (SOLO_FILLER.has(x.n) || x.n === 'know');
      const talk = mk.len === 2 && a[i].n === 'i' && a[i + 1].n === 'mean' && f === i + 2 && e === i && !gap(a[e]) && !gap(a[f]) &&
        (filler(lv[lv.indexOf(a[e]) - 1]) || filler(lv[lv.indexOf(a[f - 1]) + 1]) || (['op', 'rel'].includes(fine(a, e - 1)) && !['op', 'rel', 'post'].includes(fine(a, f))));
      // "no, flip it" with nothing said again in a new order is the reciprocal: only the words before "flip it" go
      if (flipAt > e && (!a[f] || e === 0 || talk || slipStart(a, e, f, kind) >= e)) drop(a.slice(e, flipAt), 'filler');
      else if (!a[f] || e === 0 || talk) { if (kind === 'flip') continue; drop(marker, 'filler'); }
      else if (!correct(a, e, f, marker, kind)) continue;
      a = spoken(); i = -1;
    }
    // a sign said, then the other after a hesitation: "x minus uh plus one", "g minus … plus n x" (not "c l minus … plus …"
    // in a reaction, where both are charges or the plus joins two species)
    if (!live().some((it) => ['yields', 'produces', 'equilibrium', 'reacts', 'react', 'aqueous', 'ion', 'ions'].includes(it.n)))
      for (let a = spoken(), i = 0; i + 1 < a.length; i++) {
        if (!['plus', 'minus'].includes(a[i].n) || !['plus', 'minus'].includes(a[i + 1].n) || a[i].n === a[i + 1].n) continue;
        const lv = live();
        if (gap(a[i + 1]) || lv.indexOf(a[i + 1]) > lv.indexOf(a[i]) + 1) { drop([a[i]], 'correction'); a = spoken(); i = -1; }
      }
    // "X, not Y": "the floor not the ceiling of n over two", "write stokes' theorem … not the divergence theorem"
    for (let a = spoken(), i = 1; i < a.length; i++) {
      if (a[i].n !== 'not' || relLen(a, i)) continue;
      const rest = a.slice(i + 1);
      if (gap(a[i]) && rest.length && rest.length <= 5 && !relIn(a, i + 1, a.length)) { drop([a[i]].concat(rest), 'correction'); break; }
      for (let L = Math.min(3, i); L >= 1; L--) {
        if (i + 1 + L > a.length || (L === 1 && !gap(a[i]))) continue;
        if ((L > 1 && !eqw(a[i - L], a[i + 1])) || fine(a, i - 1) !== fine(a, i + L) || eqw(a[i - 1], a[i + L])) continue;
        drop(a.slice(i, i + 1 + L), 'correction'); a = spoken(); i = 0; break;
      }
    }
    // a restart after a pause at the very start: "y prime … y double prime plus four y equals zero"
    { const a = spoken(); for (let g = 2; g <= 3 && g < a.length - 1; g++) if (gap(a[g])) { if (eqw(a[g], a[0]) && ['letter', 'num', 'fn'].includes(fine(a, 0)) && fine(a, g - 1) === 'post' && !relIn(a, 0, g)) drop(a.slice(0, g), 'restart'); break; } }
    // hedges and filler phrases
    for (let a = live(), i = 0; i < a.length; i++) {
      const p = SPEECH_DROP.filter((seq) => seqAt(a, i, seq)).sort((x, y) => y.length - x.length)[0];
      if (p) { drop(a.slice(i, i + p.length), 'filler'); a = live(); i = -1; }
    }
    const tail = live(); if (tail.length > 1 && /^right$/.test(tail[tail.length - 1].n)) drop([tail[tail.length - 1]], 'filler');
    // single fillers, so one in the middle of a phrase ("plus like or minus", "d uh y d x") doesn't break it
    live().forEach((it) => { if (SOLO_FILLER.has(it.n)) drop([it], 'filler'); });
    // stutters and restarts: a word or a few words said twice in a row (not in a matrix, a vector or a set, where
    // entries repeat: "sine theta, sine theta")
    // in a reaction, "n a plus plus c l minus" is a charge and then the plus between two ions
    const chemy = live().some((it) => ['yields', 'produces', 'equilibrium', 'reacts', 'react', 'concentration', 'aqueous', 'ion', 'ions'].includes(it.n));
    for (let n = live().some((it) => ['matrix', 'vector', 'set'].includes(it.n)) ? 0 : 4; n >= 1; n--) {
      for (let a = live(), i = 0; i + 2 * n <= a.length; i++) {
        // "negative negative x" is a real double negative, not a stutter
        // "c o o h", "h o o h": a doubled o between element letters is part of a formula
        const formula = n === 1 && a[i].n === 'o' && a[i - 1] && /^[chnosp]$/.test(a[i - 1].n) && (!a[i + 2] || /^[chnosp]$/.test(a[i + 2].n) || ['minus', 'plus', 'negative'].includes(a[i + 2].n));
        if (!formula && a.slice(i, i + n).every((it, k) => same(it.n) === same(a[i + n + k].n)) && !(n === 1 && a[i].n === 'negative') && !(n === 1 && chemy && ['plus', 'minus'].includes(a[i].n)) && !(n === 1 && /^[a-z]$/.test(same(a[i].n)) && a.slice(Math.max(0, i - 5), i).some((x) => ['every', 'all', 'any', 'each', 'exists', 'exist', 'some', 'numbers', 'reals', 'integers', 'naturals'].includes(x.n))) && !(n === 1 && kindOf(a[i].n) === 'num' && a.slice(Math.max(0, i - 3), i).some((x) => x.n === 'point')) && !(n === 1 && a[i].n === 'd' && a[i + 2] && /^[a-z]$/.test(same(a[i + 2].n)) && !(a[i + 3] && a[i + 3].n === 'd'))) { drop(a.slice(i, i + n), n === 1 ? 'stutter' : 'restart'); a = live(); i = -1; }
      }
    }
    // "x square" for "x squared"
    const k = live(); k.forEach((it, i) => { if (it.n === 'square' && i > 0 && !(k[i + 1] && (k[i + 1].n === 'root' || UNITS.some((u) => u.w[0] === k[i + 1].n)))) it.raw = 'squared'; });   // not "four square meters"
    // Greek names a recognizer splits in two ("up silon", "o mega"), and the curly variants ("curly phi", "var theta")
    for (let a = live(), i = 0; i + 1 < a.length; i++) {
      const two = a[i].n + ' ' + a[i + 1].n, one = GREEK_SPLIT[two];
      if (one) { a[i].raw = one; a[i].n = one; drop([a[i + 1]], 'greek'); a = live(); }
    }
    let changed = false;
    const ctx = { live, drop, seqAt, rewrite: (it, raw) => { it.raw = raw; changed = true; } };
    logic(ctx);
    afterTheFact(ctx, items);
    aroundIt(ctx, items);
    everyday(ctx);
    quantities(ctx);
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

  // ── Named formulas: say a formula's name ("the quadratic formula", "gauss's law", "henderson hasselbalch") and it's
  // written, its other common form offered next to it ("gauss's law, differential form" picks that one). Only when
  // the whole thing said is the name, so a formula said out loud is never swapped for one with a similar name.
  // The list is engine/named.js (setNamed).
  let NAMED = [], NAMED_KEYS = new Map();
  const NAME_STOP = new Set(['the', 'a', 'an', 'formula', 'formulas', 'equation', 'equations', 'law', 'laws', 'theorem', 'rule', 'identity', 'identities',
    'principle', 'effect', 'relation', 'definition', 'of', 'for', 'by', 'using', 'from', 'insert', 'write', 'type', 'give', 'me', 'put', 'down', 'show',
    'please', 'whats', 'what', 'is', 'use', 'can', 'you', 'in', 'its', 'expression', 'statement', 'version', 'thing']);
  const NAMING = new Set(['formula', 'law', 'theorem', 'rule', 'identity', 'equation', 'principle', 'effect', 'relation', 'series', 'distribution',
    'inequality', 'transform', 'test', 'definition', 'expansion', 'constant', 'condition', 'criterion', 'method', 'statistic', 'interval', 'lemma']);
  const stem = (w) => { w = w.replace(/['’]s$/, '').replace(/s['’]$/, 's').replace(/['’]/g, ''); return w.length > 4 && /ses$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; };
  const nameWords = (text) => String(text).toLowerCase().replace(/[^a-z0-9'’\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean).map(stem);
  const nameKey = (text) => nameWords(text).filter((w) => !NAME_STOP.has(w)).join(' ');
  // two keys per name: exact (only "the", "insert" and the like dropped) and loose (naming words dropped too), so
  // "divergence theorem" and "the divergence formula" stay apart
  const LOOSE_ONLY = new Set(['formula', 'formulas', 'equation', 'equations', 'law', 'laws', 'theorem', 'rule', 'identity', 'identities', 'principle', 'effect',
    'relation', 'definition', 'expression', 'statement', 'version', 'thing']);
  const exactKey = (text) => nameWords(text).filter((w) => !NAME_STOP.has(w) || LOOSE_ONLY.has(w)).join(' ');
  let NAMED_EXACT = new Map();
  function setNamed(list = []) {
    NAMED = list.filter((x) => x && x.tex);
    NAMED_KEYS = new Map(); NAMED_EXACT = new Map();
    for (const it of NAMED) for (const a of [it.name, ...(it.aliases || [])]) {
      const e = exactKey(a); if (e && !NAMED_EXACT.has(e)) NAMED_EXACT.set(e, it);
      const k = nameKey(a); if (!k) continue;
      if (!NAMED_KEYS.has(k)) NAMED_KEYS.set(k, []);
      if (!NAMED_KEYS.get(k).includes(it)) NAMED_KEYS.get(k).push(it);
    }
    return NAMED;
  }
  function named(input) {
    if (!NAMED_KEYS.size) return null;
    const text = typeof input === 'string' ? input : (input.words || []).map((w) => w.w).join(' ');
    const ws = nameWords(text).filter((w) => !NAME_STOP.has(w));
    if (!ws.length || ws.length > 9) return null;
    const said = nameWords(text);
    const alone = (t) => { try { return !lex(normalize(t, DEFAULTS), DEFAULTS).toks.length; } catch (e) { return false; } };
    // several formulas share a loose name: the one whose name has the naming word said ("divergence theorem")
    const best = (list) => list.length === 1 ? list[0] : list.map((it) => ({ it, s: said.filter((w) => LOOSE_ONLY.has(w) && [it.name, ...(it.aliases || [])].some((a) => nameWords(a).includes(w))).length })).sort((x, y) => y.s - x.s)[0].it;
    const exact = NAMED_EXACT.get(exactKey(text));
    // the name, then maybe a form ("…, differential form", "part two")
    // a one-word name ("sine law" → "sine") counts only with a naming word said, so "sine" alone stays sine
    const naming = nameWords(text).some((w) => NAMING.has(w)) || /['’]s\b|s['’]/.test(text);
    const ORD = { first: '1', one: '1', second: '2', two: '2', third: '3', three: '3', ii: '2', i: '1' };
    const formish = (w) => w in ORD || /^\d$/.test(w) || ['part', 'form', 'differential', 'integral', 'version'].includes(w);
    // the name may come after a form word ("the second fundamental theorem of calculus")
    for (let st = 0; st <= Math.min(2, ws.length - 1); st++) for (let n = ws.length - st; n >= 1; n--) {
      if (st && !ws.slice(0, st).every(formish)) continue;
      const list = NAMED_KEYS.get(ws.slice(st, st + n).join(' '));
      // initialisms ("ftc", "mvt") need no naming word, nor a lone word that means nothing else ("molarity", "torque")
      if (!list || (n === 1 && !naming && /[aeiouy]/.test(ws[st]) && !(ws.length === 1 && alone(text)))) continue;
      const it = st === 0 && n === ws.length && exact ? exact : best(list);
      const rest = [...ws.slice(0, st), ...ws.slice(st + n)].map((w) => ORD[w] || w);
      const forms = [{ label: '', tex: it.tex, plain: it.plain }, ...(it.forms || [])];
      let pick = 0;
      if (rest.length) {
        const hit = forms.findIndex((f, k) => k > 0 && f.label && rest.some((w) => (w.length > 2 || /^\d$/.test(w)) && nameWords(f.label).map((x) => ORD[x] || x).includes(w)));
        if (hit < 0) return null;   // something else said after the name
        pick = hit;
      }
      const order = [pick, ...forms.map((_, k) => k).filter((k) => k !== pick)].slice(0, 2);
      return { it, naming, readings: order.map((k, j) => {
        const f = forms[k], label = f.label ? `${it.name} (${f.label})` : it.name;
        return { tex: f.tex, paired: f.tex, tree: { t: 'named', name: label, tex: f.tex, plain: f.plain || '' }, p: j === 0 ? 0.8 : 0.2, cost: 0, trail: [], parts: {}, reasons: [{ s: 1, text: `named: ${label}` }], named: it.id };
      }) };
    }
    return null;
  }

  // ── Structures built from parts: piecewise functions, intervals, sets, matrices and vectors (Dec 6). Each part is read
  // on its own, then the parts are set together. Inside a longer formula a structure stands in as one symbol (a slot).
  const lw = (w) => String(w && w.w != null ? w.w : w).toLowerCase().replace(/[^a-z0-9.'’-]/g, '');
  // the words one by one (a cleanup rewrite like "element of" is two)
  const asWords = (input) => (typeof input === 'string' ? (input.match(/\S+/g) || []).map((w) => ({ w })) : (input.words || []).flatMap((x) => String(x.w).split(/\s+/).filter(Boolean).map((w) => Object.assign({}, x, { w }))));
  const backTo = (input, ws) => (typeof input === 'string' ? ws.map((x) => x.w).join(' ') : Object.assign({}, input, { words: ws }));
  // read a few words on their own: the best reading's LaTeX, or null
  function part(ws, opts) {
    const clean = ws.filter((x) => String(x.w).trim() && !/^[,…]+$/.test(String(x.w)));
    if (!clean.length) return null;
    const r = interpretCore({ words: clean.map((x, k) => ({ w: String(x.w).replace(/[,…]+$/, ''), t: x.t != null ? x.t : 190 * (k + 1) })) }, Object.assign({}, opts, { pauses: false }));
    return r.top ? r.top.tex : null;
  }
  // a condition said in words → LaTeX: "x contained by negative one to ten" → −1 ≤ x ≤ 10; "x is less than zero"
  function condition(ws, opts) {
    const t = ws.map(lw);
    const v = t.findIndex((w) => /^[a-z]$/.test(w));
    if (v >= 0) {
      let k = v + 1; if (t[k] === 'is') k++;
      const intro = [['contained', 'by'], ['contained', 'in'], ['in', 'the', 'interval'], ['in', 'the', 'range'], ['between'], ['from'], ['in']].find((p) => p.every((x, z) => t[k + z] === x));
      if (intro) {
        const a0 = k + intro.length, mid = t.findIndex((w, j) => j > a0 && (w === 'to' || w === 'and' || w === 'through'));
        if (mid > a0) {
          const A = part(ws.slice(a0, mid), opts), B = part(ws.slice(mid + 1), opts), x = part([ws[v]], opts);
          if (A && B && x) return `${A} \\le ${x} \\le ${B}`;
        }
      }
    }
    return part(ws, opts);
  }
  const PIECE = /^(piecewise|piece-wise)$/;
  const CASE_COND = new Set(['for', 'when', 'if', 'where', 'on', 'whenever', 'provided']);
  const CASE_SEP = new Set(['and', 'otherwise', 'else', 'or']);
  // "piecewise f of x equals x squared minus one for x less than zero, and five for x at least zero"
  function piecewise(input, opts) {
    let ws = asWords(input);
    // join "piece wise", "peace wise"
    for (let i = 0; i + 1 < ws.length; i++) if (['piece', 'peace', 'peas'].includes(lw(ws[i])) && lw(ws[i + 1]) === 'wise') { ws.splice(i, 2, Object.assign({}, ws[i], { w: 'piecewise' })); }
    const p = ws.findIndex((x) => PIECE.test(lw(x)) || lw(x) === 'peacewise');
    if (p < 0) return null;
    let i = p + 1; while (ws[i] && ['function', 'defined', 'is', 'the', 'by'].includes(lw(ws[i]))) i++;
    // the header: "f of x" before "piecewise" ("f of x is piecewise …") or after it ("piecewise f of x equals …")
    const isHead = (k) => ws[k] && /^[a-z]$/.test(lw(ws[k])) && ws[k + 1] && lw(ws[k + 1]) === 'of' && ws[k + 2] && /^[a-z]$/.test(lw(ws[k + 2]));
    let header = '', h = i;
    const before = [0, 1, 2].map((d) => p - 3 - d).find((k) => k >= 0 && isHead(k));
    if (before != null) header = part(ws.slice(before, before + 3), opts);
    else if (isHead(i)) {
      header = part(ws.slice(i, i + 3), opts); h = i + 3;
      if (ws[h] && ['equals', 'equal', 'is', '='].includes(lw(ws[h]))) h++;
      else if (ws[h] && ['squared', 'cubed', 'plus', 'minus', 'times', 'over', 'to'].includes(lw(ws[h]))) h--;   // "F of X squared …": the x starts the first case
    }
    // a recognizer's "five for x" written "54 X": a number ending in 4 before the variable
    const rest = [];
    ws.slice(h).forEach((x, j, arr) => {
      const m = /^(\d+)4$/.exec(String(x.w)), nx = arr[j + 1] ? lw(arr[j + 1]) : '';
      if (m && (/^[a-z]$/.test(nx) || nx === 'negative')) { rest.push(Object.assign({}, x, { w: m[1] }), Object.assign({}, x, { w: 'for' })); } else rest.push(x);
    });
    // split into cases at "and", "otherwise", a comma, each at its condition word
    const cases = []; let cur = [];
    rest.forEach((x, j) => {
      const w = lw(x);
      if (CASE_SEP.has(w) && cur.some((y) => CASE_COND.has(lw(y)))) { cases.push(cur); cur = []; if (w === 'otherwise' || w === 'else') cur.push(x); return; }
      cur.push(x);
      if (/,$/.test(String(x.w)) && cur.some((y) => CASE_COND.has(lw(y))) && cur.length) { cases.push(cur); cur = []; }
    });
    if (cur.length) cases.push(cur);
    const rows = [];
    for (const c of cases) {
      const t = c.map(lw);
      if (t[0] === 'otherwise' || t[0] === 'else') { const e = part(c.slice(1), opts); if (e) rows.push([e, '\\text{otherwise}']); continue; }
      if (t[t.length - 1] === 'otherwise') { const e = part(c.slice(0, -1), opts); if (e) rows.push([e, '\\text{otherwise}']); continue; }
      const k = t.findIndex((w) => CASE_COND.has(w));
      if (k <= 0) { const e = part(c, opts); if (e) rows.push([e, '']); continue; }
      const e = part(c.slice(0, k), opts), cnd = condition(c.slice(k + 1), opts);
      if (e) rows.push([e, cnd ? `\\text{if } ${cnd}` : '']);
    }
    if (rows.length < 1) return null;
    const tex = `${header ? header + ' = ' : ''}\\begin{cases} ${rows.map(([e, c]) => `${e} & ${c}`).join(' \\\\ ')} \\end{cases}`;
    const plain = `${header ? header + ' = ' : ''}{ ${rows.map(([e, c]) => `${e} ${c.replace(/\\text\{(if )?\}?/g, '').replace(/[{}\\]/g, '')}`).join('; ')} }`;
    return { tex, plain, name: 'piecewise function' };
  }

  // ── Chemistry (Dec 7). Species said letter by letter ("n a c l aqueous",
  // "s o four two minus", "c u s o four dot five h two o"), isotopes ("carbon fourteen"), ions by name ("iron three
  // plus"), concentrations ("the concentration of h plus"), standard-state changes ("delta h naught"), acid constants
  // ("p k a"; "k a" near an acid) and conditions over the arrow ("a yields b with heat") each stand in as one symbol,
  // upright as chemistry prints them. A recognizer's own "H2O", "NaCl" or "Na+" counts too.
  const EL = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo '
    + 'Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr '
    + 'Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr').split(' '));
  // two letters that make one symbol (n a → Na, c u → Cu), except pairs that are more often two symbols (c o → CO, h f → HF, p o → PO)
  const PAIR_NOT = new Set(['Co', 'No', 'Ho', 'Po', 'Sc', 'Cs', 'Hf', 'Hs', 'Os', 'Np', 'Nb', 'In', 'Yb', 'Bk', 'Pu']);
  const ELEMENT_NAMES = { hydrogen: ['H', 1], helium: ['He', 2], lithium: ['Li', 3], beryllium: ['Be', 4], boron: ['B', 5], carbon: ['C', 6],
    nitrogen: ['N', 7], oxygen: ['O', 8], fluorine: ['F', 9], neon: ['Ne', 10], sodium: ['Na', 11], magnesium: ['Mg', 12], aluminum: ['Al', 13],
    aluminium: ['Al', 13], silicon: ['Si', 14], phosphorus: ['P', 15], sulfur: ['S', 16], sulphur: ['S', 16], chlorine: ['Cl', 17], argon: ['Ar', 18],
    potassium: ['K', 19], calcium: ['Ca', 20], titanium: ['Ti', 22], chromium: ['Cr', 24], manganese: ['Mn', 25], iron: ['Fe', 26], cobalt: ['Co', 27],
    nickel: ['Ni', 28], copper: ['Cu', 29], zinc: ['Zn', 30], arsenic: ['As', 33], selenium: ['Se', 34], bromine: ['Br', 35], krypton: ['Kr', 36],
    rubidium: ['Rb', 37], strontium: ['Sr', 38], technetium: ['Tc', 43], silver: ['Ag', 47], cadmium: ['Cd', 48], tin: ['Sn', 50], iodine: ['I', 53],
    xenon: ['Xe', 54], cesium: ['Cs', 55], caesium: ['Cs', 55], barium: ['Ba', 56], tungsten: ['W', 74], platinum: ['Pt', 78], gold: ['Au', 79],
    mercury: ['Hg', 80], lead: ['Pb', 82], bismuth: ['Bi', 83], polonium: ['Po', 84], radon: ['Rn', 86], radium: ['Ra', 88], thorium: ['Th', 90],
    uranium: ['U', 92], plutonium: ['Pu', 94], americium: ['Am', 95] };
  const ARROW_W = [['yields'], ['produces'], ['reacts', 'to', 'form'], ['react', 'to', 'form'], ['reacts', 'to', 'give'], ['react', 'to', 'give'],
    ['is', 'in', 'equilibrium', 'with'], ['in', 'equilibrium', 'with'], ['equilibrium', 'arrow'], ['reaction', 'arrow'], ['reversibly', 'forms']];
  const CONDS = [[['in', 'the', 'presence', 'of', 'light'], 'h\\nu', 'hν'], [['with', 'a', 'catalyst'], '\\text{cat.}', 'cat.'], [['with', 'catalyst'], '\\text{cat.}', 'cat.'],
    [['with', 'heat'], '\\Delta', 'Δ'], [['and', 'heat'], '\\Delta', 'Δ'], [['under', 'heat'], '\\Delta', 'Δ'], [['when', 'heated'], '\\Delta', 'Δ'], [['heated'], '\\Delta', 'Δ'],
    [['with', 'light'], 'h\\nu', 'hν'], [['in', 'light'], 'h\\nu', 'hν']];
  const STATES = { aqueous: 'aq', solid: 's', liquid: 'l', gas: 'g', gaseous: 'g' };
  const CHEM_WORDS = new Set(['acid', 'acids', 'acidic', 'base', 'bases', 'basic', 'buffer', 'equilibrium', 'dissociation', 'solubility', 'concentration',
    'molarity', 'titration', 'conjugate', 'reaction', 'ionization']);
  const subU = (s) => String(s).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
  const supU = (s) => String(s).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).replace(/\+/g, '⁺').replace(/-/g, '⁻');
  // a count or a charge's size said as a word: "two", "twelve", "twenty two", "2"
  function countAt(t, k) {
    const w = t(k);
    if (/^\d+$/.test(w)) return +w > 0 ? { v: w, len: 1 } : null;
    if (w in TENS) { const o = t(k + 1); return o in ONES && ONES[o] > 0 && ONES[o] < 10 ? { v: String(TENS[w] + ONES[o]), len: 2 } : { v: String(TENS[w]), len: 1 }; }
    if (w in ONES && ONES[w] > 0) return { v: String(ONES[w]), len: 1 };
    return null;
  }
  // a mass number: "fourteen", "two thirty five", "two three eight", "one thirty one", "two oh six", "two hundred six"
  function massAt(t, k) {
    if (/^\d{1,3}$/.test(t(k))) return { v: t(k), len: 1 };
    if (t(k) in ONES && ONES[t(k)] > 0 && ONES[t(k)] < 10 && t(k + 1) === 'hundred') {
      let j = k + 2; if (t(j) === 'and') j++;
      const r = countAt(t, j); return { v: String(ONES[t(k)] * 100 + (r ? +r.v : 0)), len: j - k + (r ? r.len : 0) };
    }
    let j = k, d = '';
    while (d.length < 3) {
      const x = t(j);
      if (x === 'oh' && d) { d += '0'; j++; continue; }
      if (x in TENS) { const o = t(j + 1); if (o in ONES && ONES[o] > 0 && ONES[o] < 10) { d += String(TENS[x] + ONES[o]); j += 2; } else { d += String(TENS[x]); j++; } continue; }
      if (x in ONES) { d += String(ONES[x]); j++; continue; }
      break;
    }
    return d && d.length <= 3 && +d > 0 ? { v: String(+d), len: j - k } : null;
  }
  // letters → element symbols; with any, a letter that's no element is a species' name ("the concentration of a" → [A])
  function symbolsOf(ls, any) {
    const out = [];
    for (let k = 0; k < ls.length; k++) {
      const one = ls[k].toUpperCase(), two = ls[k + 1] ? one + ls[k + 1] : '';
      if (two && EL.has(two) && (!PAIR_NOT.has(two) || !EL.has(one))) { out.push(two); k++; }
      else if (EL.has(one) || any) out.push(one);
      else return null;
    }
    return out;
  }
  // one species from word k: symbols with counts, then a charge, a hydrate ("dot five h two o"), a state
  function species(t, k0, any) {
    const isL = (k) => /^[a-z]$/.test(t(k)) || (k > k0 && t(k) === 'oh' && !/^\d/.test(t(k - 1)));
    const sign = (k) => (t(k) === 'plus' ? '+' : t(k) === 'minus' ? '-' : '');
    // a word that starts another species (or another term), so a "plus" before it is between two things, not a charge
    const starts = (k) => isL(k) || !!countAt(t, k) || t(k) in ELEMENT_NAMES || ['the', 'oh'].includes(t(k)) || (t(k) === 'concentration' && t(k + 1) === 'of') || /^zzslot/.test(t(k));
    let k = k0, tex = '', plain = '', syms = 0, pair = false, counts = [], generic = false;
    while (isL(k)) {
      const ls = []; while (isL(k)) { ls.push(t(k) === 'oh' ? 'o' : t(k)); k++; }
      if (ls.length === 1 && ls[0] === 'e' && t(k) === 'minus' && !starts(k + 1)) return { tex: '\\mathrm{e}^{-}', plain: 'e⁻', end: k + 1, syms: 1, pair: false, counts: [], charge: '-' };
      const sy = symbolsOf(ls, any);
      if (!sy) return null;
      sy.forEach((s, z) => {
        if (s.length === 2) pair = true;
        if (!EL.has(s)) generic = true;
        tex += `\\mathrm{${s}}`; plain += s; syms++;
        if (z < sy.length - 1) return;
        const c = countAt(t, k);
        if (c && !(sign(k + c.len) && !starts(k + c.len + 1))) { tex += `_{${c.v}}`; plain += subU(c.v); counts.push(+c.v); k += c.len; }
      });
    }
    if (!syms) return null;
    let charge = '';
    const c = countAt(t, k);
    if (c && sign(k + c.len) && !starts(k + c.len + 1)) { charge = c.v + sign(k + c.len); k += c.len + 1; }
    else if (sign(k) && !starts(k + 1)) { charge = sign(k); k++; }
    if (charge) { tex += `^{${charge}}`; plain += supU(charge); }
    if (!charge && t(k) === 'dot') {
      const n = countAt(t, k + 1), h = species(t, k + 1 + (n ? n.len : 0), false);
      if (h && !h.charge) { tex += ` \\cdot ${n ? n.v : ''}${h.tex}`; plain += `·${n ? n.v : ''}${h.plain}`; syms += h.syms; counts.push(...h.counts); k = h.end; }
    }
    if (['ion', 'ions'].includes(t(k))) k++;
    if (t(k) === 'gas' && t(k + 1) === 'given' && t(k + 2) === 'off') { tex += ' \\uparrow'; plain += '↑'; k += 3; }
    else if (['given', 'evolved'].includes(t(k)) && (t(k) === 'evolved' || t(k + 1) === 'off')) { tex += ' \\uparrow'; plain += '↑'; k += t(k) === 'evolved' ? 1 : 2; }
    else if (['precipitate', 'precipitates'].includes(t(k))) { tex += ' \\downarrow'; plain += '↓'; k++; }
    else if (t(k) in STATES) { tex += `\\,(\\mathrm{${STATES[t(k)]}})`; plain += `(${STATES[t(k)]})`; k++; }
    tex = tex.replace(/(\\mathrm\{[A-Za-z]+)\}\\mathrm\{/g, '$1').replace(/(\\mathrm\{[A-Za-z]+)\}\\mathrm\{/g, '$1');   // \mathrm{Na}\mathrm{Cl} → \mathrm{NaCl}
    return { tex, plain, end: k, syms, pair, counts, charge, generic };
  }
  // the pass, on the words before they're read: returns how many things it set
  function chemistry(ws, put, opts) {
    let hit = 0;
    const t = (k) => (ws[k] ? lw(ws[k]) : '');
    const set = (k, w) => { ws[k] = Object.assign({}, ws[k], { w }); };
    const naught = (k) => ['naught', 'not', 'nought', 'knot'].includes(t(k)) && t(k + 1) !== 'equal';
    for (let i = 0; i < ws.length; i++) {
      const w = t(i), raw = String(ws[i].w).replace(/[,.…]+$/, '');
      // a recognizer's own formula: "H2O", "NaCl", "Na+", "SO4" (a digit, a two-letter symbol or a charge, and O, H or a two-letter symbol)
      const m = /^((?:[A-Z][a-z]?\d*)+)(\d*[+-])?$/.exec(raw);
      if (m && /[a-z\d+-]/.test(raw) && (/O|H(?![a-z])/.test(raw) || /[A-Z][a-z]/.test(raw)) && !/(?:^|[A-Za-z])1(?!\d)/.test(raw)) {
        const parts = m[1].match(/[A-Z][a-z]?\d*/g);
        // one symbol alone needs a count or a charge: "He", "As", "In" at the start of a sentence are words
        if (parts.every((p) => EL.has(p.replace(/\d+/, ''))) && (parts.length > 1 || /\d|[+-]$/.test(raw))) {
          const ch = m[2] || '';
          const tex = parts.map((p) => { const [, s, n] = /^([A-Za-z]+)(\d*)$/.exec(p); return `\\mathrm{${s}}${n ? `_{${n}}` : ''}`; }).join('').replace(/(\\mathrm\{[A-Za-z]+)\}\\mathrm\{/g, '$1').replace(/(\\mathrm\{[A-Za-z]+)\}\\mathrm\{/g, '$1') + (ch ? `^{${ch}}` : '');
          put(i, i + 1, tex, parts.map((p) => p.replace(/\d+/, subU)).join('') + supU(ch)); hit++; continue;
        }
      }
      // isotopes and ions by name: "carbon fourteen", "uranium two thirty five", "iron three plus", "sodium plus"
      if (w in ELEMENT_NAMES) {
        const [s, z] = ELEMENT_NAMES[w], sg = (k) => (t(k) === 'plus' ? '+' : t(k) === 'minus' ? '-' : '');
        const end = (k) => k >= ws.length || ['and', 'yields', 'is', 'in', 'ion', 'ions', 'equals', 'plus', 'concentration'].includes(t(k)) || /,$/.test(String(ws[k - 1].w));
        const c = countAt(t, i + 1);
        if (c && sg(i + 1 + c.len) && end(i + 2 + c.len)) { const ch = c.v + sg(i + 1 + c.len); put(i, i + 2 + c.len, `\\mathrm{${s}}^{${ch}}`, s + supU(ch)); hit++; continue; }
        if (sg(i + 1) && end(i + 2)) { put(i, i + 2, `\\mathrm{${s}}^{${sg(i + 1)}}`, s + supU(sg(i + 1))); hit++; continue; }
        const a = massAt(t, i + 1);
        if (a && +a.v >= z && +a.v <= 300) { put(i, i + 1 + a.len, `{}^{${a.v}}\\mathrm{${s}}`, supU(a.v) + s); hit++; continue; }
      }
      // ΔH°, ΔG°, ΔS°, ΔH_f°: "delta h naught", "delta g sub f naught", "delta h f not"
      if (w === 'delta' && ['h', 'g', 's'].includes(t(i + 1))) {
        let j = i + 2, sub = '';
        if (t(j) === 'sub' && ['f', 'r', 'c', 'vap', 'fus', 'rxn'].includes(t(j + 1)) && naught(j + 2)) { sub = t(j + 1); j += 2; }
        else if (['f', 'r'].includes(t(j)) && naught(j + 1)) { sub = t(j); j++; }
        if (naught(j)) { const L = t(i + 1).toUpperCase(); put(i, j + 1, `\\Delta ${L}${sub ? `_{\\mathrm{${sub}}}` : ''}^{\\circ}`, `Δ${L}${sub ? '_' + sub : ''}°`); hit++; continue; }
      }
      // pKa, pKb, pKw
      if (w === 'p' && t(i + 1) === 'k' && ['a', 'b', 'w'].includes(t(i + 2))) { put(i, i + 3, `\\mathrm{p}K_{\\mathrm{${t(i + 2)}}}`, `pK${subU('') + t(i + 2)}`); hit++; continue; }
      if (['pka', 'pkb', 'pkw'].includes(w)) { put(i, i + 1, `\\mathrm{p}K_{\\mathrm{${w[2]}}}`, `pK${w[2]}`); hit++; continue; }
      // a concentration: "the concentration of h plus" → [H⁺], "the concentration of a" → [A]
      if (w === 'concentration' && t(i + 1) === 'of') {
        const sp = species(t, i + 2, true);
        if (sp) { const s = t(i - 1) === 'the' ? i - 1 : i; put(s, sp.end, `\\left[${sp.tex}\\right]`, `[${sp.plain}]`); hit++; i = s; continue; }
      }
      // said the other way round: "the h plus concentration"
      if (w === 'concentration' && t(i + 1) !== 'of') {
        let got = null;
        for (let s = Math.max(0, i - 6); s < i && !got; s++) { if (!/^[a-z]$/.test(t(s))) continue; const sp = species(t, s, true); if (sp && sp.end === i) got = [s, sp]; }
        if (got) { const [s0, sp] = got, s = t(s0 - 1) === 'the' ? s0 - 1 : s0; put(s, i + 1, `\\left[${sp.tex}\\right]`, `[${sp.plain}]`); hit++; i = s; continue; }
      }
    }
    // a reaction: an arrow word, or "gives" / "forms" between two sides that are only chemistry
    const arrowAt = (k) => ARROW_W.find((p) => p.every((x, z) => t(k + z) === x));
    let reaction = ws.some((_, k) => arrowAt(k));
    const chemSide = (a, b) => {
      let k = a, n = 0;
      while (k < b) { const c = countAt(t, k); if (c) k += c.len; const sp = species(t, k, false); if (!sp || sp.end > b) return false; n++; k = sp.end; if (k < b) { if (t(k) !== 'plus') return false; k++; } }
      return n > 0;
    };
    if (!reaction) for (let k = 1; k < ws.length - 1; k++) if (['gives', 'give', 'forms', 'form', 'makes', 'produce'].includes(t(k)) && chemSide(0, k) && chemSide(k + 1, ws.length)) { set(k, 'yields'); reaction = true; hit++; break; }
    // what's over the arrow: "with heat", "with a catalyst", "in light"
    if (reaction) {
      for (const [ph, tex, pl] of CONDS) {
        const at = ws.findIndex((_, k) => ph.every((x, z) => t(k + z) === x));
        if (at < 0) continue;
        for (let z = 0; z < ph.length; z++) set(at + z, '');
        const k = ws.findIndex((_, q) => arrowAt(q)), p = k >= 0 && arrowAt(k);
        if (p) { const eq = p.includes('equilibrium') || p.includes('reversibly'); put(k, k + p.length, `\\xright${eq ? 'leftharpoons' : 'arrow'}{${tex}}`, `${eq ? '⇌' : '→'}(${pl})`).rel = true; hit++; }
        break;
      }
    }
    // letters are element symbols: in a reaction, before a state ("c o two gas"), at a charge said last ("n a plus"),
    // or when all that's said is one formula with counts ("h two o", "c u s o four dot five h two o")
    const stateCue = ws.some((_, k) => k > 0 && (t(k) in STATES || t(k) === 'precipitate') && (/^[a-z]$/.test(t(k - 1)) || countAt(t, k - 1)));
    if (reaction || stateCue) {
      for (let i = 0; i < ws.length; i++) {
        if (!/^[a-z]$/.test(t(i)) || (i > 0 && /^[a-z]$/.test(t(i - 1)))) continue;
        const sp = species(t, i, false);
        if (sp && (reaction || ws.slice(i, sp.end).some((_, z) => t(i + z) in STATES || t(i + z) === 'precipitate'))) { put(i, sp.end, sp.tex, sp.plain); hit++; }
      }
    } else if (!opts.partial) {
      const live = ws.map((_, k) => k).filter((k) => t(k) && t(k) !== 'the');
      const last = live[live.length - 1];
      if (last != null && ['plus', 'minus'].includes(t(last))) {
        for (let s = Math.max(0, last - 10); s < last; s++) {
          if (!/^[a-z]$/.test(t(s))) continue;
          const sp = species(t, s, false);
          if (sp && sp.end === last + 1 && sp.charge && (sp.syms > 1 || sp.pair || sp.charge.length > 1 || ['H', 'K', 'F', 'I', 'e'].includes(sp.plain[0]))) { put(s, sp.end, sp.tex, sp.plain); hit++; break; }
        }
      } else if (live.length <= 3 && t(live[0]) === 'k' && ['a', 'b', 'w', 'sp', 'eq'].includes(live.slice(1).map(t).join(''))) {
        // all that's said is "k a", "k s p": the constant
        const x = live.slice(1).map(t).join(''); put(live[0], live[live.length - 1] + 1, `K_{\\mathrm{${x}}}`, 'K' + x); hit++;
      } else if (live.length >= 3) {
        const s0 = live[0], sp = species(t, s0, false);
        if (sp && sp.end === ws.length && sp.syms >= 2 && sp.counts.some((n) => n >= 2) && !sp.counts.includes(1) && (/[OH]/.test(sp.plain) || sp.pair)) { put(s0, sp.end, sp.tex, sp.plain); hit++; }
      }
    }
    // acid constants near chemistry: "k a" → K_a (as letters, so it reads like any K sub a), "k s p" → K_sp, "p h" → pH
    const chemCtx = hit > 0 || reaction || ws.some((_, k) => CHEM_WORDS.has(t(k)));
    if (chemCtx) {
      for (let i = 0; i < ws.length; i++) {
        if (t(i) === 'k' && t(i + 1) === 's' && t(i + 2) === 'p') { put(i, i + 3, 'K_{\\mathrm{sp}}', 'Ksp'); hit++; continue; }
        if (t(i) === 'k' && t(i + 1) === 'e' && t(i + 2) === 'q') { put(i, i + 3, 'K_{\\mathrm{eq}}', 'Keq'); hit++; continue; }
        if (t(i) === 'k' && ['a', 'b', 'w', 'c', 'p'].includes(t(i + 1)) && !/^[a-z]$/.test(t(i + 2)) && t(i - 1) !== 'p') { set(i, 'capital k'); set(i + 1, 'sub ' + t(i + 1)); hit++; continue; }
        if (t(i) === 'p' && t(i + 1) === 'h' && !/^[a-z]$/.test(t(i + 2))) { put(i, i + 2, '\\mathrm{pH}', 'pH'); hit++; continue; }
        if (t(i) === 'p' && t(i + 1) === 'o' && t(i + 2) === 'h' && !/^[a-z]$/.test(t(i + 3))) { put(i, i + 3, '\\mathrm{pOH}', 'pOH'); hit++; continue; }
      }
    }
    return hit;
  }

  // Slots inside a formula: an interval, a set, a matrix or a vector stands in as one symbol
  const SETS_NAMED = { reals: '\\mathbb{R}', integers: '\\mathbb{Z}', naturals: '\\mathbb{N}', rationals: '\\mathbb{Q}', complexes: '\\mathbb{C}' };
  function slots(input, opts) {
    let ws = asWords(input);
    const found = [];
    const put = (i, j, tex, plain) => {
      const id = found.length; found.push({ tex, plain });
      // the words it stands for took time; the words after move up by that much, so the slot doesn't read as a pause
      const d = ws[j - 1] && ws[j - 1].t != null && ws[i].t != null ? ws[j - 1].t - ws[i].t : 0;
      ws.splice(i, j - i, Object.assign({}, ws[i], { w: 'zzslot' + id }));
      if (d > 0) for (let k = i + 1; k < ws.length; k++) if (ws[k].t != null) ws[k] = Object.assign({}, ws[k], { t: ws[k].t - d });
      return found[id];
    };
    const chem = chemistry(ws, put, opts || {});
    for (let i = 0; i < ws.length; i++) {
      const t = (k) => (ws[k] ? lw(ws[k]) : '');
      // intervals: "the closed interval from a to b", "the open interval zero to one", "the half open interval …"
      if (t(i) === 'interval' || (t(i) === 'the' && t(i + 1) === 'interval') || ['open', 'closed', 'half'].includes(t(i)) && (t(i + 1) === 'interval' || t(i + 2) === 'interval')) {
        let s = i; if (t(s) === 'the') s++;
        let kind = 'closed';
        if (t(s) === 'open') { kind = 'open'; s++; } else if (t(s) === 'closed') { s++; } else if (t(s) === 'half') { kind = 'half'; s += t(s + 1) === 'open' || t(s + 1) === 'closed' ? 2 : 1; }
        if (t(s) !== 'interval') continue;
        let a0 = s + 1; if (t(a0) === 'from') a0++;
        let mid = -1; for (let k = a0 + 1; k < Math.min(ws.length, a0 + 8); k++) if (t(k) === 'to' || t(k) === 'and') { mid = k; break; }
        if (mid < 0) continue;
        let end = mid + 1; while (end < ws.length && end < mid + 5 && !['such', 'and', 'equals', 'is', 'then', 'for'].includes(t(end)) && !/,$/.test(String(ws[end - 1].w)) || end === mid + 1) end++;
        const A = part(ws.slice(a0, mid), opts), B = part(ws.slice(mid + 1, end), opts);
        if (!A || !B) continue;
        const [l, r] = kind === 'open' ? ['(', ')'] : kind === 'half' ? ['[', ')'] : ['[', ']'];
        // "x is in the interval …" reads as membership
        if (t(i - 1) === 'in' || t(i - 2) === 'in') {
          const at = t(i - 1) === 'in' ? i - 1 : i - 2;
          ws[at] = Object.assign({}, ws[at], { w: 'element of' });
          if (at > 0 && ['is', 'lies', 'lives'].includes(t(at - 1))) ws[at - 1] = Object.assign({}, ws[at - 1], { w: '' });
        }
        put(i, end, `\\left${l}${A}, ${B}\\right${r}`, `${l}${A}, ${B}${r}`);
        continue;
      }
      // set-builder: "the set of all x in the reals such that x squared is less than four"; listed: "the set containing 1, 2 and 3"
      if (t(i) === 'set' || (t(i) === 'the' && t(i + 1) === 'set')) {
        let s = i; if (t(s) === 'the') s++;
        if (t(s + 1) === 'of' || t(s + 1) === 'containing' || t(s + 1) === 'with') {
          let k = s + 2; if (t(k) === 'all') k++;
          const v = /^[a-z]$/.test(t(k)) ? k : -1;
          const st = v >= 0 ? (() => { let j = v + 1; if (t(j) === 'in' || t(j) === 'element') j += t(j) === 'element' ? 2 : 1; while (t(j) === 'the') j++; const nm = Object.keys(SETS_NAMED).find((n) => t(j).startsWith(n.slice(0, 4))); return nm ? { j: j + (t(j + 1) === 'numbers' ? 2 : 1), tex: SETS_NAMED[nm] } : null; })() : null;
          const after = st ? st.j : v + 1;
          if (v >= 0 && ['such', 'where', 'with'].includes(t(after))) {
            const c0 = after + (t(after) === 'such' ? 2 : 1);
            const cnd = part(ws.slice(c0), opts), x = part([ws[v]], opts);
            if (cnd && x) { put(i, ws.length, `\\{ ${x}${st ? ' \\in ' + st.tex : ''} \\mid ${cnd} \\}`, `{ ${x}${st ? ' ∈ ' : ''} | ${cnd} }`); break; }
          }
          // listed elements: numbers and letters, split at "and" and commas
          const items = []; let cur = [];
          for (let j = s + 2; j < ws.length; j++) {
            const w = t(j);
            if (w === 'and' || /,$/.test(String(ws[j].w))) { if (w !== 'and') cur.push(ws[j]); if (cur.length) items.push(cur); cur = []; continue; }
            cur.push(ws[j]);
          }
          if (cur.length) items.push(cur);
          const tex = items.map((c) => part(c, opts));
          if (items.length >= 2 && tex.every(Boolean)) { put(i, ws.length, `\\{ ${tex.join(', ')} \\}`, `{ ${tex.join(', ')} }`); break; }
        }
        if (t(s) === 'set' && (t(s + 1) === 'empty' || t(s - 1) === 'empty')) continue;
      }
      // matrices and vectors: "the two by two matrix a b c d", "the matrix with rows one two, three four",
      // "the vector one two three", "the column vector x y z"
      if (['matrix', 'vector'].includes(t(i)) || (['column', 'row'].includes(t(i)) && t(i + 1) === 'vector')) {
        let s = i; const isVec = t(i) === 'vector' || t(i + 1) === 'vector';
        if (t(i) === 'column' || t(i) === 'row') s++;
        let start = i; while (start > 0 && ['the', 'a', 'by'].includes(t(start - 1))) start--;
        let dims = null;
        if (start >= 2 && t(start - 2) && t(start - 1) === 'by') { /* handled below */ }
        // "two by two matrix": the dimensions said before
        const dm = /^(one|two|three|four|1|2|3|4)$/.test(t(i - 3)) && ['by', 'over', 'x'].includes(t(i - 2)) && /^(one|two|three|four|1|2|3|4)$/.test(t(i - 1)) ? [t(i - 3), t(i - 1)] : null;
        const N = { one: 1, two: 2, three: 3, four: 4 };
        if (dm) { dims = dm.map((d) => N[d] || +d); start = i - 3; if (t(start - 1) === 'the' || t(start - 1) === 'a') start--; }
        let k = s + 1; if (t(k) === 'with') k++; if (['rows', 'entries', 'components', 'elements'].includes(t(k))) k++;
        // the entries, up to the end or a relation
        let end = k; while (end < ws.length && !['equals', 'is', 'times', 'plus', 'minus', 'such'].includes(t(end))) end++;
        if (end <= k) continue;
        const det = t(start - 1) === 'of' && (t(start - 2) === 'determinant' || t(start - 2) === 'det');
        // rows: split at "row", "next row", "new row", "second row", commas
        const rows = [[]]; let item = [];
        const flushItem = () => { if (item.length) { rows[rows.length - 1].push(item); item = []; } };
        for (let j = k; j < end; j++) {
          const w = t(j);
          if (['row', 'next', 'new', 'first', 'second', 'third', 'then'].includes(w) && (t(j + 1) === 'row' || w === 'row')) { flushItem(); if (rows[rows.length - 1].length) rows.push([]); if (w !== 'row') j++; if (/^(one|two|three|1|2|3)$/.test(t(j + 1))) j++; continue; }
          if (w === 'and') { flushItem(); continue; }
          // an entry ends at a single symbol, unless a word attaches to it ("negative a", "x squared", "one half", "cos theta")
          const prev = item.length ? lw(item[item.length - 1]) : '';
          const attaches = item.length && (['negative', 'minus', 'sine', 'cosine', 'sin', 'cos', 'tan', 'square', 'root', 'of', 'over', 'sub'].includes(prev) || ['squared', 'cubed', 'prime', 'bar', 'hat', 'half', 'halves', 'thirds', 'third', 'quarter', 'sub', 'over', 'naught'].includes(w)
            || (/^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)$/.test(prev) && /^(one|two|three|four|five|six|seven|eight|nine)$/.test(w)) || prev === 'point' || w === 'point');
          if (!attaches) flushItem();
          item.push(ws[j]);
          if (/,$/.test(String(ws[j].w))) { flushItem(); if (!isVec && rows[rows.length - 1].length) rows.push([]); }
        }
        flushItem();
        let cells = rows.filter((r) => r.length).map((r) => r.map((c) => part(c, opts)));
        if (!cells.length || cells.some((r) => r.some((c) => !c))) continue;
        const flat = cells.flat();
        if (dims && flat.length === dims[0] * dims[1]) cells = Array.from({ length: dims[0] }, (_, r) => flat.slice(r * dims[1], (r + 1) * dims[1]));
        else if (cells.length === 1 && !isVec && [4, 9, 16].includes(flat.length)) { const n = Math.sqrt(flat.length); cells = Array.from({ length: n }, (_, r) => flat.slice(r * n, (r + 1) * n)); }
        else if (cells.length === 1 && isVec && t(i) !== 'row') cells = flat.map((c) => [c]);   // a vector: a column
        const env = det ? 'vmatrix' : 'pmatrix';
        const tex = `\\begin{${env}} ${cells.map((r) => r.join(' & ')).join(' \\\\ ')} \\end{${env}}`;
        if (det) { start -= 2; while (start > 0 && t(start - 1) === 'the') start--; }
        put(start, end, tex, `[${cells.map((r) => r.join(', ')).join('; ')}]`);
        i = start;
        continue;
      }
    }
    return found.length || chem ? { input: backTo(input, ws.filter((x) => String(x.w).trim())), slots: found, chem } : null;
  }

  // a named formula's field ("Electricity and magnetism") → the course it counts toward ("Physics")
  const COURSE_OF = { Algebra: 'Algebra', Geometry: 'Algebra', Trigonometry: 'Algebra', 'Number theory': 'Algebra', Calculus: 'Calculus', 'Linear algebra': 'Calculus',
    'Differential equations': 'Calculus', Probability: 'Probability', Statistics: 'Probability', Chemistry: 'Chemistry' };
  const courseOf = (field) => COURSE_OF[field] || (field ? 'Physics' : 'All');
  const SHARED_SOUND = { new: 'nu', knew: 'mu' };
  function interpret(input, opts = {}) {
    const cfg = Object.assign({}, DEFAULTS, opts);
    const cl = cfg.cleanSpeech === false ? { input, dropped: [] } : cleanSpeech(input);
    const f = takeFormat(cl.input, cfg);
    // a name is matched on the words as said first: cleanup rewrites ("for" → 4, "two by two" → "two over two") can hide it
    const nm = cfg.partial ? null : (named(takeFormat(input, cfg).input) || named(f.input));
    // a name that's also something to write ("x bar", "n choose k", "chi squared", "p v equals n r t"): write that,
    // read as usual, and offer the named formula when it's more than what was said (end of interpret)
    let alsoNamed = null;
    if (nm && !nm.naming) {
      const m = interpretCore(f.input, opts);
      if (m.top && m.top.tex && !(m.ignored || []).length) alsoNamed = nm;
    }
    if (nm && !alsoNamed) {
      const words = normalize(f.input, cfg);
      const res = { words, tokens: [], said: words.filter((w) => w.w !== ',').map((w) => w.raw), ignored: [], cues: [`the name of ${nm.it.name}`], readings: nm.readings,
        top: nm.readings[0], ask: false, named: { id: nm.it.id, name: nm.it.name }, field: { name: courseOf(nm.it.field), topic: nm.it.field || '', how: 'named' } };
      res.format = f.format; res.formatHeld = f.held; res.cleaned = cl.dropped;
      return res;
    }
    const pw = cfg.partial ? null : piecewise(f.input, opts);
    if (pw) {
      const words = normalize(f.input, cfg);
      const rd = { tex: pw.tex, paired: pw.tex, tree: { t: 'named', name: pw.name, tex: pw.tex, plain: pw.plain }, p: 0.9, cost: 0, trail: [], parts: {}, reasons: [{ s: 1, text: 'piecewise' }] };
      const res = { words, tokens: [], said: words.filter((w) => w.w !== ',').map((w) => w.raw), ignored: [], cues: ['a piecewise function'], readings: [rd], top: rd, ask: false,
        field: { name: cfg.field === 'auto' ? 'All' : cfg.field, how: 'piecewise' } };
      res.format = f.format; res.formatHeld = f.held; res.cleaned = cl.dropped;
      return res;
    }
    const sl = slots(f.input, opts);
    if (sl) { f.input = sl.input; opts = Object.assign({}, opts, { slots: sl.slots }); }
    let res;
    if (cfg.field === 'auto') { const g = guessField(f.input, opts, cfg); res = g.res; res.field = g.field; }
    else { res = interpretCore(f.input, opts); res.field = { name: cfg.field, how: 'chosen' }; }
    if (sl && sl.chem && res.field && res.field.name === 'All') res.field = { name: 'Chemistry', how: 'words' };
    // chemistry: with a reaction arrow, the letters are element symbols
    if (res.top && /\\x?right(arrow|leftharpoons)/.test(res.top.tex)) {
      for (const r of res.readings.slice(0, 2)) {
        walk(r.tree, (n) => { if (n.t === 'var' && /^[a-z]$/.test(n.tex)) { n.tex = n.tex.toUpperCase(); n.name = n.tex; } });
        r.tex = toTex(r.tree, false); r.paired = toTex(r.tree, true);
      }
    }
    // a sound two letters share ("new": μ or ν): write the likelier, offer the other on the toast
    if (!cfg.partial && res.top && !res.ask) {
      const ws = typeof f.input === 'string' ? f.input.split(/\s+/) : (f.input.words || []).map((w) => w.w);
      const k = ws.findIndex((w) => SHARED_SOUND[String(w).toLowerCase().replace(/[^a-z]/g, '')]);
      if (k >= 0) {
        const alt = SHARED_SOUND[String(ws[k]).toLowerCase().replace(/[^a-z]/g, '')];
        const swapped = typeof f.input === 'string' ? ws.map((w, j) => (j === k ? alt : w)).join(' ') : Object.assign({}, f.input, { words: f.input.words.map((w, j) => (j === k ? Object.assign({}, w, { w: alt }) : w)) });
        const r2 = interpretCore(swapped, Object.assign({}, opts, { field: res.field && res.field.name !== 'All' ? res.field.name : 'All' }));
        if (r2.top && r2.top.tex !== res.top.tex) {
          const a = Object.assign({}, res.top, { p: 0.75 }), b = Object.assign({}, r2.top, { p: 0.25 });
          res.readings = [a, b, ...res.readings.slice(1)]; res.top = a; res.ask = true;
        }
      }
    }
    if (alsoNamed && res.top) {
      const flat = (t) => String(t).replace(/\\(left|right)|\s|[{}]/g, '').toLowerCase();
      const b = alsoNamed.readings[0];
      if (flat(b.tex) !== flat(res.top.tex) && !res.readings.some((r) => flat(r.tex) === flat(b.tex))) {
        const a = Object.assign({}, res.top, { p: Math.min(res.top.p, 0.75) });
        res.readings = [a, Object.assign({}, b, { p: 0.25 }), ...res.readings.slice(1)]; res.top = a; res.ask = true;
      }
    }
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
    '\\ne': 'does not equal', '\\approx': 'is approximately', '\\propto': 'is proportional to', ',': 'such that', '\\in': 'is in',
    '\\implies': 'implies', '\\iff': 'if and only if' };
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
      case 'var': return x.plainText || nameOf(x.tex);
      case 'named': return (/^(the|a)\b/i.test(n.name) ? '' : 'the ') + String(n.name).toLowerCase();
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
      case 'abs': return `the ${{ floor: 'floor', ceil: 'ceiling', norm: 'norm' }[x.kind] || 'absolute value'} of ${S(x.a)}, end ${{ floor: 'floor', ceil: 'ceiling', norm: 'norm' }[x.kind] || 'absolute value'}`;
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
      case 'deg': return `${S(x.a)} degrees${x.unit === 'C' ? ' celsius' : x.unit === 'F' ? ' fahrenheit' : ''}`;
      case 'unit': return `${S(x.a)} ${x.said}`;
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

  return { interpret, compare, setLibrary, setFormats, setNamed, get named() { return NAMED; }, toTex, toPlain, toCode, formatOut, tidyTex, choice, readBack, normalize, lex, sig, canon, DEFAULTS,
    FORMAT_LABEL, get library() { return LIB; }, get formats() { return FORMATS; } };
});
