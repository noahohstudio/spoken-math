# Changelog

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
- `tests/fresh/`: 390 phrasings written by people who never saw the engine, with `npm run fresh`. 40% right with no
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
