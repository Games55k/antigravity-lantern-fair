// Exercise the installed entry points as independent processes with a private
// home and no connection to the developer's Antigravity or conversation data.
import assert from 'node:assert/strict';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { isPidAlive, PLUGIN_NAME, readLockInfo } from '../src/cdp/port.ts';
import type { getStatus } from '../src/inject.ts';
import { syncPluginFiles } from '../src/install-plugin.ts';
import type { PanelState } from '../src/shared/types.ts';
import { pluginFixture } from './plugin-fixture.ts';

async function fixture(t: TestContext) {
  const { root, target: source, env: isolated } = pluginFixture(t);
  const plugin = path.join(root, '.gemini', 'config', 'plugins', PLUGIN_NAME);
  const daemon = path.join(plugin, 'sidecars', 'daemon');
  const data = path.join(root, '.gemini', 'antigravity', 'plugin_data', PLUGIN_NAME);
  const old = path.join(root, '.gemini', 'antigravity', 'sidecar_data', PLUGIN_NAME);
  const env = {
    ...isolated, AG_LANTERN_DATA_DIR: '', PLUGIN_ROOT: '', PLUGIN_DATA: '', ANTIGRAVITY_LS_ADDRESS: '',
  };
  syncPluginFiles(undefined, source);
  syncPluginFiles(source, plugin);
  for (const dir of [data, old]) fs.mkdirSync(dir, { recursive: true });

  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;
  await new Promise<void>(resolve => server.close(() => resolve()));

  const commands: ChildProcess[] = [];
  let output = '';
  const launch = (host: boolean, directory = '') => {
    const child = spawn(process.execPath, host ? ['main.ts'] : [path.join(daemon, 'main.ts')], {
      cwd: daemon,
      env: {
        ...env, PLUGIN_ROOT: plugin, PLUGIN_DATA: data, AG_LANTERN_DATA_DIR: directory,
        ANTIGRAVITY_SIDECAR_WEB_PORT: host ? String(port) : '',
      },
    });
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    commands.push(child);
    return child;
  };
  const waitUntil = async (ready: () => boolean) => {
    for (let i = 0; i < 160 && !ready(); i++) await delay(50);
    assert.ok(ready(), output);
  };
  const run = async (...args: string[]) =>
    (await promisify(execFile)(process.execPath, args, { cwd: source, env, timeout: 12000 })).stdout;
  const status = async (): Promise<Awaited<ReturnType<typeof getStatus>>> =>
    JSON.parse(await run('src/install-plugin.ts', '--status'));
  const lock = (dir: string) => readLockInfo(path.join(dir, 'daemon.lock.json'));
  const panel = async (): Promise<PanelState> => {
    await waitUntil(() => output.includes('Settings panel listening'));
    const result = await fetch('http://127.0.0.1:' + port + '/api/state', { signal: AbortSignal.timeout(2000) });
    assert.ok(result.ok);
    return result.json();
  };
  const close = async () => {
    for (const child of commands) {
      if (child.exitCode !== null || child.signalCode !== null) continue;
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    // A failing install assertion must not leave a detached test daemon behind.
    if (lock(data) || lock(old)) await run('src/remove.ts');
  };
  return { run, status, launch, lock, waitUntil, panel, close, data, old, port };
}

test('Reinstall prefers the hosted sidecar and retires only the old standalone daemon', async t => {
  const f = await fixture(t);
  try {
    const saved = '{"marketScene":"autumn","marketWeather":"mist"}\n';
    const older = '{"marketScene":"spring","targetFps":45}\n';
    fs.writeFileSync(path.join(f.data, 'config.json'), saved);
    fs.writeFileSync(path.join(f.old, 'config.json'), older);
    const host = f.launch(true);
    const state = await f.panel();
    assert.equal(state.status.pid, host.pid);
    assert.equal(state.config.marketScene, 'autumn');
    assert.equal(state.config.targetFps, 30, 'no stale standalone overrides');
    // Existing 0.2.0 locks predate the managedByHost flag.
    const hostLock = path.join(f.data, 'daemon.lock.json');
    const original = JSON.parse(fs.readFileSync(hostLock, 'utf8'));
    delete original.managedByHost;
    fs.writeFileSync(hostLock, JSON.stringify(original));
    const legacy = f.launch(false, f.old);
    await f.waitUntil(() => f.lock(f.old)?.pid === legacy.pid);
    assert.equal((await f.status()).daemonPid, host.pid);
    await f.run('src/install-plugin.ts', '--install');
    await f.waitUntil(() => legacy.exitCode !== null || legacy.signalCode !== null);
    assert.equal(f.lock(f.old), null);
    const status = await f.status();
    assert.equal(status.daemonRunning, true);
    assert.equal(status.managedByHost, true);
    assert.equal(status.dataDir, f.data);
    assert.equal(status.daemonPid, host.pid);
    assert.equal(status.webUiPort, f.port);
    assert.match(await f.run('src/inject.ts', '--watch'), /already running/);
    assert.equal((await f.panel()).status.pid, host.pid);
    assert.equal(fs.readFileSync(path.join(f.data, 'config.json'), 'utf8'), saved);
    assert.equal(fs.readFileSync(path.join(f.old, 'config.json'), 'utf8'), older);
  } finally {
    await f.close();
  }
});

test('Antigravity takes over a detached installer daemon and reads a legacy-only config', async t => {
  const f = await fixture(t);
  try {
    const oldFile = path.join(f.old, 'config.json');
    const saved = '{"marketHour":"mao","targetFps":45}\n';
    fs.writeFileSync(oldFile, saved);
    await f.run('src/install-plugin.ts', '--install');
    const previous = await f.status();
    assert.ok(previous.daemonRunning && previous.daemonPid);
    assert.equal(previous.managedByHost, false);
    assert.equal(previous.webUiPort, null);
    const host = f.launch(true);
    const state = await f.panel();
    assert.equal(state.status.pid, host.pid);
    assert.equal(state.config.marketHour, 'mao');
    assert.equal(state.config.targetFps, 45);
    assert.equal(isPidAlive(previous.daemonPid), false);
    assert.equal((await f.status()).daemonPid, host.pid);
    assert.equal(f.lock(f.old), null);
    assert.equal(fs.readFileSync(oldFile, 'utf8'), saved);
    const newFile = path.join(f.data, 'config.json');
    assert.ok(!fs.existsSync(newFile));
    const savedPanel = await fetch('http://127.0.0.1:' + f.port + '/api/config', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"marketWeather":"mist"}',
    });
    assert.ok(savedPanel.ok);
    await savedPanel.json();
    assert.deepEqual(JSON.parse(fs.readFileSync(newFile, 'utf8')), { ...state.config, marketWeather: 'mist' });
    assert.equal(fs.readFileSync(oldFile, 'utf8'), saved);
  } finally {
    await f.close();
  }
});

test('Simultaneous starts converge on the host, with just one live owner and panel', async t => {
  const f = await fixture(t);
  try {
    const fallbacks = Array.from({ length: 3 }, () => f.launch(false));
    const host = f.launch(true);
    assert.equal((await f.panel()).status.pid, host.pid);
    await f.waitUntil(() => fallbacks.every(c => c.exitCode !== null || c.signalCode !== null));
    const duplicate = f.launch(true);
    await f.waitUntil(() => duplicate.exitCode !== null);
    assert.equal(duplicate.exitCode, 0);
    assert.equal((await f.status()).daemonPid, host.pid);
    assert.equal(f.lock(f.data)?.pid, host.pid);
    assert.equal(f.lock(f.old), null);
  } finally {
    await f.close();
  }
});

test('A stale host lock cannot mask a live legacy daemon or signal an unrelated process', async t => {
  const f = await fixture(t);
  try {
    const stale = path.join(f.data, 'daemon.lock.json');
    const legacy = f.launch(false, f.old);
    await f.waitUntil(() => f.lock(f.old)?.pid === legacy.pid);
    const lock = f.lock(f.old);
    assert.ok(lock);
    const foreign = {
      ...lock, pid: process.pid, token: 'old', managedByHost: true, rootDir: path.join(f.data, 'other-plugin'),
    };
    fs.writeFileSync(stale, JSON.stringify(foreign));
    const status = await f.status();
    assert.equal(status.daemonPid, legacy.pid);
    assert.equal(status.dataDir, f.old);
    assert.equal(status.managedByHost, false);
    assert.equal(f.lock(f.data)?.pid, process.pid, 'querying status is read-only');
    await f.run('src/remove.ts');
    assert.equal(isPidAlive(process.pid), true);
    assert.equal((await f.status()).daemonRunning, false);
  } finally {
    await f.close();
  }
});
