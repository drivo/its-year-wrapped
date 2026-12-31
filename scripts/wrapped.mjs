#!/usr/bin/env node
// its-year-wrapped: check, look at and render a film. No npm packages: Node 22+, Chrome or Chromium, ffmpeg.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORMATS = JSON.parse(fs.readFileSync(path.join(ROOT, 'engine/formats.json'), 'utf8'));
const CHANNELS = Object.entries(FORMATS.frames).map(([f, { size }]) => `  ${size.join(' x ').padEnd(12)} ${[f, ...Object.keys(FORMATS.channels).filter(c => FORMATS.channels[c] === f)].join(', ')}`).join('\n');
const HELP = `its-year-wrapped

  node scripts/wrapped.mjs doctor                                                  what is missing on this computer
  node scripts/wrapped.mjs check  story.json --brand kit.json [--for linkedin] [--private names.txt]
  node scripts/wrapped.mjs build  story.json --brand kit.json [-o film.html]       one HTML file with a player
  node scripts/wrapped.mjs stills story.json --brand kit.json [--at 1.2,5,9] [--full] [-o stills.png]    --full: each one at full size too
  node scripts/wrapped.mjs beats  song.m4a [--drop 54.4] [--lead 2] [-o beats.json]    follow the beats of a song
  node scripts/wrapped.mjs render story.json --brand kit.json [--audio song.m4a --beats beats.json] [--fps 60] [-o film.mp4]

--for says where the film will be published, and gives it the right shape. It works with check, build, stills and render:
${CHANNELS}
Without it the film uses the "channel" of the story, or 1080 x 1920 for a full screen.

--beats works with check, build and stills too: the cuts land on the song's own beats.

Outputs are never overwritten: film.mp4 becomes film_v1.mp4, film_v2.mp4 and so on.`;
const argv = process.argv.slice(2), cmd = argv.shift(), opt = {}, rest = [];
const die = m => { console.error(m); process.exit(1); };
// an option that is misspelt or not used by a command stops here: a privacy check that is skipped in silence is worse than none
const film = ['brand', 'private', 'beats', 'for'], TAKES = { check: film, build: [...film, 'out'], stills: [...film, 'out', 'at', 'full'], render: [...film, 'out', 'audio', 'from', 'fps', 'workers'], beats: ['out', 'drop', 'lead'], doctor: [] };
while (argv.length) {
  const a = argv.shift(), k = a === '-o' ? 'out' : a.startsWith('--') ? a.slice(2) : null; if (k === null) { rest.push(a); continue; }
  if (TAKES[cmd] && !TAKES[cmd].includes(k)) die(`"${cmd}" does not take ${a}`);
  if (k === 'full') opt.full = true; else { const v = argv.shift(); if (!v || v.startsWith('--')) die(`${a} needs a value`); opt[k] = v; }
}
const versioned = p => { const e = path.extname(p), b = p.slice(0, -e.length).replace(/_v\d+$/, ''); let n = 1; while (fs.existsSync(`${b}_v${n}${e}`)) n++; return `${b}_v${n}${e}`; };
const json = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { die(`${p}: ${e.message}`); } };
const mime = { '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };
// a kit can come from someone else: it may only bring in pictures and fonts that sit in its own folder
const asset = (dir, name, kind) => {
  const type = mime[path.extname(String(name)).toLowerCase()]; if (!type?.startsWith(kind + '/')) die(`the kit asks for "${name}": not a file it can use as ${kind}`);
  let root, file; try { root = fs.realpathSync(dir); file = fs.realpathSync(path.resolve(root, name)); } catch { die(`the kit asks for "${name}": file not found`); }
  if (!file.startsWith(root + path.sep) || !mime[path.extname(file).toLowerCase()]?.startsWith(kind + '/')) die(`the kit asks for "${name}", outside its folder: copy the file next to the kit`);
  return `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
};

// the private list, read against the words as people see them: no stars, no line breaks, and lines that follow each other joined
const plain = t => String(t).normalize('NFKC').replace(/[*\u00ad\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const strings = o => o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => [...(Array.isArray(o) ? [] : [plain(k)]), ...strings(v)]) : o === null || o === undefined ? [] : [plain(o)];   // names of fields too: the whole story goes inside the page
const list = v => Array.isArray(v) ? v : [], say = a => a.filter(v => typeof v === 'string' || typeof v === 'number').map(plain).filter(Boolean);
const shown = c => [list(c?.text).map(l => l?.t ?? l), list(c?.stats).flat(), list(c?.stats).map(q => q?.[1]), list(c?.words), list(c?.items), list(c?.labels), [c?.sign?.name, c?.sign?.note]].map(say);   // what is on screen, group by group, without sizes and beats
function screen(story) {
  if (!opt.private) return; let file; try { file = fs.readFileSync(opt.private, 'utf8'); } catch (e) { die(`${opt.private}: ${e.message}`); }
  const names = file.split('\n').map(plain).filter(t => t && t[0] !== '#'); if (!names.length) die(`${opt.private} has no names in it`);
  const B = '(^|[^\\p{L}\\p{N}])', E = '($|[^\\p{L}\\p{N}])', esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), rx = t => new RegExp(t, 'iu'), end = '[^\\p{L}\\p{N}]*';
  const scenes = list(story.scenes).map(shown), texts = [...strings(story), ...scenes.flatMap(c => [...c.map(a => a.join(' ')), c.flat().join(' ')])];
  // a name can also be cut in two, one part here and one there: look in the same scene and in the next one, in any order
  const near = scenes.map((c, i) => [...c, ...(scenes[i + 1] || [])].flat());
  const cut = n => { const w = n.split(' '); for (let i = 1; i < w.length; i++) { const a = rx(B + esc(w.slice(0, i).join(' ')) + end + '$'), b = rx('^' + end + esc(w.slice(i).join(' ')) + E); for (const c of near) { const p = c.find(t => a.test(t)), q = c.find(t => b.test(t)); if (p !== undefined && q !== undefined) return `, in two parts: "${p}" and "${q}"`; } } };
  const found = names.map(n => [n, texts.some(t => rx(B + esc(n) + E).test(t)) ? '' : cut(n)]).filter(f => f[1] !== undefined);
  if (found.length) { for (const [n, how] of found) console.log(`✗ privacy: "${n}" is on the private list and is in the story${how}`); die('Stopped: nothing was written.'); }
}

// open fonts: fetched once, kept in the user's cache, then put inside the page
async function googleFont(family) {
  const dir = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'its-year-wrapped'), file = path.join(dir, family.replace(/[^\w]+/g, '_') + '.css'); if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  const get = async url => { for (let n = 1; ; n++) try { const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130 Safari/537.36' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (n === 4 || /HTTP 4/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 400 * n)); } };
  let sheet = String(await get(`https://fonts.googleapis.com/css2?family=${family}&display=block`)); const blocks = sheet.split('/*').filter(b => /^ latin(-ext)? \*\//.test(b)).map(b => '/*' + b); if (blocks.length) sheet = blocks.join('\n');
  for (const u of new Set([...sheet.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]))) sheet = sheet.replaceAll(u, `data:font/woff2;base64,${(await get(u)).toString('base64')}`);
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, sheet); return sheet;
}

// ---------- one self-contained page: story, kit, fonts and logo inside
async function html(storyPath) {
  if (!storyPath || !opt.brand) die(HELP);
  const story = json(storyPath), brand = json(opt.brand), sync = opt.beats && json(opt.beats);
  if (sync) { story.beatTimes = sync.beatTimes; story.bpm = sync.bpm; opt.from ??= sync.from; }
  const goes = String(opt.for ?? story.channel ?? 'vertical').toLowerCase(), shape = Object.hasOwn(FORMATS.channels, goes) ? FORMATS.channels[goes] : goes;
  if (!Object.hasOwn(FORMATS.frames, shape)) die(`"${goes}" is not a channel I know. Choose one of these:\n${CHANNELS}`);
  const frame = FORMATS.frames[shape], [W, H] = frame.size; frame.label = `${W} x ${H}, ${goes}${opt.for || story.channel ? '' : ' (no channel given: say where it goes with --for)'}`;
  screen(story); let css = '';
  const dir = path.dirname(path.resolve(opt.brand));
  if (!Array.isArray(story.scenes) || !story.scenes.length) die('the story has no scenes');
  for (const k of ['ink', 'paper', 'main', 'accent']) if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(brand.colors?.[k] || '')) die(`the kit needs colors.${k} as a hex value`);
  for (const f of Object.values(brand.fonts || {})) {
    if (!/^[\p{L}\p{N} _.-]+$/u.test(f.family || '')) die(`the kit has a font family that is not a plain name: "${f.family}"`);
    if (f.google && !/^[\w+:;,.@-]+$/.test(f.google)) die(`the kit has a Google font that is not in the form "Manrope:wght@400;800": "${f.google}"`);
    for (const file of f.files || []) css += `@font-face{font-family:"${f.family}";font-weight:${Math.min(1000, Math.max(1, +file.weight || 400))};src:url(${asset(dir, file.path, 'font')})}`;
    if (f.google) try { css += await googleFont(f.google); } catch (e) { console.error(`! ${f.family}: Google Fonts did not answer (${e.message}). A system font stands in: run it again, or put the font file in the kit`); }
  }
  if (brand.logo) for (const k of ['onDark', 'onLight']) if (brand.logo[k]) brand.logo[k] = asset(dir, brand.logo[k], 'image');
  const safe = o => JSON.stringify(o).replace(/</g, '\\u003c'), title = String(story.title || 'Wrapped').replace(/[<>&]/g, '');
  return { story, brand, frame, page: `<!DOCTYPE html><html lang="${String(story.lang || 'en').replace(/[^\w-]/g, '')}"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:"><title>${title}</title><style>${css.replace(/</g, '\\3c ')}html,body{margin:0;height:100%;background:#111}#film{display:block;width:min(100vw,calc((100vh - 56px)*${W / H}));margin:0 auto}#bar{height:56px;display:flex;gap:12px;align-items:center;justify-content:center;font:14px system-ui;color:#ddd}#bar input{width:min(60vw,520px)}button{font:inherit;padding:6px 14px}</style><canvas id="film"></canvas><div id="bar"><button id="play">Play</button><input id="seek" type="range" min="0" max="1000" value="0" aria-label="Time"><span id="time"></span></div><script>window.WRAPPED=${safe({ story, brand, frame })}</script><script>${fs.readFileSync(path.join(ROOT, 'engine/engine.js'), 'utf8').replace(/<\/script/gi, '<\\/script')}</script><script>film.ready.then(()=>{let on=false,t=0,last=0;const s=document.getElementById('seek'),b=document.getElementById('play'),l=document.getElementById('time'),show=()=>{film.draw(t);s.value=t/film.total*1000;l.textContent=t.toFixed(1)+' / '+film.total.toFixed(1)+' s'},tick=n=>{if(!on)return;t+=(n-last)/1000;last=n;if(t>=film.total)t=0;show();requestAnimationFrame(tick)};b.onclick=()=>{on=!on;b.textContent=on?'Pause':'Play';last=performance.now();if(on)requestAnimationFrame(tick)};s.oninput=()=>{t=s.value/1000*film.total;show()};show()})</script></html>` };
}

// ---------- Chrome, spoken to directly over its debugging socket
function findChrome() {
  const home = os.homedir(), ls = d => { try { return fs.readdirSync(d); } catch { return []; } }, win = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const known = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', ...win.flatMap(d => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe')])];
  const onPath = (process.env.PATH || '').split(path.delimiter).flatMap(d => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].map(n => path.join(d, n)));
  // the browsers that Playwright and Puppeteer download, common in the sandboxes of assistants
  const caches = [process.env.PLAYWRIGHT_BROWSERS_PATH, path.join(home, '.cache/ms-playwright'), path.join(home, 'Library/Caches/ms-playwright'), '/ms-playwright', '/opt/pw-browsers'].filter(Boolean).flatMap(d => ls(d).filter(n => /^chromium(_headless_shell)?-\d+$/.test(n)).sort().reverse().flatMap(n => ls(path.join(d, n)).flatMap(s => ['chrome', 'headless_shell', 'chrome-headless-shell', 'chrome.exe', 'Chromium.app/Contents/MacOS/Chromium', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'].map(x => path.join(d, n, s, x)))));
  return [process.env.CHROME_PATH, ...known, ...onPath, ...caches].find(p => p && fs.existsSync(p));
}
const chromePath = () => findChrome() || die('Chrome or Chromium not found: install one, or set CHROME_PATH. Without it you can still use "build", which writes an HTML film to open in any browser');
const inContainer = () => process.platform === 'linux' && process.getuid?.() === 0;   // Chrome refuses its own sandbox when it runs as root
async function browser(page, tabs = 1) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'its-year-wrapped-')), file = path.join(dir, 'film.html'); fs.writeFileSync(file, page);
  const proc = spawn(chromePath(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${path.join(dir, 'profile')}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...(process.platform === 'linux' ? ['--disable-dev-shm-usage'] : []), ...(inContainer() ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => { let s = ''; proc.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); proc.on('exit', () => no(new Error('Chrome closed at once' + (s.trim() ? ': ' + s.trim().slice(-300) : '')))); setTimeout(() => no(new Error('Chrome did not start')), 20000).unref(); });
  const ws = new WebSocket(url); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const wait = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const open = async () => {
    const { targetId } = await send('Target.createTarget', { url: 'file://' + file }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    for (let i = 0; ; i++) { // the tab starts blank, and its context goes away when the film loads
      const st = await run('location.protocol==="file:"&&document.readyState==="complete"?(window.film?"ok":"broken"):"loading"').catch(() => 'loading');
      if (st === 'ok') break; if (st === 'broken') throw new Error('the engine did not start: ' + await run('(()=>{try{(0,eval)(document.scripts[1].textContent);return "unknown"}catch(e){return e.message}})()'));
      if (i > 400) throw new Error('the film did not load'); await new Promise(r => setTimeout(r, 50));
    }
    await run('film.ready'); return run;
  };
  const close = async () => { try { await send('Browser.close'); } catch {} await new Promise(r => { proc.exitCode !== null ? r() : proc.on('exit', r); setTimeout(() => { proc.kill(); r(); }, 3000).unref(); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); };
  try { return { pages: await Promise.all(Array.from({ length: tabs }, open)), close }; } catch (e) { await close(); throw e; }
}
const report = notes => { for (const n of notes) console.log(`${{ error: '✗', warn: '!', info: '·' }[n.level]} ${n.scene ? `scene ${n.scene} (${n.type})` : n.type}: ${n.msg}`); return notes.some(n => n.level === 'error'); };

async function check(frame, run) {
  const notes = await run('film.notes'), audit = await run('film.audit()');
  for (const a of audit) { if (a.bad) notes.push({ level: 'error', scene: a.scene, type: a.type, msg: `${a.bad} dots without a place` }); if (a.unsettled) notes.push({ level: 'warn', scene: a.scene, type: a.type, msg: `${a.unsettled} dots still moving at the cut: they will jump` }); if (a.unseen) notes.push({ level: 'warn', scene: a.scene, type: a.type, msg: `${a.unseen} names never cross the page whole: fewer items, shorter names or more beats` }); }
  const failed = report(notes); console.log(`${audit.length} scenes, ${audit[0].dots} dots, ${(await run('film.total')).toFixed(2)} s, ${frame.label}${opt.private ? ', private names checked' : ''}${failed ? '' : ' — ok'}`); return failed;
}

// where the kick drum hits, then a path through the hits that keeps a steady step but bends with the song
function beats(song) {
  if (!song || !fs.existsSync(song)) die('which song?'); const sr = 22050, hop = 110, pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', song, '-af', 'lowpass=f=110', '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }), x = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length >> 2);
  const n = Math.floor((x.length - hop * 4) / hop), fr = sr / hop, en = new Float32Array(n), rise = new Float32Array(n), on = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < hop * 4; j++) s += x[i * hop + j] ** 2; en[i] = Math.sqrt(s / hop / 4); } for (let i = 3; i < n - 3; i++) rise[i] = Math.max(0, en[i + 3] - en[i - 3]);
  const top99 = Float32Array.from(rise).sort()[Math.floor(n * .995)] || 1, hits = []; for (let i = 30; i < n - 30; i++) { let peak = rise[i] > top99 * .22; for (let j = i - 24; peak && j <= i + 24; j++) if (rise[j] > rise[i] || (rise[j] === rise[i] && j < i)) peak = false; if (peak) { hits.push(i / fr); for (let j = -3; j <= 3; j++) on[i + j] = Math.min(1, rise[i] / top99) * 6 * Math.exp(-j * j / 4); } }
  const gaps = hits.slice(1).map((t, i) => t - hits[i]).filter(q => q > .34 && q < .72).sort((a, c) => a - c); if (gaps.length < 12) die('no steady beat found: give the story a "bpm" instead');
  const around = q => gaps.filter(v => Math.abs(v - q) < .02).length; let beat = gaps[gaps.length >> 1]; for (const q of gaps) if (around(q) > around(beat)) beat = q; const near = gaps.filter(v => Math.abs(v - beat) < .025); beat = near.reduce((a, c) => a + c, 0) / near.length;
  const w = Math.floor(fr * 4), loud = [], bpm = 60 / beat;
  for (const t of hits) { let a = 0, c = 0; const i = Math.floor(t * fr); if (i < w || i > n - fr * 20) continue; for (let j = 0; j < w; j++) { a += en[i + j]; c += en[i - 8 - j] || 0; } loud.push([t, (a - c) / w]); }
  loud.sort((a, c) => c[1] - a[1]); const drops = []; for (const [t] of loud) if (drops.length < 6 && drops.every(d => Math.abs(d - t) > 6)) drops.push(t);
  // follow the beats one by one: each wants a hit under it and about one beat of distance from the last
  const p = beat * fr, sum = new Float32Array(n), from = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) { let best = -1e9; for (let j = Math.max(0, Math.round(i - p * 1.4)); j <= i - p * .7; j++) { const v = sum[j] - 90 * Math.log((i - j) / p) ** 2; if (v > best) { best = v; from[i] = j; } } sum[i] = on[i] + (from[i] < 0 ? 0 : best); }
  let i = n - 1; for (let j = n - 1; j > n - p * 1.5 && j > 0; j--) if (sum[j] > sum[i]) i = j; const times = []; for (; i >= 0; i = from[i]) times.unshift(i / fr);
  console.log(`tempo about ${bpm.toFixed(1)} bpm, ${times.length} beats followed`); console.log('drops, strongest first: ' + drops.map(d => d.toFixed(1) + ' s').join(', '));
  if (opt.out) { // the film starts --lead beats before the drop, so the explosion lands on it
    const drop = +(opt.drop || drops[0]), lead = +(opt.lead || 2), at = times.reduce((a, t, k) => Math.abs(t - drop) < Math.abs(times[a] - drop) ? k : a, 0), first = Math.max(0, at - lead), out = versioned(opt.out);
    fs.writeFileSync(out, JSON.stringify({ song: path.basename(song), from: +times[first].toFixed(3), bpm: +bpm.toFixed(2), beatTimes: times.slice(first, first + 260).map(t => +(t - times[first]).toFixed(3)) })); console.log(`${out}: starts at ${times[first].toFixed(2)} s, the drop is beat ${at - first}`);
  }
}

async function render(run, pages, story) {
  const total = await run('film.total'), fps = +(opt.fps || 60), frames = Math.round(total * fps), out = versioned(opt.out || 'film.mp4'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'its-year-wrapped-out-')), k = pages.length, t0 = Date.now(); let done = 0;
  try {
    await Promise.all(pages.map(async (p, w) => {
      const a = Math.floor(w * frames / k), b = Math.floor((w + 1) * frames / k), ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-maxrate', '10M', '-bufsize', '10M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', path.join(tmp, w + '.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] }), end = new Promise((ok, no) => ff.on('exit', c => c ? no(new Error('ffmpeg failed')) : ok()));
      for (let i = a; i < b; i++) { if (!ff.stdin.write(Buffer.from(await p(`film.frame(${i / fps})`), 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (++done % 300 === 0) console.log(`${done}/${frames} frames`); }
      ff.stdin.end(); await end;
    }));
    fs.writeFileSync(path.join(tmp, 'list.txt'), pages.map((_, w) => `file '${path.join(tmp, w + '.mp4')}'`).join('\n'));
    const a = ['-v', 'error', '-n', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt')]; if (opt.audio) a.push('-ss', String(opt.from || 0), '-i', opt.audio, '-map', '0:v', '-map', '1:a', '-af', `apad,atrim=0:${total},afade=t=in:d=0.02,afade=t=out:st=${total - 1.4}:d=1.4,loudnorm=I=-14:TP=-1.5`, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000');
    execFileSync('ffmpeg', [...a, '-c:v', 'copy', '-t', String(total), '-movflags', '+faststart', out], { stdio: 'inherit' });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`${out}: ${frames} frames, ${total.toFixed(2)} s, made in ${((Date.now() - t0) / 1000).toFixed(0)} s${opt.audio ? '' : ', silent'}`);
}

async function stills(run, out) {
  const total = await run('film.total'), sc = await run('film.scenes'), at = opt.at ? opt.at.split(',').map(Number) : sc.flatMap(s => s.dur > 2.4 ? [s.start + s.dur * .45, s.start + s.dur - .08] : [s.start + s.dur - .08]);
  const b64 = await run(`(async()=>{const at=${JSON.stringify(at.map(t => Math.min(t, total)))},v=document.getElementById('film'),z=480/Math.max(v.width,v.height),w=Math.round(v.width*z),h=Math.round(v.height*z),c=Math.min(w>h?4:8,at.length),k=document.createElement('canvas');k.width=c*(w+6);k.height=Math.ceil(at.length/c)*(h+30);const q=k.getContext('2d');q.fillStyle='#111';q.fillRect(0,0,k.width,k.height);q.font='16px system-ui';at.forEach((t,i)=>{film.draw(t);const x=i%c*(w+6),y=Math.floor(i/c)*(h+30);q.imageSmoothingQuality='high';q.drawImage(document.getElementById('film'),x,y+24,w,h);q.fillStyle='#fff';q.fillText(t.toFixed(2)+' s',x+4,y+17)});return k.toDataURL('image/png').split(',')[1]})()`);
  fs.writeFileSync(out, Buffer.from(b64, 'base64')); console.log(out);
  if (opt.full) for (const [i, t] of at.entries()) { const f = out.replace(/\.png$/, `_${String(i + 1).padStart(2, '0')}.png`); fs.writeFileSync(f, Buffer.from((await run(`(film.draw(${Math.min(t, total)}),document.querySelector('canvas').toDataURL('image/png').split(',')[1])`)), 'base64')); console.log(f); }
}

async function doctor() {   // one line at a time: inside a sandbox a check can take the whole process down
  console.log(`node    ok, ${process.version}`);
  let ff; try { ff = String(execFileSync('ffmpeg', ['-version'])).split(' ')[2]; } catch {} console.log(`ffmpeg  ${ff ? 'ok, ' + ff : 'missing: render and beats need it'}`);
  const chrome = findChrome(); let why = ''; if (chrome) try { await (await browser('<!doctype html><script>window.film={ready:1}</script>')).close(); } catch (e) { why = e.message.trim(); }   // really start it: a sandbox can let you see Chrome and still not run it
  console.log(`chrome  ${!chrome ? 'missing: check, stills and render need it, build does not' : why ? `is here but does not start (${why})` : 'ok, ' + chrome}`);
  const ready = chrome && !why && ff; console.log(ready ? 'mp4     yes, you can render here' : why ? 'mp4     not yet. Inside an assistant this is usually its command sandbox: ask to run these commands outside it' : 'mp4     no: use "build" for an HTML film, or a computer that has what is missing');
  process.exitCode = ready ? 0 : 1;
  const net = await fetch('https://fonts.googleapis.com/css2?family=Sora', { signal: AbortSignal.timeout(8000) }).then(r => r.ok, () => false);
  console.log(`fonts   ${net ? 'ok, Google Fonts answers' : 'Google Fonts not reachable: allow fonts.googleapis.com and fonts.gstatic.com, set NODE_USE_ENV_PROXY=1 behind a proxy, or give the font file in the kit'}`);
}

if (!cmd || cmd === 'help' || cmd === '--help') { console.log(HELP); process.exit(0); }
if (+process.versions.node.split('.')[0] < 22) die(`Node 22 or later is needed, this is ${process.version}`);
if (cmd === 'doctor') await doctor();
else if (cmd === 'beats') beats(rest[0]);
else if (['check', 'build', 'stills', 'render'].includes(cmd)) {
  const { story, frame, page } = await html(rest[0]);
  if (cmd === 'build') { const out = versioned(opt.out || 'film.html'); fs.writeFileSync(out, page); console.log(out); }
  else {
    const b = await browser(page, cmd === 'render' ? +(opt.workers || Math.min(4, Math.max(1, os.cpus().length >> 1))) : 1); let failed = false;
    try { failed = await check(frame, b.pages[0]); if (cmd === 'stills') await stills(b.pages[0], versioned(opt.out || 'stills.png')); if (cmd === 'render') { if (failed) console.error('Not rendered: fix the errors first.'); else await render(b.pages[0], b.pages, story); } } finally { await b.close(); }
    process.exitCode = failed ? 1 : 0;
  }
} else die(HELP);
