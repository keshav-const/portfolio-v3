// node render.mjs <outDir> <W> <H> <mode> <portrait 0|1> [prefix]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
const [out, W, H, mode, portrait, prefix = 'm'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const dir = mkdtempSync('/tmp/paint-'); const port = 9800 + Math.floor(Math.random() * 150);
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', `--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; for (let i = 0; i < 60; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find((t) => t.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch {} await sleep(200); }
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result || d.error); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') console.log('EXC', JSON.stringify(d.params.exceptionDetails).slice(0, 600)); };
await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate', { url: 'file://' + new URL('./paint.html', import.meta.url).pathname });
await sleep(1500);
const t0 = Date.now();
const r = await send('Runtime.evaluate', { expression: `(() => { window.__L = paint({W:${W},H:${H},mode:'${mode}',portrait:${portrait === '1'}}); return Object.keys(window.__L).join(','); })()`, returnByValue: true, awaitPromise: true, timeout: 900000 });
console.log('painted', r.result?.value ?? JSON.stringify(r).slice(0, 500), (Date.now() - t0) / 1000 + 's');
for (const k of ['sky', 'far', 'mid', 'fore']) {
  const v = await send('Runtime.evaluate', { expression: `window.__L.${k}.toDataURL('image/png')`, returnByValue: true });
  writeFileSync(`${out}/${prefix}-${k}.png`, Buffer.from(v.result.value.split(',')[1], 'base64'));
}
ws.close(); ch.kill();
