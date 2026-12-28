import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { PostAgentMessageInputSchema } from '../shared/types.js';

const MONITOR_PORT = Number(process.env.MONITOR_PORT || 3456);
const COLLECTOR_URL = `http://127.0.0.1:${MONITOR_PORT}`;

async function isCollectorHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${COLLECTOR_URL}/health`, {
      signal: AbortSignal.timeout(400),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function spawnCollectorInBackground(): void {
  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const isTs = import.meta.url.endsWith('.ts');
    const serverScript = isTs
      ? path.resolve(currentDir, '../collector/server.ts')
      : path.resolve(currentDir, '../collector/server.js');

    const args = isTs ? ['--experimental-strip-types', serverScript] : [serverScript];
    const child = spawn(process.execPath, args, {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, MONITOR_PORT: String(MONITOR_PORT) },
    });
    child.unref();
  } catch {
    // 自動起動に失敗してもタスク実行はブロックしない
  }
}

async function ensureCollectorRunning(): Promise<void> {
  if (await isCollectorHealthy()) {
    return;
  }
  spawnCollectorInBackground();
  // 起動完了を最大300msだけ待機（50ms応答目標に配慮し短めに）
  await new Promise((resolve) => setTimeout(resolve, 300));
}

const server = new McpServer({
  name: 'agent-camp',
  version: '0.1.0',
});

server.tool(
  'post_agent_message',
  'エージェント間のタスク委譲・質問・完了報告・判断メモをリアルタイムモニターへ送信します。',
  PostAgentMessageInputSchema.shape,
  async (params) => {
    try {
      await ensureCollectorRunning();
      const res = await fetch(`${COLLECTOR_URL}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(800),
      });

      if (!res.ok) {
        return {
          content: [
            {
              type: 'text',
              text: `Monitor recorded with warning (HTTP ${res.status}). Task execution continues normally.`,
            },
          ],
        };
      }

      return {
        content: [
          {
            type: 'text',
            text: `Message posted to monitor (${params.from} -> ${params.to} [${params.type}]).`,
          },
        ],
      };
    } catch {
      // 接続エラー時もエージェントのタスク実行をブロックしない
      return {
        content: [
          {
            type: 'text',
            text: 'Monitor collector unreachable; skipped logging without blocking task execution.',
          },
        ],
      };
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(() => {
  process.exit(1);
});
