import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createCollectorApp, createCollectorStore } from '../dist/collector/server.js';
import {
  expandHomePath,
  getDefaultWatcherSettings,
  loadWatcherSettings,
} from '../dist/collector/watcherSettings.js';

test('expandHomePath expands ~ prefix', () => {
  assert.equal(expandHomePath('~'), os.homedir());
  assert.equal(expandHomePath('~/logs'), path.join(os.homedir(), 'logs'));
  assert.equal(expandHomePath('/tmp/logs'), '/tmp/logs');
});

test('GET and PUT /settings/watcher persist settings and trigger callback', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'monitor-settings-'));
  const settingsFilePath = path.join(tmpDir, 'watcher-settings.json');
  let callbackCalled = false;

  try {
    const store = createCollectorStore(tmpDir);
    const app = createCollectorApp(store, {
      settingsFilePath,
      onWatcherSettingsChange: () => {
        callbackCalled = true;
      },
    });

    const getRes = await app.request('/settings/watcher');
    assert.equal(getRes.status, 200);
    const getBody = (await getRes.json()) as {
      settings: { watchTargets: string[]; ignorePatterns: string[] };
      defaults: { watchTargets: string[]; ignorePatterns: string[] };
    };
    assert.deepEqual(getBody.settings, getDefaultWatcherSettings());

    const nextSettings = {
      watchTargets: ['/tmp/custom-logs', '~/Projects/**/logs'],
      ignorePatterns: ['/tasks/', 'node_modules'],
    };

    const putRes = await app.request('/settings/watcher', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextSettings),
    });
    assert.equal(putRes.status, 200);
    assert.equal(callbackCalled, true);
    assert.deepEqual(loadWatcherSettings(settingsFilePath), nextSettings);

    const invalidRes = await app.request('/settings/watcher', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ watchTargets: [''] }),
    });
    assert.equal(invalidRes.status, 400);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
