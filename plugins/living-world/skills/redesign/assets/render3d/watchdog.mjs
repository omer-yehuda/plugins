// Waits for the run that started a browser. If that run dies without closing it (killed or timed
// out), closes it. `sweep` holds the rules about what may be touched.
import { isAlive, sweep } from './sweep.mjs';

const run = Number(process.argv[2]);
const timer = setInterval(async () => {
  if (isAlive(run)) return;
  clearInterval(timer);
  await sweep().catch(() => {});
}, 1000);
