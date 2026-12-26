// One owner for the CLI, installer fallback and Antigravity sidecar.
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import {
  DATA_DIR, LOCK_PATHS, PID_FILE,
  isExpectedDaemonProcess, isPidAlive, readLockInfo, waitForProcessExit,
  type LockInfo, type LockRecord,
} from './cdp/port.ts';

type Daemon = { lock: LockInfo; lockPath: string };

export function runningDaemons(): Daemon[] {
  const found: Daemon[] = [];
  for (const lockPath of LOCK_PATHS) {
    const lock = readLockInfo(lockPath);
    if (!lock || !isExpectedDaemonProcess(lock.pid, lockPath)) continue;
    found.push({ lock, lockPath });
  }
  // A pre-upgrade installation may have both locks. Report the owner of the
  // settings panel first, and never target the same PID twice.
  found.sort((a, b) => Number(b.lock.managedByHost) - Number(a.lock.managedByHost));
  return found.filter(({ lock }, i) => found.findIndex(d => d.lock.pid === lock.pid) === i);
}

function stillOwns({ lock, lockPath }: Daemon) {
  const current = readLockInfo(lockPath);
  return current?.pid === lock.pid && current.token === lock.token;
}

export function discardLock(daemon: Daemon) {
  if (stillOwns(daemon)) fs.rmSync(daemon.lockPath, { force: true });
}

export async function stopDaemon(daemon: Daemon) {
  const { lock, lockPath } = daemon;
  if (!stillOwns(daemon)) return;
  if (!isExpectedDaemonProcess(lock.pid, lockPath)) {
    if (isPidAlive(lock.pid)) throw new Error('Cannot verify daemon PID ' + lock.pid);
  } else {
    try {
      process.kill(lock.pid, 'SIGTERM');
    } catch (err) {
      if (isPidAlive(lock.pid)) throw err;
    }
    if (!await waitForProcessExit(lock.pid)) throw new Error('Daemon did not exit: ' + lock.pid);
  }
  discardLock(daemon);
}

export async function claimDaemonLock(owner: LockRecord): Promise<boolean> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (let attempt = 0; attempt < 20; attempt++) {
    const previous = readLockInfo(PID_FILE);
    const active = runningDaemons();
    if (active.length) {
      // Only Antigravity can take over a fallback. Other launchers yield
      // without opening a second panel or touching the current owner.
      if (!owner.managedByHost || active.some(d => d.lock.managedByHost)) return false;
      for (const daemon of active) await stopDaemon(daemon);
      continue;
    }
    if (previous) discardLock({ lock: previous, lockPath: PID_FILE });
    try {
      // Exclusive create closes the gap between discovery and registration.
      fs.writeFileSync(PID_FILE, JSON.stringify(owner), { flag: 'wx', mode: 0o600 });
      return true;
    } catch (err) {
      if (!(err instanceof Error && 'code' in err && err.code === 'EEXIST')) throw err;
      // Another process might still be writing its record. Only retire an
      // abandoned malformed regular file, never follow a symlink.
      const st = fs.lstatSync(PID_FILE, { throwIfNoEntry: false });
      if (st?.isFile() && Date.now() - st.mtimeMs > 1000 && !readLockInfo(PID_FILE)) {
        fs.rmSync(PID_FILE, { force: true });
      }
      await delay(75);
    }
  }
  throw new Error('Could not acquire the Lantern Fair daemon lock');
}
