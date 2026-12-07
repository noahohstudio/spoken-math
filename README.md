# spoken-math

An engine that writes the math you say.

This is an early prototype for testing how people speak math. Say "x equals negative b plus or minus the square root
of b squared minus four a c, all over two a" and it writes the quadratic formula. Say "P of A given B equals P of A
intersect B over P of B" and it writes the definition of conditional probability.

The hard part isn't hearing the words. It's knowing what they mean. "Three minus five over two" could be 3 − 5⁄2 or
(3 − 5)⁄2, and people rarely say which. So this engine lists every way the words can be read and picks the likeliest.
It writes its best guess and offers the other reading for a moment, one tap to swap. It only stops to ask when it
really can't tell, and it remembers your answer.

**It's not finished, and it gets things wrong.** That's the point of sharing it: every formula you mark "not quite" shows
what to fix next. This is version 0.4.0, still the one for testing with people; [CHANGELOG.md](CHANGELOG.md) has what changed.

## Try it

**[Open the page](https://noahohstudio.github.io/spoken-math/)** in **Chrome** or **Safari** on a computer. Phones should work too (tap the bar), but they're less tested.

1. **Hold Space and say a formula**, the way you normally would. Let go when you're done. You can also tap the bar, or
   type what you'd say.
2. **Watch it form as you talk.** When you let go, it's written in the list.
3. **Mark it.** Tap **Yes** if it's what you meant, or **Not quite** if it isn't. For "not quite", pick what you meant
   from its other guesses, or say it in words or LaTeX.
4. **Next person** (top right) clears the page when you hand the computer to someone else. Their formulas stay in the
   log, and nothing it learned from the last person carries over.
5. **Log** (top right) has everyone's formulas. Copy a report and paste it into any message, or download the log. No
   account needed.

The first time, your browser asks to use the microphone. Allow it.

**Running a test session with someone?** [kit/](kit/) has a five-minute script, what to watch for, a note sheet to
print, how results get back to you, and short invites.

**To run it on your own computer:** download this folder, open a terminal in it, and run

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 in Chrome. (Opening `index.html` straight from your files may not hear you: browsers
are strict about the microphone outside a web address.)

## What to try

Say formulas from your own courses, the way you'd say them to a classmate. Some to start with:

- "P of A union B equals P of A plus P of B minus P of A intersect B"
- "P of A complement equals one minus P of A"
- "the expected value of X equals mu"
- "x equals negative b plus or minus the square root of b squared minus four a c, all over two a"
- "the integral from zero to one of x squared d x"
- "three minus five over two", then the same with a pause after "three"

There's no course to pick. The engine tells the course itself, from the formulas it knows, telltale words ("given",
"choose", "integral") and the last few formulas, and shows its guess on each one.

### Say the format

Add a format before or after a formula, and it's written that way:

| Say | You get |
|---|---|
| "x squared plus y squared equals r squared, **as LaTeX**" | `$x^2 + y^2 = r^2$` |
| "**as plain text,** eta equals one minus T sub C over T sub H" | η = 1 − T_C / T_H |
| "E equals m c squared, **as code**" | `E = m * c**2` (Python) |
| "**as an equation,** F equals m a" | the formula, set as math |

The format words aren't part of the formula. The default format is in **Settings**.

## How well it does today

These numbers come from the test cases in `tests/`, typed into the engine (speech recognition isn't part of the test).
Run them with `node tests/run.js`.

| Test | Result |
|---|---|
| Common formulas, said naturally | 93% right with no check (algebra, calculus, physics, chemistry 100%; probability 77%) |
| The course, told from the words alone | 98% right (40 of 41) |
| The same formulas with known formulas switched off | 76% right |
| Ambiguous phrases with a pause or a grouping word ("all over") | 100% settle with no check |
| Ambiguous phrases with no cue | It stops to ask 10% of the time; otherwise it writes its best guess and offers the other. The right meaning is always written or one tap away |
| Formulas as a professor actually said them in a lecture | 50% right with no check (4 of 8) |
| Formats said with a formula ("…, as LaTeX") | 100% heard, and the formula still right |
| The same 56 formulas said messily: fillers, hedges ("I think it's"), stutters, restarts, corrections ("cubed, I mean, squared"), mishearings | 89% right with no check (42% before the speech cleanup); 0 crashes in 1,320 tries |
| Sloppy or plain wrong phrases ("plus times three", "x squared equals negative one") | 38 of 40 refused or written as said |
| Phrasings written by people who never saw the engine (383 scored, six sets) | 43% right with no check, 50% right or one tap away (40% and 46% in 0.3.0); 0 crashes |
| The newest of those sets (88 phrasings, a mixed week of classes), measured before anything was fixed from it | 26% right with no check |
| The ladder (`tests/ladder/`): simple formulas from every subject, said plainly (60) | 97% right with no check, 98% right or one tap away (80% in 0.3.0) |
| The ladder: intro college courses (36) and second-year courses (126), written blind | 75% and 44% right with no check (36% and 12% in 0.3.0) |
| The ladder: self-corrections, a set written after the fixes and before anyone looked at what it missed (30) | 70% right when first run (33% in 0.3.0); 100% now |

The messy-speech numbers come from `node tests/stress.js` (add `--raw` to see the engine without its speech cleanup),
the blind ones from `node tests/fresh/run.js`, the ladder from `node tests/ladder/run.js`. The stress test's phrasings
were written alongside the cleanup, and most of the fresh and ladder sets have since been used to find fixes, so all
three flatter the engine. The newest fresh set, measured before any fix, is the honest number: **said your own way,
about one formula in four comes out right with no question.** Said the plain way a textbook would read it, most do.

### What it gets wrong (known gaps)

So testers aren't surprised:

- **Formulas said the way they're written.** "n factorial over n minus k factorial k factorial", "one plus one over n to
  the n", "x bar minus mu over sigma over root n": a person knows where each group ends; the engine follows order of
  operations and often doesn't. This is the biggest gap. Saying "the quantity", "all over" or pausing where a group
  ends fixes most of them.
- **Long formulas said fast**, like the binomial, Poisson and normal densities.
- **Subscripts said without "sub"**: "v f", "t cold", "x i" outside a sum, "E a" for the activation energy.
- **Capital letters.** Speech recognizers don't hear case, so "P of A" can come out as "p of a". Matching a known
  formula fixes the case; "capital" or "big" before a letter works too.
- **A quantity named in words isn't written.** "The force is k q one q two over r squared" writes the right-hand side;
  there's no F, because none was said.
- **Structure said after the parts** works for the common ways ("that whole thing is squared", "take the square root
  of all that", "integrate that from 0 to 3", "flip it", "make that negative", "divide by m one plus m two", "add those
  up for i from one to n", "… on top, … on the bottom"). Other ways of saying it, and two at once, often don't.
- **Corrections** work when the fix says what it replaces: "two a c … no, four a c", "wait, sorry, five y instead of
  eight y", "scratch that", "backwards". A fix that only hints ("no, the other one") can still miss, and so can two
  corrections in a row with no pause.
- **"To" for "two"** is read where nothing else makes sense ("all over to a"); elsewhere it stays "to".
- **Small things that come out wrong:** "times" between letters is written with a dot (a · b); "one hundred twenty" is
  written 100 · 20; "the variance of a x plus b" can close its parentheses early.
- **Not yet:** a piecewise function said without the word "piecewise"; a word as the left side ("rate equals …").

## Privacy

Everything you do stays in your browser until you choose to send it. In Chrome, voice goes through the browser's
built-in speech recognizer, which sends the audio to Google to turn it into words. Safari uses Apple's speech recognition. This page
doesn't store or send anything itself. Your log lives in your browser's storage; **Clear the log** in Log
removes it.

## For people improving it

It's plain HTML and JavaScript, with no build step and no dependencies except [KaTeX](https://katex.org) for drawing
formulas.

| File | What it is |
|---|---|
| `index.html`, `app.js`, `style.css` | The try-it page |
| `config.js` | The version, the GitHub repository feedback goes to, and an optional email address for people without GitHub |
| `engine/engine.js` | The engine. Runs in the browser and in Node |
| `engine/formulas.js` | The formulas it already knows, by course. Add your course's here |
| `engine/named.js` | 476 formulas you can ask for by name ("the quadratic formula", "gauss's law"), with their other common forms |
| `tests/cases.js`, `tests/run.js` | Test cases and the runner: `node tests/run.js` (add `-v` to see every phrasing) |
| `tests/stress.js` | The stress test: every formula said with fillers, pauses, stutters, corrections and mishearings, plus sloppy and wrong phrases (`--json FILE` saves every try) |
| `tests/fresh/` | The fresh test: phrasings written by people who never saw the engine, each with what they meant. `node tests/fresh/run.js` (`-v` for every miss) |
| `tests/ladder/` | The ladder: sets of formulas written blind, each nicher or said more loosely than the last. `node tests/ladder/run.js` (`--misses` for every miss); `LOG.md` has every run, `AGENT.md` the brief for writing new sets |
| `tests/sim-voice.js` | A scripted voice, for trying the voice path without a microphone: open `index.html?voice=sim` |
| `CHANGELOG.md` | What changed in each version |
| `kit/` | The test kit: a five-minute session script, what to watch for, a printable note sheet, feedback paths, invites |
| `.github/ISSUE_TEMPLATE/feedback.yml` | The feedback form testers fill in |

**How the engine reads a formula:**

1. **Normalize** the words: turn symbols a recognizer types (+, =, ²) into words, split merges ("4ac" → 4 a c), and
   fix homophones ("pie" → pi). A format phrase ("as LaTeX") at the start or end is set aside.
2. **Lex** the words into tokens: "the square root of", "all over", "end quantity", "union".
3. **Enumerate** every reading. Some words could reach further or less far ("over" can take one term or everything
   before it), and each choice gives a different reading.
4. **Score** each reading. Grouping words like "all over" or "the quantity" settle it outright. Order of operations is
   the default, so wider readings cost a little. A pause that falls at a reading's big boundary counts for it, but a
   missing pause never counts against one. Matching a known formula from your course counts a lot.
5. **Write, offer, or ask.** If the best reading is clearly ahead, write it. If it's ahead but not by much, write it
   and offer the second for a few seconds, one tap to swap. Only when the best is under even odds, or the two best
   are within 12 points, stop and ask "Which did you mean?" with two choices. An answer or a swap is remembered for
   the word that made the phrase ambiguous (like "over"), so the same kind of phrase reads your way next time.
   **Settings → Forget** clears that.
6. **A root before a sum** ("the square root of b squared minus four a c") is read as covering the whole sum, unless
   you pause right after the root.

When you change the engine, run all four before and after: `npm test`, `npm run stress`, `npm run fresh` and
`node tests/ladder/run.js`. The
numbers should only go up. When a tester's report shows a miss, add it to `tests/cases.js` first, then fix it. For an
honest number, write a new fresh set before you look at what it misses.

## Feedback

Use the page's **Log** button. **Copy a report** and paste it into a text or an email to whoever asked you to try it:
it has what you said, what was written, and what you marked. No account needed. If the page has an email address set
in `config.js`, **Email it** does that in one step. If you use GitHub, **Open a GitHub issue** fills one in, or
[open an issue](https://github.com/noahohstudio/spoken-math/issues/new?template=feedback.yml) with the "Feedback from
trying it" form.

## License

MIT. See [LICENSE](LICENSE).
