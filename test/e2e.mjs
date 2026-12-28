import { chromium } from 'playwright'; import { createServer } from 'http'; import { readFile, mkdir } from 'fs/promises'; import { extname, join } from 'path';
const R = join(import.meta.dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = createServer(async (q, r) => { try { const f = await readFile(join(R, new URL(q.url, 'http://x').pathname)); r.setHeader('content-type', T[extname(new URL(q.url, 'http://x').pathname)] || 'text/plain'); r.end(f); } catch { r.statusCode = 404; r.end(); } }).listen(0); const U = `http://127.0.0.1:${srv.address().port}`;
let bad = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(ok ? '✓' : '✗', n, ok ? '' : `${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); if (!ok) bad++; };
const b = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
try {
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); p.on('pageerror', e => eq('lỗi JS', e.message, null)); await mkdir(R + '/shots', { recursive: true });
  await p.goto(U + '/LICENSE');
  const setup = (o = {}) => p.evaluate(async o => { window.P?.destroy(); document.body.innerHTML = '<input id="i"><div id="d"></div>'; const m = await import('/src/keyboard-piano.js'); window.M = m; window.log = []; window.P = m.createPiano(document.getElementById('d'), { global: true, ...o, sound: { on: (n, v) => log.push('+' + n + '@' + v), off: n => log.push('-' + n), stop() {} } }); }, o);
  const take = () => p.evaluate(() => log.splice(0)), k = async c => { await p.keyboard.down(c); await p.keyboard.up(c); };
  await setup();
  await k('KeyZ'); await k('KeyS'); await k('KeyQ'); await k('BracketRight'); eq('gán phím', await take(), ['+48@0.6', '-48', '+49@0.6', '-49', '+60@0.6', '-60', '+79@0.6', '-79']);
  await p.keyboard.down('KeyQ'); await p.keyboard.down('KeyQ'); await p.keyboard.up('KeyQ'); eq('giữ phím không lặp nốt', await take(), ['+60@0.6', '-60']);
  await p.keyboard.down('Comma'); await p.keyboard.down('KeyQ'); await p.keyboard.up('Comma'); await take(); await p.keyboard.up('KeyQ'); eq('hai phím chung nốt, nhả phím cuối mới tắt', await take(), ['-60']);
  await k('ArrowRight'); await k('KeyQ'); await k('ArrowLeft'); await k('ArrowUp'); await k('KeyQ'); await k('ArrowDown'); eq('dời quãng, mạnh nhẹ', await take(), ['+72@0.6', '-72', '+60@0.8', '-60']);
  await p.keyboard.down('KeyQ'); await k('ArrowRight'); await p.keyboard.up('KeyQ'); await k('ArrowLeft'); eq('dời quãng khi đang giữ không kẹt nốt', await take(), ['+60@0.6', '-60']);
  await p.keyboard.down('Space'); await k('KeyQ'); eq('pedal giữ tiếng', await take(), ['+60@0.6']); await p.keyboard.up('Space'); eq('nhả pedal thì tắt', await take(), ['-60']);
  await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW'); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW'); eq('hợp âm Rê thứ', (await take()).filter(x => x[0] === '+'), ['+62@0.6', '+65@0.6', '+69@0.6']);
  await p.focus('#i'); await p.keyboard.type('zq'); eq('gõ trong ô chữ không ra nốt', [await take(), await p.inputValue('#i')], [[], 'zq']); await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.down('Meta'); await p.keyboard.down('KeyC'); await p.keyboard.up('KeyC'); await p.keyboard.up('Meta'); eq('không cướp phím tắt', await take(), []);
  await p.keyboard.down('KeyQ'); await p.evaluate(() => dispatchEvent(new Event('blur'))); eq('rời trang thì tắt tiếng', await take(), ['+60@0.6', '-60']); await p.keyboard.up('KeyQ');
  for (let i = 0; i < 9; i++) await k('ArrowRight'); eq('không vượt phím 88', await p.evaluate(() => Math.max(...[...document.querySelectorAll('.kp-k')].map(x => +x.dataset.midi))), 108); for (let i = 0; i < 9; i++) await k('ArrowLeft'); eq('không dưới phím 1', await p.evaluate(() => Math.min(...[...document.querySelectorAll('.kp-k')].map(x => +x.dataset.midi))), 21);

  await setup({ global: false }); await k('KeyQ'); eq('mặc định chưa chọn đàn thì không nghe phím', await take(), []); await p.focus('#d'); await k('KeyQ'); eq('chọn đàn rồi thì nghe', await take(), ['+60@0.6', '-60']);

  await setup(); const want = () => p.evaluate(() => [...document.querySelectorAll('.kp-want')].map(x => +x.dataset.midi));
  await p.evaluate(() => { window.ev = []; P.lesson([60, [62, 65], { notes: [96] }], { onStep: s => ev.push(s.index), onWrong: w => ev.push('sai' + w.midi), onDone: r => ev.push(r) }); });
  eq('chỉ đúng nốt cần bấm', await want(), [60]); await k('KeyE'); eq('sai thì đứng chờ', [await want(), await p.evaluate(() => ev)], [[60], ['sai64']]);
  await k('KeyQ'); eq('đúng thì đi tiếp', await want(), [62, 65]); await k('KeyW'); eq('hợp âm bấm lần lượt được, né bàn phím nghẽn phím', await want(), [65]); await k('KeyR');
  eq('nốt cao thì tự dời quãng', [await want(), await p.evaluate(() => P.shift)], [[96], 24]); await k('KeyQ'); eq('chưa đúng chỗ', (await want()).length, 1); await k('KeyI'); eq('xong bài', await p.evaluate(() => ev), ['sai64', 1, 2, 'sai84', 3, { total: 3, wrong: 2 }]);

  const S = await p.evaluate(() => M.stepsFromScore({ measures: [{ len: 4 }, { len: 4 }], notes: [{ m: 0, t: 0, d: 1, p: 72, s: 0, h: 0 }, { m: 0, t: 0, d: 2, p: 48, s: 1, h: 0 }, { m: 0, t: 2, d: 2, p: 55, s: 1, h: 0 }, { m: 1, t: 0, d: 1, p: 72, s: 0, h: 1 }, { m: 1, t: 1, d: 1, p: 74, s: 0, h: 0 }] }));
  eq('đọc sheet của audio-to-sheet', S, [{ beat: 0, notes: [72], auto: [{ midi: 48, after: 0, dur: 2 }, { midi: 55, after: 2, dur: 2 }] }, { beat: 5, notes: [74], auto: [] }]);
  await p.evaluate(S => { P.setShift(0); P.lesson(S, { bpm: 240 }); }, S); await take(); await k('KeyI'); await p.waitForTimeout(1300); eq('máy đệm tay trái', (await take()).filter(x => /48|55/.test(x)), ['+48@0.32', '-48', '+55@0.32', '-55']);

  // gõ đâu cũng đúng
  await setup(); await p.evaluate(() => { window.ev = []; P.lesson([60, [62, 65], { notes: [84], auto: [{ midi: 48, after: 3 }] }, 64], { bpm: 60, anyKey: true, onStep: s => ev.push(s.index), onDone: () => ev.push('xong') }); });
  await k('KeyA'); await k('Enter'); await p.keyboard.down('Digit4'); await p.keyboard.down('Digit4'); await p.keyboard.up('Digit4'); eq('gõ đâu cũng ra nốt kế tiếp', await take(), ['+60@0.6', '-60', '+62@0.6', '+65@0.6', '-62', '-65', '+84@0.6', '-84']); await k('Tab'); await k('F2'); eq('phím chức năng không tính', await p.evaluate(() => ev), [1, 2, 3]);
  await p.evaluate(() => P.tap()()); eq('chạm cũng được, hết bài thì báo', [await take(), await p.evaluate(() => ev)], [['+64@0.6', '-64'], [1, 2, 3, 4, 'xong']]); await k('KeyQ'); eq('xong bài thì về đàn thường', await take(), ['+72@0.6', '-72']);
  const songs = await p.evaluate(async () => Object.entries((await import('/songs.js')).SONGS).map(([n, s]) => [n, s.steps.length, s.steps.every(x => x.notes.every(m => m >= 48 && m <= 84) && x.auto === undefined || (x.auto || []).every(a => a.midi >= 36 && a.midi <= 62 && a.after >= 0)), s.steps.at(-1).end])); eq('bài mẫu đủ ô nhịp', songs, [['jingle', 51, true, 64], ['auld', 28, true, 31], ['ode', 30, true, 32], ['elise', 35, true, null], ['twinkle', 42, true, 48]]);

  // trang chơi thử
  await p.goto(U + '/index.html?lang=vi'); eq('tải đủ tiếng piano', await p.evaluate(() => kpReady), true); eq('vào là gõ đâu cũng đúng', await p.textContent('h1'), 'Gõ phím nào cũng ra nhạc'); await p.screenshot({ path: R + '/shots/may-tinh.png' });
  for (const c of 'jklasdf') { await p.keyboard.down(c); await p.waitForTimeout(260); await p.keyboard.up(c); } await p.screenshot({ path: R + '/shots/dang-choi.png' }); eq('tiến độ', [await p.textContent('#st'), await p.locator('#stage i').count() > 6], ['7/51', true]);
  await p.click('#stage', { position: { x: 500, y: 60 } }); eq('chạm sân khấu', await p.textContent('#st'), '8/51'); for (let i = 8; i < 51; i++) await k('KeyA'); await p.waitForTimeout(1900); eq('hết bài thì mời chơi lại', [await p.textContent('h1'), await p.evaluate(() => document.getElementById('msg').className)], ['Hay quá!', '']); await k('KeyA'); eq('chơi lại được', await p.textContent('#st'), '1/51');
  await p.selectOption('#song', 'auld'); await k('KeyA'); eq('đổi bài', await p.textContent('#st'), '1/28');
  await p.goto(U + '/index.html?lang=vi&mode=practice&song=ode'); const code = await p.evaluate(async () => (await import('/src/keyboard-piano.js')).KEYMAP), rev = Object.fromEntries(Object.entries(code).map(([c, n]) => [n, c]));
  for (let i = 0; i < 30; i++) { const w = await want(); await k(rev[w[0]]); } eq('tập trọn bài', await p.textContent('#msg p'), 'Không sai nốt nào.');
  await p.click('[data-m=free]'); await k('KeyQ'); eq('đánh tự do', await p.isHidden('#song'), true);
  const g = await p.evaluate(() => { const r = e => e.getBoundingClientRect(), W = [...document.querySelectorAll('.kp-w')].map(r), B = [...document.querySelectorAll('.kp-b')]; return { w: W.length, b: B.length, deu: Math.max(...W.map(x => x.width)) - Math.min(...W.map(x => x.width)) < 1.5, tran: document.documentElement.scrollWidth <= innerWidth, giua: B.every(x => { const c = r(x), m = c.left + c.width / 2; return W.some(q => Math.abs(q.right - m) < 1.5); }) }; });
  eq('hình đàn: 19 trắng, 13 đen, phím đen nằm đúng khe', g, { w: 19, b: 13, deu: true, tran: true, giua: true });
  const dinh = await p.evaluate(async () => { const { synth } = await import('/src/keyboard-piano.js'), A = window.AudioContext, C = new OfflineAudioContext(1, 44100 * 2, 44100); window.AudioContext = function () { return C; }; C.resume = () => {}; const s = synth(); for (const n of [48, 52, 55, 60, 64, 67]) s.on(n, 1); window.AudioContext = A; const x = (await C.startRendering()).getChannelData(0); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; });
  eq('có tiếng và không vỡ', [dinh > .1, dinh <= 1], [true, true]); console.log('  đỉnh', dinh.toFixed(2));
  for (const m of ['any', 'practice', 'free']) { await p.goto(U + '/index.html?lang=en&mode=' + m); eq('tiếng Anh ' + m, /[ăâđêôơưạ-ỹ]/i.test((await p.evaluate(() => document.body.innerText)).replace('Tiếng Việt', '')), false); }
  const ph = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); await ph.goto(U + '/index.html?lang=vi'); await ph.tap('#stage'); await ph.waitForTimeout(300); eq('điện thoại: chạm ra nhạc, không tràn ngang', [await ph.textContent('#st'), await ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1)], ['1/51', true]); await ph.screenshot({ path: R + '/shots/dien-thoai.png' });
} catch (e) { eq('chạy trọn', e.message, null); }
await b.close(); srv.close(); console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); process.exit(bad ? 1 : 0);
