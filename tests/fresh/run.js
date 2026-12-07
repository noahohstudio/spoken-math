// The fresh test: 390 phrasings written by people who never saw the engine's code, each with the formula they meant.
// Sets A (natural), B (messy), C (tricky), D and E (talk around a formula, structure said after its parts), F (a mixed
// week of classes, written last). Some sets have been used to shape fixes since; see the README for which.
//   node tests/fresh/run.js          a summary by set
//   node tests/fresh/run.js -v       and every miss
const { execFileSync } = require('child_process');
const path = require('path');
const HERE = __dirname;
const SETS = { A: 'natural', B: 'messy', C: 'tricky', D: 'around / after', E: 'around / after', F: 'a mixed week' };
const out = JSON.parse(execFileSync(process.execPath, [path.join(HERE, 'judge.js'), ...Object.keys(SETS).map((k) => path.join(HERE, k + '.json'))], { maxBuffer: 64e6, env: process.env }).toString());
const scored = out.filter((r) => r.outcome !== 'no target');
const GOOD = new Set(['right', 'asked, right one offered', 'wrong, right one a tap away']);
const pct = (a, n) => Math.round((100 * a) / Math.max(1, n));
const line = (xs) => { const right = xs.filter((r) => r.outcome === 'right').length, reach = xs.filter((r) => GOOD.has(r.outcome)).length, blank = xs.filter((r) => r.outcome === 'not math').length;
  return `${String(pct(right, xs.length)).padStart(3)}% right with no check · ${String(pct(reach, xs.length)).padStart(3)}% right or one tap away · ${blank} written as nothing (n=${xs.length})`; };
console.log('Fresh test, phrasings written blind to the engine');
for (const k of Object.keys(SETS)) console.log(`  ${k} ${SETS[k].padEnd(15)} ${line(scored.filter((r) => r.set === k))}`);
console.log(`  all               ${line(scored)}`);
const crashes = out.filter((r) => r.outcome === 'crash').length;
console.log(`  crashes: ${crashes}`);
if (process.argv.includes('-v')) for (const r of scored.filter((x) => x.outcome !== 'right')) console.log(`\n${r.id} [${r.outcome}] ${r.said}\n   meant ${r.tex}\n   wrote ${r.got || '(nothing)'}`);
process.exitCode = crashes ? 1 : 0;
