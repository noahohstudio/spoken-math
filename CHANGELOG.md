# Changelog

## 0.4.0 · December 7, 2026

Self-corrections, grouping, units, chemistry, and formulas asked for by name.

**Self-corrections**
- The fix replaces only what it should. One word changed ("two a c … no, four a c"), a restart ("q equals m c t … no,
  q equals m c delta t"), the end said again with a new front ("m v squared over two … no, one half m v squared"), a
  sign ("minus … no … plus"), a relation ("gives … i should say yields").
- "Wait, sorry, 5y instead of 8y" changes only that term, wherever it was said; "five y, not eight y" after a marker
  works the same, and so does "p transpose … the inverse instead".
- Words that take something back: "scratch that", "strike that", "never mind", "cancel that", "nope", "my bad", "start
  over", "go back", "hold on", "make it". "Backwards", "upside down" and "flip that" reorder what was said.
- "No, all over T sub H" regroups instead of replacing anything, and "no, flip it" still flips.
- Not taken for corrections: a reason said aloud ("no, the minus doesn't belong"), "i mean" as talk ("like i mean"),
  "make that negative". "Twenty four … no, five" is 5, not 25.

**Grouping**
- "x minus mu over sigma" is the z-score, (x − μ)/σ; "over sigma over root n" divides by σ/√n.
- "n plus k minus one choose k" is C(n + k − 1, k), and Pascal's rule keeps both terms.
- "times" can reach a power after it ("a k to the alpha l to the one minus alpha"); "n times n minus one times n minus
  two" is written n(n − 1)(n − 2), with a check; "the quantity p minus one times the quantity q minus one" is
  (p − 1)(q − 1).
- "A fraction with sigma on the bottom and x minus mu on top."
- Readings nobody writes now lose: "delta sub i j" is δ_ij, not δ_i · j; "y sub n plus one equals …" is y_{n+1}; "one
  plus r to the n" compounds, (1 + r)^n; and nothing is raised to the power 1 or multiplied by a bare 1.

**New things it writes**
- Formulas by name: 476 of them in `engine/named.js` ("the quadratic formula", "gauss's law", "henderson
  hasselbalch"), with their other common form offered ("gauss's law, differential form" picks that one). Only when
  the whole thing said is the name.
- Units right after a number: "nine point eight meters per second squared" is 9.8 m/s², "two angstroms" is 2 Å.
  "Sec" stays the secant.
- Chemistry: species letter by letter ("n a c l aqueous", "c h three c o o h"), charges ("s o four two minus"),
  hydrates, isotopes ("carbon fourteen"), ions by name ("iron three plus"), and reactions with "yields" or "gives".
- Matrices and vectors said entry by entry, intervals, sets ("the set of x such that …"), piecewise functions ("the
  piecewise function …"), and logic: "for every x in the reals", "there exists", "such that".

**The page**
- The report says "1 formula" and "it asked once".

**Tests**
- `tests/ladder/`: 402 formulas written blind, in sets that get nicher (intro college to second-year courses) or said
  more loosely (fillers, corrections). 77% right with no check across all of it (30% in 0.3.0), but most sets were
  used to find fixes. The simplest set, said plainly: 97% (80% in 0.3.0). A set of 30 corrections written after the
  correction work and before anyone looked at its misses: 70% when first run (33% in 0.3.0), 100% now.
- `tests/fresh/`, 383 phrasings: 43% right with no check, 50% right or one tap away (40% and 46% in 0.3.0).
- `npm test`: said naturally, 93% right with no check (88%); probability 77% (62%); the lecture 50% (38%). It now ends
  with the corrections we tell people work.
- The stress test: every kind of noise the same or better; corrections 85% (83%), stacked 76% (74%).
- Known gaps: "times" between letters is written with a dot, and "one hundred twenty" is written 100 · 20.

## 0.3.0 · December 6, 2026

The version for testing with people.

**Reads more of what people actually say**
- Everyday words for math: "x minus mu **by** sigma" (over), "two **into** pi" (times), "**e of x**" (the expected value).
- Set words inside a probability: "p of a **or** b" (union), "p of a **and** b" (intersect), "given **not** a"
  (complement).
- Numbers: "one point **oh** two" (1.02), "**point five**" (0.5), "ten to the **twenty third**", "x to the **two
  thirds**", and "point nine nine" no longer loses a digit.
- "The sum i equals one to n of …" with no "from".
- A known formula said with other letters ("y equals negative q plus or minus …") still counts as that formula.
- "To" heard for "two" where nothing else makes sense: "all over to a", "n to sine theta to".
- "Or equivalently" between two expressions reads as equals.

**Structure said after the parts**
- More ways of saying it: "d d t of that", "flip it", "make that negative", "negate the whole fraction", "then divide
  by m one plus m two", "multiply by g", "add those up for i from one to n", "you integrate that from 0 to 3 with
  respect to x", "and then you let n go to infinity", "ten choose three in front of all of that", "x bar minus mu up
  top, and down below, sigma over root n", "summed from k equals one all the way up to infinity".

**Words around the formula**
- A lead-in before the formula's own left side comes out: "for a mass on a spring, omega equals …".
- Comments after it come out even with a number or two in them ("…, like under fifteen degrees or so") or when they
  explain ("…, because the radius is x squared", "…, as long as x is positive").
- Longer names: "by the law of total probability", "the law of cosines".

**The page**
- The first screen says what it is and how to try it.
- Feedback without a GitHub account: **Copy a report** comes first, and an optional email address in `config.js`
  adds **Email it**.

**Tests**
- `tests/fresh/`: 383 phrasings written by people who never saw the engine, with `npm run fresh`. 40% right with no
  check across all six sets (32% in 0.2.1). On the newest set, measured before any fix from it: 26%.
- The regular tests and the stress test are unchanged; nothing that was right in 0.2.1 went wrong.

## 0.2.1 · December 1, 2026

- Words around the formula come out: names ("ohm's law"), lead-ins ("the force is"), sign-offs ("i'm pretty sure"),
  and "is equals".
- "The probability that x equals k is …" becomes P(X = k) = ….
- More ways of saying equals: "is defined as", "is given by", "works out to".
- Some structure said after the parts: "that whole thing is squared", "take the square root of all that", "you
  integrate that from 0 to 3", "… on top, … on the bottom", "x minus three, squared", "in parentheses".

## 0.2.0 · November 30, 2026

- No course to pick: the engine tells the course from known formulas, telltale words and the last few formulas.
- Speech cleanup before reading: fillers, hedges, stutters, restarts and corrections come out, with their time, so they
  don't read as pauses.
- The page: no branding, **Next person** for handing the computer over, and a **Log** with everyone's formulas.
- The stress test (`tests/stress.js`).

## 0.1.x · November 27–30, 2026

- The first engine and try-it page: say a formula, see it written, mark it.
- It asks only when it can't tell; otherwise it writes its best guess and offers the other.
- A root before a sum is read as covering it.
- A dark, quiet look.
