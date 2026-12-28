import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { streamSSE } from 'hono/streaming';
import {
  AgentEventSchema,
  PostAgentMessageInputSchema,
  WatcherSettingsSchema,
  type AgentEvent,
  type WatcherSettings,
} from '../shared/types.js';
import { startLogWatcher } from './logWatcher.js';
import {
  getDefaultWatcherSettings,
  loadWatcherSettings,
  saveWatcherSettings,
} from './watcherSettings.js';

const MAX_HISTORY = 200;

export interface CollectorStore {
  addEvent: (
    input: Omit<AgentEvent, 'id' | 'timestamp' | 'session_id'> & { session_id?: string },
  ) => AgentEvent;
  getHistory: () => AgentEvent[];
  clearHistory: () => void;
  subscribe: (listener: (event: AgentEvent) => void) => () => void;
}

export function createCollectorStore(logsDir = path.join(process.cwd(), 'logs')): CollectorStore {
  const history: AgentEvent[] = [];
  const listeners = new Set<(event: AgentEvent) => void>();

  const loadRecentFromDisk = () => {
    try {
      if (!fs.existsSync(logsDir)) return;
      const todayFile = path.join(
        logsDir,
        `events-${new Date().toISOString().slice(0, 10)}.jsonl`,
      );
      if (!fs.existsSync(todayFile)) return;
      const lines = fs.readFileSync(todayFile, 'utf8').split('\n').filter(Boolean);
      const recent = lines.slice(-MAX_HISTORY);
      for (const line of recent) {
        try {
          const parsed = AgentEventSchema.parse(JSON.parse(line));
          history.push(parsed);
        } catch {
          // 壊れた行はスキップ
        }
      }
    } catch {
      // 読み込みエラーは無視
    }
  };

  loadRecentFromDisk();

  const appendToDisk = (event: AgentEvent) => {
    try {
      fs.mkdirSync(logsDir, { recursive: true });
      const dateStr = event.timestamp.slice(0, 10);
      const filePath = path.join(logsDir, `events-${dateStr}.jsonl`);
      fs.appendFileSync(filePath, `${JSON.stringify(event)}\n`, 'utf8');
    } catch {
      // ディスク書き込み失敗時もメモリ配信は継続
    }
  };

  return {
    addEvent(input) {
      const now = new Date().toISOString();
      const event: AgentEvent = {
        id: crypto.randomUUID(),
        timestamp: now,
        session_id: input.session_id?.trim() || now.slice(0, 10),
        from: input.from,
        to: input.to,
        type: input.type,
        message: input.message,
        artifacts: input.artifacts,
      };
      history.push(event);
      if (history.length > MAX_HISTORY) {
        history.shift();
      }
      appendToDisk(event);
      for (const listener of listeners) {
        listener(event);
      }
      return event;
    },
    getHistory() {
      return [...history];
    },
    clearHistory() {
      history.length = 0;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export interface CollectorAppOptions {
  settingsFilePath?: string;
  onWatcherSettingsChange?: (settings: WatcherSettings) => Promise<void> | void;
}

export function createCollectorApp(store: CollectorStore, options: CollectorAppOptions = {}) {
  const app = new Hono();
  const settingsFilePath =
    options.settingsFilePath ?? path.join(process.cwd(), 'logs', 'watcher-settings.json');

  app.use('*', cors());

  app.get('/health', (c) => {
    return c.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/settings/watcher', (c) => {
    return c.json({
      settings: loadWatcherSettings(settingsFilePath),
      defaults: getDefaultWatcherSettings(),
    });
  });

  app.put('/settings/watcher', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON payload' }, 400);
    }

    const parsed = WatcherSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    saveWatcherSettings(settingsFilePath, parsed.data);
    await options.onWatcherSettingsChange?.(parsed.data);
    return c.json({ ok: true, settings: parsed.data });
  });

  app.get('/history', (c) => {
    return c.json({ events: store.getHistory() });
  });

  app.delete('/history', (c) => {
    store.clearHistory();
    return c.json({ cleared: true });
  });

  app.post('/events', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON' }, 400);
    }

    const parsed = PostAgentMessageInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const event = store.addEvent(parsed.data);
    return c.json({ event }, 201);
  });

  app.get('/events', (c) => {
    return streamSSE(c, async (stream) => {
      let closed = false;
      const unsubscribe = store.subscribe((event) => {
        if (closed) return;
        void stream.writeSSE({
          event: 'agent_event',
          data: JSON.stringify(event),
          id: event.id,
        });
      });

      const keepAlive = setInterval(() => {
        if (closed) return;
        void stream.writeSSE({
          event: 'ping',
          data: '',
        });
      }, 15000);

      stream.onAbort(() => {
        closed = true;
        clearInterval(keepAlive);
        unsubscribe();
      });

      // 接続を維持
      while (!closed) {
        await stream.sleep(1000);
      }
    });
  });

  // ビルド済み Web UI (web/dist) の静的配信
  app.use('/*', serveStatic({ root: './web/dist' }));
  app.get('/*', serveStatic({ path: './web/dist/index.html' }));

  return app;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const port = Number(process.env.MONITOR_PORT || 3456);
  const store = createCollectorStore();
  const settingsFilePath = path.join(process.cwd(), 'logs', 'watcher-settings.json');
  let activeWatcher: ReturnType<typeof startLogWatcher> = null;

  const restartWatcher = async (settings: WatcherSettings) => {
    if (activeWatcher) {
      await activeWatcher.close();
      activeWatcher = null;
    }
    activeWatcher = startLogWatcher((payload) => {
      store.addEvent(payload);
    }, settings);
  };

  const app = createCollectorApp(store, {
    settingsFilePath,
    onWatcherSettingsChange: restartWatcher,
  });

  serve(
    {
      fetch: app.fetch,
      hostname: '127.0.0.1',
      port,
    },
    () => {
      console.log(`Collector & Stream Server listening on http://127.0.0.1:${port}`);
      // 初回HTTPリクエストをブロックしないよう、ログ監視は少し遅らせて開始
      setTimeout(() => {
        const initialSettings = loadWatcherSettings(settingsFilePath);
        activeWatcher = startLogWatcher((payload) => {
          store.addEvent(payload);
        }, initialSettings);
      }, 1500);
    },
  );
}
