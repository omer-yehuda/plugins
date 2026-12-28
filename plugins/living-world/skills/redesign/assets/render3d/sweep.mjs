// Backstop for runs that were cut off: closes this tool's own orphaned browsers and removes their
// profiles. A profile is ours only if it holds our marker; anything else is never touched.
import { spawnSync } from 'node:child_process';
import { lstat, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const PROFILE = 'render3d-profile-';
const MARKER = 'render3d-owner.json';
const TOOL = 'living-world/render3d';

// The temp folder can be shared with other users, so links are never followed: 'wx' fails on
// anything that is already there.
export const writeMarker = (dir, pid = process.pid) =>
  writeFile(path.join(dir, MARKER), JSON.stringify({ tool: TOOL, pid }), { flag: 'wx' });

const rewriteMarker = async (dir, pid) => {
  const file = path.join(dir, MARKER);
  const found = await lstat(file).catch(() => null);
  if (found?.isSymbolicLink()) return;
  await rm(file, { force: true });
  await writeMarker(dir, pid);
};

/** A real folder, not a link, and on POSIX one that only its owner, this user, can change. */
export const isOwnFolder = (stats, uid = process.getuid?.()) =>
  stats.isDirectory() &&
  !stats.isSymbolicLink() &&
  (uid === undefined || (stats.uid === uid && (stats.mode & 0o022) === 0));

// No retries: one locked file would otherwise stall a run for tens of seconds. Windows can keep
// files locked for a while, so the marker is put back and a later run tries again.
export const removeProfile = (dir, owner = process.pid) =>
  rm(dir, { recursive: true, force: true }).catch(() => rewriteMarker(dir, owner).catch(() => {}));

const readMarker = async (dir) => {
  try {
    const file = path.join(dir, MARKER);
    if (!(await lstat(file)).isFile()) return null;
    const marker = JSON.parse(await readFile(file, 'utf8'));
    return marker.tool === TOOL && Number.isInteger(marker.pid) ? marker : null;
  } catch {
    return null;
  }
};

const usesProfile = (command, dir, platform) => {
  const fold = (text) => (platform === 'win32' ? text.toLowerCase() : text);
  const text = fold(command);
  const flag = fold(`--user-data-dir=${dir}`);
  const at = text.indexOf(flag);
  return at >= 0 && ['', ' ', '"'].includes(text.charAt(at + flag.length));
};

/**
 * Decides what to close and remove. A profile is stale when the process that made it is gone, and no
 * browser on it still has a living parent. A reused process id only makes this keep more.
 */
export const planSweep = (profiles, processes, platform = process.platform) => {
  const alive = new Set(processes.map((p) => p.pid));
  const plan = { kill: [], remove: [] };
  for (const { dir, owner } of profiles) {
    if (owner === null || alive.has(owner)) continue;
    const users = processes.filter((p) => usesProfile(p.command, dir, platform));
    const browsers = users.filter((p) => !p.command.includes('--type='));
    if (browsers.some((p) => p.ppid > 1 && alive.has(p.ppid))) continue;
    // Every process on our own profile, so a helper that outlived its browser goes too.
    plan.kill.push(...users.map((p) => p.pid));
    plan.remove.push(dir);
  }
  return plan;
};

/** Every process as { pid, ppid, command }, or an empty list when it cannot be read. */
export const listProcesses = () => {
  const windows = process.platform === 'win32';
  const script =
    'Get-CimInstance Win32_Process | ForEach-Object { "{0} {1} {2}" -f $_.ProcessId, $_.ParentProcessId, $_.CommandLine }';
  const found = windows
    ? spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        timeout: 20000,
      })
    : spawnSync('ps', ['-eo', 'pid=,ppid=,args='], { encoding: 'utf8' });
  return (found.stdout ?? '').split('\n').flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s?(.*)/.exec(line);
    return match ? [{ pid: +match[1], ppid: +match[2], command: match[3].trim() }] : [];
  });
};

export const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

export const killTree = (pid) => {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', `${pid}`, '/T', '/F']);
  else process.kill(-pid, 'SIGKILL');
};

export const sweep = async ({ dir = tmpdir(), list = listProcesses, kill = killTree } = {}) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const profiles = [];
  for (const entry of entries) {
    if (!entry.name.startsWith(PROFILE) || !entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    const stats = await lstat(full).catch(() => null);
    if (!stats || !isOwnFolder(stats)) continue;
    const marker = await readMarker(full);
    if (marker && !isAlive(marker.pid)) profiles.push({ dir: full, owner: marker.pid });
  }
  // Listing processes takes about a second, so it happens only when a run was really cut off.
  if (profiles.length === 0) return;
  const processes = list();
  if (processes.length === 0) return;
  const plan = planSweep(profiles, processes);
  for (const pid of plan.kill) {
    try {
      kill(pid);
    } catch {
      // It ended on its own in the meantime.
    }
  }
  for (const stale of plan.remove) {
    await removeProfile(stale, profiles.find((profile) => profile.dir === stale).owner);
  }
};
