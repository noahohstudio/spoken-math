// Runs every test phrasing through the engine, typed (speech recognition isn't in the loop), and prints how it did.
//   node tests/run.js          the summary
//   node tests/run.js -v       every phrasing, with the top readings
// Use it before and after changing the engine: the numbers should only go up.
const SM = require('../engine/engine.js');
const { formulas } = require('../engine/formulas.js');
const cases = require('./cases.js');
const verbose = process.argv.includes('-v');

SM.setLibrary(formulas);
SM.setNamed(require('../engine/named.js').named);   // as the page does
const tree = (canon) => { const r = SM.interpret(canon, { typed: true, context: false }); return r.top && r.top.tree; };
const right = (r, t) => !!(r.top && t && SM.compare(r.top.tree, t) !== 'miss');
const inCheck = (r, t) => r.readings.slice(0, 3).some((x) => SM.compare(x.tree, t) !== 'miss');
// The page stops to ask only when it can't tell (best under even odds, or the two best within 0.12); otherwise it
// writes its best and offers the second for one tap. "No check" below means it didn't stop to ask.
const needsAsk = (r) => { const [a, b] = r.readings; return !!(r.ask && b && (a.p < 0.5 || a.p - b.p < 0.12)); };
const reachable = (r, t) => right(r, t) || !!(r.ask && r.readings[1] && SM.compare(r.readings[1].tree, t) !== 'miss');
const pct = (a) => (a.length ? `${Math.round((100 * a.filter(Boolean).length) / a.length)}%` : '–');
const show = (ok, label, text, r) => {
  if (!verbose && ok) return;
  console.log(`  ${ok ? ' ok' : r.ask ? 'ASK' : 'BAD'} ${label.padEnd(12)} "${text}"`);
  r.readings.slice(0, 3).forEach((x) => console.log(`        ${String(Math.round(x.p * 100)).padStart(3)}%  ${x.tex}`));
};

// 1. Known formulas, said naturally: with their field on, and with context off
const clear = [], withCtx = [], noAsk = [], noCtx = [], byField = {};
for (const f of formulas) {
  const t = tree(f.canon);
  clear.push(!!t);
  if (!t) { console.log('  canon does not parse:', f.id); continue; }
  for (const s of f.say) {
    const a = SM.interpret(s, { typed: true, field: f.field });
    const b = SM.interpret(s, { typed: true, context: false });
    withCtx.push(right(a, t)); noAsk.push(right(a, t) && !needsAsk(a)); noCtx.push(right(b, t));
    (byField[f.field] = byField[f.field] || []).push(right(a, t) && !needsAsk(a));
    show(right(a, t) && !needsAsk(a), f.id, s, a);
  }
}

// 1b. Nobody picks a course: does the engine tell it from the words alone (no history), and still get it right?
const told = [], autoRight = [];
for (const f of formulas) {
  const t = tree(f.canon); if (!t) continue;
  for (const s of f.say) {
    const a = SM.interpret(s, { typed: true, field: 'auto' });
    told.push(a.field.name === f.field); autoRight.push(right(a, t) && !needsAsk(a));
    if (verbose && a.field.name !== f.field) console.log(`  course ${f.id}: told ${a.field.name}, is ${f.field}`);
  }
}

// 2. Drills: cued ones should settle; uncued ones should ask, with the meaning among the options
const cued = (s) => /,|quantity|all |end |power|fraction|paren/.test(s);
const dCued = [], dAsk = [], dInCheck = [];
for (const d of cases.drills) {
  const t = tree(d.canon);
  for (const s of d.say) {
    const r = SM.interpret(s, { typed: true, field: 'All' });
    if (cued(s)) { dCued.push(right(r, t) && !needsAsk(r)); show(right(r, t) && !needsAsk(r), d.id, s, r); }
    else { dAsk.push(needsAsk(r)); dInCheck.push(reachable(r, t)); show(reachable(r, t), d.id, s, r); }
  }
}

// 3. The lecture: as a professor said it
const lec = [];
for (const l of cases.lecture) {
  const t = tree(l.canon);
  for (const s of l.say) { const r = SM.interpret(s, { typed: true, field: 'All' }); lec.push(right(r, t) && !needsAsk(r)); show(right(r, t) && !needsAsk(r), l.id, s, r); }
}

// 4. Say the format
SM.setFormats(cases.mine);
const fHeard = [], fRight = [], fClean = [];
for (const c of cases.formats) {
  const f = c.item && formulas.find((x) => x.id === c.item);
  const r = SM.interpret(c.say, { typed: true, field: f ? f.field : 'All' });
  const heard = r.format ? r.format.format : null;
  if (c.format) { fHeard.push(heard === c.format); fRight.push(right(r, tree(f.canon)) && !needsAsk(r)); show(heard === c.format && right(r, tree(f.canon)) && !needsAsk(r), `as ${c.format}`, c.say, r); }
  else { fClean.push(!heard); show(!heard, 'no format', c.say, r); }
}

console.log('\nKnown formulas');
console.log(`  clear phrasings parse ............ ${pct(clear)}`);
console.log(`  said naturally, field on ......... ${pct(withCtx)} right, ${pct(noAsk)} with no check`);
console.log(`  said naturally, context off ...... ${pct(noCtx)} right`);
Object.entries(byField).forEach(([k, v]) => console.log(`    ${k.padEnd(12)} ${pct(v)} right with no check (n=${v.length})`));
console.log(`  no course picked: told the course ${pct(told)}, right with no check ${pct(autoRight)} (n=${told.length})`);
console.log('Drills (same words, two meanings)');
console.log(`  with a pause or grouping word .... ${pct(dCued)} settle with no check (n=${dCued.length})`);
console.log(`  with no cue ...................... stops to ask ${pct(dAsk)}; the meaning written or one tap away ${pct(dInCheck)} (n=${dAsk.length})`);
console.log('The lecture (as a professor said it)');
console.log(`  right with no check .............. ${pct(lec)} (n=${lec.length})`);
console.log('Say the format');
console.log(`  heard ............................ ${pct(fHeard)} (n=${fHeard.length})`);
console.log(`  formula still right .............. ${pct(fRight)}`);
console.log(`  "as" in the math left alone ...... ${pct(fClean)} (n=${fClean.length})`);

// 5. Corrections we tell people work, said the way we tell them ("fix a slip before you let go")
const PROMISES = [
  ['three x plus eight y equals twenty four, wait, sorry, five y instead of eight y', 'three x plus five y equals twenty four'],
  ['3x + 8y = 24, wait, sorry, 5y instead of 8y', 'three x plus five y equals twenty four'],
  ['eta equals T sub H minus T sub C, no, all over T sub H', 'eta equals the fraction T sub H minus T sub C over T sub H end fraction'],
];
const kept = PROMISES.map(([s, canon]) => { const r = SM.interpret(s, { typed: true, field: 'All' }); const ok = right(r, tree(canon)) && !needsAsk(r); show(ok, 'promise', s, r); return ok; });
console.log('Corrections we tell people work');
console.log(`  kept ............................. ${kept.filter(Boolean).length} of ${kept.length}`);
