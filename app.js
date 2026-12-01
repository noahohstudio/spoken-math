// The try-it page: hold Space (or tap the mic), say a formula, see it written, and mark whether it got it right.
// Everything a tester does stays in their own browser until they choose to send it (Send feedback).
(() => {
  const CFG = Object.assign({ version: '0.1.0', repo: '' }, window.SPOKEN_MATH || {});
  const SM = window.SpokenMath;
  SM.setLibrary(window.SpokenMathFormulas.formulas);
  SM.setFormats([]);

  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const K = (tex, display) => { try { return katex.renderToString(tex, { displayMode: !!display, throwOnError: false, trust: true, strict: false }); } catch (e) { return esc(tex); } };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: still works, just not saved */ } },
  };
  const S = Object.assign({ field: 'Probability', style: 'equation', unsure: 'ask', pauses: '1', tester: '' }, store.get('spokenmath.settings', {}));
  let LOG = store.get('spokenmath.log', []);
  const saveSettings = () => store.set('spokenmath.settings', S);
  const saveLog = () => { store.set('spokenmath.log', LOG); $('#count').textContent = LOG.length; $('#count').hidden = !LOG.length; $('#intro').hidden = LOG.length > 2; };
  const cfg = (extra = {}) => Object.assign({ field: S.field, context: true, pauses: S.pauses === '1', unsure: S.unsure }, extra);

  const above = $('#above'), mic = $('#mic'), status = $('#status');
  const touch = matchMedia('(pointer: coarse)').matches;
  const SIM = !!window.__SimSR;   // ?voice=sim: a scripted recognizer (tests/sim-voice.js)
  const SR = window.__SimSR || window.SpeechRecognition || window.webkitSpeechRecognition;
  let micState = 'unknown', micBlocked = false;
  if (!SIM && navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'microphone' }).then((p) => {
      micState = p.state; micBlocked = p.state === 'denied'; idleStatus();
      p.onchange = () => { micState = p.state; micBlocked = p.state === 'denied'; idleStatus(); };
    }).catch(() => {});
  }
  let phase = 'idle', pending = null;

  // ── words paired with the parts they made ──
  function renderPaired(scope, tex, said) {
    const eq = $('.f-eq', scope), words = $('.f-said', scope);
    katex.render(tex, eq, { trust: true, strict: false, displayMode: true, throwOnError: false });
    words.textContent = '';
    said.forEach((s, i) => {
      const sp = document.createElement('span'); sp.textContent = s; sp.dataset.p = i;
      if (!eq.querySelector(`.p${i}`)) sp.className = 'bare';
      words.append(sp, ' ');
    });
    const light = (i, on) => scope.querySelectorAll(`.p${i}, .f-said [data-p="${i}"]`).forEach((el) => el.classList.toggle('on-pair', on));
    words.onmouseover = (e) => { const i = e.target.dataset && e.target.dataset.p; if (i != null) light(i, true); };
    words.onmouseout = (e) => { const i = e.target.dataset && e.target.dataset.p; if (i != null) light(i, false); };
  }

  // ── the log: every formula, with your verdict ──
  const LABEL = { equation: 'math', latex: 'LaTeX', plain: 'plain text', code: 'code' };
  function renderLog() {
    const ol = $('#log');
    ol.innerHTML = '';
    LOG.slice().reverse().forEach((e) => ol.append(entryEl(e)));
    saveLog();
  }
  function entryEl(e) {
    const li = document.createElement('li');
    li.className = 'entry'; li.dataset.id = e.id;
    const when = new Date(e.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    li.innerHTML = `
      <div class="meta"><span>${e.source === 'voice' ? 'Said' : 'Typed'} · ${when}</span>${e.format ? `<span class="as">as ${esc(LABEL[e.format])}</span>` : ''}</div>
      <div class="f-eq"></div><div class="f-said"></div>
      ${e.fmt !== 'equation' ? `<div class="out ${e.fmt === 'plain' ? 'plain' : ''}">${esc(e.out)}</div>` : ''}
      <div class="acts">
        <span class="q">Right?</span>
        <button class="btn small verdict ${e.verdict === 'right' ? 'right' : ''}" data-a="right">Yes</button>
        <button class="btn small verdict ${e.verdict === 'wrong' ? 'wrong' : ''}" data-a="wrong">Not quite</button>
        <span class="grow"></span>
        <button class="btn small ghost" data-a="hear">Hear it</button>
        <button class="btn small ghost" data-a="copy">Copy</button>
        <button class="btn small ghost" data-a="remove" aria-label="Remove">✕</button>
      </div>
      ${e.verdict === 'wrong' ? meantHtml(e) : ''}`;
    renderPaired(li, e.paired || e.set, e.said || []);
    return li;
  }
  function meantHtml(e) {
    const alts = (e.readings || []).filter((r) => r.tex !== e.set);
    return `<div class="meant">
      ${alts.length ? `<span class="lab">Was it one of these?</span><div class="alts">${alts.map((r, i) => `<button class="alt ${e.meant && e.meant.tex === r.tex ? 'on' : ''}" data-alt="${i}">${K(r.tex)}</button>`).join('')}</div>` : ''}
      <span class="lab">${alts.length ? 'Or say' : 'Say'} what you meant, in words or LaTeX:</span>
      <div class="row2"><input data-meant placeholder="like “the quantity x plus 1, all over 2”, or \\frac{x+1}{2}" value="${esc(e.meant && e.meant.text || '')}"><button class="btn small" data-a="save-meant">Save</button></div>
    </div>`;
  }
  $('#log').addEventListener('click', (ev) => {
    const li = ev.target.closest('.entry'); if (!li) return;
    const e = LOG.find((x) => x.id === li.dataset.id); if (!e) return;
    const alt = ev.target.closest('[data-alt]');
    if (alt) { const alts = e.readings.filter((r) => r.tex !== e.set); e.meant = { tex: alts[+alt.dataset.alt].tex }; saveLog(); li.replaceWith(entryEl(e)); return; }
    const a = ev.target.closest('[data-a]'); if (!a) return;
    const act = a.dataset.a;
    if (act === 'right' || act === 'wrong') { e.verdict = e.verdict === act ? null : act; if (act === 'right') e.meant = null; saveLog(); li.replaceWith(entryEl(e)); if (e.verdict === 'wrong') { const n = $(`.entry[data-id="${e.id}"] [data-meant]`); n && n.focus(); } }
    if (act === 'save-meant') { const v = $('[data-meant]', li).value.trim(); e.meant = v ? { text: v } : e.meant; saveLog(); li.replaceWith(entryEl(e)); flash('Saved. Thank you!'); }
    if (act === 'hear') hear(e.read);
    if (act === 'copy') copy(e.fmt === 'equation' ? e.latex : e.out, 'Copied');
    if (act === 'remove') { LOG = LOG.filter((x) => x !== e); renderLog(); }
  });
  $('#log').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.matches('[data-meant]')) { ev.preventDefault(); ev.target.closest('.entry').querySelector('[data-a="save-meant"]').click(); } });

  function record(res, idx, source, how = {}) {
    const rd = res.readings[idx];
    const fmt = res.format ? res.format.format : S.style;
    const latex = SM.formatOut(rd, 'latex');
    const e = {
      id: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: new Date().toISOString(), source,
      heard: res.words.filter((w) => w.w !== ',').map((w) => w.raw).join(' '),
      pauses: res.tokens.filter((t) => t.pause && t.i > 0).map((t) => (t.pauseMs != null ? Math.round(t.pauseMs) : 'typed')),
      field: S.field, format: res.format ? res.format.format : null, formatSaid: res.format ? res.format.said : null, fmt,
      set: rd.tex, paired: rd.paired, said: res.said, latex, out: fmt === 'equation' ? latex : fmt === 'latex' ? `$${latex}$` : SM.formatOut(rd, fmt),
      read: SM.readBack(rd.tree), readings: res.readings.slice(0, 3).map((r) => ({ tex: r.tex, p: +r.p.toFixed(3) })),
      asked: !!how.asked, remembered: !!how.remembered, unsure: !!res.ask, picked: idx, verdict: null, meant: null, engine: CFG.version,
    };
    LOG.push(e); renderLog();
    const li = $(`.entry[data-id="${e.id}"]`); if (li) { li.classList.add('just'); li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    flash(`Written${e.format ? ` as ${LABEL[e.format]}` : ''}. Right? Mark it below.`);
    return e;
  }

  // ── reading what was said ──
  // It stops to ask only when it can't tell: its best reading is under even odds, or the two best are a near tie.
  // Otherwise it writes its best reading and offers the other for a few seconds, one tap to swap. It's a writing
  // tool, not a quiz, so it never tells you how you should have said it.
  const needsAsk = (r) => { const [a, b] = r.readings; return !!(r.ask && b && (a.p < 0.5 || a.p - b.p < 0.12)); };
  function run(input, source) {
    const res = SM.interpret(input, cfg({ typed: source === 'typed' }));
    if (res.format && !res.top) { message(`Heard “${res.format.said}”, but no formula`, 'Say the formula with it, before or after.'); return; }
    const n = res.words.filter((w) => w.w !== ',').length;
    if (!res.top || (res.ignored.length >= 3 && res.ignored.length > n * 0.5)) {
      message('That didn’t sound like math', `Heard: “${res.words.map((w) => w.raw).join(' ')}”. Try again, or type it.`); return;
    }
    if (!res.ask) { above.innerHTML = ''; record(res, 0, source); return; }
    // If you've answered this kind of phrase before, it reads it the way you did
    const k = remembered(res);
    if (k != null) { above.innerHTML = ''; record(res, k, source, { remembered: true }); return; }
    if (needsAsk(res)) showCheck(res, source);
    else { const e = record(res, 0, source); offerOther(res, 1, e); }
  }

  // ── what it remembers about a phrase that reads two ways ──
  // Each reading records how far each word reached (tight, one more term, wide). The word whose reach differs between
  // the readings is what made it ambiguous; your answer (in the check, or a swap) is remembered for that word.
  let MEM = store.get('spokenmath.mem', {});
  const saveMem = () => store.set('spokenmath.mem', MEM);
  const reach = (r) => { const m = {}; (r.trail || []).forEach((c) => { m[c.t.i + ':' + (c.side || '')] = c; }); return m; };
  function learn(res, pick) {
    const opts = res.readings.slice(0, 3), mine = reach(opts[pick]);
    for (const c of Object.values(mine)) {
      const id = c.t.i + ':' + (c.side || '');
      if (opts.some((o, j) => j !== pick && reach(o)[id] && reach(o)[id].opt !== c.opt)) { MEM[`${c.t.k}:${c.side || ''}`] = { opt: c.opt, word: c.t.text, at: new Date().toISOString() }; saveMem(); return; }
    }
  }
  function remembered(res) {
    const fits = res.readings.slice(0, 3).map((o) => {
      let hit = false;
      for (const c of Object.values(reach(o))) { const m = MEM[`${c.t.k}:${c.side || ''}`]; if (!m) continue; if (m.opt !== c.opt) return false; hit = true; }
      return hit;
    });
    const i = fits.indexOf(true);
    return i >= 0 && fits.filter(Boolean).length === 1 ? i : null;
  }

  // The other reading, offered for a few seconds after it writes its best. One tap swaps it in, and it's remembered.
  function offerOther(res, alt, e) {
    const r = res.readings[alt]; if (!r || !e) return;
    clearTimeout(aboveT);
    above.innerHTML = `<div class="card toast"><span>Written.</span><button class="btn small alt" title="Use this reading instead">or <span class="altk">${K(r.tex)}</span></button></div>`;
    $('.alt', above).onclick = () => {
      const latex = SM.formatOut(r, 'latex');
      Object.assign(e, { set: r.tex, paired: r.paired, latex, out: e.fmt === 'equation' ? latex : e.fmt === 'latex' ? `$${latex}$` : SM.formatOut(r, e.fmt),
        read: SM.readBack(r.tree), picked: alt, swapped: true });
      learn(res, alt); saveLog(); renderLog(); above.innerHTML = '';
      flash('Swapped. It will read it that way next time.');
    };
    aboveT = setTimeout(() => { if (phase === 'idle' && !live && $('.card.toast', above)) above.innerHTML = ''; }, 6000);
  }

  function liveCard(words, typedText) {
    const typed = typedText != null;
    const res = (typed ? typedText.trim() : words.length) ? SM.interpret(typed ? typedText : { words }, cfg({ partial: true, typed })) : null;
    above.innerHTML = `<div class="card live"><div class="eyebrow">${typed ? 'Reading as you type' : live && !live.audio ? 'Starting the mic…' : 'Listening'}</div><div class="f-eq"></div><div class="f-said"></div></div>`;
    const card = $('.card', above), top = res && res.readings[0];
    if (top) { renderPaired(card, top.paired, res.said); const sp = $$('.f-said [data-p]', card); if (sp.length) sp[sp.length - 1].style.fontWeight = '600'; }
    else { $('.f-eq', card).innerHTML = K('\\htmlClass{hole}{\\square}', true); $('.f-said', card).textContent = res && res.format ? '' : typed ? '' : words.length ? words.map((w) => w.w).join(' ') : 'Say a formula'; }
    if (res && (res.format || res.formatHeld)) card.insertAdjacentHTML('beforeend', `<div class="fmt">as <b>${esc(res.format ? LABEL[res.format.format] : '…')}</b></div>`);
  }

  function showCheck(res, source) {
    phase = 'check'; pending = { res, source };
    const opts = res.readings.slice(0, 2);
    above.innerHTML = `<div class="card check" style="--n:${opts.length}"><div class="eyebrow">Which did you mean?</div>
      <div class="opts">${opts.map((r, i) => `<button class="opt" data-i="${i}"><div class="f-eq">${K(r.tex, true)}</div></button>`).join('')}</div>
      <div class="foot"><span>${touch ? 'Tap the one you meant.' : 'Click one, press 1 or 2, or hold Space and say “the first one”.'}</span>
        <button class="btn small" data-c="none">Neither</button></div></div>`;
    $$('.opt', above).forEach((b) => { b.onclick = () => choose(+b.dataset.i); });
    $('[data-c=none]', above).onclick = () => { const p = pending; cancel(); const e = record(p.res, 0, p.source, { asked: true }); e.verdict = 'wrong'; saveLog(); renderLog(); const n = $(`.entry[data-id="${e.id}"] [data-meant]`); n && n.focus(); };
    status.innerHTML = 'Pick the one you meant';
  }
  function choose(i) {
    if (phase !== 'check' || !pending || i < 0 || i >= Math.min(2, pending.res.readings.length)) return;
    const p = pending; pending = null; phase = 'idle'; above.innerHTML = ''; idleStatus();
    learn(p.res, i);
    record(p.res, i, p.source, { asked: true });
  }
  function cancel() {
    if (live) { const L = live; L.cancelled = true; try { rec.abort(); } catch (e) { /* */ } finish(L); }
    pending = null; phase = 'idle'; above.innerHTML = ''; idleStatus();
  }

  // ── messages ──
  let aboveT = 0;
  function message(title, body, acts = '') {
    clearTimeout(aboveT);
    above.innerHTML = `<div class="card msg"><b>${esc(title)}</b>${body}<div class="acts">${acts}<button class="btn small" data-m="close">OK</button></div></div>`;
    $('[data-m=close]', above).onclick = () => { above.innerHTML = ''; };
  }
  function flash(text) { status.textContent = text; clearTimeout(aboveT); aboveT = setTimeout(idleStatus, 3500); }
  function idleStatus() {
    if (phase !== 'idle' || live) return;
    status.innerHTML = !SR ? 'This browser can’t hear. Use Chrome or Safari, or type.' : micBlocked ? 'The microphone is blocked for this page. Type, or allow it in the address bar.'
      : touch ? 'Tap the mic, talk, tap again' : 'Hold <kbd>Space</kbd> and talk, or tap the mic';
  }
  const ERR = {
    'not-allowed': ['The microphone is blocked', 'Allow it for this page (the icon in the address bar), then try again. Or type below.'],
    'service-not-allowed': ['This browser won’t let the page listen', 'Try Chrome or Safari, or type below. (Some built-in app browsers block the microphone.)'],
    network: ['The speech service didn’t answer', 'Chrome sends audio to Google to transcribe it. Check your connection, or type below.'],
    'audio-capture': ['No microphone found', 'Plug one in or pick one in your system settings.'],
    'no-speech': ['Didn’t hear anything', touch ? 'Tap the mic, talk, then tap it again.' : 'Hold Space while you talk, and let go when you’re done.'],
    'no-audio': ['The mic didn’t start', 'Try again. If it keeps happening, reload the page or use Chrome.'],
  };

  // ── voice ──
  let live = null, rec = null, meter = null;
  function askMic() {
    message('Turning on the microphone', `Your browser asks once. Allow it, then ${touch ? 'tap the mic' : 'hold Space'} and say a formula.`);
    navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => {
      s.getTracks().forEach((t) => t.stop()); micState = 'granted';
      message('The mic is on', `${touch ? 'Tap the mic' : 'Hold Space'} and say a formula. Let go and it’s written.`);
      aboveT = setTimeout(() => { if (phase === 'idle' && !live) above.innerHTML = ''; }, 4000);
    }).catch(() => { micBlocked = true; message(...ERR['not-allowed']); });
  }
  function startListen(mode) {
    if (live) return;
    if (!SR) { message('This browser can’t hear', 'It has no speech recognizer. Open this page in Chrome or Safari, or type below.'); return; }
    if (micBlocked) { message(...ERR['not-allowed']); return; }
    if (micState === 'prompt' && navigator.mediaDevices) { askMic(); return; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    const forChoice = phase === 'check';
    const L = live = { words: [], times: [], start: performance.now(), forChoice, hands: mode === 'hands', done: false, audio: false, error: null };
    rec = new SR(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onaudiostart = () => { L.audio = true; if (L !== live) return; mic.classList.remove('wait'); status.textContent = forChoice ? 'Say “first”, “second” or “third”' : L.hands ? 'Listening. Tap the mic when you’re done.' : 'Listening. Let go when you’re done.'; if (!forChoice) liveCard(L.words); startMeter(L); };
    rec.onresult = (e) => {
      let text = '';
      for (let k = 0; k < e.results.length; k++) text += e.results[k][0].transcript + ' ';
      const ws = text.trim().split(/\s+/).filter(Boolean), now = performance.now() - L.start;
      ws.forEach((_, k) => { if (L.times[k] == null) L.times[k] = now; });
      L.times.length = ws.length;
      L.words = ws.map((w, k) => ({ w, t: L.times[k] }));
      if (!L.forChoice && L === live) liveCard(L.words);
    };
    rec.onerror = (e) => { L.error = e.error; if (e.error === 'not-allowed') micBlocked = true; };
    rec.onend = () => finish(L);
    try { rec.start(); } catch (e) { live = null; rec = null; message(...ERR['no-audio']); return; }
    if (!forChoice) { phase = 'listening'; liveCard([]); }
    mic.classList.add('live', 'wait'); status.textContent = 'Starting the mic…';
    L.startT = setTimeout(() => { if (!L.audio && !L.done) { L.error = L.error || 'no-audio'; try { rec.abort(); } catch (e) { /* */ } finish(L); } }, 5000);
  }
  function stopListen() {
    if (!live) return;
    const L = live;
    try { rec.stop(); } catch (e) { /* already stopped */ }
    stopMeter(); status.textContent = 'Writing it…';
    setTimeout(() => finish(L), 1500);   // the last words arrive just after the mic stops
  }
  function finish(L) {
    if (L.done) return;
    L.done = true; clearTimeout(L.startT);
    if (live === L) { live = null; rec = null; }
    stopMeter(); mic.classList.remove('live', 'wait');
    if (L.cancelled) return;
    if (L.forChoice) { phase = 'check'; const c = SM.choice(L.words.map((w) => w.w).join(' ')); if (c >= 0) choose(c); else status.textContent = 'Pick the one you meant'; return; }
    phase = 'idle'; idleStatus();
    if (!L.words.length) { above.innerHTML = ''; const k = L.error && L.error !== 'aborted' ? L.error : L.audio ? 'no-speech' : 'no-audio'; message(...(ERR[k] || [`Voice stopped (${k})`, 'Try again, or type below.'])); return; }
    run({ words: L.words }, 'voice');
  }
  async function startMeter(L) {
    const ring = $('#level');
    if (SIM) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (L !== live) { stream.getTracks().forEach((t) => t.stop()); return; }
      const ac = new (window.AudioContext || window.webkitAudioContext)(), an = ac.createAnalyser(); an.fftSize = 512;
      ac.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      meter = { stream, ac, raf: 0 };
      const tick = () => {
        an.getByteTimeDomainData(buf);
        let s = 0; for (let k = 0; k < buf.length; k++) { const d = (buf[k] - 128) / 128; s += d * d; }
        ring.style.transform = `scale(${1 + Math.min(1, Math.sqrt(s / buf.length) * 6) * 0.35})`;
        meter.raf = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) { /* no level ring; voice still works */ }
  }
  function stopMeter() {
    if (meter) { cancelAnimationFrame(meter.raf); meter.stream.getTracks().forEach((t) => t.stop()); meter.ac.close(); meter = null; }
    $('#level').style.transform = '';
  }
  const hear = (text) => { if (!text || !('speechSynthesis' in window)) return; speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); };
  function copy(text, done) {
    const ok = () => flash(done);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => fallbackCopy(text, ok)); else fallbackCopy(text, ok);
  }
  function fallbackCopy(text, ok) { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { /* */ } t.remove(); }

  // ── keys and buttons ──
  const isField = (t) => t && t.closest && t.closest('input, textarea, select, dialog[open]');
  let spaceDown = false;
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey && !isField(e.target)) {
      e.preventDefault();
      if (e.repeat || spaceDown || live) return;
      spaceDown = true; startListen('hold'); return;
    }
    if (isField(e.target)) return;
    if (e.key === 'Escape' && (phase !== 'idle' || live)) { e.preventDefault(); cancel(); return; }
    if (phase === 'check' && /^[123]$/.test(e.key)) { e.preventDefault(); choose(+e.key - 1); }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code !== 'Space' || isField(e.target)) return;
    spaceDown = false;
    if (live && !live.hands) { e.preventDefault(); stopListen(); }
  });
  window.addEventListener('blur', () => { spaceDown = false; if (live && !live.hands) stopListen(); });
  mic.addEventListener('click', () => { if (live) stopListen(); else startListen('hands'); });

  const typed = $('#typed');
  typed.addEventListener('input', () => { if (phase !== 'check') { phase = typed.value.trim() ? 'typing' : 'idle'; if (typed.value.trim()) liveCard([], typed.value); else above.innerHTML = ''; } });
  $('#type').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = typed.value.trim(); if (!v) return;
    if (phase === 'check') { const c = SM.choice(v); if (c >= 0 && v.split(/\s+/).length <= 3) { choose(c); typed.value = ''; return; } }
    phase = 'idle'; typed.value = ''; run(v, 'typed');
  });

  // ── settings ──
  const field = $('#field'); field.value = S.field;
  field.addEventListener('change', () => { S.field = field.value; saveSettings(); });
  $('#settings-btn').addEventListener('click', () => $('#settings').showModal());
  $('#forget').addEventListener('click', () => { MEM = {}; saveMem(); flash('Forgotten. It will ask again when it can’t tell.'); });
  [['style', 'style'], ['unsure', 'unsure'], ['pauses', 'pauses'], ['tester', 'tester']].forEach(([id, k]) => {
    const el = $('#' + id); el.value = S[k];
    el.addEventListener(id === 'tester' ? 'input' : 'change', () => { S[k] = el.value; saveSettings(); });
  });

  // ── feedback ──
  const browser = () => { const u = navigator.userAgent; return /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /Firefox\//.test(u) ? 'Firefox' : 'Other'; };
  const tally = () => ({ n: LOG.length, right: LOG.filter((e) => e.verdict === 'right').length, wrong: LOG.filter((e) => e.verdict === 'wrong').length, asked: LOG.filter((e) => e.asked).length, swapped: LOG.filter((e) => e.swapped).length, voice: LOG.filter((e) => e.source === 'voice').length });
  function report(limit) {
    const t = tally();
    const lines = [`**${t.n} formulas** (${t.voice} by voice) · ${t.right} right · ${t.wrong} not quite · it asked ${t.asked} times · swapped ${t.swapped}`,
      `Course: ${S.field} · Browser: ${browser()} · Engine ${CFG.version}${S.tester ? ` · From: ${S.tester}` : ''}`, ''];
    const note = $('#fb-note').value.trim();
    if (note) lines.push(`> ${note.replace(/\n/g, '\n> ')}`, '');
    const rows = LOG.filter((e) => e.verdict === 'wrong').concat(LOG.filter((e) => e.verdict !== 'wrong'));
    lines.push('| Said | Wrote | Right? | Meant |', '|---|---|---|---|');
    for (const e of rows.slice(0, limit || rows.length)) {
      const cell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      lines.push(`| ${cell(e.heard)}${e.pauses.length ? ` _(pauses: ${e.pauses.join(', ')} ms)_` : ''} | \`${cell(e.set)}\`${e.format ? ` as ${LABEL[e.format]}` : ''} | ${e.verdict === 'right' ? 'yes' : e.verdict === 'wrong' ? '**no**' : '–'}${e.asked ? ' (asked)' : ''}${e.swapped ? ' (swapped)' : ''} | ${cell(e.meant ? (e.meant.tex ? `\`${e.meant.tex}\`` : e.meant.text) : '')} |`);
    }
    return lines.join('\n');
  }
  $('#feedback-btn').addEventListener('click', () => {
    const t = tally();
    $('#fb-summary').textContent = t.n ? `${t.n} formulas so far: ${t.right} marked right, ${t.wrong} not quite, ${t.n - t.right - t.wrong} not marked. The ones marked “not quite” are the most useful.` : 'Nothing to send yet. Say a few formulas first.';
    $('#fb-issue').hidden = !CFG.repo;
    $('#fb-how').textContent = CFG.repo ? 'The issue opens with your report filled in. You can also copy it, or attach the downloaded file.' : 'Paste the report into a message or an issue, or attach the downloaded file. It has what you said, what was written, and what you marked.';
    $('#feedback').showModal();
  });
  $('#fb-copy').addEventListener('click', () => copy(report(), 'Copied the report'));
  $('#fb-download').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ engine: CFG.version, browser: browser(), course: S.field, tester: S.tester, note: $('#fb-note').value.trim(), at: new Date().toISOString(), entries: LOG }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `spoken-math-feedback-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#fb-issue').addEventListener('click', () => {
    const t = tally();
    const url = new URL(CFG.repo.replace(/\/$/, '') + '/issues/new');
    url.searchParams.set('template', 'feedback.yml');
    url.searchParams.set('title', `Feedback: ${t.wrong} not quite out of ${t.n}`);
    url.searchParams.set('course', S.field);
    url.searchParams.set('browser', browser());
    let body = report(); if (body.length > 5500) body = report(25) + '\n\n(The rest is in the downloaded log.)';
    url.searchParams.set('report', body);
    window.open(url.toString(), '_blank', 'noopener');
  });
  $('#fb-clear').addEventListener('click', () => { if (!LOG.length || !confirm('Clear your log? This can’t be undone.')) return; LOG = []; renderLog(); $('#feedback').close(); });

  renderLog(); idleStatus();
})();
