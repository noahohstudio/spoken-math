// A scripted recognizer, for trying the voice path without a microphone: open index.html?voice=sim, pick a phrase in
// the chip at the top left, and hold Space. It "says" the phrase word by word, with a longer gap at each comma, the
// way a real recognizer's interim results arrive. Everything after that is the real page.
(() => {
  if (!/[?&]voice=sim\b/.test(location.search)) return;
  const PHRASES = [
    'P of A given B equals P of A intersect B over P of B',
    'x equals negative b plus or minus the square root of b squared minus four a c, all over two a',
    'three minus five over two',
    'P of A union B equals P of A plus P of B minus P of A intersect B',
    'the expected value of X equals mu, as LaTeX',
    'n factorial over n minus k factorial k factorial',
  ];
  let phrase = PHRASES[0];
  class SimSR {
    constructor() { this.timers = []; this.words = []; }
    emit(final) { const r = [Object.assign([{ transcript: this.words.join(' ') }], { isFinal: final })]; if (this.onresult) this.onresult({ results: r }); }
    start() {
      this.timers.push(setTimeout(() => this.onaudiostart && this.onaudiostart({}), 280));
      let t = 520;
      phrase.split(/\s+/).forEach((w) => {
        t += 210;
        this.timers.push(setTimeout(() => { this.words.push(w.replace(/,$/, '')); this.emit(false); }, t));
        if (/,$/.test(w)) t += 480;
      });
    }
    stop() { this.timers.forEach(clearTimeout); setTimeout(() => { this.emit(true); if (this.onend) this.onend({}); }, 260); }
    abort() { this.timers.forEach(clearTimeout); setTimeout(() => this.onend && this.onend({}), 10); }
  }
  window.__SimSR = SimSR;
  addEventListener('DOMContentLoaded', () => {
    const chip = document.createElement('div');
    chip.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:40;font:500 12px system-ui;background:#fff8;border:1px dashed #999;border-radius:10px;padding:6px 8px;display:flex;gap:6px;align-items:center;max-width:calc(100vw - 24px)';
    chip.innerHTML = `<span>Simulated voice says</span><select style="max-width:46vw">${PHRASES.map((p) => `<option>${p}</option>`).join('')}</select>`;
    document.body.append(chip);
    const sel = chip.querySelector('select');
    sel.onchange = () => { phrase = sel.value; sel.blur(); };
  });
})();
