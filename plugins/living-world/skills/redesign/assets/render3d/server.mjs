// A private server for one render: serves the page and shaders, accepts one file into the out folder.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY = 64 * 1024 * 1024;

/** The path of `relative` inside `dir`, or null when it points outside. */
export const inside = (dir, relative) => {
  const full = path.resolve(dir, relative);
  const back = path.relative(dir, full);
  return back && !back.startsWith('..') && !path.isAbsolute(back) ? full : null;
};

const readBody = async (request) => {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY) throw new Error('upload too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

const send = (response, status, body = '', type = 'text/plain') =>
  response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body);

const fileFor = (url) => {
  if (url === '/') return [path.join(ROOT, 'page', 'index.html'), 'text/html; charset=utf-8'];
  if (url === '/renderer.js' || url === '/compose.js') {
    return [path.join(ROOT, 'page', url.slice(1)), 'text/javascript'];
  }
  if (url.startsWith('/shaders/') && url.endsWith('.glsl')) {
    return [inside(ROOT, url.slice('/shaders/'.length)), 'text/plain'];
  }
  return [null];
};

export const startServer = async ({ job, outDir }) => {
  const target = inside(outDir, job.fileName);
  if (!target) throw new Error(`Output path leaves the out folder: ${job.fileName}`);
  const result = Promise.withResolvers();
  result.promise.catch(() => {}); // the caller may stop before it starts waiting

  const handle = async (request, response) => {
    const url = decodeURIComponent(request.url.split('?')[0]);
    if (request.method === 'PUT') {
      if (url !== `/out/${job.fileName}`) return send(response, 403);
      const body = await readBody(request);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(`${target}.part`, body);
      await rename(`${target}.part`, target);
      return send(response, 200);
    }
    if (request.method === 'POST' && (url === '/done' || url === '/error')) {
      const text = (await readBody(request)).toString();
      send(response, 200);
      if (url === '/done') return result.resolve({ ...JSON.parse(text), file: target });
      return result.reject(new Error(`The page failed: ${text}`));
    }
    if (url === '/job.json') return send(response, 200, JSON.stringify(job), 'application/json');
    const [file, type] = fileFor(url);
    if (!file) return send(response, 404);
    return send(response, 200, await readFile(file), type);
  };

  const server = http.createServer((request, response) => {
    // Only this origin: a web page that resolves its own name to 127.0.0.1 is turned away.
    if (request.headers.host !== `127.0.0.1:${server.address().port}`) return send(response, 403);
    handle(request, response).catch((error) => {
      if (!response.headersSent) send(response, error.code === 'ENOENT' ? 404 : 500);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    result: result.promise,
    close: () => {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
};
