// Screenshot a live site page exactly as a visitor sees it, for an X post's picture.
// No page editing: what is in the picture is what the page shows.
//
//   node shot.mjs <url> <out.png> [phone|desktop] [css-selector] [wait-ms]
//
//   phone   (default) 430x932 CSS px at 3x, like a recent iPhone; the picture is cropped to 4:5 (1290x1612)
//   desktop 1200x675 CSS px at 2x (2400x1350), X's 16:9
//   css-selector: crop to that element (the part the post is about), scrolled into view, kept inside 4:5 / 16:9 limits
//   wait-ms: extra wait after load for the page's scripts and data (default 4000)
//
// Chrome: $CHROME, else the Mac app, else google-chrome / chromium on the PATH (cloud).
// Prints the PNG path and the page's document width; a width wider than the viewport means
// the page spills sideways on that device: that is a site bug, not something to crop away.
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, mode = 'phone', selector = '', waitArg = '4000'] = process.argv.slice(2);
if (!url || !out) { console.error('usage: node shot.mjs <url> <out.png> [phone|desktop] [selector] [wait-ms]'); process.exit(2); }
const phone = mode !== 'desktop';
const W = phone ? 430 : 1200, H = phone ? 932 : 675, S = phone ? 3 : 2;
const ratio = phone ? 5 / 4 : 675 / 1200;          // height / width of the picture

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
await send('Page.navigate', { url });
for (let i = 0; i < 150 && !events.some(e => e.method === 'Page.loadEventFired'); i++) await sleep(100);
await sleep(Number(waitArg));
await evalJs('document.fonts ? document.fonts.ready.then(() => true) : true');
// Wait until the page is still: no one-off animation running (looping ones are left) for 1 s in a row,
// up to 20 s. A country link flies the globe, then the panel animates in: one check is not enough.
await evalJs(`new Promise(done => {
  const start = Date.now(); let quietSince = Date.now();
  const busy = () => document.getAnimations().some(a => { const t = a.effect && a.effect.getComputedTiming();
    return a.playState === 'running' && t && t.iterations !== Infinity; });
  (function tick() { if (busy()) quietSince = Date.now();
    if (Date.now() - quietSince > 1000 || Date.now() - start > 20000) return done(true); setTimeout(tick, 100); })();
})`);

const docWidth = await evalJs('Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0)');
let clip = { x: 0, y: 0, width: W, height: Math.min(H, Math.round(W * ratio)), scale: 1 };
if (selector) {
  const r = await evalJs(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null;
    // Sit the element just below any sticky or fixed header, so the crop doesn't catch half of one.
    const head = Math.max(0, ...[...document.querySelectorAll('body *')].filter(e => { const c = getComputedStyle(e);
      return (c.position === 'sticky' || c.position === 'fixed') && e.getBoundingClientRect().top <= 0 && e.offsetHeight < innerHeight / 3; })
      .map(e => e.getBoundingClientRect().bottom));
    scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - head - 16)); const b = el.getBoundingClientRect();
    return { x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height }; })()`);
  if (!r) { ws.close(); chrome.kill(); console.error(`selector not found: ${selector}`); process.exit(3); }
  const width = Math.min(W, Math.ceil(r.w) + 32), x = Math.max(0, Math.floor(r.x) - 16);
  clip = { x, y: Math.max(0, Math.floor(r.y) - 16), width, height: Math.min(Math.ceil(r.h) + 32, Math.round(width * ratio)), scale: 1 };
}
const { data } = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
writeFileSync(out, Buffer.from(data, 'base64'));
ws.close(); chrome.kill();
console.log(`${out}  viewport ${W}px, page width ${docWidth}px${docWidth > W + 1 ? '  <-- SPILLS SIDEWAYS: site bug' : ''}`);
