import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createCollectorApp, createCollectorStore } from '../dist/collector/server.js';

test('CollectorStore: イベント追加・履歴保持・クリアが動作する', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'monitor-test-'));
  try {
    const store = createCollectorStore(tmpDir);
    const ev = store.addEvent({
      from: 'Orchestrator',
      to: 'Researcher',
      type: 'delegate',
      message: '調査をお願いします',
      artifacts: ['README.md'],
    });

    assert.ok(ev.id);
    assert.ok(ev.timestamp);
    assert.equal(store.getHistory().length, 1);

    const todayFile = path.join(tmpDir, `events-${ev.timestamp.slice(0, 10)}.jsonl`);
    assert.equal(fs.existsSync(todayFile), true);

    store.clearHistory();
    assert.equal(store.getHistory().length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CollectorApp: /health, POST /events, GET /history, DELETE /history が動作する', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'monitor-app-'));
  try {
    const store = createCollectorStore(tmpDir);
    const app = createCollectorApp(store);

    const healthRes = await app.request('/health');
    assert.equal(healthRes.status, 200);

    const badRes = await app.request('/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: '' }),
    });
    assert.equal(badRes.status, 400);

    const postRes = await app.request('/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Orchestrator',
        to: 'FrontendDev',
        type: 'delegate',
        message: 'UI実装',
      }),
    });
    assert.equal(postRes.status, 201);

    const historyRes = await app.request('/history');
    assert.equal(historyRes.status, 200);
    const historyJson = (await historyRes.json()) as { events: unknown[] };
    assert.equal(historyJson.events.length, 1);

    const delRes = await app.request('/history', { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    assert.equal(store.getHistory().length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
