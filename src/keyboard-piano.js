// keyboard-piano: biến bàn phím máy tính thành đàn piano, kèm chế độ tập "chờ bấm đúng nốt".
// Dùng event.code (vị trí phím) nên không bị bộ gõ tiếng Việt hay bố cục AZERTY làm lệch.

const LOW = 'KeyZ KeyS KeyX KeyD KeyC KeyV KeyG KeyB KeyH KeyN KeyJ KeyM Comma KeyL Period Semicolon Slash'.split(' ');
const HIGH = 'KeyQ Digit2 KeyW Digit3 KeyE KeyR Digit5 KeyT Digit6 KeyY Digit7 KeyU KeyI Digit9 KeyO Digit0 KeyP BracketLeft Equal BracketRight'.split(' ');
const BASE = 48, TOP = 60 + HIGH.length - 1, MIN = 21, MAX = 108, SHIFT = 36;
/** Mã phím → nốt MIDI khi chưa dời quãng. */
export const KEYMAP = Object.fromEntries([...LOW.map((c, i) => [c, BASE + i]), ...HIGH.map((c, i) => [c, 60 + i])]);
const SIGN = { Comma: ',', Period: '.', Semicolon: ';', Slash: '/', BracketLeft: '[', BracketRight: ']', Equal: '=' };
const label = c => SIGN[c] || c.replace(/Key|Digit/, '');
const isBlack = p => [1, 3, 6, 8, 10].includes(p % 12);
const inRange = p => p >= MIN && p <= MAX;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Tiếng đàn dựng sẵn bằng Web Audio, không cần tải file. Thay bằng bất kỳ vật nào có on(midi, lực 0–1), off(midi), stop(). */
export function synth() {
  let ac, bus; const V = new Map();
  const init = () => {
    ac = new AudioContext(); bus = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .5; bus.connect(g).connect(ac.destination);
  };
  const off = (p, t = .18) => {
    const v = V.get(p); if (!v) return; V.delete(p); const n = ac.currentTime;
    v.g.gain.cancelScheduledValues(n); v.g.gain.setTargetAtTime(0, n, t / 3); v.o.stop(n + t * 2);
  };
  return {
    on(p, vel = .6) {
      if (!ac) init(); if (ac.state === 'suspended') ac.resume(); off(p, .03);
      const n = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), hz = 440 * 2 ** ((p - 69) / 12), long = 5 * 2 ** ((48 - p) / 24);
      const im = new Float32Array([0, 1, .55, .32, .2, .12, .08, .05]); o.setPeriodicWave(ac.createPeriodicWave(new Float32Array(8), im)); o.frequency.value = hz;
      f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(16000, hz * (2 + 8 * vel)), n); f.frequency.setTargetAtTime(hz * 1.5, n + .02, .5);
      g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vel * .5, n + .005); g.gain.setTargetAtTime(0, n + .01, long / 3);
      o.connect(f).connect(g).connect(bus); o.start(n); o.stop(n + long * 2); const v = { o, g }; V.set(p, v); o.onended = () => { g.disconnect(); if (V.get(p) === v) V.delete(p); };
    },
    off, stop() { for (const p of [...V.keys()]) off(p); },
    close() { ac?.close(); ac = null; V.clear(); },
  };
}

/** Tiếng piano thu thật: tải các file C4.mp3, Ds4.mp3… trong thư mục url. Chưa tải xong thì tạm dùng tiếng dựng sẵn. */
export function sampler(url) {
  const spare = synth(), V = new Map(), SEMI = { C: 0, Ds: 3, Fs: 6, A: 9 }; let ac, out, B = null;
  const names = ['A0', ...[1, 2, 3, 4, 5, 6].flatMap(o => ['C', 'Ds', 'Fs', 'A'].map(n => n + o)), 'C7', 'A7'], dec = new OfflineAudioContext(1, 1, 44100);
  const ready = Promise.all(names.map(async n => { const r = await fetch(`${url}/${n}.mp3`); if (!r.ok) throw new Error(n); return [12 * (+n.at(-1) + 1) + SEMI[n.slice(0, -1)], await dec.decodeAudioData(await r.arrayBuffer())]; })).then(b => { B = b; return true; }, () => false);
  const off = (p, t = .12) => { spare.off(p); const v = V.get(p); if (!v) return; V.delete(p); const n = ac.currentTime; v.g.gain.cancelScheduledValues(n); v.g.gain.setTargetAtTime(0, n, t); v.s.stop(n + t * 6); };
  return {
    ready, off, stop() { spare.stop(); for (const p of [...V.keys()]) off(p); }, close() { spare.close(); ac?.close(); ac = null; V.clear(); },
    on(p, vel = .6) {
      if (!B) return spare.on(p, vel); if (!ac) { ac = new AudioContext(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); off(p, .03);
      const [q, b] = B.reduce((a, c) => Math.abs(c[0] - p) < Math.abs(a[0] - p) ? c : a), s = ac.createBufferSource(), g = ac.createGain(), v = { s, g }; s.buffer = b; s.playbackRate.value = 2 ** ((p - q) / 12); g.gain.value = vel;
      s.connect(g).connect(out); s.start(); V.set(p, v); s.onended = () => { g.disconnect(); if (V.get(p) === v) V.delete(p); };
    },
  };
}

/** Đổi score.json của audio-to-sheet thành các bước tập. hand: 0 tay phải, 1 tay trái, null cả hai; tay còn lại do máy đệm. */
export function stepsFromScore(score, hand = 0) {
  const start = []; let at = 0; for (const m of score.measures) { start.push(at); at += m.len; }
  const mine = new Map(), rest = [];
  for (const n of score.notes) {
    if (n.h) continue; // nốt nối, không bấm lại
    const beat = Math.round((start[n.m] + n.t) * 1e4) / 1e4;
    if (hand == null || n.s === hand) { if (!mine.has(beat)) mine.set(beat, { beat, notes: [], auto: [] }); mine.get(beat).notes.push(n.p); }
    else rest.push({ midi: n.p, beat, dur: n.d });
  }
  const steps = [...mine.values()].sort((a, b) => a.beat - b.beat);
  for (const r of rest) { const s = steps.findLast(s => s.beat <= r.beat); s?.auto.push({ midi: r.midi, after: r.beat - s.beat, dur: r.dur }); }
  return steps;
}

const CSS = `.kp{position:relative;outline:0;user-select:none;-webkit-user-select:none;overflow-x:auto;touch-action:pan-x;font:600 13px/1 system-ui,sans-serif}
.kp-keys{position:relative;display:flex;height:var(--kp-height,190px);min-width:calc(var(--n)*34px)}
.kp:focus-visible{box-shadow:0 0 0 3px var(--kp-focus,#3b82f6);border-radius:6px}
.kp-k{box-sizing:border-box;margin:0;padding:0 0 10px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:5px;cursor:pointer;touch-action:none}
.kp-w{flex:1 1 0;background:#fff;color:#4b5563;border:1px solid #9ca3af;border-left-width:0;border-radius:0 0 6px 6px}.kp-w:first-child{border-left-width:1px}
.kp-b{position:absolute;top:0;height:62%;width:calc(100%/var(--n)*.62);transform:translateX(-50%);background:#1f2937;color:#e5e7eb;border-radius:0 0 5px 5px;z-index:1}
.kp-k small{font-size:10px;font-weight:500;opacity:.65}
.kp-want{background:var(--kp-want,#fde047);color:#422006}.kp-got{background:var(--kp-got,#86efac);color:#14532d}
.kp-down{background:var(--kp-down,#93c5fd);color:#1e3a8a}.kp-bad{background:var(--kp-bad,#fca5a5);color:#7f1d1d}`;

/**
 * Gắn đàn vào một thẻ HTML.
 * global: true thì nghe phím trên cả trang; mặc định chỉ khi đàn đang được chọn, để không cướp phím của trang.
 */
export function createPiano(el, { global = false, sound = synth(), key = 0, minor = false, label: name = 'Piano', onNote, onShift } = {}) {
  const doc = el.ownerDocument, win = doc.defaultView, target = global ? win : el;
  if (!doc.getElementById('kp-css')) { const s = doc.createElement('style'); s.id = 'kp-css'; s.textContent = CSS; doc.head.append(s); }
  el.classList.add('kp'); if (!el.hasAttribute('tabindex')) el.tabIndex = 0; el.setAttribute('role', 'group'); if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', name);
  let shift = 0, level = 3, pedal = false, L = null;
  const held = new Map(), count = new Map(), ringing = new Set(), timers = new Set(), queued = new Set(); // phím đang giữ → các nốt nó mở
  const reach = (p, s = shift) => inRange(p) && p >= BASE + s && p <= TOP + s;

  const paint = () => {
    for (const k of el.querySelectorAll('.kp-k')) {
      const p = +k.dataset.midi, want = L?.need.has(p) ?? false, got = want && L.got.has(p), down = count.has(p);
      k.classList.toggle('kp-want', want && !got); k.classList.toggle('kp-got', got); k.classList.toggle('kp-down', down && !want); if (!down) k.classList.remove('kp-bad');
    }
  };
  const draw = () => {
    const P = []; for (let p = BASE + shift; p <= TOP + shift; p++) if (inRange(p)) P.push(p);
    const box = doc.createElement('div'); box.className = 'kp-keys'; const n = P.filter(p => !isBlack(p)).length; box.style.setProperty('--n', n); let w = 0;
    for (const p of P) {
      const k = doc.createElement('div'), b = isBlack(p); k.className = 'kp-k ' + (b ? 'kp-b' : 'kp-w'); k.dataset.midi = p; if (b) k.style.left = 100 * w / n + '%'; else w++;
      const names = Object.keys(KEYMAP).filter(c => KEYMAP[c] + shift === p).map(label).reverse(); // hàng trên trước
      names.forEach((t, i) => { const s = doc.createElement(i ? 'small' : 'span'); s.textContent = t; k.append(s); }); box.append(k);
    }
    el.replaceChildren(box); paint();
  };

  const start = (p, vel, auto) => { count.set(p, (count.get(p) || 0) + 1); ringing.delete(p); sound.on(p, vel); onNote?.({ midi: p, on: true, velocity: vel, auto }); };
  const stop = (p, auto) => {
    const c = count.get(p); if (!c) return; if (c > 1) { count.set(p, c - 1); return; }
    count.delete(p); if (pedal && !auto) ringing.add(p); else sound.off(p); onNote?.({ midi: p, on: false, auto });
  };
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; };
  const autoPlay = (p, after, dur, spb) => { if (inRange(p)) queued.add(later(() => { start(p, .32, true); paint(); later(() => { stop(p, true); paint(); }, Math.max(80, dur * spb * 950)); }, after * spb * 1000)); };

  const press = (p, vel = level / 5) => {
    if (!inRange(p)) return; start(p, vel, false);
    if (L && !L.any) {
      if (L.need.has(p)) { L.got.add(p); if (L.got.size === L.need.size) advance(); }
      else { L.wrong++; el.querySelector(`[data-midi="${p}"]`)?.classList.add('kp-bad'); L.onWrong?.({ midi: p, index: L.i, expected: [...L.need] }); }
    }
    paint();
  };
  const release = p => { stop(p); paint(); };
  const setShift = s => { s = clamp(Math.round(s / 12) * 12, -SHIFT, SHIFT); if (s === shift) return; shift = s; draw(); onShift?.(shift); };
  const setPedal = on => { pedal = on; if (!on) { for (const p of ringing) sound.off(p); ringing.clear(); } };
  const releaseAll = () => { held.clear(); for (const p of [...count.keys()]) { count.set(p, 1); stop(p, true); } setPedal(false); paint(); };

  // ---- tập theo bài
  const enter = () => {
    const s = L.steps[L.i], ok = sh => s.notes.filter(p => reach(p, sh)).length;
    if (ok(shift) < s.notes.filter(inRange).length) { // dời quãng ít nhất có thể, ưu tiên chỗ đánh được lâu
      let best = shift, top = -1; const ahead = L.steps.slice(L.i, L.i + 16).flatMap(x => x.notes);
      for (let sh = -SHIFT; sh <= SHIFT; sh += 12) { const v = ok(sh) * 1000 + ahead.filter(p => reach(p, sh)).length - Math.abs(sh - shift) / 100; if (v > top) { top = v; best = sh; } }
      setShift(best);
    }
    L.need = new Set(L.any ? [] : s.notes.filter(p => reach(p))); L.got = new Set(); paint();
    el.querySelector('.kp-want')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const advance = () => {
    const s = L.steps[L.i], spb = 60 / L.bpm; if (L.any) for (const t of queued) { clearTimeout(t); timers.delete(t); } queued.clear(); // gõ nhanh hơn nhạc: bỏ phần đệm chưa kịp đánh
    for (const p of s.notes) if (!L.any && !L.need.has(p)) autoPlay(p, 0, 1, spb); // rộng quá tầm bàn phím: máy đánh hộ
    for (const a of s.auto || []) autoPlay(a.midi, a.after || 0, a.dur || 1, spb);
    L.i++; const me = L; L.onStep?.({ index: L.i, total: L.steps.length });
    if (L !== me) return; // onStep vừa dừng hoặc đổi bài
    if (L.i < L.steps.length) return enter();
    L = null; me.onDone?.({ total: me.steps.length, wrong: me.wrong });
  };
  const clearTimers = () => { for (const t of timers) clearTimeout(t); timers.clear(); queued.clear(); };
  const stopLesson = () => { L = null; clearTimers(); releaseAll(); };
  /** steps: [60, [60, 64], { notes: [60], auto: [{ midi: 48, after: 0, dur: 1 }] }]. Máy đứng chờ tới khi bấm đủ nốt của bước. anyKey: gõ phím nào cũng ra nốt kế tiếp. */
  const lesson = (steps, { bpm = 90, anyKey = false, onStep, onWrong, onDone } = {}) => {
    const S = steps.map(s => typeof s === 'number' ? { notes: [s] } : Array.isArray(s) ? { notes: s } : s).filter(s => s.notes.some(inRange));
    if (!S.length) throw new Error('The lesson has no playable notes'); stopLesson(); L = { steps: S, bpm, any: anyKey, onStep, onWrong, onDone, i: 0, wrong: 0, need: new Set(), got: new Set() }; enter();
  };

  /** anyKey: đánh bước kế tiếp, giữ tiếng tới khi gọi hàm trả về. */
  const tap = () => {
    if (!L?.any) return () => {}; const N = L.steps[L.i].notes.filter(inRange), v = level / 5; for (const p of N) start(p, v, false);
    paint(); el.querySelector(`[data-midi="${Math.max(...N)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); advance(); return () => N.forEach(release);
  };

  // ---- phím và chuột
  const ANY = /^(Key|Digit|Numpad|Bracket|Intl|(Space|Enter|Backquote|Minus|Equal|Backslash|Semicolon|Quote|Comma|Period|Slash)$)/;
  const typing = e => { const t = e.composedPath()[0]; return t !== el && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  const chord = p => { // hợp âm ba theo giọng; nốt ngoài giọng thì lấy hợp âm trưởng
    const sc = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], i = sc.indexOf((p - key + 120) % 12);
    return i < 0 ? [p, p + 4, p + 7] : [0, 2, 4].map(k => p + sc[(i + k) % 7] + (i + k > 6 ? 12 : 0) - sc[i]);
  };
  const down = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (/^(Space|Enter)$/.test(e.code) && e.composedPath()[0].matches?.('a,button,summary')) return; // để nút bấm của trang hoạt động
    if (L?.any && ANY.test(e.code)) { e.preventDefault(); if (!e.repeat && !held.has(e.code)) held.set(e.code, tap()); return; }
    const act = { Space: () => setPedal(true), ArrowLeft: () => setShift(shift - 12), ArrowRight: () => setShift(shift + 12), ArrowUp: () => { level = Math.min(5, level + 1); }, ArrowDown: () => { level = Math.max(1, level - 1); } }[e.code];
    if (act) { e.preventDefault(); if (!e.repeat) act(); return; }
    if (!(e.code in KEYMAP)) return; e.preventDefault(); if (e.repeat || held.has(e.code)) return;
    const p = KEYMAP[e.code] + shift, N = (e.shiftKey ? chord(p) : [p]).filter(inRange); held.set(e.code, N); N.forEach(q => press(q));
  };
  const up = e => { if (e.code === 'Space' && pedal) setPedal(false); const N = held.get(e.code); if (N) { held.delete(e.code); typeof N === 'function' ? N() : N.forEach(release); } };
  const pdown = e => { const k = e.target.closest?.('.kp-k'); if (!k || e.button) return; const id = 'p' + e.pointerId; if (held.has(id)) return; if (L?.any) return held.set(id, tap()); held.set(id, [+k.dataset.midi]); press(+k.dataset.midi); };
  const pup = e => up({ code: 'p' + e.pointerId });
  const hide = () => { if (doc.hidden) releaseAll(); };
  const E = [[target, 'keydown', down], [win, 'keyup', up], [win, 'blur', releaseAll], [doc, 'visibilitychange', hide], [el, 'pointerdown', pdown], [win, 'pointerup', pup], [win, 'pointercancel', pup]];
  if (!global) E.push([el, 'blur', releaseAll]);
  for (const [t, n, f] of E) t.addEventListener(n, f);
  draw();
  return {
    press, release, tap, lesson, stopLesson, setShift, setPedal, setLevel: v => { level = clamp(Math.round(v), 1, 5); },
    get shift() { return shift; }, get level() { return level; },
    destroy() { stopLesson(); for (const [t, n, f] of E) t.removeEventListener(n, f); sound.close?.(); el.replaceChildren(); el.classList.remove('kp'); },
  };
}
