// The ladder: rungs of math said aloud, each nicher (niche-1 … niche-5) or looser (loose-1 … loose-4) than the last.
// Items are written blind to the engine: { id, subject, name, said, tex, also?: [other right LaTeX], case?: true }.
// Each is judged on the LaTeX it writes, compared after tidying (spacing, \left/\right, braces round one character,
// \text/\mathrm wrappers); letters compare without case unless the item says case matters (chemistry, capital Greek).
//   node tests/ladder/run.js                      every rung, in order
//   node tests/ladder/run.js niche-2.json --misses --json out.json --gate 0.6
// A rung "climbs" when right, or one tap away, reaches the gate (default 60%). A basics rung (basics-1 …: the simplest
// things, said plainly) "holds" at 90% or more and "slips" below it.
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
const SM = process.env.ENGINE ? require(path.resolve(process.env.ENGINE)) : require(path.join(ROOT, 'engine/engine.js'));
SM.setLibrary(require(path.join(ROOT, 'engine/formulas.js')).formulas);
if (SM.setNamed) SM.setNamed(require(path.join(ROOT, 'engine/named.js')).named);   // as the page does

const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const flag = (k) => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
const jsonOut = opt('--json'), gate = +(opt('--gate') || 0.6), misses = flag('--misses');
const order = (f) => { const m = /(basics|niche|loose)-(\d+)/.exec(f); return m ? { basics: -100, niche: 0, loose: 100 }[m[1]] + +m[2] : 999; };
const files = (args.length ? args.map((f) => path.resolve(__dirname, f)) : fs.readdirSync(__dirname).filter((f) => /\.json$/.test(f)).map((f) => path.join(__dirname, f)))
  .sort((a, b) => order(a) - order(b) || a.localeCompare(b));

const tidy = (s, cased) => {
  let t = String(s || '')
    .replace(/\{\}/g, '').replace(/\\left|\\right|\\displaystyle|\\limits|\\big|\\Big|\\bigg|\\Bigg/g, '')
    .replace(/\\[,;!:]|\\quad|\\qquad|~/g, '').replace(/\\ /g, '')
    .replace(/\\[dt]frac/g, '\\frac').replace(/\\(?:operatorname|mathrm|text|textrm|rm)\{([^{}]*)\}/g, '$1')
    .replace(/\\mathrm\{d\}/g, 'd').replace(/\\varepsilon/g, '\\epsilon').replace(/\\varphi/g, '\\phi')
    .replace(/\\neq\b/g, '\\ne').replace(/\\leq\b/g, '\\le').replace(/\\geq\b/g, '\\ge').replace(/\\to\b/g, '\\rightarrow')
    .replace(/\\lbrace/g, '\\{').replace(/\\rbrace/g, '\\}').replace(/\\lvert|\\rvert/g, '|').replace(/\\lVert|\\rVert/g, '\\|')
    .replace(/\^\{?\\prime\}?/g, "'").replace(/\\ast\b/g, '*').replace(/\\colon/g, ':').replace(/\\dots[cbo]?|\\ldots|\\cdots/g, '\\dots');
  // letters lose their case before spaces go, so "\Delta U" isn't read as one command; command names keep theirs
  if (!cased) t = t.replace(/(?<!\\[A-Za-z]*)[A-Z]/g, (c) => c.toLowerCase());
  t = t.replace(/\s+/g, '');
  for (let k = 0; k < 3; k++) t = t.replace(/(?<!\\)\{(\\[A-Za-z]+|[^{}\\])\}/g, '$1');
  return t;
};
const same = (got, it) => !!got && [it.tex, ...(it.also || [])].some((w) => tidy(w, it.case) === tidy(got, it.case));

function speech(said) {   // "…" is a pause, as in the fresh test
  const parts = said.replace(/\s*…\s*/g, ' … ').split(/\s+/).filter(Boolean);
  let t = 0, gap = false; const words = [];
  for (const w of parts) { if (w === '…' || w === '...') { gap = true; continue; } t += gap ? 760 : 190; gap = false; words.push({ w, t }); }
  return { words };
}
const stop = (r) => { const [a, b] = r.readings; return !!(r.ask && b && (a.p < 0.5 || a.p - b.p < 0.12)); };
const notMath = (r) => { const n = r.words.filter((w) => w.w !== ',').length; return !r.top || !r.top.tex || (r.ignored.length >= 3 && r.ignored.length > n * 0.5); };
function outcome(r, it) {
  if (notMath(r)) return 'nothing';
  const hit = (x) => x && same(x.tex, it);
  if (stop(r)) return hit(r.readings[0]) || hit(r.readings[1]) ? 'asked, offered' : 'asked, missing';
  if (hit(r.readings[0])) return 'right';
  if (r.ask && hit(r.readings[1])) return 'one tap away';
  return 'wrong';
}
const GOOD = ['right'], NEAR = ['right', 'asked, offered', 'one tap away'];

const all = [];
console.log('Ladder: math said aloud, nicher then looser, written blind to the engine. Gate ' + Math.round(gate * 100) + '% right or one tap away.');
for (const f of files) {
  const rung = path.basename(f, '.json'), items = JSON.parse(fs.readFileSync(f, 'utf8'));
  const rows = items.map((it) => {
    let r = null, err = null;
    try { r = SM.interpret(speech(it.said), { field: 'auto' }); } catch (e) { err = String(e.message || e); }
    const o = err ? 'crash' : outcome(r, it);
    return { rung, id: it.id, subject: it.subject, name: it.name, said: it.said, want: it.tex, got: r && r.top ? r.top.tex : null, alt: r && r.readings[1] ? r.readings[1].tex : null, outcome: o, err };
  });
  all.push(...rows);
  const n = rows.length, c = (set) => rows.filter((x) => set.includes(x.outcome)).length, pct = (k) => String(Math.round((100 * k) / n)).padStart(3) + '%';
  const near = c(NEAR) / n, bar = /^basics/.test(rung) ? Math.max(gate, 0.9) : gate;   // the basics must all but always be right
  console.log(`  ${rung.padEnd(9)} ${pct(c(GOOD))} right · ${pct(c(NEAR))} right or one tap away · ${String(c(['nothing'])).padStart(2)} nothing · ${c(['crash'])} crashes (n=${n})  ${near >= bar ? (bar > gate ? 'holds' : 'climbs') : (bar > gate ? 'slips' : 'stops here')}`);
  if (misses) rows.filter((x) => !NEAR.includes(x.outcome)).forEach((x) => console.log(`      ${x.id.padEnd(8)} ${x.outcome.padEnd(14)} ${x.said.slice(0, 70).padEnd(70)} want ${x.want}  got ${x.got || '—'}`));
}
if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(all, null, 1));
