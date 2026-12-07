# Ladder log

Rungs written blind to the engine, run with `node tests/ladder/run.js <rung>.json --misses`. Every `tex` and `also` was
checked with KaTeX (`renderToString`, `throwOnError: true`) before the run.

## Morning summary · Dec 7, 7:00 AM

Seven overnight rounds (2:31 to 6:57) after the first climb: 12 rungs, 372 items, written blind. The engine wasn't
changed overnight, so this is one engine measured from more sides. The three suites match the night before exactly
(regular and stress identical; fresh 40% right with no check, 47% right or one tap away).

    basics-1   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    basics-2   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    niche-2c   27% right ·  37% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here
    niche-2d   43% right ·  50% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3c    3% right ·   3% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here

**How far each track climbed.** Niche: through intro courses (niche-1, 72%), stopped at second-year courses; four
second-year rungs (math, physics, CS, biology) land between 37% and 50%, so the wall is real, not one bad set.
Loose: natural speech (67%) and fillers (100%) pass; self-corrections stop it (53%, 37%, then 3% once the correction
words were new ones).

**The basics held**: 29 of 30 on both rungs. Misses: B1-26 "one hundred twenty" became `100 \cdot 20`; B2-27 "one plus r
to the n" put the power on `r` alone. basics-2 is a little generous: B2-01 and B2-21 pass only because their `also`
lists "times" as `\cdot`, which other rungs count as wrong.

**What breaks most** (155 misses; an item can show more than one):

1. Self-corrections leave the slip in (62 misses, all of loose-3, 3b, 3c). Only a few correction words work
   ("no", "no wait", "well no"); "strike that", "never mind", "go back", "er", "make it" are dropped but the words
   they cancel stay. A corrected exponent stacks on the old one (L3c-01 `(2^9)^{10}`). L3-06, L3b-11, L3c-03, L3c-16, L3c-19.
2. Grouping closes early or runs on: "one over n minus one", "the quantity p minus one times the quantity q minus one",
   "var of a x plus b", rate laws, logistic growth. N1-20, N2-05, N2-22, N2-26, N2b-02, N2b-21, N2b-28, N2c-19, N2c-27, B2-27.
3. Spoken "times" printed as `\cdot` (in 26 misses; the only fault in 10). N1-18, N1-31, N1-35, N2-28, N2b-05.
4. Named results it doesn't know: triangle inequality, inclusion–exclusion, rank–nullity, handshaking lemma,
   Michaelis–Menten, breeder's equation, Vandermonde. N1-16, N1-26, N2-14, N2-24, N2d-05, N2d-06, N2d-19.
5. Words for notation it doesn't read: "is normal with mean … and variance", "at constant v", "is in", "there exists a
   unique", "standard error of", "gets", "symmetric difference", "reversible". N2-19, N2-31, N2c-07, N2c-22, N2d-16, N2d-17, N2d-18, N2d-23.
6. Two-argument functions and lists: f(x, y), gcd(a, b), "v one through v k", the gradient as a tuple, a Jacobian.
   N2-08, L1-04, N2-15, N2-06, N2c-12.
7. Subscripts said without "sub": "r one" inside an exponent, "t c", "t one half", "delta sub i j". N2b-08, N2b-18, N2c-28.
8. Bounds said after the body: "integral of sine x d x from zero to pi", "sum … from n equals zero to infinity". L1-09, L1-10, L1-19.
9. Regressions from the Dec 7 units and chemistry work: "one sec" read as one second (L3c-17); "c o o h" loses an O,
   likely the stutter rule taking "o o" as a repeat (N2c-29). Also "double bond" isn't read (N2d-25).
10. Not the engine: N2-21, N2b-12, N2c-10, N2c-20, N2c-26 wrote a form a textbook accepts that the item's `also` didn't list.

## 2026-12-07 · niche-1 (intro college)

    niche-1    69% right ·  69% right or one tap away ·  5 nothing · 0 crashes (n=36)  climbs

Misses worth noting:
- N1-18, N1-19, N1-31: right shape, but every spoken "times" became an explicit `\cdot` (`\frac{1}{n} \cdot \sum`,
  `2 \pi \cdot \sqrt{…}`, `\binom{n}{k} \cdot p^{k} \cdot …`), which a textbook would not print.
- N1-13: "the magnitude of u times the magnitude of v" grew bars round everything that followed (`|u \cdot |v \cdot \cos\theta||`).
- N1-20: "one over n minus one" closed the fraction early (`\frac{1}{n} - 1`); it asked, but neither reading was right.
- N1-22: "the complement of a union b" put the complement on `a` alone (`a^{c} \cup b`).
- N1-25: "is logically equivalent to" with "implies" and "not": nothing written.
- N1-16, N1-26: named results ("triangle inequality", "inclusion exclusion principle") not known; N1-26 wrote `4 \cdot 2`.
- N1-34, N1-35: chemistry "p h", "h plus concentration", "concentration of h three o plus": nothing written.

## 2026-12-07 · niche-2 (second-year courses)

    niche-2    28% right ·  28% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here

The niche ladder stops here; niche-3 to niche-5 were not written.

Runner note: the runner lowercases letters before comparing, but not a capital that follows a command once spaces are
gone (`\Delta U` becomes `\DeltaU`, `\int P` becomes `\intP`), so those letters are compared with case. Four misses are
only that: N2-10, N2-29, N2-30, N2-32 (the engine wrote `\Delta u = q - w`, `\nabla \times b`, …). Judged with case truly
ignored, niche-2 is 14/36 (39%) and niche-1 is unchanged at 25/36. Either way the rung stops.

Misses worth noting:
- Grouping that stopped early: N2-22 "f sub n minus one" became `f_{n} - 1`; N2-26 "n minus one choose k minus one"
  became `n - \binom{1}{k} - 1`; N2-12 "the determinant of a minus lambda i" lost its parentheses (`\det a - \lambda i`);
  N2-05 "the quantity p minus one times the quantity q minus one" became `p - 1 \cdot (q - 1)`.
- Grouping that ran on: N2-20 "lambda to the k e to the negative lambda" put the exponential inside the power
  (`\lambda^{k e^{-\lambda}}`); N2-18 "e of x squared minus … e of x … squared" squared the whole difference.
- Two-argument functions: N2-08 "f of x y" and N2-09 "p of x y" became `f(xy)` and `p(xy)`.
- Lists and ranges: N2-06 three partials with pauses came out side by side with no tuple; N2-15 "v one through v k"
  became `v_{1} v k`.
- Unknown notation: N2-11 mixed partial "partial squared f partial x partial y" (`\partial x^{2}` then a stray `y`);
  N2-31 "the partial of s with respect to u at constant v" became `s u v`; N2-23 "the cardinality of the power set of a"
  became `a`; N2-19 "x is normal with mean mu and variance sigma squared" became `x = \mu \operatorname{Var}(\sigma^{2})`;
  N2-33 "delta g naught" put the naught as a subscript (`\Delta g_{0}`), not the standard-state degree sign.
- Word order: N2-16 vector projection came out scrambled (`v = u \cdot \frac{v}{v \cdot v \cdot v}`).
- Named results not known: N2-14 rank nullity, N2-24 handshaking lemma (nothing). N2-21 law of total probability came
  back with A and B swapped (`P(B) = \sum_i P(B \mid A_i) P(A_i)`), which is the same law; my `also` didn't list it, so it
  counts as a miss.
- Logic words: N2-25 "not for all x … is equivalent to there exists x such that not …" wrote nothing.
- Chemistry: N2-34 "c h three c h two o h" came out lowercase and spaced (`c h_{3} c h_{2} o h`); N2-35 (Haber, with
  the equilibrium arrow) and N2-36 (Arrhenius, by name) were right.
- "times" as `\cdot` again: N2-28 Coulomb's law.

## 2026-12-07 · loose-1 (natural speech to a classmate)

The 30 loose items are re-sayings of items that came out right on niche-1 and niche-2, spread over subjects and taken
from niche-2 wherever one was right (all 10 niche-2 rights, 20 of the 25 niche-1 rights; dropped N1-01, N1-03,
N1-05, N1-10, N1-30 as the least niche or the most repetitive). Same `tex`, `also` and `case`; the original id is in `name`.

    loose-1    63% right ·  63% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs

Misses worth noting:
- "of" dropped from a function: L1-02 "f inverse y" became `f^{-1} y`; L1-04 "gcd of a b" became `\gcd a b`;
  L1-19 "e of x … x f of x" became `e x = \int -\infty \infty x f x`.
- Limits said after the body: L1-09 "integral of sine x d x from zero to pi" left the bounds outside
  (`(\int \sin x \, dx) 0 \pi`); L1-10 "sum of a r to the n from n equals zero to infinity" became `\sum a r^{n n} = 0 \infty`.
- Limit without "as" or "approaches": L1-07 "the limit h to zero of …" wrote nothing.
- Everyday names: L1-05 "seventeen is two mod five" became `17 = 2 \bmod 5` (no congruence); L1-24 "change in x over
  change in t" dropped the deltas (`\frac{x}{t}`); L1-27 "gives" was not read as the reaction arrow
  (`2 h_{2} + o_{2} \cdot 2 h_{2} o`, also lowercased); L1-18 "bayes' rule" wrote nothing although "bayes' theorem" did.
- Word order: L1-06 "n cubed minus n is divisible by three" became `n^{3} - n = 3`.

## 2026-12-07 · loose-2 (fillers and hesitation)

The clean niche wording with "um", "uh", "like", "so", repeated words ("is is", "to to", "plus … plus",
"over … over") and pauses.

    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs

No misses: every filler, repeat and pause was dropped cleanly.

## 2026-12-07 · loose-3 (self-corrections and restarts)

The clean niche wording with a slip and a correction ("no", "sorry", "i mean", "no wait", "actually", "scratch that"),
bare restarts, re-said limits, and a fraction started from the bottom.

    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here

The loose ladder stops here; loose-4 was not written.

What held: "no", "no wait", "i mean" and "sorry" over a single symbol or a short run (L3-02, L3-04, L3-05, L3-14, L3-15,
L3-16), a re-said limit or sum bound (L3-07, L3-10, L3-19), and bare restarts of a named result (L3-26, L3-30).

Misses worth noting:
- The abandoned words stay in: L3-06 "… scratch that …" kept both statements side by side; L3-11 bare restart
  "y prime … y double prime" kept `y'`; L3-21 "less than zero … no … greater than zero" became `x < 0 > 0`;
  L3-01 "sorry" kept the slipped `(\ln b)`; L3-29 kept `2 H` before `3 H_{2}`; L3-22 "over two … i mean one half m v
  squared" put the correction in the denominator.
- A correction in front of a named result or a quantifier writes nothing: L3-03 (euler's → fermat's), L3-12
  (stokes' → green's), L3-18 (law of total … → bayes'), L3-25 (faraday's → gauss's), L3-20 (there exists → for all).
- "actually just" over integral bounds: L3-09 became `\int 0 \cdot 2 \pi 0 \pi \sin x \, dx`.
- Correction dropped a coefficient: L3-27 "h two o … no … two h two o" wrote `H_{2} O` without the 2.
- Fraction from the bottom: L3-17 "a fraction with sigma on the bottom and x minus mu on top" became `a(\sigma x - \mu)`.

## 2026-12-07 · final re-run of every rung

`node tests/ladder/run.js` at the end gave the same five lines as above (no shift while the engine was being edited).

Where it stopped: the niche ladder at niche-2 (28%; 39% with case truly ignored), the loose ladder at loose-3 (53%).
Fillers cost nothing (loose-2 100%); dropped words and everyday phrasing cost a little (loose-1 63%); corrections that
span more than one symbol, and anything wrapped round a named result, cost the most.

## Round 1 · 2026-12-07 02:31 · niche-2b

Why this rung: no earlier Round headers, so this is round 1; the last work was the loose track, so this round is niche.
niche-2 stopped, so this is a sibling at that level on second-year topics niche-2 didn't touch (floor, sums of
squares, biconditionals, planar graphs, chain rule, polar area, Stokes, ODE solutions, Laplace transform, trace,
orthogonal matrices, Cauchy-Schwarz, covariance, MGFs, Chebyshev, Lorentz, Faraday, Carnot, organic formulas, van der
Waals), leaning on math (15 of 30) with CS, engineering, economics, biology and ML spread in. 30 items: 16 formulas,
9 notation, 5 by name. All 97 `tex`/`also` forms rendered in KaTeX.

    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here

Misses worth noting:
- "times" written as `\cdot` is the only fault in four: N2b-05 (chain rule), N2b-13 (covariance), N2b-16 (Lorentz,
  also unbolded), N2b-26 (compound interest).
- Grouping that stopped early: N2b-24 "e to the negative t over r c" became `\frac{v_0 e^{-t}}{rc}`; N2b-21 "a n squared
  over v squared" became `(p + \frac{an^2}{v})^2`; N2b-30 "x transpose x … inverse" put the inverse on `x` alone;
  N2b-02 "n times n plus one times two n plus one … all over six" lost every factor's parentheses; N2b-03 lost the
  parentheses round each implication (`p \iff q \equiv p \implies q \land q \implies p`).
- Grouping that ran on: N2b-09 "e to the negative s t f of t" swallowed `f(t)` into the exponent (and "the laplace
  transform of" was dropped); N2b-23 "two t of n over two plus n" became `\frac{2t(n)}{2}`; N2b-27 put the whole sum
  over the denominator (one tap away).
- Subscripts said bare: N2b-08 "e to the r one x" became `e^{r 1 x}`; N2b-18 "t c over t h" became `\frac{tc}{th}`.
- Dropped words: N2b-06 "r d r d theta" lost the `dr`.
- Nothing written: N2b-04 Euler's formula for planar graphs by name; N2b-11 "q transpose q equals the identity".
- N2b-12 Cauchy-Schwarz came back as the dot-product form with `\vec` (`|\vec{u} \cdot \vec{v}| \le \|\vec{u}\| \|\vec{v}\|`),
  which a textbook would accept; my `also` listed it bold and plain but not with arrows, so it counts as a miss.
- N2b-28 "r n times the quantity one minus n over k" became `rn \cdot \frac{1-n}{k}`; the words really are ambiguous
  without knowing the logistic model.
- Right: floor, Stokes and Faraday by name, trace, MGF, Chebyshev, benzene, methane combustion (with "yields"),
  capacitor impedance, sigmoid; big-O was one tap away (`O(n) \log n` on top).

Whole ladder (`node tests/ladder/run.js`, 02:31):

    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here

Moved since the last table: niche-1 69% → 72% (N1-34 pH now right; N1-35 now writes something, still wrong);
niche-2 28% → 44% right, 47% near: the runner now ignores case properly (N2-10, N2-29, N2-30, N2-32) and the engine now
gets N2-12 (`\det(A - \lambda I)`), N2-33 (standard-state degree) and N2-34 (ethanol); loose-1 63% → 67% (L1-27 "gives"
now read as the reaction arrow). loose-2 and loose-3 unchanged.

## Round 2 · 2026-12-07 02:53 · loose-3b

Why this rung: one Round header before this, so round 2; round 1 was niche, so this round is loose. loose-3 stopped, so
this is a sibling at that level (self-corrections and restarts) using correction words and places loose-3 didn't try:
"oops", "whoops", "wait", "hold on", "oh wait", "or no", "or rather", "rather", "make that", "change that to", "strike
that", "my bad", "my mistake", "correction", "i meant", "let me start over", "no no no", a double correction, a bare
"no c" on a subscript, "X not Y", a reason given ("that's the inductor"), "other way round", and a doubt that is
withdrawn ("wait … yeah that's right"). Leaning on physics (8 physics, 2 circuits, 2 thermochemistry).
Only 22 items were right on some rung and not yet re-said (the 5 left out of loose-1, the niche-1 and niche-2 items
that have since come right, and niche-2b's rights), so 8 of them are re-said twice with different corrections
(N1-01, N1-30, N2-29, N2-30, N2-32, N2b-17, N2b-25, N2b-29). Same `tex`, `also` and `case` as the originals. All 87
`tex`/`also` forms rendered in KaTeX.

    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here

What held: a double correction at the end ("less than six … wait … four … no five", L3b-03), "or no" (L3b-12),
"oh wait" (L3b-08), "i meant" (L3b-09, L3b-24), "or rather" and "oops" between named results (L3b-06, L3b-04), "no
sorry of calculus" (L3b-05), "no no no" over a formula (L3b-17), "no c" over a subscript (L3b-28), and a withdrawn
doubt (L3b-30).

Misses worth noting:
- Unknown correction words are dropped but the abandoned words stay in: "strike that" (L3b-10 kept `\nabla \cdot b`),
  "my bad" (L3b-13 kept `\Delta h`), "correction" (L3b-14 kept `+ t \Delta s`), "hold on" (L3b-21 kept `e^{x}`),
  "whoops" (L3b-29 kept `e^{z}`), "change that to" (L3b-26 kept `O_2`), "rather" (L3b-16 kept `\log k`), "oops" inside a
  root (L3b-01 kept `2ac`).
- "over" inside a correction phrase read as a fraction: "let me start over" (L3b-15 wrote `\frac{\Delta h - \Delta s}{\Delta g}`);
  "all over a … make that all over two a" nested the fractions (L3b-02).
- "not" read as "naught": L3b-11 "mu naught i … not i … j" became `\mu_0 i_0 i j`.
- A negation writes nothing: "the floor not the ceiling of n over two" (L3b-18); "write stokes' theorem … not the
  divergence theorem" (L3b-19).
- A named-result correction with "my mistake", "wait wrong one" or "no no … his law" writes nothing (L3b-22, L3b-23,
  L3b-07), although "oops" and "or rather" worked there.
- A reason in place of a correction word keeps both: "that's the inductor" (L3b-27), "that's cyclohexane" (L3b-25,
  also lowercased).
- "other way round … b a" dropped the correction and kept `\operatorname{tr} ab` on both sides (L3b-20).

Whole ladder (`node tests/ladder/run.js`, 02:53):

    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here

Moved since the last table: nothing; the six earlier lines are the same as in Round 1.
Note for the next round: every item that has come out right has now been re-said, so the loose track has no fresh
items until new niche items come right.

## Round 3 · 2026-12-07 03:23 · basics-1

Why this rung: two Round headers before this, so round 3, which writes the first basics rung. The simplest things
across every subject, said plainly: fractions, a power, a root, a line, Pythagoras, a derivative, an integral, the
trig identity, slope, circle area; F = ma, E = mc², speed, weight, density; H₂O, CO₂, glucose, H₂SO₄, carbon burning,
salt into ions, moles, q = mcΔT, Avogadro's number; log base two, a factorial, Ohm's law, simple interest,
Hardy-Weinberg, a mean of three. Leaning on chemistry (9 of 30; rounds 1 and 2 leaned on math and physics). None
repeat an earlier item. All 53 `tex`/`also` forms rendered in KaTeX.

    basics-1   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds

Misses worth noting:
- B1-26 "five factorial equals one hundred twenty" became `5! = 100 \cdot 20`: a number said in words was split
  into its parts and multiplied, although "one thousand twenty four" (B1-02) came out as `1024`.
- Held, worth knowing: the slope formula with bare "over" (B1-09), "all over three" (B1-30), "capital m" with case
  (B1-22), every formula and ion (B1-16 to B1-21), and "times ten to the twenty third" as `\times` (B1-24).

Whole ladder (`node tests/ladder/run.js`, 03:23):

    basics-1   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here

Moved since the last table: nothing; the seven earlier lines are the same as in Round 2.
Note for the next round: round 3 was basics, so round 4 goes back to alternating. Round 2 was loose, so round 4 is
niche (a niche-2c sibling). The 29 basics-1 rights are fresh items the loose track can re-say from round 5 on.

## Round 4 · 2026-12-07 04:42 · niche-2c

Why this rung: three Round headers before this, so round 4, which goes back to alternating. Round 3 was basics and
round 2 was loose, so this round is niche. niche-2 stopped, so this is another sibling at that level on second-year
topics niche-2 and niche-2b didn't touch (big-Theta, ceiling, hashing, recurrences, permutations, entropy, Kleene star,
Stirling, convolution, Euler's totient theorem, roots of unity, the Jacobian, Euler's method, the Wronskian, matrix
product entries, inverse of a product, null space, geometric distribution, Var(aX+b), Markov, De Morgan for logic,
unique existence, composition, Poynting, div B = 0, Biot-Savart, rate law, half-life, acetic acid, Nernst). Leaning
on computer science (8 of 30; rounds 1 to 3 leaned on math, physics and chemistry). 16 formulas, 9 notation, 5 by
name. None repeat an earlier item. All 113 `tex`/`also` forms rendered in KaTeX.

    niche-2c   27% right ·  37% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here

Misses worth noting:
- Grouping that stopped early: N2c-19 "the variance of a x plus b" became `\operatorname{Var}(ax) + b`; N2c-13 "y sub n
  plus one" became `y_{n} + 1`; N2c-15 "c sub i j", "a sub i k" kept only the first letter (`c_{i} j`); N2c-24 "e cross b
  over mu naught" put only `b` over `\mu_0`; N2c-09 "x of k h of n minus k" nested and left `- k` outside.
- Grouping that ran on: N2c-27 rate law put `[B]` inside the power of `[A]` and raised it all to `n`; N2c-28 "t one half"
  became `t \frac{1}{2}`, not the subscript.
- Nothing written: N2c-06 Shannon entropy ("negative the sum over x of …"), N2c-16 "the inverse of a b equals b inverse
  a inverse", N2c-21 De Morgan for logic ("not the quantity p and q").
- Unknown notation: N2c-12 the Jacobian "partial of x comma y over partial of r comma theta" (`x , \frac{y}{r , \theta}`);
  N2c-22 "there exists a unique" became `\exists a , x`; N2c-07 "is in" became `=`; N2c-23 lost the parentheses round
  `g \circ f`.
- Chemistry: N2c-29 "c h three c o o h" lost an O (`CH_3COH`).
- "times" as `\cdot` is the only fault in N2c-18 (geometric distribution).
- By name, right but with more than I listed: N2c-10 (Euler's totient) and N2c-20 (Markov) added the side condition
  (`\gcd(a, n) = 1`, `a > 0`); N2c-26 Biot-Savart used `\vec` and `d\vec{\ell}`, which my `also` didn't list. A textbook
  would accept all three; they count as misses.
- Near: big-Theta (N2c-01), T(n-1) recurrence (N2c-04, asked) and the root of unity (N2c-11) had the right reading
  second. Right: ceiling, hashing, permutations, Stirling, Wronskian, null space (as `\ker`), div B, Nernst.

Whole ladder (`node tests/ladder/run.js`, 04:42):

    basics-1   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    niche-2c   27% right ·  37% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here

Moved since the last table: nothing; the eight earlier lines are the same as in Round 3.
Note for the next round: round 5 is loose (round 4 was niche). Fresh items to re-say: the 29 basics-1 rights and the 8
niche-2c rights (N2c-02, 03, 05, 08, 14, 17, 25, 30). loose-3 and loose-3b stopped, so round 5 writes a loose-3c sibling.

## Round 5 · 2026-12-07 05:03 · loose-3c

Why this rung: four Round headers before this, so round 5, not a basics round. Round 4 was niche, so this round is
loose. loose-3 and loose-3b stopped, so this is another sibling at that level (self-corrections and restarts), using
only correction words neither earlier rung tried: "er", "never mind", "that should be", "no hang on", "cancel that",
"excuse me", "go back", "nope", "uh no", a reason ("i've got that upside down"), "delete that", "make it", "i should
say", "no it's", "backwards", "forget that", "one sec", "pardon", "wrong letter", "erase that", "rewind", "wrong",
"instead", "should be", "no that's not it", "let me try that again", "switch those", "well no", "undo that", "scrap
that". Places: an exponent alone, an operator, a chemistry subscript, an ion's charge, a denominator, a swapped order,
a function name, a whole side, two named results. Built from the fresh items the last round listed: 22 of the 29
basics-1 rights (dropped B1-01, B1-03, B1-10, B1-13, B1-14, B1-17, B1-19 as the most repetitive) and all 8 niche-2c
rights. This round's subject was engineering, but only one fresh item is engineering (B1-27, Ohm's law), so the rung
leans on chemistry (8) with math, CS and physics spread in. Same `tex`, `also` and `case` as the originals. All 93
`tex`/`also` forms rendered in KaTeX.

    loose-3c    3% right ·   3% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here

What held: only "well no" (L3c-28, "a x equals b … well no … equals zero").

Misses worth noting:
- Every other new correction word left the abandoned words in, side by side with the fix: the dictation commands
  "cancel that" (L3c-05), "delete that" (L3c-11), "erase that" (L3c-20), "forget that" (L3c-16), "undo that" (L3c-29),
  "never mind" (L3c-02, which kept `- b` and dropped the fix), and "nope" (L3c-08), "wrong letter" (L3c-19), "rewind"
  (L3c-21), "backwards" (L3c-15), "switch those" (L3c-27), "make it" (L3c-12), "pardon" (L3c-18).
- "no" plus a second word did not count as "no": "no hang on" (L3c-04 `x 2 x`), "no it's" (L3c-14 `Na - Na^+`), "no
  that's not it" (L3c-25, with "not" read as naught: `(k!)_0`), "uh no" (L3c-09).
- A correction that re-says only an exponent was raised onto the slip: "ninth … er … to the tenth" became `(2^9)^{10}`
  (L3c-01); "cubed … uh no … squared" became `(c^3)^2` (L3c-09).
- Correction words read as math: "one sec" became `1\,\text{s}` and "twenty third" then became `\frac{20}{3}` (L3c-17);
  "i've" became `i'` (L3c-10); "should be" and "that should be" left a `b` (L3c-24, L3c-03); "i should say" left a
  capital `I` (L3c-13).
- A re-said denominator nested the fractions: "all over two … wrong … all over three" (L3c-22); "over x one … go back …
  over x two minus x one" (L3c-07, asked, neither reading right).
- Nothing written: "tangent squared … excuse me … cosine" (L3c-06), and both named results ("stirling numbers … let me
  try that again", L3c-26; "henderson hasselbalch … scrap that", L3c-30).
- "the floor … the ceiling instead …" dropped both brackets (L3c-23).

Whole ladder (`node tests/ladder/run.js`, 05:05):

    basics-1   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    niche-2c   27% right ·  37% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3c    3% right ·   3% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here

Moved since the last table: nothing; the nine earlier lines are the same as in Round 4.
Note for the next round: round 6 is a basics round (basics-2). Fresh items left for the loose track after it: the 7
basics-1 rights not re-said here (B1-01, B1-03, B1-10, B1-13, B1-14, B1-17, B1-19), plus whatever comes right on
basics-2. Round 5 was loose, so round 7 is niche (a niche-2d sibling); the loose track, still stopped at level 3,
writes a loose-3d sibling in round 8.

## Round 6 · 2026-12-07 05:58 · basics-2

Why this rung: five Round headers before this, so round 6, which writes the next basics rung. The simplest things
across every subject, said plainly, none repeating an earlier item: multiplying fractions, a binomial squared, a cube
root, "greater than or equal to", a linear function, the derivative of sine, a definite integral, the sin x over x
limit; momentum, v = v₀ + at, Hooke's law, wave speed; ammonia, calcium carbonate, HCl + NaOH; O(n²), a remainder;
P = IV, f = 1/T; exponential growth; the complement rule, a fitted line. This round's subject is economics and finance
(8 of 30): GDP by expenditure, total revenue, profit, a linear demand curve, Q_d = Q_s, the Fisher real rate, a rate in
percent, present value. All 59 `tex`/`also` forms rendered in KaTeX.

    basics-2   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds

Misses worth noting:
- B2-27 "p v equals f v over one plus r to the n" became `\frac{fv}{1 + r^{n}}`: the power went on `r` alone, not on
  `(1 + r)`. The only miss, and the same kind as B1-26 last time: one plain finance formula, not a pattern yet.
- Held, worth knowing: B2-01 and B2-21 wrote "times" as `\cdot` (`\frac{2}{3} \cdot \frac{3}{4}`, `tr = p \cdot q`);
  my `also` lists `\cdot` there as a textbook form, so they count as right. Two-letter abbreviations (TR, TC, NX, and
  the PV/FV in B2-27) come out as products of two letters (`t r`, `n x`); case and spacing are ignored, so they pass.
  Also held: "the quantity … squared", "approaches", "big o of", "mod", "percent", "complement", "y hat", "v naught",
  and every chemistry formula with case.

Whole ladder (`node tests/ladder/run.js`, 05:58):

    basics-1   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    basics-2   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    niche-2c   27% right ·  37% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3c    3% right ·   3% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here

Moved since the last table: nothing; the ten earlier lines are the same as in Round 5.
Note for the next round: round 7 is niche (round 5 was the last loose round), a niche-2d sibling; its subject is
biology models. Fresh items for the loose track (round 8, a loose-3d sibling): the 7 basics-1 rights not yet re-said
(B1-01, B1-03, B1-10, B1-13, B1-14, B1-17, B1-19) and the 29 basics-2 rights (all but B2-27).

## Round 7 · 2026-12-07 06:57 · niche-2d

Why this rung: six Round headers before this, so round 7, not a basics round. Round 6 was basics and round 5 was loose,
so this round is niche. niche-2 stopped, so this is another sibling at that level on second-year topics niche-2, -2b
and -2c didn't touch, leaning on biology models (8 of 30: Lotka-Volterra, SIR, R₀, the Hill equation, Michaelis-Menten
and the breeder's equation by name, heritability, Gompertz), with gcd·lcm, divergence in components, the Laplacian,
diagonalization, the Kronecker delta, Cramer's rule, total expectation, standard error, gradient descent, symmetric
difference, Vandermonde, xor, potential as a line integral, E = −∇V, dS = dQ_rev/T, enthalpy of reaction, ethene
hydration, Clausius-Clapeyron, a sum of powers of two, big-Omega, an RC low-pass transfer function and Cobb-Douglas.
16 formulas, 9 notation, 5 by name. None repeat an earlier item. All 106 `tex`/`also` forms rendered in KaTeX.

    niche-2d   43% right ·  50% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here

Misses worth noting:
- Named results not known (nothing written): Michaelis-Menten (N2d-05), the breeder's equation (N2d-06), Vandermonde's
  identity (N2d-19). Cramer's rule (N2d-14) and Clausius-Clapeyron (N2d-26) were right by name.
- Grouping that ran on: N2d-30 Cobb-Douglas "a k to the alpha l to the one minus alpha" put `l` inside k's exponent
  (asked; neither reading right); N2d-04 Hill "l to the n over … k sub d plus …" put the whole fraction in the exponent
  (asked; neither right).
- Grouping that stopped early or closed late: N2d-09 "the gcd of a and b times the lcm of a and b" kept gcd's
  parentheses open round the product (`\gcd(a, b \cdot \operatorname{lcm}(a, b))`); N2d-13 "delta sub i j" kept only `i`
  (one tap away); N2d-15 "the expected value of the expected value of x given y" collapsed to `\mathbb{E}[x] \mid y`;
  N2d-08 Gompertz "natural log of k over n" became `\frac{rn \ln k}{n}` (one tap away).
- Unknown words dropped: "the standard error of" (N2d-16 wrote `\bar{x} = \frac{\sigma}{\sqrt{n}}`); "gets" (N2d-17
  `\theta \theta - \eta \cdot \nabla(j(\theta))`); "symmetric difference" (N2d-18 `b = a - b \cup b - a`, parentheses
  lost too); "reversible" (N2d-23 `ds = \frac{dq}{t}`); "double bond" (N2d-25, which also lost the reaction arrow for
  "gives" and came out lowercase and spaced, although "gives" worked in L1-27).
- Nothing written: N2d-20 "p xor q is equivalent to …"; N2d-24 enthalpy of reaction from "the sum of delta h f of the
  products minus …".
- N2d-21 "negative the integral of e dot d l" wrapped the integral in parentheses (`-(\int e \cdot dl)`).
- Right: Lotka-Volterra, SIR, R₀, heritability, divergence in components, the Laplacian, `PDP^{-1}`, E = −∇V, the sum
  of powers of two (with the pause), big-Omega, the transfer function.

Whole ladder (`node tests/ladder/run.js`, 06:57):

    basics-1   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    basics-2   97% right ·  97% right or one tap away ·  0 nothing · 0 crashes (n=30)  holds
    niche-1    72% right ·  72% right or one tap away ·  3 nothing · 0 crashes (n=36)  climbs
    niche-2    44% right ·  47% right or one tap away ·  3 nothing · 0 crashes (n=36)  stops here
    niche-2b   33% right ·  40% right or one tap away ·  2 nothing · 0 crashes (n=30)  stops here
    niche-2c   27% right ·  37% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here
    niche-2d   43% right ·  50% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-1    67% right ·  67% right or one tap away ·  2 nothing · 0 crashes (n=30)  climbs
    loose-2   100% right · 100% right or one tap away ·  0 nothing · 0 crashes (n=30)  climbs
    loose-3    53% right ·  53% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3b   37% right ·  37% right or one tap away ·  5 nothing · 0 crashes (n=30)  stops here
    loose-3c    3% right ·   3% right or one tap away ·  3 nothing · 0 crashes (n=30)  stops here

Moved since the last table: nothing; the eleven earlier lines are the same as in Round 6.
Note for the next round: round 8 is loose (a loose-3d sibling); its subject is statistics and machine learning. Fresh
items to re-say: the 7 basics-1 rights not yet re-said (B1-01, B1-03, B1-10, B1-13, B1-14, B1-17, B1-19), the 29
basics-2 rights (all but B2-27), and the 13 niche-2d rights (N2d-01, 02, 03, 07, 10, 11, 12, 14, 22, 26, 27, 28, 29).
Round 9 is basics-3.

## Correction check · loose-3d

Thirty fresh items (B2 basics-2, N2d, two B1) said again with a correction. Spread: a wrong number, letter, sign, power,
function or relation; restarts; fixes that re-say only the last piece or more; "X, not Y"; a fix before its marker.
Markers: "uh", "i mean", "oops", "make that", "sorry", "actually", "hold on", "er", "nah", "wait", "flip that", "nope",
"the inverse instead", "not cayley hamilton". Same `tex` as the originals; all checked with KaTeX.

    loose-3d   70% right ·  70% right or one tap away ·  1 nothing · 0 crashes (n=30)  climbs

Misses:
- L3d-01: "minus uh plus" kept the minus (a sign slip fixed after a filler-like marker).
- L3d-10: "k o h … er n a o h" kept the abandoned compound (a wrong letter fixed by "er").
- L3d-11: "n cubed … nah n squared" kept both (a wrong power fixed by "nah").
- L3d-14: "g minus … plus n x" kept the minus, no marker word (a sign restated with no marker).
- L3d-15: "t c minus t r … flip that … t r minus t c" built a fraction from the slip (a swapped order fixed by "flip that").
- L3d-18: a reason-style marker ("the minus doesn't belong") returned nothing (a power fixed with a long phrase).
- L3d-22: "upside down … beta over gamma" nested the fix inside the slip (an inverted fraction fixed by a reason).
- L3d-23: "p transpose … the inverse instead" wrapped transpose in inverse (a fix that comes before its marker).
- L3d-29: "two pi r … nope pi r squared" kept the 2 and the slip (a restart after "nope").

## Fixes · corrections and grouping · 2026-12-07 morning

Asked for after the overnight run: fix self-corrections that left the slip in, and groupings that close early or run
on. Engine only (`engine/engine.js`); released in 0.4.0.

Corrections. A marker splits what was said into a slip and a fix, and the engine now decides how much of the slip the
fix replaces: a dangling sign or relation; a reorder ("backwards", "flip that", "upside down"); one word swapped ("two
a c … four a c"); a restart that says two or more words again; the fix re-saying a stretch after a word or two of its
own ("one half m v squared"); an anchor word; the same kind of word ("cubed … squared"); or the whole side, for a
retraction ("scratch that", "nope", "my bad") or a fresh start ("for all …", "his law …"). Also new: "X instead",
"X, not Y", a hesitation between pauses before a restart, reason asides ("the minus doesn't belong", "that's the
inductor"), "minus uh plus", and "i mean" used as talk rather than a marker.

Grouping. "times" can reach as far as a power that follows ("a k to the alpha l to the one minus alpha"); an exponent
ends before a letter that carries its own power; "choose" takes the sum before it ("n plus k minus one choose k",
keeping Pascal's rule); "a fraction with … on the bottom and … on top"; "the quantity A times the quantity B"; and
new plausibility checks: an index letter left out of a subscript, raising to the power 1, multiplying by a bare 1, the
same term on both sides of "=", a subscripted letter plus a number.

Caught and fixed on the way: "sec" was a unit word for seconds (it is the secant, and "one sec" is a pause); the
stutter pass ate the doubled o in "c h three c o o h".

    rung       06:57 right / near    now right / near
    basics-1     97% /  97%            97% /  97%
    basics-2     97% /  97%            97% / 100%
    niche-1      72% /  72%            75% /  78%
    niche-2      44% /  47%            53% /  58%
    niche-2b     33% /  40%            40% /  53%
    niche-2c     27% /  37%            33% /  43%
    niche-2d     43% /  50%            50% /  57%
    loose-1      67% /  67%            67% /  67%
    loose-2     100% / 100%           100% / 100%
    loose-3      53% /  53%           100% / 100%
    loose-3b     37% /  37%           100% / 100%
    loose-3c      3% /   3%           100% / 100%
    loose-3d      (40% old engine)    100% / 100%

77 items gained and none lost against the 06:57 run. The other suites, morning → now:
- Regular suite, said naturally with the field on: 88% → 93%; context off 73% → 76%; Probability 62% → 77%; no
  course picked 88% → 93% right, course told 95% → 98%.
- Stress (timed words): every kind up 1–2 points; corrections 83% → 85%, stacked 74% → 76%.
- Fresh (blind): 40% → 43% right with no check, 47% → 50% right or one tap away, 34 → 33 written as nothing.
- Judge: 11 gained, none lost.

Read with care: loose-3 to loose-3c were fixed while looking at their items. loose-3d was the blind check for the
correction model (40% on the old engine, 70% on the first pass, 100% once its misses were fixed), and the fresh test
is the blind check for the whole engine (+3 points).

Still open in grouping: N2c-19 `\mathrm{Var}(ax + b)` scope; N2-18 a pause before "squared" after "e of x"; N2b-28
logistic growth, where "the quantity one minus n over k" should read as one minus n/k; N2c-27 "rate equals" drops
"rate" as a lead-in (a one-word left side as `\text{rate}` would fix it and "profit equals revenue minus cost").
Note for the next round: a fresh blind correction rung and a fresh blind grouping rung, to see how far the fixes reach.

Later the same morning, a second pass on corrections, checked against the corrections we tell people work:
- "wait, sorry, 5y instead of 8y" now changes only that term, spoken or typed, mid-equation or at the end ("3x + 5y =
  24"); it never worked before (`3x + 8y = 25y(8y)`). "Five y not eight y" after a marker works the same, and so does a
  bare "… wait, sorry … five y" when the other side has no y term.
- "no, all over T sub H" is a regroup again: the first pass had broken it (it dropped "t sub c"); a fix starting with
  "all" now replaces only an ending it says again ("over two … no, all over two").
- "make it" and "start over" work with no pause around them; "twenty four … no, five" is 5, not 25.
- `tests/run.js` now ends with those lines (3 of 3 kept).
Nothing moved on the ladder (loose-3, 3b, 3c, 3d all still 100%), the regular and stress suites are the same, the fresh
test gained one messy item (B: 47% → 48% right) and the judge one.
