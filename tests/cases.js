// Test cases for the engine. Run them with: node tests/run.js
//   drills   the same words, two meanings: with a pause or a grouping word it should settle; with no cue, it should ask
//   lecture  formulas as a professor said them out loud (Harvard Stat 110, lecture 1, with times), the board's formula
//            as the target. The hardest set: lecturers say formulas the way they write them.
//   formats  a format said with a formula ("…, as LaTeX") is heard and dropped; "as" that belongs to the math isn't
//   mine     phrases a person adds for a format of their own
(function (root) {
  const DRILLS = [
    {"id":"d1a","pair":"three-five","name":"Three minus five over two","meaning":"3 minus a half of 5","tex":"3 - \\frac{5}{2}","say":["three, minus five over two","three minus five over two"],"canon":"three minus the fraction five over two end fraction"},
    {"id":"d1b","pair":"three-five","name":"Three minus five over two","meaning":"(3 − 5) divided by 2","tex":"\\frac{3 - 5}{2}","say":["three minus five, over two","three minus five all over two"],"canon":"the quantity three minus five all over two"},
    {"id":"d2a","pair":"one-x","name":"One over x plus two","meaning":"1/x, then add 2","tex":"\\frac{1}{x} + 2","say":["one over x, plus two","one over x plus two"],"canon":"the fraction one over x end fraction plus two"},
    {"id":"d2b","pair":"one-x","name":"One over x plus two","meaning":"1 divided by (x + 2)","tex":"\\frac{1}{x + 2}","say":["one over, x plus two","one over the quantity x plus two"],"canon":"one over the quantity x plus two"},
    {"id":"d3a","pair":"e-x","name":"e to the x plus one","meaning":"e to the x, then add 1","tex":"e^{x} + 1","say":["e to the x, plus one","e to the x plus one"],"canon":"e to the x power plus one"},
    {"id":"d3b","pair":"e-x","name":"e to the x plus one","meaning":"e raised to x + 1","tex":"e^{x + 1}","say":["e to the, x plus one","e to the x plus one power"],"canon":"e to the x plus one power"},
    {"id":"d4a","pair":"two-n","name":"Two to the n minus one","meaning":"2ⁿ, then subtract 1","tex":"2^{n} - 1","say":["two to the n, minus one","two to the n minus one"],"canon":"two to the n power minus one"},
    {"id":"d4b","pair":"two-n","name":"Two to the n minus one","meaning":"2 raised to n − 1","tex":"2^{n - 1}","say":["two to the, n minus one","two to the n minus one power"],"canon":"two to the n minus one power"},
    {"id":"d5a","pair":"sine","name":"Sine x plus y","meaning":"sin x, then add y","tex":"\\sin x + y","say":["sine x, plus y","sine x plus y"],"canon":"sine x plus y"},
    {"id":"d5b","pair":"sine","name":"Sine x plus y","meaning":"the sine of (x + y)","tex":"\\sin(x + y)","say":["sine of, x plus y","sine of the quantity x plus y"],"canon":"sine of the quantity x plus y"},
    {"id":"d6a","pair":"a-sub","name":"a sub n minus one","meaning":"aₙ, then subtract 1","tex":"a_{n} - 1","say":["a sub n, minus one","a sub n minus one"],"canon":"a sub n minus one"},
    {"id":"d6b","pair":"a-sub","name":"a sub n minus one","meaning":"the term before aₙ","tex":"a_{n-1}","say":["a sub, n minus one","a sub the quantity n minus one"],"canon":"a sub the quantity n minus one"},
    {"id":"d7a","pair":"root","name":"Square root of x plus one","meaning":"√x, then add 1","tex":"\\sqrt{x} + 1","say":["the square root of x, plus one","root x plus one"],"canon":"the square root of x end root plus one"},
    {"id":"d7b","pair":"root","name":"Square root of x plus one","meaning":"the root of (x + 1)","tex":"\\sqrt{x + 1}","say":["the square root of, x plus one","the square root of x plus one end root"],"canon":"the square root of x plus one end root"},
    {"id":"d8a","pair":"abcd","name":"a plus b over c plus d","meaning":"one big fraction","tex":"\\frac{a + b}{c + d}","say":["a plus b, over, c plus d","the quantity a plus b over the quantity c plus d"],"canon":"the quantity a plus b end quantity over the quantity c plus d end quantity"},
    {"id":"d8b","pair":"abcd","name":"a plus b over c plus d","meaning":"only b over c is a fraction","tex":"a + \\frac{b}{c} + d","say":["a plus b over c plus d","a, plus b over c, plus d"],"canon":"a plus the fraction b over c end fraction plus d"},
    {"id":"d9a","pair":"x-2y","name":"x over two y","meaning":"x divided by 2y","tex":"\\frac{x}{2y}","say":["x over two y"],"canon":"x over the quantity two y end quantity"},
    {"id":"d9b","pair":"x-2y","name":"x over two y","meaning":"half of x, times y","tex":"\\frac{x}{2}y","say":["x over two, times y","x over two, y"],"canon":"the fraction x over two end fraction times y"},
    {"id":"d10a","pair":"f-of","name":"f of x plus h","meaning":"f(x), then add h","tex":"f(x) + h","say":["f of x, plus h","f of x plus h"],"canon":"f of x plus h"},
    {"id":"d10b","pair":"f-of","name":"f of x plus h","meaning":"f applied to x + h","tex":"f(x + h)","say":["f of, x plus h","f of the quantity x plus h"],"canon":"f of the quantity x plus h"},
  ];
  const LECTURE = [
    {"id":"l-binom","at":"36:12","name":"Binomial coefficient","note":"He said it twice; the parentheses were never said.","tex":"\\frac{n!}{(n-k)!\\,k!}","say":["n factorial over n minus k factorial k factorial"],"canon":"the fraction n factorial over the quantity n minus k end quantity factorial times k factorial end fraction"},
    {"id":"l-falling","at":"44:28","name":"Ordered, without replacement","note":"He went on “all the way down to n minus k plus 1”; three factors here, since the lab has no “…” yet.","tex":"n(n-1)(n-2)","say":["n times n minus 1, n minus 2","n times n minus 1 times n minus 2"],"canon":"n times the quantity n minus 1 end quantity times the quantity n minus 2 end quantity"},
    {"id":"l-bose","at":"45:23","name":"Unordered, with replacement","note":"“Choose” takes the whole sum before it.","tex":"\\binom{n+k-1}{k}","say":["n plus k minus 1 choose k"],"canon":"the quantity n plus k minus 1 end quantity choose k"},
    {"id":"l-fullhouse","at":"39:15","name":"Full house","note":"He built it over 80 seconds, bottom first; here it’s said in one breath, the way a dictation would be.","tex":"\\frac{13\\binom{4}{3}\\cdot 12\\binom{4}{2}}{\\binom{52}{5}}","say":["13 times 4 choose 3 times 12 times 4 choose 2 over 52 choose 5"],"canon":"the fraction 13 times the quantity 4 choose 3 end quantity times 12 times the quantity 4 choose 2 end quantity over 52 choose 5 end fraction"},
    {"id":"l-nk","at":"43:42","name":"Ordered, with replacement","note":"Simple, and it lands.","tex":"n^k","say":["n to the k"],"canon":"n to the k"},
    {"id":"l-hands","at":"35:44","name":"Possible hands","note":"The full house’s denominator.","tex":"\\binom{52}{5}","say":["52 choose 5"],"canon":"52 choose 5"},
    {"id":"l-1024","at":"34:31","name":"Two to the tenth","note":"“Is” for equals.","tex":"2^{10} = 1024","say":["2 to the 10th power is 1024"],"canon":"2 to the 10 equals 1024"},
  ];
  const FORMATS = [
    {"say":"a squared plus b squared equals c squared, as LaTeX","item":"pythagoras","format":"latex"},
    {"say":"as plain text, eta equals one minus T sub C over T sub H","item":"carnot","format":"plain"},
    {"say":"E equals m c squared as code","item":"einstein","format":"code"},
    {"say":"as an equation, F equals m a","item":"newton","format":"equation"},
    {"say":"x equals negative b plus or minus the square root of b squared minus four a c, all over two a, as la tech","item":"quadratic","format":"latex"},
    {"say":"K equals one half m v squared, as python","item":"kinetic","format":"code"},
    {"say":"P V equals n R T in plain text","item":"ideal-gas","format":"plain"},
    {"say":"in latex, e to the i pi plus one equals zero","item":"euler","format":"latex"},
    {"say":"for my lab report, V equals I R","item":"ohm","format":"equation"},
    {"say":"as plain text, N equals N naught e to the negative lambda t","item":"decay","format":"plain"},
    {"say":"the limit as x approaches zero of sine x over x","item":null,"format":null},
    {"say":"x equals a s plus b","item":null,"format":null},
    {"say":"v squared equals u squared plus two a s","item":null,"format":null},
  ];
  const MINE = [{"phrase":"for my lab report","format":"equation","numbered":true}];
  const api = { drills: DRILLS, lecture: LECTURE, formats: FORMATS, mine: MINE };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SpokenMathCases = api;
})(typeof self !== 'undefined' ? self : globalThis);
