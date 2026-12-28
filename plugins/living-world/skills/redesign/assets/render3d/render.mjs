#!/usr/bin/env node
// node render.mjs <picture>: draws it with the installed Chrome or Edge and writes a WebP. Needs Node 22 or newer.
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCli, USAGE } from './cli.mjs';
import { loadCatalog, select } from './catalog.mjs';
import { jobsFor } from './job.mjs';
import { renderJob } from './run.mjs';

const main = async () => {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error(`Node 22 or newer is needed; this is ${process.version}.`);
  const options = parseCli(process.argv.slice(2));
  const assets = await loadCatalog();
  if (options.list) return console.log(assets.map((a) => a.id).join('\n'));
  if (options.help || options.names.length === 0) return console.log(USAGE);
  // Every name is checked before the first render starts.
  const chosen = new Set(options.names.flatMap((query) => select(assets, query)));
  const jobs = [...chosen].flatMap((asset) => jobsFor(asset, options.scale));
  const here = path.dirname(fileURLToPath(import.meta.url));
  const outDir = path.resolve(options.out ?? path.join(here, 'out'));
  for (const job of jobs) {
    const { file, gpu, ms } = await renderJob(job, { outDir, timeoutMs: options.timeoutMs });
    const { size } = await stat(file);
    console.log(`${job.name}: ${(ms / 1000).toFixed(1)} s, ${size} bytes, ${file}`);
    if (/swiftshader|basic render/i.test(gpu)) console.warn(`Drawn without a GPU (${gpu}).`);
  }
};

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
