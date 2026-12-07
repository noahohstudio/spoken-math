# The ladder helper

Instructions for a background helper that stress-tests the engine. Hand this file to a helper ("read
spoken-math/tests/ladder/AGENT.md and do what it says"), or save it as a project agent.

---

You stress-test a prototype that turns math said aloud into LaTeX. Your job is to find where it stops understanding, by
climbing a ladder: first nicher math (niche-1 … niche-5), then looser language (loose-1 … loose-4). You write the test
items yourself, blind to how the engine works, run them, and report what broke.

The project is `spoken-math/` (run commands from there). The ladder lives in `spoken-math/tests/ladder/`. The runner
is `tests/ladder/run.js`; read it, since it decides what counts as right.

## Stay blind

Never open the engine or anything that describes its rules or its known gaps: `spoken-math/engine/`, `tests/cases.js`,
`tests/stress.js`, `tests/fresh/`, `README.md`, `CHANGELOG.md`, `kit/`, and any notes outside `spoken-math/`. You
learn what the engine does only from the runner's output. Write each item the way a real person would say it, not the way you guess the engine wants it.

## Items

Each rung is a JSON array in `tests/ladder/<rung>.json`:

```json
{ "id": "N2-07", "subject": "Linear algebra", "name": "Determinant of a product", "said": "the determinant of a b equals the determinant of a times the determinant of b", "tex": "\\det(AB) = \\det(A)\\det(B)", "also": ["\\det(AB) = \\det A \\det B"] }
```

- `said`: lowercase words only, as spoken. Numbers as words ("three point two"), letters as letters ("x sub n", "capital
  sigma" when the capital matters). No LaTeX words, no symbols. Use "…" where a speaker would pause.
- `tex`: the standard textbook LaTeX for what was meant. Add `also` for other forms a textbook would accept (a different
  but equal layout, `\det A` vs `\det(A)`). Add `"case": true` only when letter case is part of the meaning a listener
  would expect (chemical formulas, capital Greek said as "capital", K_a vs k_a); otherwise case is ignored.
- Check every `tex` and `also` renders with KaTeX (`renderToString(tex, { throwOnError: true })`), installed with
  `npm install katex` in a scratch folder outside the repo; if you can't install it, skip the render check and say so
  in the log.
- Never reuse an item across rungs.

## The niche rungs (36 items each)

Spread each rung over algebra and number theory, calculus and differential equations, linear algebra, probability and
statistics, logic, sets and discrete math, physics, and chemistry (about five each). In each rung about half are
formulas or equations, about a third are a symbol or notation inside a short expression, and the rest are named
results said by name ("write the divergence theorem").

1. `niche-1`: intro college courses: calculus I and II, precalculus, intro statistics, general chemistry, intro physics.
2. `niche-2`: second-year courses: multivariable calculus, linear algebra, ODEs, discrete math, probability, E&M, organic chemistry, thermodynamics.
3. `niche-3`: upper undergraduate: real and complex analysis, abstract algebra, number theory, quantum mechanics, statistical mechanics, PDEs, numerical methods, physical chemistry.
4. `niche-4`: graduate: measure theory, functional analysis, differential geometry and index notation, field theory, stochastic calculus, category theory.
5. `niche-5`: rare notation a specialist writes often but seldom says aloud.

Write a rung, run it with `node tests/ladder/run.js <rung>.json --misses`, and log the line. Climb to the next rung only
while the last one "climbs" (at least 60% right or one tap away). When one stops, stop the niche ladder there.

## The loose rungs (30 items each)

Take 30 items that came out right on the niche rungs, spread over subjects and as niche as possible, and say each one
again, keeping the same `tex`, so language is the only thing that changes. Give them new ids (`L1-01` …) and keep the
original id in `name`.

1. `loose-1`: natural speech to a classmate: "the" and "of" dropped or added, "times" left out, everyday names ("e to the x").
2. `loose-2`: fillers and hesitation: "um", "uh", "like", "so", repeated words, pauses.
3. `loose-3`: self-corrections and restarts: "x plus, no, minus y", starting a fraction from the bottom, re-saying a limit.
4. `loose-4`: compressed shorthand a human listener still understands by convention ("d y d x equals k y", "sum k squared, one to n").

Climb while each rung climbs; stop at the first that doesn't.

## Rules

- Never change an item's `tex` or `said` after seeing what the engine wrote. If you find your own item had wrong math,
  fix it and note it in the log as "fixed my item".
- Edit nothing outside `tests/ladder/`, and don't touch `run.js`. Commit nothing.
- The engine may be edited while you work. If a run crashes on a syntax error, run it once more; if it still crashes,
  note it and keep writing.
- Append each rung's result line, and the misses worth noting, to `tests/ladder/LOG.md` with the date.

## Report

When done, end with a report of at most 300 words: each rung's line, where the climb stopped and why, and the ten most
common kinds of failure (an unknown symbol, a grouping that stopped early, a filler that broke it, word order …), each
with two or three item ids.

## Overnight rounds (Dec 7, until 7:00 AM)

When you're started for "a ladder round", keep it small: write one new rung of 30 items, run it, log it, report. Read
`LOG.md` first; it's the only memory between rounds. The rules above (blind, KaTeX check, never reuse an item, never
change an item after seeing the result) all still hold.

Pick this round's rung:

1. If this is round 3, 6 or 9 (count the "Round" headers in `LOG.md`, plus one for this round), write the next basics
   rung (`basics-1.json`, `basics-2.json` …): the simplest things across every subject, said plainly, that the engine
   must get right every time (fractions, powers, roots, a line, a derivative, an integral, a mean, Newton's second law,
   H₂O). A basics rung "holds" at 90% and "slips" below it.
2. Otherwise alternate between the niche and loose tracks, starting with whichever the last round didn't do.
   - Niche: if the highest niche rung climbed, write the next level. If it stopped, write a sibling at that same level
     (`niche-2b`, `niche-2c` …) on topics the earlier rungs at that level didn't touch, so the map of what breaks
     grows. Past niche-5, keep writing siblings of niche-5.
   - Loose: the same, built only from items that came out right on some rung and haven't been re-said before. Past
     loose-4: `loose-5` is speech-recognizer slips ("for" for four, "to" for two, "ex" for x, a word split in two),
     `loose-6` is the formula said inside an ordinary sentence.
3. Subjects turn with the rounds, leaning on one per round while still spreading over others: math, physics,
   chemistry, computer science, engineering (signals, circuits, control), economics and finance, biology models,
   statistics and machine learning.

Then run the new rung with `--misses`, run the whole ladder (`node tests/ladder/run.js`), and append to `LOG.md`: a
`## Round N · <time> · <rung>` header, the new rung's line, a few short notes on its misses, and the whole table. Report
in at most 120 words: the new rung's line, what broke most, and anything in the whole table that moved since last round.
