#!/usr/bin/env node
// Screenshots at exact sizes with the installed Chrome or Edge, no packages (Node 22 or newer).
//   node shots.mjs --url http://127.0.0.1:5173/#menu [--url ...] --out before [--sizes 390x844,1280x760] [--full] [--wait 1500]
//   node shots.mjs --sheet public/art --out sheet.png [--back "#9fc9dd"]
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { launchBrowser } from '../assets/render3d/browser.mjs';

const { values: o } = parseArgs({ options: {
  url: { type: 'string', multiple: true }, sheet: { type: 'string' }, out: { type: 'string' }, full: { type: 'boolean' },
  sizes: { type: 'string', default: '390x844,1280x760' }, wait: { type: 'string', default: '1500' }, back: { type: 'string', default: '#9fc9dd' } } });

const connect = async (port) => {
  for (let i = 0; i < 60; i++) {
    const tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => []);
    const page = tabs.find((t) => t.type === 'page');
    if (page) return new WebSocket(page.webSocketDebuggerUrl);
    await sleep(150);
  }
  throw new Error('The browser did not answer.');
};

const main = async () => {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error(`Node 22 or newer is needed; this is ${process.version}.`);
  if (!o.out || !(o.url || o.sheet)) throw new Error('Use: --url <address> --out <folder>, or --sheet <folder> --out <file.png>');
  const port = 20000 + Math.floor(Math.random() * 20000);
  const browser = await launchBrowser('about:blank', [`--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1']);
  try {
    const socket = await connect(port);
    await new Promise((done) => socket.addEventListener('open', done, { once: true }));
    const waiting = new Map();
    const problems = [];
    socket.addEventListener('message', ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) return waiting.get(m.id)?.(m);
      if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? 'page error');
    });
    let id = 0;
    const send = (method, params = {}) => new Promise((done, fail) => {
      waiting.set(++id, (m) => (m.error ? fail(new Error(m.error.message)) : done(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
    await send('Page.enable');
    await send('Runtime.enable');
    const shoot = async (url, width, height, file, full) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
      await send('Page.navigate', { url: 'about:blank' }); // a new #part alone would not reload the page
      await send('Page.navigate', { url });
      await sleep(Number(o.wait));
      const { result } = await send('Runtime.evaluate', { returnByValue: true, expression: '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]' });
      if (result.value[0] > width) console.warn(`${file}: ${result.value[0] - width} px wider than the screen`);
      if (full) await send('Emulation.setDeviceMetricsOverride', { width, height: Math.min(result.value[1], 12000), deviceScaleFactor: 1, mobile: width < 600 });
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(file);
    };
    if (o.sheet) {
      const all = readdirSync(o.sheet, { recursive: true }).filter((f) => /\.(webp|png)$/.test(f)).sort();
      const cards = all.map((f) => `<figure><img src="${pathToFileURL(path.resolve(o.sheet, f)).href}"><figcaption>${f.replaceAll('<', '')}</figcaption></figure>`).join('');
      const page = path.resolve(`${o.out}.html`);
      writeFileSync(page, `<meta charset="utf-8"><style>body{margin:12px;background:${o.back};display:grid;grid-template-columns:repeat(5,1fr);gap:12px;font:13px sans-serif}figure{margin:0;text-align:center}img{width:100%;height:230px;object-fit:contain}</style>${cards}`);
      await shoot(pathToFileURL(page).href, 1300, 800, o.out, true);
      rmSync(page, { force: true });
    } else {
      mkdirSync(o.out, { recursive: true });
      for (const [i, url] of o.url.entries()) for (const size of o.sizes.split(',')) {
        const [w, h] = size.split('x').map(Number);
        const name = decodeURIComponent(url).replace(/^\w+:\/+[^/]*\/?/, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(-40) || 'home';
        await shoot(url, w, h, path.join(o.out, `${i + 1}-${name}-${w}.png`), o.full);
      }
    }
    if (problems.length) console.warn(`Page errors:\n${problems.join('\n')}`);
    socket.close();
  } finally {
    await browser.close();
  }
};
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
