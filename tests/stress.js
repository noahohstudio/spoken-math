// Stress test: moderately complex formulas, said the way people actually talk. Each formula is run clean, then roughed
// up: filler words, pauses in odd places, hedges ("I think it's"), stutters, restarts, mid-formula corrections,
// grammar slips, recognizer mishearings ("for" for four, "sign" for sine), digits, merged words ("4ac"), dropped
// words. Then a set of sloppy and outright wrong "math". Run as speech (lowercase, timed words), the way the page hears
// it, with no course picked.
//   node tests/stress.js            summary
//   node tests/stress.js --json F   also write every result to F (for the report)
const SM = require('../engine/engine.js');
const { formulas } = require('../engine/formulas.js');
SM.setLibrary(formulas);
SM.setNamed(require('../engine/named.js').named);   // as the page does

// ── 1. The formulas: [id, course, how people say it, a clear way to say it that defines the target]
const fromLib = (id) => { const f = formulas.find((x) => x.id === id); return [f.id, f.field, f.say[0], f.canon]; };
const C = [
  // algebra and trig
  fromLib('quadratic'),
  ['log-base', 'Algebra', 'x equals the log base two of y', 'x equals log base two of y'],
  ['abs-ineq', 'Algebra', 'the absolute value of x minus three is less than five', 'the absolute value of x minus three end absolute value is less than five'],
  ['exp-rule', 'Algebra', 'a to the m times a to the n equals a to the m plus n', 'a to the m power times a to the n power equals a to the m plus n power'],
  ['ln-exp', 'Algebra', 'the natural log of e to the x equals x', 'natural log of the quantity e to the x power end quantity equals x'],
  ['line', 'Algebra', 'y equals m x plus b', 'y equals m x plus b'],
  ['half-power', 'Algebra', 'x to the one half equals the square root of x', 'x to the fraction one over two end fraction power equals the square root of x end root'],
  ['geometric', 'Algebra', 'the sum from n equals zero to infinity of a r to the n equals a over one minus r',
    'the sum from n equals zero to infinity of a r to the n power equals the fraction a over one minus r end fraction'],
  ['diff-squares', 'Algebra', 'x squared minus y squared equals the quantity x plus y times the quantity x minus y',
    'x squared minus y squared equals the quantity x plus y end quantity times the quantity x minus y end quantity'],
  ['log-product', 'Algebra', 'the log of x y equals the log of x plus the log of y', 'log of the quantity x y end quantity equals log of x plus log of y'],
  ['cube-root', 'Algebra', 'the cube root of x squared', 'the cube root of x squared end root'],
  ['compose', 'Algebra', 'f of g of x', 'f of g of x'],
  fromLib('trig'),
  ['double-angle', 'Algebra', 'sine of two theta equals two sine theta cosine theta', 'sine of two theta equals two sine theta cosine theta'],
  ['tangent', 'Algebra', 'tangent theta equals sine theta over cosine theta', 'tangent theta equals the fraction sine theta over cosine theta end fraction'],
  fromLib('cosines'),
  ['euler-formula', 'Algebra', 'e to the i theta equals cosine theta plus i sine theta', 'e to the i theta power equals cosine theta plus i sine theta'],
  // calculus
  fromLib('power-rule'),
  fromLib('ftc'),
  ['sinc-limit', 'Calculus', 'the limit as x approaches zero of sine x over x equals one',
    'the limit as x approaches zero of the fraction sine x over x end fraction equals one'],
  ['e-limit', 'Calculus', 'the limit as n approaches infinity of one plus one over n to the n equals e',
    'the limit as n approaches infinity of the quantity one plus the fraction one over n end fraction end quantity to the n power equals e'],
  ['dydx', 'Calculus', 'd y d x equals two x', 'd y d x equals two x'],
  ['int-exp', 'Calculus', 'the integral of e to the x d x equals e to the x plus c', 'the integral of e to the x power d x equals e to the x power plus c'],
  ['deriv-def', 'Calculus', 'f prime of x equals the limit as h approaches zero of f of x plus h minus f of x all over h',
    'f prime of x equals the limit as h approaches zero of the fraction f of the quantity x plus h end quantity minus f of x over h end fraction'],
  ['int-decay', 'Calculus', 'the integral from zero to infinity of e to the negative x d x equals one',
    'the integral from zero to infinity of e to the negative x power d x equals one'],
  ['taylor', 'Calculus', 'e to the x equals the sum from n equals zero to infinity of x to the n over n factorial',
    'e to the x power equals the sum from n equals zero to infinity of the fraction x to the n power over n factorial end fraction'],
  fromLib('chain'),
  fromLib('euler'),
  // probability and statistics
  fromLib('bayes'),
  fromLib('zscore'),
  fromLib('mean'),
  fromLib('incl-excl'),
  fromLib('complement'),
  fromLib('conditional'),
  ['independence', 'Probability', 'P of A intersect B equals P of A times P of B', 'P of the quantity A intersect B end quantity equals P of A times P of B'],
  ['expect-linear', 'Probability', 'the expected value of a X plus b equals a times the expected value of X plus b',
    'the expected value of the quantity a X plus b end quantity equals a times the expected value of X plus b'],
  ['std-dev', 'Probability', 'sigma equals the square root of the variance of X', 'sigma equals the square root of the variance of X end root'],
  fromLib('binom-coef'),
  fromLib('exp-pdf'),
  // physics
  fromLib('newton'),
  fromLib('einstein'),
  fromLib('kinetic'),
  fromLib('gravity'),
  fromLib('coulomb'),
  fromLib('kinematics'),
  fromLib('pendulum'),
  fromLib('ohm'),
  fromLib('carnot'),
  ['momentum', 'Physics', 'p equals m v', 'p equals m v'],
  ['velocity', 'Physics', 'v equals v naught plus a t', 'v equals v naught plus a t'],
  ['angular', 'Physics', 'omega equals two pi f', 'omega equals two pi f'],
  ['de-broglie', 'Physics', 'lambda equals h over p', 'lambda equals the fraction h over p end fraction'],
  ['uncertainty', 'Physics', 'delta x delta p is greater than or equal to h bar over two',
    'delta x delta p is greater than or equal to the fraction h bar over two end fraction'],
  // chemistry
  fromLib('ideal-gas'),
  fromLib('arrhenius'),
  fromLib('decay'),
];

// ── 2. The noise. Each takes the word list and a seeded random, and returns {words, gaps} (gaps: indices to pause before)
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const at = (n) => 1 + Math.floor(rnd() * Math.max(1, n - 1));   // a place inside the phrase
const ins = (w, i, xs) => w.slice(0, i).concat(xs, w.slice(i));
const FILL = ['um', 'uh', 'like', 'so', 'um', 'uh'];
const FILL_LONG = [['you', 'know'], ['i', 'mean'], ['kind', 'of'], ['sort', 'of'], ['like'], ['um'], ['uh']];
const SOUND = { four: 'for', two: 'to', x: 'ex', y: 'why', c: 'see', i: 'eye', pi: 'pie', sine: 'sign', root: 'route', naught: 'not',
  eight: 'ate', one: 'won', b: 'be', t: 'tea', p: 'pee', r: 'are', u: 'you', theta: 'data', cosine: 'co sign', over: 'ova', equals: 'equal' };
const DIGIT = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' };
const GRAMMAR = [
  [['equals'], ['equal']], [['equals'], ['is', 'equal']], [['equals'], ['equals', 'to']], [['squared'], ['square']],
  [['the', 'square', 'root', 'of'], ['square', 'root']], [['over'], ['divided', 'over']], [['to', 'the'], ['to']],
  [['times'], []], [['plus'], ['and']], [['is'], ['equals']], [['minus'], ['take', 'away']],
];
const WRONG = { one: 'two', two: 'three', three: 'four', four: 'five', x: 'y', y: 'x', a: 'b', b: 'a', n: 'm', k: 'j', squared: 'cubed', plus: 'minus', minus: 'plus' };
const T = {
  clean: (w) => ({ words: w }),
  filler: (w) => ({ words: ins(w, at(w.length), [pick(FILL)]) }),
  'many fillers': (w) => { let x = w; for (let k = 0; k < 3; k++) x = ins(x, at(x.length), pick(FILL_LONG)); return { words: x }; },
  'a pause': (w) => ({ words: w, gaps: [at(w.length)] }),
  'pauses anywhere': (w) => ({ words: w, gaps: [at(w.length), at(w.length), at(w.length)] }),
  hedge: (w) => {
    const pre = pick([['so', 'i', 'think', "it's"], ['okay', 'so'], ['um', 'so', 'basically'], ['i', 'guess'], ['wait', 'so']]);
    const post = pick([[], ['or', 'something'], ['right'], ['i', 'think'], ['or', 'something', 'like', 'that']]);
    return { words: pre.concat(w, post) };
  },
  stutter: (w) => { const i = Math.floor(rnd() * w.length); return { words: ins(w, i, [w[i]]) }; },
  restart: (w) => { const n = Math.min(w.length - 1, 2 + Math.floor(rnd() * 2)); return { words: w.slice(0, n).concat(w), gaps: [n] }; },
  correction: (w) => {
    const spots = w.map((x, i) => (WRONG[x] ? i : -1)).filter((i) => i >= 0);
    if (!spots.length) return null;
    const i = pick(spots);
    return { words: ins(w, i, [WRONG[w[i]], ...pick([['no'], ['sorry'], ['i', 'mean'], ['wait'], ['no']])]), gaps: [i + 1, i + 2] };
  },
  'grammar slip': (w) => {
    const s = w.join(' '), opts = GRAMMAR.filter(([a]) => (' ' + s + ' ').includes(' ' + a.join(' ') + ' '));
    if (!opts.length) return null;
    const [a, b] = pick(opts);
    return { words: (' ' + s + ' ').replace(' ' + a.join(' ') + ' ', ' ' + b.join(' ') + ' ').trim().split(/\s+/).filter(Boolean) };
  },
  misheard: (w) => {
    const spots = w.map((x, i) => (SOUND[x] ? i : -1)).filter((i) => i >= 0);
    if (!spots.length) return null;
    const x = w.slice(); const i = pick(spots); x.splice(i, 1, ...SOUND[x[i]].split(' '));
    return { words: x };
  },
  digits: (w) => (w.some((x) => DIGIT[x]) ? { words: w.map((x) => DIGIT[x] || x) } : null),
  merged: (w) => {
    const s = w.join(' ');
    const m = s.replace(/\b(two|four|three) ([a-z]) ([a-z])\b(?! (?:squared|to))/, (q, n, a, b) => `${DIGIT[n]}${a}${b}`).replace(/\bd ([xyt])\b/, 'd$1').replace(/\btwo ([a-z])\b/, '2$1');
    return m === s ? null : { words: m.split(' ') };
  },
  'dropped word': (w) => {
    const spots = w.map((x, i) => (['the', 'of', 'end', 'all'].includes(x) ? i : -1)).filter((i) => i >= 0);
    if (!spots.length) return null;
    const x = w.slice(); x.splice(pick(spots), 1); return { words: x };
  },
  // what a recognizer like YouTube's types for math words: "x² + 3 = 4", "n * n - 1"
  'recognizer symbols': (w) => {
    const SYM = { plus: '+', minus: '-', equals: '=', times: '*', squared: '²', cubed: '³', ...DIGIT };
    const x = w.map((t) => SYM[t] || t);
    return x.join(' ') === w.join(' ') ? null : { words: x };
  },
  // three kinds of mess at once, then a pause somewhere
  stacked: (w) => {
    let x = w;
    for (let k = 0; k < 3; k++) { const f = T[pick(['filler', 'hedge', 'stutter', 'restart', 'correction', 'misheard', 'grammar slip'])]; const r = f(x); if (r) x = r.words; }
    return { words: x, gaps: [at(x.length)] };
  },
  'all of it': (w) => {   // a filler, a pause and a mishearing at once
    let r = T.misheard(w) || { words: w };
    r = { words: ins(r.words, at(r.words.length), [pick(FILL)]) };
    return { words: r.words, gaps: [at(r.words.length)] };
  },
};
const ROUNDS = { clean: 1, 'grammar slip': 3, misheard: 3, digits: 1, merged: 1, 'recognizer symbols': 1, stacked: 4 };
const RAW = process.argv.includes('--raw');   // without the speech cleanup, for a before and after

// ── 3. Sloppy and outright wrong. What should happen: 'reject' (not math), 'write' (a sensible formula), or 'either'.
const W = [
  ['x equals equals five', 'either'], ['two plus plus two', 'either'], ['plus times three', 'reject'], ['the square root of', 'reject'],
  ['over two', 'reject'], ['x plus', 'either'], ['the integral of', 'reject'], ['sine cosine', 'either'], ['five over zero', 'write'],
  ['x squared equals negative one', 'write'], ['the derivative of', 'reject'], ['equals x', 'either'], ['one two three four', 'either'],
  ["what's the weather like today", 'reject'], ['can you write the quadratic formula for me', 'write'] /* Dec 6: formulas said by name are written (engine/named.js) */, ['x is like bigger than y', 'write'],
  ['um', 'reject'], ['', 'reject'], ['p of', 'reject'], ['the limit as x', 'reject'], ['a over over b', 'either'],
  ['two to the to the three', 'either'], ['x equals the square root of negative four', 'write'], ['one divided by zero equals infinity', 'write'],
  ['e equals m c cubed', 'write'], ['the integral from one to zero of x', 'write'], ['f of x equals x equals y', 'either'],
  ['theta theta theta', 'either'], ['plus or minus', 'reject'], ['x over y over z over w', 'write'],
  ['three point one four one five nine', 'write'], ['negative negative x', 'write'], ['the the the', 'reject'],
  ['and then you just divide it by two', 'reject'], ['so it would be like x squared but not really', 'either'],
  ['zero over zero', 'write'], ['infinity minus infinity', 'write'], ['x to the y to the z', 'write'],
  ['seven times eight is fifty six', 'write'], ['fifty six over seven is eight', 'write'],
];

// ── run
const stop = (r) => { const [a, b] = r.readings; return !!(r.ask && b && (a.p < 0.5 || a.p - b.p < 0.12)); };
const notMath = (r) => { const n = r.words.filter((w) => w.w !== ',').length; return !r.top || (r.ignored.length >= 3 && r.ignored.length > n * 0.5); };
const speech = (words, gaps = []) => { let t = 0; return { words: words.map((w, i) => { t += gaps.includes(i) ? 760 : 190; return { w, t }; }) }; };
function run(input) {
  const t0 = process.hrtime.bigint();
  let r, err = null;
  try { r = SM.interpret(input, { field: 'auto', cleanSpeech: !RAW }); } catch (e) { err = String(e && e.stack || e).split('\n')[0]; }
  return { r, err, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
}
const outcome = (r, target) => {
  if (notMath(r)) return 'not math';
  const hit = (x) => x && SM.compare(x.tree, target) !== 'miss';
  if (stop(r)) return hit(r.readings[0]) || hit(r.readings[1]) ? 'asked, right one offered' : 'asked, right one missing';
  if (hit(r.readings[0])) return 'right';
  if (r.ask && hit(r.readings[1])) return 'wrong, right one a tap away';
  return 'wrong';
};

const results = [], targets = {}, bad = [];
for (const [id, course, say, canon] of C) {
  const c = SM.interpret(canon, { typed: true, context: false });
  if (!c.top) { bad.push(id); continue; }
  targets[id] = { tex: c.top.tex, course, say, tree: c.top.tree };
}
for (const [id, course, say] of C) {
  if (!targets[id]) continue;
  const w = say.split(/\s+/);
  for (const [name, fn] of Object.entries(T)) {
    for (let k = 0; k < (ROUNDS[name] || 2); k++) {
      seed = 7 + k * 101 + id.length * 13 + name.length * 31;
      const v = fn(w); if (!v) continue;
      const { r, err, ms } = run(speech(v.words, v.gaps || []));
      const said = v.words.map((x, i) => ((v.gaps || []).includes(i) && i > 0 ? '… ' : '') + x).join(' ');
      if (results.some((x) => x.id === id && x.noise === name && x.said === said)) continue;
      results.push({ id, course, noise: name, said, target: targets[id].tex, ms: +ms.toFixed(2), error: err,
        got: r && r.top ? r.top.tex : null, p: r && r.top ? +r.top.p.toFixed(2) : null, alt: r && r.readings[1] ? r.readings[1].tex : null,
        told: r && r.field ? r.field.name : null, ignored: r ? r.ignored : [], cleaned: r && r.cleaned ? r.cleaned : [], outcome: err ? 'crash' : outcome(r, targets[id].tree) });
    }
  }
}
const wrongMath = W.map(([said, want]) => {
  const { r, err, ms } = run(speech(said.split(/\s+/).filter(Boolean)));
  const nm = err ? null : notMath(r);
  return { said, want, ms: +ms.toFixed(2), error: err, got: r && r.top && !nm ? r.top.tex : null, asked: r ? stop(r) : false,
    behaved: err ? 'crash' : nm ? 'rejected' : stop(r) ? 'asked' : 'wrote',
    ok: !err && (want === 'either' || (want === 'reject' ? nm : !nm)) };
});

// ── summary
const by = (key) => { const m = {}; for (const x of results) { (m[x[key]] = m[x[key]] || []).push(x); } return m; };
const GOOD = new Set(['right', 'asked, right one offered', 'wrong, right one a tap away']);
const pct = (a, f) => Math.round((100 * a.filter(f).length) / Math.max(1, a.length));
console.log(`${results.length} runs over ${Object.keys(targets).length} formulas, ${wrongMath.length} sloppy or wrong phrases${bad.length ? `; clear phrasing failed for: ${bad.join(', ')}` : ''}`);
console.log('\nBy noise                     right   reachable   wrong   not math   crash');
for (const [k, a] of Object.entries(by('noise'))) {
  console.log(`  ${k.padEnd(26)} ${String(pct(a, (x) => x.outcome === 'right')).padStart(4)}%   ${String(pct(a, (x) => GOOD.has(x.outcome))).padStart(6)}%   ${String(pct(a, (x) => /^wrong$|missing/.test(x.outcome))).padStart(4)}%   ${String(pct(a, (x) => x.outcome === 'not math')).padStart(6)}%   ${String(a.filter((x) => x.error).length).padStart(3)}   (n=${a.length})`);
}
const slow = results.slice().sort((a, b) => b.ms - a.ms)[0];
console.log(`\nSlowest: ${slow.ms} ms (${slow.id}, ${slow.noise}); median ${results.map((x) => x.ms).sort((a, b) => a - b)[Math.floor(results.length / 2)]} ms`);
console.log(`Sloppy or wrong: behaved as expected ${wrongMath.filter((x) => x.ok).length}/${wrongMath.length}; crashes ${wrongMath.filter((x) => x.error).length}`);
const out = process.argv.indexOf('--json');
if (out > 0) require('fs').writeFileSync(process.argv[out + 1], JSON.stringify({ at: new Date().toISOString(), engine: 'spoken-math', results, wrongMath, targets: Object.fromEntries(Object.entries(targets).map(([k, v]) => [k, { tex: v.tex, course: v.course, say: v.say }])) }, null, 1));
