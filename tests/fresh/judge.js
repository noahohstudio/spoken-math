// Fresh test: phrasings written blind to the engine, judged by the engine's own compare.
// The writers give the meaning as LaTeX; tex2canon turns that LaTeX into the engine's explicit phrasing
// ("the fraction … over … end fraction", "the quantity … end quantity"), which reads one way and defines the target.
//   node judge.js A.json B.json C.json > results.json
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
// TSM defines the targets and judges; SM is the engine under test (ENGINE=path to try another copy), with the course
// setting FIELD (default 'auto', as the page uses it)
const TSM = require(path.join(ROOT, 'engine/engine.js'));
TSM.setLibrary(require(path.join(ROOT, 'engine/formulas.js')).formulas);
const SM = process.env.ENGINE ? require(path.resolve(process.env.ENGINE)) : TSM;
if (process.env.ENGINE) SM.setLibrary(require(path.join(ROOT, 'engine/formulas.js')).formulas);
if (SM.setNamed) SM.setNamed(require(path.join(ROOT, 'engine/named.js')).named);   // as the page does
const FIELD = process.env.FIELD || 'auto';

// ── LaTeX → tokens
function lex(s) {
  const out = []; let i = 0;
  s = s.replace(/\\left|\\right|\\displaystyle|\\limits/g, '').replace(/\\(?:,|;|!|:|quad|qquad)\s*d([a-zA-Z])\b/g, ' \\DIFF$1 ')
    .replace(/\\mathrm\{d\}([a-zA-Z])/g, ' \\DIFF$1 ').replace(/\\(?:,|;|!|:|quad|qquad| )/g, ' ');
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    let m;
    if ((m = /^\\DIFF([a-zA-Z])/.exec(s.slice(i)))) { out.push({ t: 'diff', v: m[1] }); i += m[0].length; continue; }
    if ((m = /^\\([A-Za-z]+)/.exec(s.slice(i)))) { out.push({ t: 'cmd', v: m[1] }); i += m[0].length; continue; }
    if ((m = /^\\([{}|])/.exec(s.slice(i)))) { out.push({ t: 'sym', v: m[1] === '|' ? '|' : m[1] === '{' ? '(' : ')' }); i += 2; continue; }
    if ((m = /^(\d+(?:\.\d+)?|\.\d+)/.exec(s.slice(i)))) { out.push({ t: 'num', v: m[1] }); i += m[0].length; continue; }
    if (/[A-Za-z]/.test(c)) { out.push({ t: 'let', v: c }); i++; continue; }
    out.push({ t: 'sym', v: c }); i++;
  }
  return out;
}

// ── tokens → tree
const GREEK = 'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega'.split(' ');
const FUNCS = { sin: 'sine', cos: 'cosine', tan: 'tangent', sec: 'secant', csc: 'cosecant', cot: 'cotangent', arcsin: 'arc sine', arccos: 'arc cosine',
  arctan: 'arc tangent', sinh: 'hyperbolic sine', cosh: 'hyperbolic cosine', tanh: 'hyperbolic tangent', ln: 'natural log', log: 'log' };
const RELS = { '=': 'equals', '<': 'is less than', '>': 'is greater than', le: 'is less than or equal to', leq: 'is less than or equal to', ge: 'is greater than or equal to',
  geq: 'is greater than or equal to', ne: 'is not equal to', neq: 'is not equal to', approx: 'is approximately equal to', propto: 'is proportional to' };
const BINS = { '+': 'plus', '-': 'minus', pm: 'plus or minus', mp: 'minus or plus', cdot: 'times', times: 'times', '*': 'times', mid: 'given', cap: 'intersect', cup: 'union', '/': '/', to: 'approaches', rightarrow: 'approaches' };
const FN_LETTERS = new Set(['f', 'g', 'h', 'F', 'G', 'H', 'P', 'Q', 'L', 'N', 'y', 'u', 'v', 'x', 'p', 'q', 'r', 's']);
const ALWAYS_FN = new Set(['f', 'g', 'h', 'F', 'G', 'H', 'P', 'L', 'N']);
class Bad extends Error {}

function parse(src) {
  const T = lex(src); let k = 0;
  const peek = (o = 0) => T[k + o], next = () => T[k++];
  const isSym = (v, o = 0) => peek(o) && peek(o).t === 'sym' && peek(o).v === v;
  const isCmd = (v, o = 0) => peek(o) && peek(o).t === 'cmd' && peek(o).v === v;
  const expect = (v) => { if (!isSym(v)) throw new Bad('expected ' + v + ' at ' + k); k++; };
  function braced() { // {…} or a single token
    if (isSym('{')) { k++; const e = seq(['}']); expect('}'); return e; }
    return atom(true);
  }
  function opOf(tok) {
    if (!tok) return null;
    if (tok.t === 'sym' && (RELS[tok.v] || BINS[tok.v])) return tok.v;
    if (tok.t === 'cmd' && (RELS[tok.v] || BINS[tok.v])) return tok.v;
    return null;
  }
  // a flat list: operand (op operand)*, juxtaposed operands become 'jux'
  function seq(stops, tight) {
    const items = []; let wantOperand = true;
    while (k < T.length) {
      const t = peek();
      if (t.t === 'sym' && stops.includes(t.v)) break;
      if (t.t === 'diff' && stops.includes('diff')) break;
      if (t.t === 'cmd' && stops.includes(t.v)) break;
      const op = opOf(t);
      if (op && !(wantOperand && (op === '-' || op === '+' || op === 'pm'))) {
        if (tight && (op !== 'cdot' && op !== 'times')) break;
        k++; items.push({ op }); wantOperand = true; continue;
      }
      if (op && wantOperand) { k++; items.push({ unary: op === '-' ? 'neg' : op === 'pm' ? 'pm' : 'pos' }); continue; }
      if (t.t === 'sym' && t.v === '|' && !wantOperand && stops.includes('|')) break;
      if (!wantOperand) items.push({ op: 'jux' });
      items.push(postfix(atom()));
      wantOperand = false;
    }
    return { t: 'seq', items };
  }
  function postfix(a) {
    for (;;) {
      if (isSym('^')) { k++; const e = braced(); a = (e.t === 'seq' && e.items.length === 1 && e.items[0].t === 'let' && e.items[0].v === 'c' && /^[A-Z]$/.test(a.v || '')) ? { t: 'comp', a } : { t: 'pow', a, b: e }; continue; }
      if (isSym('_')) { k++; a = { t: 'sub', a, b: braced() }; continue; }
      if (isSym('!')) { k++; a = { t: 'fact', a }; continue; }
      if (isSym("'")) { let n = 0; while (isSym("'")) { k++; n++; } a = { t: 'prime', a, n }; continue; }
      if (isSym('(') && (a.t === 'prime' || (a.t === 'let' && FN_LETTERS.has(a.v) && (ALWAYS_FN.has(a.v) || !/[+\-]/.test(peekGroupText()))))) {
        k++; const e = seq([')']); expect(')'); a = { t: 'apply', f: a, x: e }; continue;
      }
      return a;
    }
  }
  function peekGroupText() { // the text inside the next (…), to tell f(x) from x(x+1)
    let d = 0, s = ''; for (let j = k; j < T.length; j++) { const t = T[j]; if (t.t === 'sym' && t.v === '(') d++; if (t.t === 'sym' && t.v === ')') { d--; if (!d) break; } s += t.v; }
    return s.length > 12 ? '+' : (s.match(/[+\-]/) ? (s.includes('h') || s.includes('X') ? '' : '+') : '');
  }
  function atom(single) {
    const t = next(); if (!t) throw new Bad('ran out');
    if (t.t === 'num') return { t: 'num', v: t.v };
    if (t.t === 'let') return { t: 'let', v: t.v };
    if (t.t === 'sym') {
      if (t.v === '(' || t.v === '[') { const close = t.v === '(' ? ')' : ']'; const e = seq([close]); expect(close); return { t: 'group', a: e }; }
      if (t.v === '{') { const e = seq(['}']); expect('}'); return { t: 'group', a: e }; }
      if (t.v === '|') { const e = seq(['|']); expect('|'); return { t: 'abs', a: e }; }
      throw new Bad('stray ' + t.v);
    }
    const c = t.v;
    if (GREEK.includes(c)) return { t: 'let', v: c.toLowerCase() === 'delta' && c === 'Delta' ? 'delta' : c.replace(/^var/, '').toLowerCase() };
    if (c === 'infty') return { t: 'let', v: 'infinity' };
    if (c === 'hbar') return { t: 'let', v: 'h bar' };
    if (c === 'frac' || c === 'dfrac' || c === 'tfrac') {
      const s0 = k, num = braced(), den = braced();
      const txt = (e) => flat(e);
      const n = txt(num), d = txt(den);
      if (n === 'd' && /^d[a-z]$/.test(d)) return { t: 'dop', x: d[1], order: 1, body: single ? null : 'next' };
      if (/^d\^2$/.test(n) && /^d[a-z]\^2$/.test(d)) return { t: 'dop', x: d[1], order: 2, body: 'next' };
      if (/^d[a-zA-Z]$/.test(n) && /^d[a-z]$/.test(d)) return { t: 'dydx', y: n[1], x: d[1], order: 1 };
      if (/^d\^2[a-zA-Z]$/.test(n) && /^d[a-z]\^2$/.test(d)) return { t: 'dydx', y: n[3], x: d[1], order: 2 };
      if (/^partial[a-zA-Z]$/.test(n) && /^partial[a-z]$/.test(d)) return { t: 'pdx', y: n.slice(7), x: d.slice(7), order: 1 };
      if (/^partial\^2[a-zA-Z]$/.test(n) && /^partial[a-z]\^2$/.test(d)) return { t: 'pdx', y: n.slice(9), x: d.slice(7, 8), order: 2 };
      if (n === 'partial' && /^partial[a-z]$/.test(d)) return { t: 'pop', x: d.slice(7), body: 'next' };
      return { t: 'frac', a: num, b: den };
    }
    if (c === 'sqrt') { let n = null; if (isSym('[')) { k++; n = seq([']']); expect(']'); } return { t: 'sqrt', n, a: braced() }; }
    if (c === 'binom') return { t: 'binom', a: braced(), b: braced() };
    if (c === 'bar' || c === 'overline') return { t: 'acc', acc: 'bar', a: braced() };
    if (c === 'hat') return { t: 'acc', acc: 'hat', a: braced() };
    if (c === 'vec') return { t: 'acc', acc: 'vector', a: braced() };
    if (c === 'dot') return { t: 'acc', acc: 'dot', a: braced() };
    if (c === 'tilde') return { t: 'acc', acc: 'tilde', a: braced() };
    if (c === 'mathbb' || c === 'operatorname' || c === 'mathrm' || c === 'text') {
      const e = braced(); const name = flat(e);
      if (name === 'E') { const open = next(); const close = open.v === '[' ? ']' : ')'; const a = seq([close]); expect(close); return { t: 'named', name: 'the expected value of', a }; }
      if (/^Var$/i.test(name)) { const open = next(); const close = open.v === '[' ? ']' : ')'; const a = seq([close]); expect(close); return { t: 'named', name: 'the variance of', a }; }
      if (/^(Cov|SD|sd)$/.test(name)) throw new Bad('named ' + name);
      return { t: 'let', v: name.length === 1 ? name : name.split('').join(' ') };
    }
    if (c === 'exp') { const arg = isSym('(') ? (k++, (() => { const e = seq([')']); expect(')'); return e; })()) : postfix(atom()); return { t: 'pow', a: { t: 'let', v: 'e' }, b: arg }; }
    if (FUNCS[c]) {
      let p = null, base = null;
      for (;;) { if (isSym('^')) { k++; p = braced(); continue; } if (isSym('_')) { k++; base = braced(); continue; } break; }
      let arg;
      if (isSym('(')) { k++; arg = seq([')']); expect(')'); arg = { t: 'group', a: arg }; }
      else arg = seq(['+', '-', '=', '<', '>', ')', ']', '}', '|', 'diff', 'pm', 'le', 'ge', 'leq', 'geq', 'ne', 'approx', 'cdot', 'times', 'mid', 'frac', 'sin', 'cos', 'tan', 'ln', 'log'], true);
      return postfix({ t: 'func', name: c, p, base, a: arg });
    }
    if (c === 'int' || c === 'iint') {
      let lo = null, hi = null;
      for (;;) { if (isSym('_')) { k++; lo = braced(); continue; } if (isSym('^')) { k++; hi = braced(); continue; } break; }
      const body = seq(['diff', ')', ']', '}']); const d = next(); if (!d || d.t !== 'diff') throw new Bad('no dx');
      return { t: 'int', lo, hi, body, x: d.v };
    }
    if (c === 'sum' || c === 'prod') {
      let lo = null, hi = null;
      for (;;) { if (isSym('_')) { k++; lo = braced(); continue; } if (isSym('^')) { k++; hi = braced(); continue; } break; }
      const body = seq(['+', '-', '=', '<', '>', ')', ']', '}', 'le', 'ge', 'approx', 'pm'], false);
      return { t: 'sum', kind: c, lo, hi, body };
    }
    if (c === 'lim') {
      let sub = null; if (isSym('_')) { k++; sub = braced(); }
      const body = seq(['+', '-', '=', '<', '>', ')', ']', '}', 'le', 'ge', 'approx', 'pm'], false);
      return { t: 'lim', sub, body };
    }
    if (c === 'partial') return { t: 'let', v: 'partial' };
    throw new Bad('cmd ' + c);
  }
  const e = seq([]);
  if (k < T.length) throw new Bad('left over at ' + k);
  return e;
}
function flat(e) { // compact text of a small subtree, for spotting d/dx and the like
  if (!e) return '';
  switch (e.t) {
    case 'seq': return e.items.map((x) => (x.op ? (x.op === 'jux' ? '' : x.op) : x.unary ? (x.unary === 'neg' ? '-' : '') : flat(x))).join('');
    case 'let': return e.v === 'partial' ? 'partial' : e.v;
    case 'num': return e.v;
    case 'pow': return flat(e.a) + '^' + flat(e.b);
    case 'group': return '(' + flat(e.a) + ')';
    default: return '?' + e.t;
  }
}

// ── tree → the engine's explicit words
const NUMW = { 2: 'squared', 3: 'cubed' };
const simple = (e) => { // one spoken unit, needs no quantity around it
  if (e.t === 'seq') return e.items.length === 1 && simple(e.items[0]);
  return ['num', 'let', 'acc', 'group', 'abs', 'frac', 'sqrt', 'named', 'dydx', 'pdx'].includes(e.t) || (e.t === 'sub' && simple(e.a) && simple(e.b)) || (e.t === 'apply');
};
const Q = (e) => (simple(e) ? say(e) : 'the quantity ' + say(e) + ' end quantity');
function say(e) {
  switch (e.t) {
    case 'seq': return sayseq(e.items);
    case 'num': return e.v;
    case 'let': return e.v;
    case 'group': return 'the quantity ' + say(e.a) + ' end quantity';
    case 'abs': return 'the absolute value of ' + say(e.a) + ' end absolute value';
    case 'frac': return 'the fraction ' + say(e.a) + ' over ' + say(e.b) + ' end fraction';
    case 'sqrt': {
      const n = e.n ? flat(e.n) : null;
      const head = !n || n === '2' ? 'the square root of' : n === '3' ? 'the cube root of' : n === '4' ? 'the fourth root of' : n === 'n' ? 'the nth root of' : null;
      if (!head) throw new Bad('root ' + n);
      return head + ' ' + say(e.a) + ' end root';
    }
    case 'pow': {
      const b = flat(e.b);
      const base = e.a.t === 'let' || e.a.t === 'num' || e.a.t === 'group' || e.a.t === 'acc' ? say(e.a) : 'the quantity ' + say(e.a) + ' end quantity';
      if (NUMW[b]) return base + ' ' + NUMW[b];
      return base + ' to the ' + Q(e.b).replace(/^the quantity /, 'quantity ') + ' power';
    }
    case 'sub': {
      const b = flat(e.b);
      if (/^[a-zA-Z]{2,}$/.test(b)) return say(e.a) + ' sub ' + b.split('').join(' ');
      return (e.a.t === 'let' || e.a.t === 'acc' ? say(e.a) : 'the quantity ' + say(e.a) + ' end quantity') + ' sub ' + Q(e.b);
    }
    case 'fact': return (e.a.t === 'let' || e.a.t === 'num' ? say(e.a) : e.a.t === 'group' ? say(e.a) : 'the quantity ' + say(e.a) + ' end quantity') + ' factorial';
    case 'comp': return say(e.a) + ' complement';
    case 'prime': return say(e.a) + (e.n === 2 ? ' double prime' : ' prime');
    case 'apply': return say(e.f) + ' of ' + Q(e.x);
    case 'acc': if (e.acc === 'dot') throw new Bad('x dot'); return say(e.a) + ' ' + e.acc;
    case 'named': return e.name + ' ' + Q(e.a);
    case 'binom': return 'the quantity ' + Q(e.a) + ' choose ' + Q(e.b) + ' end quantity';
    case 'dydx': return e.order === 2 ? `d squared ${e.y} d ${e.x} squared` : `d ${e.y} d ${e.x}`;
    case 'pdx': return e.order === 2 ? `partial squared ${e.y} partial ${e.x} squared` : `partial ${e.y} partial ${e.x}`;
    case 'func': {
      let head = FUNCS[e.name];
      if (e.name === 'log' && e.base) head = 'log base ' + say(e.base);
      if (e.p) { const p = flat(e.p); head += p === '2' ? ' squared' : p === '3' ? ' cubed' : p === '-1' ? ' inverse' : ' to the ' + say(e.p) + ' power'; }
      const a = e.a.t === 'group' ? e.a.a : e.a;
      return head + ' of ' + Q(a);
    }
    case 'int': return 'the integral' + (e.lo ? ' from ' + Q(e.lo) + ' to ' + Q(e.hi) : '') + ' of ' + Q(e.body) + ' d ' + e.x;
    case 'sum': {
      const lo = e.lo ? flat(e.lo) : '';
      let range = '';
      if (e.lo) { const m = /^([a-z])=(.+)$/.exec(lo); range = m ? ` from ${m[1]} equals ${say(e.lo.items[2] ? { t: 'seq', items: e.lo.items.slice(2) } : e.lo)} to ${say(e.hi)}` : ' over ' + say(e.lo); }
      return (e.kind === 'prod' ? 'the product' : 'the sum') + range + ' of ' + Q(e.body);
    }
    case 'lim': {
      const items = e.sub.items; const to = items.findIndex((x) => x.op === 'to' || x.op === 'rightarrow');
      return 'the limit as ' + say({ t: 'seq', items: items.slice(0, to) }) + ' approaches ' + say({ t: 'seq', items: items.slice(to + 1) }) + ' of ' + Q(e.body);
    }
    case 'dop': throw new Bad('dop out of sequence');
    case 'pop': throw new Bad('pop out of sequence');
    default: throw new Bad('say ' + e.t);
  }
}
function sayseq(items) {
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const x = items[i];
    if (x.op) {
      if (x.op === 'jux') { const r = items[i + 1], l = items[i - 1]; const plain = (n) => n && (['let', 'num', 'acc'].includes(n.t) || (n.t === 'sub' && n.a.t === 'let') || (n.t === 'pow' && ['let', 'num'].includes(n.a.t)));
        if (!(plain(r) && (plain(l) || (l && ['frac', 'group'].includes(l.t)))) && !(r && (r.t === 'dop' || r.t === 'pop'))) out.push('times'); continue; }
      if (x.op === '/') { // a / b → a fraction of the neighbours
        const a = out.pop(); const b = items[++i]; out.push('the fraction ' + a + ' over ' + say(b) + ' end fraction'); continue;
      }
      out.push(RELS[x.op] || BINS[x.op]); continue;
    }
    if (x.unary) { out.push(x.unary === 'neg' ? 'negative' : x.unary === 'pm' ? 'plus or minus' : ''); continue; }
    if (x.t === 'dop' || x.t === 'pop') { // d/dx applies to what follows, up to the next + − or relation
      const body = []; let j = i + 1; if (items[j] && items[j].op === 'jux') j++;
      while (j < items.length && !(items[j].op && items[j].op !== 'jux' && items[j].op !== 'cdot' && items[j].op !== 'times')) { body.push(items[j]); j++; }
      const head = x.t === 'pop' ? `partial by partial ${x.x}` : x.order === 2 ? `d squared by d ${x.x} squared` : `d by d ${x.x}`;
      out.push(head + ' of ' + Q({ t: 'seq', items: body })); i = j - 1; continue;
    }
    out.push(say(x));
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}
function tex2canon(tex) {
  return say(parse(tex));
}

// ── run
const stop = (r) => { const [a, b] = r.readings; return !!(r.ask && b && (a.p < 0.5 || a.p - b.p < 0.12)); };
const notMath = (r) => { const n = r.words.filter((w) => w.w !== ',').length; return !r.top || (r.ignored.length >= 3 && r.ignored.length > n * 0.5); };
function speech(said) {
  const parts = said.replace(/\s*…\s*/g, ' … ').split(/\s+/).filter(Boolean);
  let t = 0, gap = false; const words = [];
  for (const w of parts) { if (w === '…' || w === '...') { gap = true; continue; } t += gap ? 760 : 190; gap = false; words.push({ w, t }); }
  return { words };
}
function outcome(r, target) {
  if (notMath(r)) return 'not math';
  const hit = (x) => x && TSM.compare(x.tree, target) !== 'miss';
  if (stop(r)) return hit(r.readings[0]) || hit(r.readings[1]) ? 'asked, right one offered' : 'asked, right one missing';
  if (hit(r.readings[0])) return 'right';
  if (r.ask && hit(r.readings[1])) return 'wrong, right one a tap away';
  if (r.readings.slice(1, 4).some(hit)) return 'wrong, right one further down';
  // the speaker named the left side in words ("the force is …") and the engine wrote the right side
  const t = target && target.t === 'group' ? target.a : target;
  if (t && t.t === 'rel' && t.op === '=' && r.readings[0] && TSM.compare(r.readings[0].tree, t.b) !== 'miss') return 'right, without the name';
  return 'wrong';
}
const files = require.main === module ? process.argv.slice(2) : [];
const items = files.flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).map((x) => ({ ...x, set: path.basename(f, '.json') })));
const results = [];
for (const it of items) {
  const row = { id: it.id, set: it.set, course: it.course, name: it.name, said: it.said, tex: it.tex, note: it.trap || (it.messy ? it.messy.join(', ') : '') };
  try {
    row.canon = tex2canon(it.tex);
    const c = TSM.interpret(row.canon, { typed: true, context: false, cleanSpeech: false });
    if (!c.top) throw new Bad('canon unread');
    row.target = c.top.tex; row.targetReadings = c.readings.length;
    let r, err = null; const t0 = Date.now();
    try { r = SM.interpret(speech(it.said), { field: FIELD }); } catch (e) { err = String(e.stack || e).split('\n')[0]; }
    row.ms = Date.now() - t0;
    if (err) { row.outcome = 'crash'; row.error = err; }
    else {
      row.outcome = outcome(r, c.top.tree);
      row.got = r.top ? r.top.tex : null; row.alt = r.readings[1] ? r.readings[1].tex : null; row.p = r.top ? +r.top.p.toFixed(2) : null;
      row.told = r.field ? r.field.name : null; row.cleaned = r.cleaned || []; row.ignored = r.ignored || [];
    }
  } catch (e) { row.outcome = 'no target'; row.error = String(e.message || e); }
  results.push(row);
}
if (require.main === module) process.stdout.write(JSON.stringify(results, null, 1));
module.exports = { tex2canon };
