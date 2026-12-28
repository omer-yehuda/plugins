// Starts the installed Chrome or Edge headless with a throwaway profile, and stops only that one.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { killTree, PROFILE, removeProfile, sweep, writeMarker } from './sweep.mjs';

const WATCHDOG = path.join(path.dirname(fileURLToPath(import.meta.url)), 'watchdog.mjs');

const candidates = (env, platform) => {
  if (platform === 'darwin') {
    const apps = ['/Applications', ...(env.HOME ? [path.posix.join(env.HOME, 'Applications')] : [])];
    return ['Google Chrome', 'Microsoft Edge', 'Chromium'].flatMap((name) =>
      apps.map((folder) => `${folder}/${name}.app/Contents/MacOS/${name}`),
    );
  }
  if (platform !== 'win32') {
    const folders = [...(env.PATH ?? '').split(':').filter((f) => f.startsWith('/')), '/usr/bin', '/snap/bin'];
    return ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap(
      (name) => folders.map((folder) => `${folder}/${name}`),
    );
  }
  const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean);
  return ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe']
    .map((tail) => roots.map((root) => path.win32.join(root, tail)))
    .flat();
};

export const findBrowser = (env = process.env, platform = process.platform, has = existsSync) => {
  const found = [env.RENDER3D_BROWSER, ...candidates(env, platform)].find((p) => p && has(p));
  if (!found) throw new Error('No Chrome or Edge found. Set RENDER3D_BROWSER to its path.');
  return found;
};

export const browserArgs = (profile, url, { platform = process.platform, uid = process.getuid?.(), software = false } = {}) => [
  '--headless=new',
  `--user-data-dir=${profile}`,
  ...(software ? ['--use-angle=swiftshader'] : platform === 'win32' ? ['--use-angle=d3d11'] : []),
  ...(software ? [] : ['--enable-gpu']), // some builds draw in software only when the card is not asked for
  '--ignore-gpu-blocklist',
  '--enable-unsafe-swiftshader', // draws without a graphics card, only slower
  // In a container the only user is often root, and there the browser starts only like this.
  ...(platform === 'linux' && uid === 0 ? ['--no-sandbox'] : []),
  '--disable-gpu-watchdog',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--disable-sync',
  '--disable-background-networking',
  '--disable-component-update',
  url,
];

/** Waits for `promise`, but never longer than `ms`. */
export const within = async (promise, ms) => {
  let timer;
  const limit = new Promise((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  await Promise.race([promise, limit]);
  clearTimeout(timer);
};

const stop = (child) => {
  if (child.exitCode !== null || child.pid === undefined) return;
  // The whole tree of the process we started: the GPU and renderer children go with it.
  killTree(child.pid);
};

export const launchBrowser = async (url, more = [], software = false) => {
  const executable = findBrowser();
  await sweep().catch(() => {});
  const profile = await mkdtemp(path.join(tmpdir(), PROFILE));
  await writeMarker(profile);
  const child = spawn(executable, [...more, ...browserArgs(profile, url, { software })], {
    stdio: 'ignore',
    detached: process.platform !== 'win32',
  });
  const exited = new Promise((resolve) => {
    child.once('exit', resolve);
    child.once('error', resolve);
  });
  // A killed run cannot clean up after itself, so a second small process waits for that.
  const watchdog = spawn(process.execPath, [WATCHDOG, `${process.pid}`], {
    stdio: 'ignore',
    detached: true,
    windowsHide: true,
  });
  watchdog.unref();
  const onInterrupt = () => {
    stop(child);
    process.exit(130);
  };
  process.once('SIGINT', onInterrupt);
  return {
    exited,
    close: async () => {
      process.removeListener('SIGINT', onInterrupt);
      stop(child);
      // On a busy machine Windows is slow to report a killed browser, so the wait is bounded.
      // The picture is already saved by now.
      await within(exited, 3000);
      child.unref();
      await removeProfile(profile);
      watchdog.kill();
    },
  };
};
