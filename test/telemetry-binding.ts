// Isolated fixtures, never open the user's conversations directory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readActiveTelemetry } from '../src/telemetry/context-reader.ts';

function fixture(t: TestContext, ...rows: Buffer[]) {
  const conversationsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-test-'));
  t.after(() => fs.rmSync(conversationsDir, { recursive: true, force: true }));
  const db = new DatabaseSync(path.join(conversationsDir, 'active.db'));
  try {
    db.exec('CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB)');
    const insert = db.prepare('INSERT INTO gen_metadata (data) VALUES (?)');
    for (const row of rows) insert.run(row);
  } finally {
    db.close();
  }
  return (options: Parameters<typeof readActiveTelemetry>[0] = {}) => readActiveTelemetry({ conversationsDir, ...options });
}

// A minimal gen_metadata protobuf for 37/100 context, 80/100 cache tokens.
const complete = Buffer.from([10, 14, 74, 6, 82, 4, 8, 37, 32, 100, 34, 4, 16, 20, 40, 80]);

test('Only unbound status reads can use the latest conversation', (t) => {
  const read = fixture(t, complete);
  assert.equal(read().contextPct, 37);
  assert.equal(read({ conversationId: 'active', allowLatest: false }).cacheHitPct, 80);
  assert.equal(read({ allowLatest: false }).contextPct, 0);
  assert.equal(read({ conversationId: '../active' }).contextPct, 0);
  const fresh = read({ conversationId: 'new-chat' });
  assert.equal(fresh.conversationId, 'new-chat');
  assert.equal(fresh.contextPct, 0);
  assert.equal(fresh.cacheHitPct, null);
});

test('An in-progress request does not inherit the previous cache rate', (t) => {
  const entry = Buffer.from('\x0a\x0arequest_id\x12\x03new');
  const pending = Buffer.concat([Buffer.from([10, 3 + entry.length, 162, 1, entry.length]), entry]);
  const read = fixture(t, complete, pending);
  const snapshot = read({ conversationId: 'active' });
  assert.equal(snapshot.latestRequestId, 'new');
  assert.equal(snapshot.cacheHitPct, null);
  assert.equal(snapshot.contextPct, 37);
});
