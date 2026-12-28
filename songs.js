// Bài mẫu, đều đã hết bản quyền. Giai điệu: [nốt, số phách]; phần đệm: hợp âm từng ô nhịp.
const T = { C: [48, 55, 60], G: [43, 50, 59], F: [41, 48, 57], Am: [45, 52, 60], E: [40, 52, 56] };
const build = (tune, bars, len = 4, up = 0) => { // hợp âm rơi vào nốt nào thì gắn vào nốt đó
  let at = -up; const S = tune.map(([n, d]) => { const s = { beat: at, end: at + d, notes: [n].flat(), auto: [] }; at += d; return s; });
  bars.forEach((c, i) => { const [r, f, t] = T[c], put = (midi, b, dur) => { const s = S.findLast(s => s.beat <= b + 1e-6); if (b < at) s.auto.push({ midi, after: Math.max(0, b - s.beat), dur }); }; put(r, i * len, len); for (let b = len / 4; b < len - 1e-6; b += len / 4) put(b === len / 2 ? t : f, i * len + b, len / 4); });
  return S;
};
const p = (s, m = 1) => s.trim().split(/\s+/).map(x => { const [n, d] = x.split(':'); return [60 + { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[n[0].toLowerCase()] + (n[0] < 'a' ? 12 : 0) - (n[1] === '_' ? 12 : 0), +(d || 1) * m]; });
const jingle = 'e e e:2 e e e:2 e g c:1.5 d:.5 e:4 f f f:1.5 f:.5 f e e e:.5 e:.5 ', ode = 'e e f g g f e d c c d e ', tw = 'g g f f e e d:2 ', fe = [[76, .5], [75, .5]], fa = [[76, .5], [75, .5], [76, .5], [71, .5], [74, .5], [72, .5]];

export const SONGS = {
  jingle: { vi: 'Jingle Bells', en: 'Jingle Bells', bpm: 160, steps: build(p(jingle + 'e d d e d:2 g:2 ' + jingle + 'g g f d c:4'), 'C C C C F C G G C C C C F C G C'.split(' ')) },
  auld: { vi: 'Auld Lang Syne (Tạm biệt năm cũ)', en: 'Auld Lang Syne', bpm: 100, steps: build(p('g_ c:1.5 c:.5 c e d:1.5 c:.5 d e c:1.5 c:.5 e g a:3 a g:1.5 e:.5 e c d:1.5 c:.5 d e c:1.5 a_:.5 a_ g_ c:3'), 'C G C F C G F C'.split(' '), 4, 1) },
  ode: { vi: 'Ode to Joy (Beethoven)', en: 'Ode to Joy (Beethoven)', bpm: 116, steps: build(p(ode + 'e:1.5 d:.5 d:2 ' + ode + 'd:1.5 c:.5 c:2'), 'C G C G C G C C'.split(' ')) },
  elise: { vi: 'Für Elise (Beethoven)', en: 'Für Elise (Beethoven)', bpm: 140, steps: (() => {
    const A = [45, 52, 57], E = [40, 52, 56], hit = (n, c) => ({ notes: [n], auto: c.map((midi, i) => ({ midi, after: i * .5, dur: 1.5 })) }), q = l => l.map(([n]) => ({ notes: [n] })), a = [hit(69, A), ...q([[60], [64], [69]]), hit(71, E)], one = [...a, ...q([[64], [68], [71]]), hit(72, A), ...q([[64]])], two = [...a, ...q([[64], [72], [71]]), hit(69, A)];
    return [...q(fe), ...q(fa), ...one, ...q(fe), ...q(fa), ...two];
  })() },
  twinkle: { vi: 'Twinkle Twinkle Little Star', en: 'Twinkle Twinkle Little Star', bpm: 110, steps: build(p('c c g g a a g:2 f f e e d d c:2 ' + tw + tw + 'c c g g a a g:2 f f e e d d c:2'), 'C F C G C G C G C F G C'.split(' ')) },
};
