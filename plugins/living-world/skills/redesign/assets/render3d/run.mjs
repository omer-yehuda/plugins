import { launchBrowser } from './browser.mjs';
import { startServer } from './server.mjs';

const once = async (job, { outDir, timeoutMs, launch }, software) => {
  const started = Date.now();
  const server = await startServer({ job, outDir });
  let browser;
  let timer;
  try {
    browser = await launch(server.url, [], software);
    const { file, gpu } = await Promise.race([
      server.result,
      browser.exited.then(() => {
        throw new Error('The browser closed before the render finished.');
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out: ${job.name}`)), timeoutMs);
      }),
    ]);
    return { file, gpu, ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
    await browser?.close();
    await server.close();
  }
};

// What the page reports when the computer has no usable graphics card. A mistake in a picture names itself instead.
const NO_GPU = /failed: null$|WebGL2 float textures|GPU context was lost/;

/** Renders one job, without the graphics card if there is none. `launch` is replaceable so tests need no browser. */
export const renderJob = async (job, { launch = launchBrowser, ...options }) => {
  try {
    return await once(job, { ...options, launch }, false);
  } catch (error) {
    if (!NO_GPU.test(error.message)) throw error;
    return once(job, { ...options, launch }, true);
  }
};
