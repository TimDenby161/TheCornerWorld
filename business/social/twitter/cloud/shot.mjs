// Screenshot a live site page exactly as a visitor sees it, for an X post's picture.
// No page editing: what is in the picture is what the page shows.
//
//   node shot.mjs <url> <out.png> [phone|desktop] [css-selector] [wait-ms]
//
//   phone   (default) 430x932 CSS px at 3x, like a recent iPhone; the picture is cropped to 4:5 (1290x1612),
//           from the top of the screen, or from the bottom when a sheet is pulled up there (the globe page's panel)
//   desktop 1200x675 CSS px at 2x (2400x1350), X's 16:9
//   css-selector: crop to that element (the part the post is about), scrolled into view (inside a scrolling
//           panel too, e.g. "#results" on the globe page), kept inside 4:5 / 16:9 limits and the screen
//   wait-ms: extra wait after load for the page's scripts and data (default 4000)
//
// For a picture of the page in use (mystery.mjs --picture), these may go anywhere:
//   --size=<W>x<H>  another phone screen, photographed whole
//   --do=<js>       what a visitor does, run in the page once it has loaded; must come to true
//   --check=<js>    run just before the photo; must come to "ok", or no picture is written and the exit code is 4
//
// Chrome: $CHROME, else the Mac app, else google-chrome / chromium on the PATH (cloud).
// Prints the PNG path and the page's document width; a width wider than the viewport means
// the page spills sideways on that device: that is a site bug, not something to crop away.
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2), isFlag = a => /^--(size|do|check)=/.test(a);
const flags = Object.fromEntries(args.filter(isFlag).map(a => [a.slice(2, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
const [url, out, mode = 'phone', selector = '', waitArg = '4000'] = args.filter(a => !isFlag(a));
if (!url || !out) { console.error('usage: node shot.mjs <url> <out.png> [phone|desktop] [selector] [wait-ms]'); process.exit(2); }
const phone = mode !== 'desktop';
const [W, H] = flags.size ? flags.size.split('x').map(Number) : phone ? [430, 932] : [1200, 675], S = phone ? 3 : 2;
const ratio = flags.size ? H / W : phone ? 5 / 4 : 675 / 1200;          // height / width of the picture

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (existsSync(mac)) return mac;
  for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try { return execSync(`command -v ${n}`).toString().trim(); } catch {}
  }
  throw new Error('no Chrome found: set CHROME');
}

const port = 9300 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(tmpdir(), 'shot-'));
const chrome = spawn(findChrome(), ['--headless=new', '--hide-scrollbars', '--no-first-run',
  '--no-sandbox', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => chrome.kill()); // also after an error or a time limit, so no Chrome is left running
process.on('SIGTERM', () => process.exit(1));
const sleep = ms => new Promise(r => setTimeout(r, ms));

let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); wsUrl = t.find(x => x.type === 'page')?.webSocketDebuggerUrl; } catch {}
}
if (!wsUrl) { chrome.kill(); throw new Error('Chrome did not start'); }

const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map(); const events = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else events.push(m);
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); })
  .then(m => { if (m.error) throw new Error(`${method}: ${m.error.message}`); return m.result; });
const evalJs = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: S, mobile: phone });
if (phone) {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
}
await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/London' }); // the cloud's clock isn't the UK's; the daily game goes by the visitor's
await send('Page.navigate', { url });
for (let i = 0; i < 150 && !events.some(e => e.method === 'Page.loadEventFired'); i++) await sleep(100);
await sleep(Number(waitArg));
await evalJs('document.fonts ? document.fonts.ready.then(() => true) : true');
if (flags.do && await evalJs(flags.do) !== true) { console.error('--do did not work on this page'); process.exit(4); }
// Wait until the page is still: no one-off animation running (looping ones are left) for 1 s in a row,
// up to 20 s. A country link flies the globe, then the panel animates in: one check is not enough.
await evalJs(`new Promise(done => {
  const start = Date.now(); let quietSince = Date.now();
  const busy = () => document.getAnimations().some(a => { const t = a.effect && a.effect.getComputedTiming();
    return a.playState === 'running' && t && t.iterations !== Infinity; });
  (function tick() { if (busy()) quietSince = Date.now();
    if (Date.now() - quietSince > 1000 || Date.now() - start > 20000) return done(true); setTimeout(tick, 100); })();
})`);

if (flags.check) {
  const said = await evalJs(flags.check);
  if (said !== 'ok') { console.error(`--check: ${said ?? 'failed to run'}`); process.exit(4); }
}
const docWidth = await evalJs('Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0)');
let clip = { x: 0, y: 0, width: W, height: Math.min(H, Math.round(W * ratio)), scale: 1 };
if (!selector && phone) {
  // A sheet pulled up from the bottom (the globe page's panel after a #c= or #for= link) holds the figures:
  // a crop from the top of the screen would leave it out, so crop from the bottom instead.
  const sheetTop = await evalJs(`Math.min(innerHeight, ...[...document.querySelectorAll('body *')].filter(e => {
    const c = getComputedStyle(e), b = e.getBoundingClientRect();
    return c.position === 'fixed' && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.5
      && Math.abs(b.bottom - innerHeight) < 2 && b.width > innerWidth * 0.9 && b.height > innerHeight * 0.25; })
    .map(e => e.getBoundingClientRect().top))`);
  if (sheetTop < clip.height) clip.y = H - clip.height;
}
if (selector) {
  const r = await evalJs(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null;
    // Scroll any panel it sits in (the globe page's sheet scrolls, not the window), then the window
    el.scrollIntoView({ block: 'start', inline: 'nearest' });
    // Sit the element just below any sticky or fixed header, so the crop doesn't catch half of one.
    const head = Math.max(0, ...[...document.querySelectorAll('body *')].filter(e => { const c = getComputedStyle(e);
      return (c.position === 'sticky' || c.position === 'fixed') && e.getBoundingClientRect().top <= 0 && e.offsetHeight < innerHeight / 3; })
      .map(e => e.getBoundingClientRect().bottom));
    scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - head - 16)); const b = el.getBoundingClientRect();
    // Keep to what is on screen: inside a scrolling panel the rest of the element is hidden anyway
    const top = Math.max(0, b.top), bottom = Math.min(innerHeight, b.bottom);
    return { x: b.left + scrollX, y: top + scrollY, w: b.width, h: bottom - top, vy: scrollY }; })()`);
  if (!r) { ws.close(); chrome.kill(); console.error(`selector not found: ${selector}`); process.exit(3); }
  const width = Math.min(W, Math.ceil(r.w) + 32), x = Math.max(0, Math.floor(r.x) - 16);
  const y = Math.max(r.vy, Math.floor(r.y) - 16);
  clip = { x, y, width, height: Math.min(Math.ceil(r.h) + 32, Math.round(width * ratio), r.vy + H - y), scale: 1 };
}
// captureBeyondViewport stays off: with it on, Chrome resizes the page for the capture, the globe page
// replays its panel's slide-in, and the picture catches that first faded frame (W-017, 2026-12-13).
const { data } = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: false });
writeFileSync(out, Buffer.from(data, 'base64'));
ws.close(); chrome.kill();
console.log(`${out}  viewport ${W}px, page width ${docWidth}px${docWidth > W + 1 ? '  <-- SPILLS SIDEWAYS: site bug' : ''}`);
