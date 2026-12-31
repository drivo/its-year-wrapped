// its-year-wrapped engine: a whole film drawn on one canvas, as a pure function of time.
// Every dot on screen is one real thing you counted. The same dots build every scene.
(() => {
const { story, brand, frame: F } = window.WRAPPED;
// the frame comes from formats.json: page size, scale of the type, where words, signature, ribbons and resting dots go
const [W, H] = F.size, U = F.type, [LEFT, TOP, WIDE] = F.words, [SIGN, EDGE] = F.sign, SIDE = F.picture, TAU = Math.PI * 2;   // SIDE: the picture sits next to the words, not under them
const REST = 0, DOT = 1, LIT = 2;
const cv = document.getElementById('film'), g = cv.getContext('2d', { alpha: false });
cv.width = W; cv.height = H;

// ---------- small maths
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const out4 = k => 1 - Math.pow(1 - k, 4);
const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
let seed = 7; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- colour: six roles in the kit, everything else is worked out from them
const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const css = c => 'rgb(' + c.map(v => Math.round(v)).join(',') + ')';
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const lum = c => { const [r, q, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * q + .0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const C = Object.fromEntries(['ink', 'paper', 'main', 'accent'].map(k => [k, hex(brand.colors[k])]));
const page = name => {
  const bg = C[name], text = ratio(bg, C.ink) >= ratio(bg, C.paper) ? C.ink : C.paper, other = text === C.ink ? C.paper : C.ink;
  const lit = name === 'main' ? other : C.main;
  return { bg, text, lit, hi: ratio(bg, lit) >= 2.2 ? lit : text, tones: [mix(bg, text, name === 'main' ? .4 : .22), mix(bg, text, name === 'main' ? .82 : .92), lit] };
};
const PAGES = Object.fromEntries(Object.keys(C).map(k => [k, page(k)]));

// ---------- time: scenes are measured in beats
const BEAT = 60 / (story.bpm || 120), N = Math.round(clamp(story.dots || 1200, 200, 4000));
const scenes = story.scenes.map(s => ({ ...s }));
// a real song breathes: with beatTimes the film follows each beat, without them it keeps an even tempo
const BT = story.beatTimes?.length > 3 ? story.beatTimes : null, last = BT && BT.length - 1;
const timeOf = q => { if (!BT) return q * BEAT; if (q >= last) return BT[last] + (q - last) * (BT[last] - BT[last - 1]); const i = Math.max(0, Math.floor(q)); return BT[i] + (q - i) * (BT[i + 1] - BT[i]); };
const beatOf = T => { if (!BT) return T / BEAT; let lo = 0, hi = last; if (T >= BT[last]) return last + (T - BT[last]) / (BT[last] - BT[last - 1]); while (hi - lo > 1) { const m = (lo + hi) >> 1; BT[m] <= T ? lo = m : hi = m; } return lo + (T - BT[lo]) / (BT[lo + 1] - BT[lo]); };
let count = 0; scenes.forEach(s => { s.b0 = count; s.start = timeOf(count); count += s.beats; s.dur = timeOf(count) - s.start; });
const after = (s, q) => timeOf(s.b0 + q) - s.start, TOTAL = timeOf(count), notes = [];
const note = (level, s, msg) => notes.push({ level, scene: scenes.indexOf(s) + 1, type: s.type, msg });

// ---------- type
const FAM = { display: brand.fonts?.display?.family, text: brand.fonts?.text?.family || brand.fonts?.display?.family };
const face = (size, weight, kind = 'display') => `${weight} ${size}px ${FAM[kind] ? `"${FAM[kind]}", ` : ''}"Avenir Next", "Segoe UI", system-ui, sans-serif`;
const HEAVY = brand.fonts?.display?.weight || 700, SIZE = Object.fromEntries(Object.entries({ huge: 300, xl: 156, l: 104, m: 76, s: 52, xs: 38 }).map(([k, v]) => [k, v * U]));
const parts = t => t.split(/(\*[^*]+\*)/).filter(Boolean).map(p => p[0] === '*' ? [p.slice(1, -1), true] : [p, false]);
const spacing = size => (size > 90 ? -.04 : -.015) * size + 'px';
const measure = (t, size) => { g.font = face(size, HEAVY); g.letterSpacing = spacing(size); return parts(t).reduce((w, [p]) => w + g.measureText(p).width, 0); };
const NUM = new Intl.NumberFormat(story.lang || 'en');

// lay the words out first: the picture gets whatever room they leave
const layout = s => {
  let y = TOP; const slots = {}, band = []; s.lines = [];
  (s.text || []).forEach((raw, i) => {
    const l = typeof raw === 'string' ? { t: raw } : { ...raw };
    l.t = String(l.t); if (s.type === 'wall' && l.at >= 2) { band.push(l); return; } const want = typeof l.size === 'number' ? l.size * U : SIZE[l.size || (i ? 'm' : 'l')];
    const w = measure(l.t, want); l.px = w > WIDE ? want * WIDE / w : want;
    if (l.px < want * .62) note('warn', s, `"${l.t}" shrinks to ${Math.round(l.px)} px: split it in two lines`);
    l.h = l.px * (l.px > 130 * U ? 1.02 : 1.14); l.at = after(s, l.at ?? i); l.out = l.out === undefined ? 1e9 : after(s, l.out);
    if (l.slot !== undefined && slots[l.slot]) { l.y = slots[l.slot].y; slots[l.slot].h = Math.max(slots[l.slot].h, l.h); y = Math.max(y, l.y + l.h); }
    else { l.y = y; if (l.slot !== undefined) slots[l.slot] = l; y += l.h; }
    if (l.count) { const m = l.t.match(/[\d.,]+/); l.num = m && +m[0].replace(/[.,]/g, ''); }
    s.lines.push(l);
  });
  s.band = band.length ? { lines: band, h: 0, at: after(s, Math.min(...band.map(l => l.at))) } : null;
  for (const l of band) {   // as large as the page allows, unless the story says otherwise
    const fit = 100 * (W - 2 * LEFT) / measure(l.t, 100); l.px = Math.min(fit, typeof l.size === 'number' ? l.size * U : SIZE[l.size] || 264 * U); l.y = s.band.h; s.band.h += l.px * 1.04; if (l.px < 70 * U) note('warn', s, `"${l.t}" is small in the band: split it in two lines`);
    l.at = Math.max(after(s, l.at), s.band.at + .1); l.out = 1e9;
  }
  if (s.stats) {
    y += 30 * U; const k = s.stats.length, size = (k > 3 ? 120 : 164) * U; s.statY = y; s.statPx = size; s.statAt = s.stats.map((_, i) => after(s, (s.statsAt ?? s.lines.length) + i));
    const ws = s.stats.map(([n, l]) => Math.max(measure(String(n), size), measure(l, SIZE.s))), gap = (WIDE - ws.reduce((a, b) => a + b, 0)) / Math.max(1, k - 1);
    let x = LEFT; s.statX = ws.map(w => { const at = x; x += w + Math.min(gap, 110); return at; });
    if (gap < 24) note('warn', s, 'the row of numbers is too wide: use fewer or shorter labels'); y += size + 66 * U;
  }
  s.top = y; const limit = s.sign ? SIGN - 50 * U : F.last; if (y > limit) note('warn', s, s.sign ? 'the words run into the signature: cut a line' : 'the words run off the page: cut a line');
  // the last words of a page are the ones that get away: each needs a moment after it lands, longer for a longer line
  const said = [...s.lines, ...band].map(l => [l.t, l.at, l.out]); (s.stats || []).forEach(([n, l], i) => said.push([n + ' ' + l, s.statAt[i], 1e9]));
  if (s.sign?.note) said.push([String(s.sign.note).replace(/\n/g, ' '), after(s, s.sign.at ?? s.lines.length + 1) + BEAT, 1e9]);
  for (const [i, [t, at, out]] of said.entries()) {
    const same = said.filter(q => Math.abs(q[1] - at) < .05 && q[2] === out); if (same[0] !== said[i]) continue;   // lines that land together are read together
    const all = same.map(q => q[0]).join(' ').replace(/\*/g, ''), need = clamp(.5 + .2 * all.split(/\s+/).filter(Boolean).length, .9, 1.7), stay = Math.min(out, s.dur) - at, more = Math.ceil((need - stay) / BEAT);
    if (stay < need - .05) note('warn', s, `"${all}" stays ${Math.max(0, stay).toFixed(1)} s, too short to read: ${out < s.dur ? 'let it leave' : 'give the scene'} ${more} beat${more > 1 ? 's' : ''} ${out < s.dur ? 'later' : 'more'}`);
  }
  const words = [...[...s.lines, ...band].map(l => l.t), ...(s.stats || []).flat()].join(' ').split(/\s+/).filter(Boolean).length;
  if (words / 3.6 > s.dur + .6) note('info', s, `${words} words in ${s.dur.toFixed(1)} s is quick: give it more beats or fewer words`);
};

// ---------- shapes, as SVG paths in a 100 x 100 box. [path, tone]
const SHAPES = {
  person: [['M50 2a20 20 0 1 0 .01 0ZM10 98C10 64 26 48 50 48S90 64 90 98Z', LIT]],
  heart: [['M50 96C18 70 2 52 2 30C2 14 14 4 27 4C38 4 46 10 50 19C54 10 62 4 73 4C86 4 98 14 98 30C98 52 82 70 50 96Z', LIT]],
  flask: [['M36 2H64V10H60V36L94 90Q97 98 88 98H12Q3 98 6 90L40 36V10H36Z', DOT]],
  factory: [['M4 98V16H18V54L42 36V54L66 36V54L90 36H96V98Z', DOT], ['M20 68H32V80H20ZM44 68H56V80H44ZM68 68H80V80H68Z', LIT]],
  code: [['M26 14L4 50L26 86H36L15 50L36 14ZM74 14L96 50L74 86H64L85 50L64 14Z', DOT], ['M54 10H63L46 90H37Z', LIT]],
  rocket: [['M50 2C68 16 72 38 70 62H30C28 38 32 16 50 2ZM28 48L14 74L30 68ZM72 48L86 74L70 68Z', DOT], ['M38 68H62L50 98Z', LIT]],
  bulb: [['M50 2C27 2 12 18 12 38C12 54 24 60 30 74H70C76 60 88 54 88 38C88 18 73 2 50 2Z', LIT], ['M32 79H68V86H32ZM38 90H62V97H38Z', DOT]],
  star: [['M50 3L62 38H98L69 59L80 95L50 73L20 95L31 59L2 38H38Z', LIT]],
  globe: [['M50 2a48 48 0 1 0 .01 0ZM50 10C62 22 66 36 66 50S62 78 50 90C38 78 34 64 34 50S38 22 50 10Z', DOT], ['M50 10C62 22 66 36 66 50S62 78 50 90C38 78 34 64 34 50S38 22 50 10Z', LIT]],
  check: [['M4 54L18 40L40 62L82 14L96 28L40 90Z', LIT]],
  bolt: [['M58 2L16 56H44L36 98L84 40H54Z', LIT]],
  chat: [['M10 8H90Q98 8 98 16V66Q98 74 90 74H46L24 94V74H10Q2 74 2 66V16Q2 8 10 8Z', DOT], ['M24 36H36V48H24ZM44 36H56V48H44ZM64 36H76V48H64Z', LIT]],
};
const shapeOf = (s) => {
  const v = s.shape || 'star';
  if (v === 'mark') { if (brand.mark) return { parts: brand.mark.paths.map(p => [p.d, p.tone === 'dot' ? DOT : LIT]), box: brand.mark.box }; note('info', s, 'the kit has no "mark": a star stands in for it'); return { parts: SHAPES.star, box: [0, 0, 100, 100] }; }
  if (typeof v === 'object') return { parts: (v.paths || [{ d: v.d }]).map(p => [p.d, p.tone === 'dot' ? DOT : LIT]), box: v.box || [0, 0, 100, 100] };
  if (!SHAPES[v]) { note('error', s, `unknown shape "${v}"`); return { parts: SHAPES.star, box: [0, 0, 100, 100] }; }
  return { parts: SHAPES[v], box: [0, 0, 100, 100] };
};

// exactly n dots inside a shape: slide the lattice until the count comes out right
const fill = (s, n, [bx, by, bw, bh]) => {
  const { parts: ps, box: [ox, oy, ow, oh] } = shapeOf(s), k = Math.min(bw / ow, bh / oh), x0 = bx + (bw - ow * k) / 2 - ox * k, y0 = by + (bh - oh * k) / 2 - oy * k;
  const paths = ps.map(([d, tone]) => [new Path2D(d), tone]);
  const at = (step, sx, sy) => {
    const pts = []; let row = 0;
    for (let y = y0 + oy * k + step * sy; y < y0 + (oy + oh) * k; y += step * .866, row++) for (let x = x0 + ox * k + step * (sx + (row % 2) / 2); x < x0 + (ox + ow) * k; x += step) {
      const u = (x - x0) / k, v = (y - y0) / k; let tone = -1; for (const [p, t] of paths) if (g.isPointInPath(p, u, v, 'evenodd')) tone = t;
      if (tone >= 0) pts.push([x, y, 0, tone]);
    }
    return pts;
  };
  g.setTransform(1, 0, 0, 1, 0, 0);
  let lo = 3, hi = 160; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; at(m, .5, .5).length >= n ? lo = m : hi = m; }
  let best = null;
  for (let i = 0; i < 70 && !(best && best.p.length === n); i++) { const st = lo * (1.012 - (i % 10) * .004), p = at(st, .5 + (i % 7) * .07, .5 + Math.floor(i / 10) * .09); if (p.length >= n && (!best || p.length < best.p.length)) best = { p, st }; }
  if (!best) best = { p: at(lo * .97, .5, .5), st: lo * .97 };
  while (best.p.length > n) best.p.splice(Math.floor(best.p.length * ((best.p.length * .618) % 1)), 1);
  best.p.forEach(p => p[2] = Math.min(best.st * .4, 24)); return best.p;
};
const flower = (n, R, cx, cy, r, k) => Array.from({ length: n }, (_, i) => { const q = R * Math.sqrt((i + .5) / n), a = i * 2.399963; return [cx + q * Math.cos(a), cy + q * Math.sin(a), r, k]; });
const share = (values, n) => { const sum = values.reduce((a, b) => a + b, 0) || 1, raw = values.map(v => v * n / sum), base = raw.map(Math.floor); let left = n - base.reduce((a, b) => a + b, 0); raw.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => base[i]++); return base; };

// ---------- the ribbons of a wall. They wait for the dots, roll with a push on each beat, and slow down a lot under the closing line, without ever stopping
const MIX = [.86, 1.28, .74, 1.07, 1.58, .77, 1.16, .86, 1.4, .74, 1.01, 1.3, .8, 1.13, .89, .74, .98];
const coast = (w, v) => (.2 * v + .115 * (1 - Math.exp(-v / .25))) / (w.stop - w.beats[0]);   // how far a row still goes, v seconds after the band: it brakes to a fifth of its speed
const ribbon = (w, r, t) => { // where a row starts at time t
  const b = w.beats, n = b.length - 1; let q = 0; while (q < n - 1 && b[q + 1] <= t) q++;
  const k = t <= b[0] ? 0 : t >= w.stop ? 1 + coast(w, t - w.stop) : .66 * (t - b[0]) / (w.stop - b[0]) + .34 * (q + 1 - Math.pow(1 - (t - b[q]) / (b[q + 1] - b[q]), 2.4)) / n;
  return 20 - r.way * (r.dir ? 1 - k : k);
};
const hidden = (s, r) => s.band && r.y > s.band.top && r.y < s.band.end;
const drawBand = (s, k) => { const { top, end, page: name } = s.band, d = SLANT * (end - top), x0 = -Math.max(0, d) - 20, x = x0 + (W - Math.min(0, d) + 20 - x0) * k; g.fillStyle = css(PAGES[name].bg); g.beginPath(); g.moveTo(-2000, top); g.lineTo(x, top); g.lineTo(x + d, end); g.lineTo(-2000, end); g.fill(); };

// ---------- one form per scene: where each dot sits, how big, which tone
const ART = {
  ball: (s, b) => { const R = Math.min(b[2], b[3], 640) / 2; return flower(N, R, b[0] + b[2] / 2, b[1] + b[3] / 2, R / Math.sqrt(N) * .62, DOT).map((p, i) => (i % 97 === 0 && (p[3] = LIT), p)); },
  wave: (s, b) => { const x0 = SIDE ? b[0] - 10 : 0, top = SIDE ? -10 : Math.min(b[1] + 30, H * 35 / 48), h = H + 20 - top, st = Math.sqrt((W - x0) * 1.04 * h / N / .866), pts = []; let row = 0; for (let y = top; pts.length < N; y += st * .866, row++) for (let x = x0 - 10 + (row % 2) * st / 2; x < W + 20 && pts.length < N; x += st) pts.push([x, y, st * .46, chance[pts.length] < .01 ? LIT : DOT]); return pts; },
  bars: (s, b) => {
    const v = s.values, m = v.length, n = share(v, N), cw = b[2] / m, max = Math.max(...n), hgt = b[3] - 60; let c = 1; while (Math.ceil(max / c) * (cw * .84 / c) > hgt) c++;
    const st = cw * .84 / c, base = b[1] + hgt, pts = []; s.base = base; s.cw = cw; s.bx = b[0]; const hl = s.highlight || {};
    n.forEach((q, i) => { for (let j = 0; j < q; j++) pts.push([b[0] + i * cw + st * (j % c + .5), base - st * (Math.floor(j / c) + .5), st * .43, i === hl.bar && j >= q * .45 && j < q * .45 + (hl.count ?? q) ? LIT : DOT]); });
    if (hl.bar !== undefined && hl.count === undefined) pts.forEach(p => { if (Math.floor((p[0] - b[0]) / cw) === hl.bar) p[3] = LIT; }); return pts;
  },
  shape: (s, b) => fill(s, Math.min(N, s.count || N), b),
  groups: (s, b) => {
    const m = s.groups, sizes = s.sizes || share(Array.from({ length: m }, (_, i) => 1 / Math.pow(i + 2.2, .92)), N - m).map(v => v + 1), n = share(sizes, N), big = [];
    const R = q => Math.sqrt(q) * 1.06 + 1.1; let a = 0;
    n.map((q, i) => [q, i]).filter(x => x[0] > 0).sort((x, y) => y[0] - x[0]).forEach(([q]) => { const r = R(q); for (let t = 0; ; t += .35) { const d = t * .42, x = d * Math.cos(t + a), y = d * Math.sin(t + a) * .86; if (big.every(p => Math.hypot(p.x - x, p.y - y) > p.r + r)) { big.push({ x, y, r, q }); break; } } a += 1.3; });
    const ex = Math.max(...big.map(p => Math.abs(p.x) + p.r)), ey = Math.max(...big.map(p => Math.abs(p.y) + p.r)), k = Math.min(b[2] * 1.06 / 2 / ex, b[3] / 2 / ey);
    return big.flatMap((p, i) => flower(p.q, Math.sqrt(p.q) * k * .98, b[0] + b[2] / 2 + p.x * k, b[1] + b[3] / 2 + p.y * k, k * .7, i === 0 || i === big.length - 1 ? LIT : DOT));
  },
  rings: (s, b) => {
    const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, max = Math.min(b[2], b[3]) / 2, sets = s.sets, rows = []; let R = 0;
    sets.forEach((n, i) => { if (!i) { R = Math.sqrt(n) * 1.15 + 1.2; rows.push([0, n, R, LIT]); } else { // as many full rings as the set needs, none half empty
      let q = 1; const room = q => Array.from({ length: q }, (_, j) => TAU * (R + (j + 1) * 2.7) / 2.5); while (room(q).reduce((a, b) => a + b, 0) < n) q++; share(room(q), n).forEach((c, j) => rows.push([i, c, R + (j + 1) * 2.7, i % 2 ? DOT : REST])); R += q * 2.7 + .5; } });
    const k = max / (R + 1.2); return rows.flatMap(([i, n, r, t]) => i ? Array.from({ length: n }, (_, j) => { const a = j / n * TAU + r; return [cx + r * k * Math.cos(a), cy + r * k * Math.sin(a), k * .95, t]; }) : flower(n, r * k * .86, cx, cy, k, t));
  },
  // ribbons: every item runs across the page behind its own dot, long names on the small rows. Rows go opposite ways
  wall: (s, b) => {
    const top = s.lines.length || s.stats ? s.top + 30 * U : F.wall[0], tall = F.wall[1] - top, m = s.items.length; g.font = face(100, HEAVY, 'text'); g.letterSpacing = '0px';
    const items = s.items.map((t, i) => ({ t: String(t), i, em: parts(String(t)).reduce((w, [p]) => w + g.measureText(p).width, 0) / 100 })), sum = items.reduce((w, q) => w + q.em + .9, 0), widest = Math.max(...items.map(q => q.em));
    // no row so large that most names cannot fit in it; the others grow until the page is full
    const cap = (W - 120) / items.map(q => q.em).sort((p, q) => p - q)[Math.floor(m * .7)], sizes = n => { const at = k => Array.from({ length: n }, (_, i) => Math.min(cap, MIX[i % MIX.length] * k)); let lo = 0, hi = 900; for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; at(k).reduce((x, y) => x + y, 0) < tall / 1.34 ? lo = k : hi = k; } return at(lo); };
    let px = null, best = 1e9; for (let n = 3; n <= 24; n++) { const a = sizes(n), full = a.reduce((x, y) => x + y, 0) * 1.34 / tall, off = Math.abs(Math.log(sum * tall / 1.34 / n / n / (W * 65 / 36))) + (1 - full) * 20 + (Math.min(...a) * widest > W - 80 ? 9 : 0) + (Math.min(...a) < 40 ? 5 : 0); if (off < best) { best = off; px = a; } }
    const rows = px.map(v => ({ px: v, list: [], w: 0 })); mean = sum * tall / 1.34 / rows.length / rows.length; let y = top; rows.forEach(r => { r.y = y + r.px * .67; y += r.px * 1.34; r.end = y; });
    items.slice().sort((p, q) => q.em - p.em).forEach(q => { const ok = rows.filter(r => q.em * r.px <= W - 80), r = (ok.length ? ok : [rows.reduce((p, q) => p.px < q.px ? p : q)]).reduce((p, q) => q.w < p.w ? q : p); r.list.push(q); r.w += (q.em + .9) * r.px; });
    // then even the rows out, by moving a name or swapping two, as long as it helps
    for (let go = 0, moved = true; moved && go < 60; go++) { moved = false; for (const r of rows) for (const u of rows) if (r !== u) for (const q of r.list.slice()) for (const v of [null, ...u.list]) {
      if (!r.list.includes(q) || (v && !u.list.includes(v)) || q.em * u.px > W - 80 || (v && v.em * r.px > W - 80)) continue; const a = r.w - (q.em + .9) * r.px + (v ? (v.em + .9) * r.px : 0), c = u.w + (q.em + .9) * u.px - (v ? (v.em + .9) * u.px : 0);
      if (a * a + c * c - (a + c) * 2 * mean < r.w * r.w + u.w * u.w - (r.w + u.w) * 2 * mean - 1) { r.list.splice(r.list.indexOf(q), 1); u.list.push(q); if (v) { u.list.splice(u.list.indexOf(v), 1); r.list.push(v); } r.w = a; u.w = c; moved = true; }
    } }
    rows.forEach((r, j) => {
      r.list.sort((p, q) => (p.i * 7919) % 101 - (q.i * 7919) % 101); const real = r.list.length ? r.list.slice() : [items[j % m]]; if (!r.list.length) r.w = 0;
      let e = 0; const echo = []; while (r.w < W * 1.3) { const q = real[e++ % real.length]; echo.push({ ...q, echo: true }); r.w += (q.em + .9) * r.px; }   // a short row says its names again, in a paler ink and without a dot
      r.list = j % 2 ? [...echo, ...r.list] : [...r.list, ...echo]; let x = 0; r.list.forEach(q => { q.x = x; x += (q.em + .9) * r.px; }); r.way = r.w - W + 40; r.dir = j % 2;
    });
    // the beats that push the rows: from the second one to the band, or to the end
    const stop = s.band ? s.band.at : s.dur, beats = []; for (let q = 1; after(s, q) < stop - .05; q++) beats.push(after(s, q)); if (!beats.length) beats.push(0); beats.push(stop);
    const w = s.wall = { rows, beats, stop, dur: s.dur, spot: [] }, all = rows.flatMap((r, j) => r.list.filter(q => !q.echo).map(q => (w.spot[q.i] = [r, q], [r, q, j]))), used = new Set();
    // under the band the rows go on past their last name: the names that left first come round again
    rows.forEach(r => { const far = coast(w, s.dur - stop) * r.way + 40; r.tail = []; for (let n = 0, x = r.dir ? 0 : r.w; far > 40 && (r.dir ? -x : x - r.w) < far; n++) { const L = r.list.length, q = r.list[r.dir ? L - 1 - n % L : n % L], em = (q.em + .9) * r.px; if (r.dir) x -= em; r.tail.push({ ...q, x, hot: -1 }); if (!r.dir) x += em; } });
    all.forEach(([, q]) => q.hot = -1); const inside = (r, q, t) => { const x = ribbon(w, r, t) + q.x; return x > 0 && x + (q.em + .7) * r.px < W; };
    for (let n = 0; n < beats.length - 1; n++) { let left = Math.max(1, Math.round(rows.length / 5)), near = -9; for (const [r, q, j] of all.slice().sort((p, q) => (p[1].i * 31 + n * 17) % 23 - (q[1].i * 31 + n * 17) % 23)) if (left && !used.has(q) && Math.abs(j - near) > 1 && inside(r, q, beats[n]) && inside(r, q, (beats[n] + beats[n + 1]) / 2)) { q.hot = n; used.add(q); near = j; left--; } }
    const fast = Math.max(...rows.map(r => r.way)) / Math.max(.1, stop - beats[0]), small = Math.min(...px);
    if (fast > W * 5 / 6) note('warn', s, `the ribbons run at ${Math.round(fast)} px a second: fewer items, or more beats before the closing line`); if (small < 34) note('warn', s, `the smallest names are ${Math.round(small)} px: use fewer items`); if (m < 12) note('info', s, `only ${m} items: the ribbons say them again in a paler ink. From 20 up they fill the page by themselves`);
    for (const [r, q] of all) if (q.em * r.px > W - 60) note('warn', s, `"${q.t}" is wider than the page: shorten it`);
    if (s.band) { // the band covers whole rows, never half a name
      const need = s.band.h + 110 * U; let pick = [top, y], off = 1e9; rows.forEach((r, i) => { for (let j = i; j < rows.length; j++) { const p = i ? rows[i - 1].end : top, h = rows[j].end - p, d = Math.abs(p + h / 2 - (top + y) / 2) + (h - need); if (h >= need && d < off) { off = d; pick = [p, rows[j].end]; } } });
      if (need > y - top) note('warn', s, 'the closing words do not fit in the band: use fewer or smaller lines'); const [p, q] = pick, up = p + (q - p - s.band.h) / 2; Object.assign(s.band, { top: p, end: q, page: s.page === 'ink' ? 'main' : 'ink' }); s.band.lines.forEach(l => l.y += up);
    }
    return all.map(([r, q]) => [ribbon(w, r, s.dur) + q.x + r.px * .2, r.y, hidden(s, r) ? .1 : r.px * .17, LIT, q.i]);
  },
};
ART.words = ART.shape;

const sortInto = (list, xy) => { const n = list.length, strips = Math.max(1, Math.round(Math.sqrt(n) / 1.5)), a = list.slice().sort((p, q) => xy(p)[0] - xy(q)[0]), res = []; for (let i = 0; i < strips; i++) res.push(...a.slice(Math.floor(i * n / strips), Math.floor((i + 1) * n / strips)).sort((p, q) => xy(p)[1] - xy(q)[1])); return res; };
const ids = Array.from({ length: N }, (_, i) => i), chance = ids.map(() => rnd());
const prepare = () => {
  let prev = null;
  scenes.forEach((s, si) => {
    if (!ART[s.type]) { note('error', s, `unknown scene type "${s.type}"`); s.type = 'shape'; }
    if (!PAGES[s.page]) { if (s.page) note('error', s, `unknown page colour "${s.page}"`); s.page = 'ink'; }
    if (si && s.dur < 1.15) note('warn', s, 'shorter than 1.15 s: the dots have no time to settle'); layout(s);
    const floor = s.type === 'wall' || s.type === 'rings' || (s.count && s.count < N), signed = !!s.sign, bottom = F.ends[signed ? 'signed' : floor ? 'floor' : 'free'], extra = s.type === 'words' ? 190 * U : 0;
    const from = SIDE ? SIDE[1] : s.top + 56 * U + extra, box = SIDE ? [SIDE[0], from, SIDE[2], bottom - from] : [LEFT, from, WIDE, bottom - from]; s.wordY = s.top + 40 * U;
    if (s.type === 'wave' ? !SIDE && s.top > H * 35 / 48 : box[3] < 420 * U) note('warn', s, 'the words leave little room for the picture: cut a line');
    let pts = ART[s.type](s, box); if (pts.length > N) { note('warn', s, `needs ${pts.length} dots, the film has ${N}`); pts = pts.slice(0, N); }
    const f = { x: new Float32Array(N), y: new Float32Array(N), r: new Float32Array(N), k: new Uint8Array(N), d: new Float32Array(N), tag: new Int16Array(N).fill(-1) };
    const rank = prev ? ids.slice().sort((a, b) => prev.k[b] - prev.k[a] || chance[a] - chance[b]) : ids, on = rank.slice(0, pts.length), off = rank.slice(pts.length);
    const seat = (dots, places) => { const a = prev ? sortInto(dots, i => [prev.x[i], prev.y[i]]) : dots, b = prev ? sortInto(places, p => p) : places; a.forEach((i, j) => { [f.x[i], f.y[i], f.r[i], f.k[i]] = b[j]; f.tag[i] = b[j][4] ?? -1; }); };
    seat(on, pts);
    if (off.length) { const st = Math.sqrt(W * 1.03 * F.floor / off.length / .866), pl = []; let row = 0; for (let y = H - 4; pl.length < off.length; y -= st * .866, row++) for (let x = -6 + row % 2 * st / 2; x < W + 10 && pl.length < off.length; x += st) pl.push([x, y, st * .34, REST]); seat(off, pl); }
    ids.forEach(i => { f.d[i] = chance[i] * .14 + (s.burst ? 0 : clamp(f.x[i] / W) * .16); if (f.tag[i] >= 0) f.d[i] = s.wall.rows.indexOf(s.wall.spot[f.tag[i]][0]) * .012; }); s.form = f; s.prev = prev; s.move = Math.min(.62, Math.max(.3, s.dur - .5)); prev = f;
  });
};

// ---------- the dance: hangs on film time and place only, so it runs straight through the cuts
const energy = T => { const i = scenes.findIndex(s => T < s.start + s.dur), s = scenes[i < 0 ? scenes.length - 1 : i], p = scenes[Math.max(0, (i < 0 ? scenes.length - 1 : i) - 1)]; return (p.energy ?? 1) + ((s.energy ?? 1) - (p.energy ?? 1)) * smooth(0, .6, T - s.start); };
const dance = (x, y, b, e) => { const q = b - (x - 540) * .00042 - (y - 1100) * .00028, f = q - Math.floor(q), hit = Math.pow(.5 + .5 * Math.cos(TAU * Math.pow(f, 1.5)), 1.5); return [e * 6.5 * Math.sin(Math.PI * q + y * .0021), -e * 6 * hit, 1 + e * .06 * hit, clamp(.5 + e * (hit * .7 - .3))]; };
const SLANT = brand.motion?.slant ?? .36;
const CUT0 = -Math.max(0, SLANT * H) - 40, CUT1 = W - Math.min(0, SLANT * H) + 40;   // clear of the page at both ends, whichever way it leans
const cutAt = t => CUT0 + (CUT1 - CUT0) * out4(clamp(t / .42));

const pop = (t, t0, from = 1.18) => { const p = out4(clamp((t - t0) / .22)); return [clamp((t - t0) / .06), from + (1 - from) * p]; };
const say = (t, x, y, px, col, hi, a, k, kind = 'display', weight = HEAVY) => {
  if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate(x, y + px * .6); g.scale(k, k); g.font = face(px, weight, kind); g.letterSpacing = kind === 'display' ? spacing(px) : '0px'; g.textBaseline = 'alphabetic'; let u = 0;
  for (const [p, lit] of parts(t)) { g.fillStyle = css(lit ? hi : col); g.fillText(p, u, px * .24); u += g.measureText(p).width; } g.restore();
};
const wordTimes = s => s.when ||= (() => { const n = s.words.length, room = s.dur - .25, slow = Math.min(n, s.slow ?? 8), a = Array.from({ length: n }, (_, i) => i < slow ? 1 : Math.max(.07, Math.pow(.86, i - slow + 1))), sum = a.reduce((x, y) => x + y, 0); let t = 0; return a.map(v => { const at = t; t += v * room / sum; return at; }); })();

const draw = T => {
  T = clamp(T, 0, TOTAL - 1e-4); let si = scenes.findIndex(s => T < s.start + s.dur); if (si < 0) si = scenes.length - 1;
  const s = scenes[si], old = scenes[si - 1], t = T - s.start, P = PAGES[s.page], O = old ? PAGES[old.page] : P, cut = si ? cutAt(t) : W * 9;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = css(P.bg); g.fillRect(0, 0, W, H);
  if (O !== P && cut < CUT1) { g.fillStyle = css(O.bg); g.beginPath(); g.moveTo(cut, 0); g.lineTo(W + 2000, 0); g.lineTo(W + 2000, H); g.lineTo(cut + SLANT * H, H); g.fill(); if (old.band) { g.save(); g.clip(); drawBand(old, 1); g.restore(); } }
  // dots, gathered by colour so each colour is one path
  const f = s.form, p = s.prev, b = beatOf(T), e = energy(T), lots = new Map(), calm = s.type === 'wall' ? 1 - .8 * smooth(.6, 1.2, t) : old?.type === 'wall' ? .2 + .8 * smooth(0, .5, t) : 1;
  for (let i = 0; i < N; i++) {
    let x = f.x[i], y = f.y[i], r = f.r[i], k = 1; const row = f.tag[i] >= 0 && s.wall.spot[f.tag[i]];
    if (row) { x = ribbon(s.wall, row[0], t) + row[1].x + row[0].px * .2; r = row[0].px * .17; if (hidden(s, row[0])) r *= 1 - smooth(.1, .24, t - s.band.at) * .99; }
    if (p) { k = inOut(clamp((t - f.d[i]) / (row ? Math.min(.42, s.move) : s.move))); x = p.x[i] + (x - p.x[i]) * k; y = p.y[i] + (y - p.y[i]) * k; r = p.r[i] + (r - p.r[i]) * k; if (s.burst && k < 1) { const a = chance[i] * TAU, q = Math.sin(Math.PI * k) * (260 + 420 * chance[(i * 31) % N]); x += Math.cos(a) * q; y += Math.sin(a) * q; r *= 1 + Math.sin(Math.PI * k) * .8; } }
    const was = old?.type === 'wave' ? 1 - k : 0, now = s.type === 'wave' ? k : 0; if (was + now > 0) { const w = .5 + .5 * Math.sin(x * .006 + T * 2.6) * Math.cos(y * .005 - T * 1.7), z = .3 + .8 * w; r *= 1 + (z - 1) * Math.max(was, now); }
    if (s.type === 'ball') { const q = 5 * smooth(0, s.dur, t); x += q * Math.sin(T * 61 + i); y += q * Math.cos(T * 53 + i * 1.7); }
    const [dx, dy, z, light] = dance(x, y, b, e * (f.k[i] === LIT || p?.k[i] === LIT ? calm : 1)); x += dx * calm; y += dy * calm; r *= z;
    if (x < -30 || x > W + 30 || y > H + 30) continue;
    const pg = !p || x < cut + SLANT * y ? P : O, ka = p ? p.k[i] : f.k[i], kb = f.k[i], m = ka === kb ? 0 : Math.round(k * 5), key = (pg === P ? 0 : 1) * 1000 + ka * 300 + kb * 90 + m * 10 + Math.round(light * 6);
    let lot = lots.get(key); if (!lot) { let c = mix(pg.tones[ka], pg.tones[kb], m / 5); c = mix(c, pg.bg, .2 * (1 - Math.round(light * 6) / 6)); lots.set(key, lot = { c, p: new Path2D() }); }
    lot.p.moveTo(x + r, y); lot.p.arc(x, y, Math.max(.1, r), 0, TAU);
  }
  for (const { c, p: path } of lots.values()) { g.fillStyle = css(c); g.fill(path); }
  // words
  for (const l of s.lines) { if (t < l.at || t >= l.out) continue; const [a, k] = pop(t, l.at); let txt = l.t; if (l.num) txt = l.t.replace(/[\d.,]+/, NUM.format(Math.round(l.num * out4(clamp((t - l.at) / .7))))); say(txt, LEFT, l.y, l.px, l.color === 'hi' ? P.hi : P.text, P.hi, a, k); }
  (s.stats || []).forEach(([n, lab], i) => { const [a, k] = pop(t, s.statAt[i]); say(String(n), s.statX[i], s.statY, s.statPx, P.text, P.hi, a, k); say(lab, s.statX[i] + 4, s.statY + s.statPx * 1.02, SIZE.s, P.text, P.hi, a, k); });
  if (s.type === 'bars' && s.labels) { g.font = face(30, HEAVY, 'text'); g.letterSpacing = '0px'; g.textAlign = 'center'; g.fillStyle = css(P.text); g.globalAlpha = smooth(.4, .7, t); s.labels.forEach((l, i) => g.fillText(l, s.bx + (i + .42) * s.cw, s.base + 48)); g.textAlign = 'left'; g.globalAlpha = 1; }
  if (s.type === 'words') { const w = wordTimes(s); let i = w.length - 1; while (i > 0 && w[i] > t) i--; const [a, k] = pop(t, w[i], 1.12), big = 128 * U, m = measure(s.words[i], big); say(s.words[i], LEFT, s.wordY, m > WIDE ? big * WIDE / m : big, P.text, P.hi, a, k); }
  if (s.type === 'wall') {
    const w = s.wall, pale = mix(P.bg, P.text, .34); w.rows.forEach((r, j) => { const x0 = ribbon(w, r, t), [a, k] = pop(t, .2 + j * .012, 1.12); for (const q of [...r.list, ...r.tail]) {
      const x = x0 + q.x + r.px * .62; if (x > W || x + q.em * r.px * 1.15 < 0) continue; if (r.tail.includes(q) && !q.echo) { g.fillStyle = css(P.tones[LIT]); g.beginPath(); g.arc(x0 + q.x + r.px * .2, r.y, r.px * .17, 0, TAU); g.fill(); } const on = q.hot >= 0 && t >= w.beats[q.hot] && t < w.beats[q.hot + 1], grow = on ? 1 + Math.min(.1, .26 / q.em) * Math.pow(1 - clamp((t - w.beats[q.hot]) / .3), 3) : 1;
      say(q.t, x, r.y - r.px * .5, r.px, q.echo ? pale : on ? P.hi : P.text, q.echo ? pale : P.hi, a, k * grow, 'text'); } });
    if (s.band && t >= s.band.at) { const B = PAGES[s.band.page]; drawBand(s, out4(clamp((t - s.band.at) / .24))); for (const l of s.band.lines) { const [a, k] = pop(t, l.at, 1.14); if (t >= l.at) say(l.t, LEFT, l.y, l.px, l.color === 'hi' ? B.hi : B.text, B.hi, a, k); } }
  }
  if (s.sign) { const at = after(s, s.sign.at ?? s.lines.length + 1), [a] = pop(t, at); say(s.sign.name || '', LEFT, SIGN, SIZE.s, P.text, P.hi, a, 1); if (s.sign.note) String(s.sign.note).split('\n').forEach((l, i) => say(l, LEFT, SIGN + (172 + i * 50) * U, SIZE.xs, mix(P.bg, P.text, .65), P.hi, clamp((t - at - BEAT) / .3), 1, 'text', 400)); const im = P.text === C.paper || lum(P.bg) < .2 ? LOGO.onDark || LOGO.onLight : LOGO.onLight || LOGO.onDark; if (im) { const h = Math.min(120, 330 * im.height / im.width) * U, w = h * im.width / im.height; g.globalAlpha = a; g.drawImage(im, EDGE - w, SIGN + 30 * U - h / 2, w, h); g.globalAlpha = 1; } }
};

const LOGO = {};
window.film = {
  total: TOTAL, beats: count, draw, notes, scenes: scenes.map(s => ({ type: s.type, start: s.start, dur: s.dur })),
  frame: (T, type = 'image/jpeg', q = .97) => { draw(T); return cv.toDataURL(type, q).split(',')[1]; },
  // numbers a test can check: every form complete, nothing NaN, nothing jumping at a cut
  audit: () => scenes.map((s, i) => { const f = s.form; let bad = 0, unsettled = 0; for (let j = 0; j < N; j++) { if (![f.x[j], f.y[j], f.r[j]].every(Number.isFinite) || f.r[j] <= 0) bad++; if (f.d[j] + s.move > s.dur + 1e-6) unsettled++; } let unseen = 0; if (s.wall) for (const [r, q] of s.wall.spot) { let ok = false; for (let t = .4; t < s.dur && !ok; t += 1 / 30) { const x = ribbon(s.wall, r, t) + q.x + r.px * .62; ok = x >= 0 && x + q.em * r.px <= W && !(hidden(s, r) && t > s.band.at); } if (!ok) unseen++; }
    return { scene: i + 1, type: s.type, unseen, dots: N, lit: f.k.filter(k => k === LIT).length, seated: f.k.filter(k => k !== REST).length, bad, unsettled: i ? unsettled : 0 }; }),
  ready: (async () => {
    await Promise.all([...document.fonts].map(q => q.load().catch(() => 0))); await document.fonts.ready;
    for (const k of ['onDark', 'onLight']) if (brand.logo?.[k]) { const im = new Image(); im.src = brand.logo[k]; try { await im.decode(); LOGO[k] = im; } catch { notes.push({ level: 'warn', scene: 0, type: 'kit', msg: `logo ${k} cannot be read` }); } }
    for (const n of ['ink', 'accent', 'main', 'paper']) { const q = ratio(PAGES[n].bg, PAGES[n].text); if (q < 4.5) notes.push({ level: q < 3 ? 'error' : 'warn', scene: 0, type: 'kit', msg: `words on "${n}" have contrast ${q.toFixed(1)}: 4.5 is the minimum for small text` }); }
    prepare(); draw(0); return true;
  })(),
};
})();
