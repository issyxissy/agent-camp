import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import chokidar, { type FSWatcher } from 'chokidar';
import type { AgentEvent, WatcherSettings } from '../shared/types.js';
import { expandHomePath, getDefaultWatcherSettings } from './watcherSettings.js';

export type SystemEventPayload = Omit<AgentEvent, 'id' | 'timestamp'>;

function isGlobPattern(target: string): boolean {
  return /[*?[\]{}]/.test(target);
}

function getWatchTargets(configuredTargets: string[]): string[] {
  const existing: string[] = [];
  for (const rawTarget of configuredTargets) {
    const target = expandHomePath(rawTarget.trim());
    if (!target) continue;

    if (isGlobPattern(target)) {
      existing.push(target);
      continue;
    }

    try {
      fs.accessSync(target, fs.constants.R_OK);
      const stat = fs.statSync(target);
      if (stat.isDirectory() || stat.isFile()) {
        existing.push(target);
      }
    } catch {
      // ディレクトリが存在しない、または権限がない場合は安全にスキップ
    }
  }
  return existing;
}

function compileIgnoreMatchers(patterns: string[]): Array<(filePath: string) => boolean> {
  return patterns
    .map((p) => p.trim())
    .filter(Boolean)
    .map((pattern) => {
      try {
        const regex = new RegExp(pattern, 'i');
        return (filePath: string) => regex.test(filePath);
      } catch {
        return (filePath: string) => filePath.includes(pattern);
      }
    });
}

function isTargetLogFile(filePath: string): boolean {
  return filePath.endsWith('.jsonl') || filePath.endsWith('.db-wal');
}

type ProjectConfidence = 'high' | 'low';

interface TranscriptEntry {
  type?: string;
  content?: string;
  tool_calls?: Array<{ name?: string; args?: Record<string, string> }>;
}

function extractProjectName(text: string, fallbackSessionId: string): string {
  // /Users/<user>/Projects/(101/)?<project-name>/... の形式からプロジェクト名を抽出
  const match = text.match(/\/Users\/[^/\s"\\]+\/Projects\/(?:101\/)?([^/\s"\\]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return fallbackSessionId;
}

function extractHighConfidenceProject(entry: TranscriptEntry): string | null {
  if (entry.type === 'USER_INPUT' && entry.content) {
    const detected = extractProjectName(entry.content, '');
    if (detected) return detected;
  }
  if (entry.type === 'PLANNER_RESPONSE' && Array.isArray(entry.tool_calls)) {
    for (const tc of entry.tool_calls) {
      if (!tc.args) continue;
      for (const key of ['Path', 'Cwd', 'ScriptPath', 'TargetFile', 'DirectoryPath', 'SearchPath']) {
        const val = tc.args[key];
        if (typeof val === 'string') {
          const detected = extractProjectName(val, '');
          if (detected) return detected;
        }
      }
    }
  }
  return null;
}

function detectProjectFromTranscript(
  fullText: string,
): { project: string; confidence: ProjectConfidence } | null {
  let lowCandidate: string | null = null;
  for (const line of fullText.split('\n')) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line) as TranscriptEntry;
      const high = extractHighConfidenceProject(entry);
      if (high) {
        return { project: high, confidence: 'high' };
      }
    } catch {
      // 不完全なJSON行はスキップ
    }
    if (!lowCandidate) {
      const low = extractProjectName(line, '');
      if (low) lowCandidate = low;
    }
  }
  return lowCandidate ? { project: lowCandidate, confidence: 'low' } : null;
}

function extractUserRequest(content: string): string {
  const match = content.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
  if (match && match[1]) {
    return match[1].trim().slice(0, 200);
  }
  return content.trim().slice(0, 200);
}

const CLI_SERVICE_RULES: Array<{ prefixes: string[]; target: string; label: string }> = [
  { prefixes: ['aws '], target: '☁️ AWS', label: 'AWS CLI' },
  { prefixes: ['gcloud ', 'gsutil '], target: '☁️ GCP', label: 'Google Cloud' },
  { prefixes: ['az '], target: '☁️ Azure', label: 'Azure CLI' },
  { prefixes: ['vercel '], target: '▲ Vercel', label: 'Vercel' },
  { prefixes: ['wrangler '], target: '☁️ Cloudflare', label: 'Cloudflare' },
  { prefixes: ['terraform ', 'tofu '], target: '🏗️ Terraform', label: 'Terraform' },
  { prefixes: ['docker ', 'docker-compose '], target: '🐳 Docker', label: 'Docker' },
  { prefixes: ['kubectl ', 'helm '], target: '☸️ Kubernetes', label: 'Kubernetes' },
  { prefixes: ['ansible '], target: '🔧 Ansible', label: 'Ansible' },
  { prefixes: ['gh ', 'git '], target: '🐙 Git/GitHub', label: 'Git/GitHub' },
  { prefixes: ['glab '], target: '🦊 GitLab', label: 'GitLab' },
  { prefixes: ['supabase '], target: '⚡ Supabase', label: 'Supabase' },
  { prefixes: ['prisma ', 'npx prisma '], target: '🔺 Prisma', label: 'Prisma' },
  { prefixes: ['psql ', 'pg_dump '], target: '🐘 PostgreSQL', label: 'PostgreSQL' },
  { prefixes: ['mysql '], target: '🐬 MySQL', label: 'MySQL' },
  { prefixes: ['sqlite3 '], target: '🗄️ SQLite', label: 'SQLite' },
  { prefixes: ['redis-cli '], target: '🟥 Redis', label: 'Redis' },
  { prefixes: ['playwright ', 'npx playwright '], target: '🎭 Playwright', label: 'Playwright' },
  { prefixes: ['pytest ', 'uv ', 'pip ', 'python ', 'python3 '], target: '🐍 Python', label: 'Python' },
  { prefixes: ['cargo '], target: '🦀 Rust', label: 'Rust/Cargo' },
  { prefixes: ['go '], target: '🐹 Go', label: 'Go' },
  { prefixes: ['npm ', 'pnpm ', 'yarn ', 'bun ', 'npx '], target: '📦 Node/npm', label: 'Node/npm' },
  { prefixes: ['curl ', 'http '], target: '🌐 HTTP/API', label: 'HTTP/API' },
];

function detectExternalService(
  toolName: string,
  args: Record<string, string>,
): { target: string; action: string } | null {
  if (toolName === 'call_mcp_tool') {
    const server = (args.ServerName ?? '').replace(/^"|"$/g, '');
    const tool = (args.ToolName ?? '').replace(/^"|"$/g, '');
    if (!server || server === 'agent-camp') return null;
    const lower = server.toLowerCase();
    if (lower.includes('notion')) return { target: '📝 Notion', action: `Notion (${tool}) を操作中` };
    if (lower.includes('figma')) return { target: '🎨 Figma', label: 'Figma', action: `Figma (${tool}) を参照・操作中` } as { target: string; action: string };
    if (lower.includes('backlog')) return { target: '📋 Backlog', action: `Backlog (${tool}) を操作中` };
    if (lower.includes('gdrive')) return { target: '📁 Google Drive', action: `Google Drive (${tool}) を操作中` };
    return { target: `🔌 ${server}`, action: `${server} (${tool}) を操作中` };
  }
  if (toolName === 'search_web') {
    const q = (args.query ?? '').replace(/^"|"$/g, '').slice(0, 40);
    return { target: '🌐 Web', action: `Web検索中: ${q}` };
  }
  if (toolName === 'run_command') {
    const cmd = (args.CommandLine ?? '').replace(/^"|"$/g, '').trim();
    for (const rule of CLI_SERVICE_RULES) {
      if (rule.prefixes.some((p) => cmd.startsWith(p))) {
        return { target: rule.target, action: `${rule.label}: ${cmd.slice(0, 50)}` };
      }
    }
  }
  return null;
}

export function startLogWatcher(
  onSystemEvent: (payload: SystemEventPayload) => void,
  settings: WatcherSettings = getDefaultWatcherSettings(),
): FSWatcher | null {
  const targets = getWatchTargets(settings.watchTargets);
  const ignoreMatchers = compileIgnoreMatchers(settings.ignorePatterns);
  if (targets.length === 0) {
    return null;
  }

  const fileOffsets = new Map<string, number>();
  const sessionProjectMap = new Map<string, { project: string; confidence: ProjectConfidence }>();

  const updateSessionProject = (
    convId: string,
    project: string,
    confidence: ProjectConfidence,
  ) => {
    const existing = sessionProjectMap.get(convId);
    if (!existing || (existing.confidence === 'low' && confidence === 'high')) {
      sessionProjectMap.set(convId, { project, confidence });
    }
  };

  const parseTranscriptDiff = (filePath: string) => {
    try {
      const stat = fs.statSync(filePath);
      const prevOffset = fileOffsets.get(filePath) ?? Math.max(0, stat.size - 8192);
      if (stat.size <= prevOffset) {
        fileOffsets.set(filePath, stat.size);
        return;
      }

      const fd = fs.openSync(filePath, 'r');
      try {
        const length = stat.size - prevOffset;
        const buf = Buffer.alloc(length);
        fs.readSync(fd, buf, 0, length, prevOffset);
        fileOffsets.set(filePath, stat.size);

        const chunk = buf.toString('utf8');
        const lines = chunk.split('\n').filter(Boolean);
        const convMatch = filePath.match(/brain\/([^/]+)\//);
        const convId = convMatch?.[1] ?? new Date().toISOString().slice(0, 10);

        // まだプロジェクト名が未特定（または低信頼）ならファイル全体から高信頼なパスを探索
        const cached = sessionProjectMap.get(convId);
        if (!cached || cached.confidence === 'low') {
          const fullBuf = Buffer.alloc(stat.size);
          fs.readSync(fd, fullBuf, 0, stat.size, 0);
          const detected = detectProjectFromTranscript(fullBuf.toString('utf8'));
          if (detected) {
            updateSessionProject(convId, detected.project, detected.confidence);
          }
        }

        for (const line of lines) {
          try {
            const entry = JSON.parse(line) as TranscriptEntry;

            const highProject = extractHighConfidenceProject(entry);
            if (highProject) {
              updateSessionProject(convId, highProject, 'high');
            }

            if (entry.type === 'USER_INPUT' && entry.content) {
              const project =
                sessionProjectMap.get(convId)?.project ??
                extractProjectName(entry.content, convId.slice(0, 8));
              const orchestratorName = `Orchestrator (${project})`;
              onSystemEvent({
                session_id: project,
                from: 'Me',
                to: orchestratorName,
                type: 'delegate',
                message: extractUserRequest(entry.content),
              });
            } else if (entry.type === 'PLANNER_RESPONSE') {
              let project = sessionProjectMap.get(convId)?.project;
              if (!project) {
                const detected = extractProjectName(line, '');
                if (detected) {
                  project = detected;
                  updateSessionProject(convId, detected, 'low');
                } else {
                  project = convId.slice(0, 8);
                }
              }
              const orchestratorName = `Orchestrator (${project})`;
              if (Array.isArray(entry.tool_calls)) {
                for (const tc of entry.tool_calls) {
                  if (tc.name === 'invoke_subagent' && tc.args) {
                    const role = (tc.args.Role ?? tc.args.TypeName ?? 'Subagent').replace(/^"|"$/g, '');
                    const prompt = (tc.args.Prompt ?? 'サブエージェントを実行します').replace(/^"|"$/g, '');
                    onSystemEvent({
                      session_id: project,
                      from: orchestratorName,
                      to: role,
                      type: 'delegate',
                      message: prompt.slice(0, 200),
                    });
                  } else if (tc.name && tc.args) {
                    const ext = detectExternalService(tc.name, tc.args);
                    if (ext) {
                      onSystemEvent({
                        session_id: project,
                        from: orchestratorName,
                        to: ext.target,
                        type: 'delegate',
                        message: ext.action,
                      });
                    }
                  }
                }
              }
              if (entry.content && entry.content.trim()) {
                onSystemEvent({
                  session_id: project,
                  from: orchestratorName,
                  to: 'Me',
                  type: 'report',
                  message: entry.content.trim().slice(0, 200),
                });
              }
            }
          } catch {
            // 不完全なJSON行はスキップ
          }
        }
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      // 読み込みエラー時は安全にスキップ
    }
  };

  const watcher = chokidar.watch(targets, {
    ignoreInitial: true,
    persistent: true,
    depth: 5,
    ignored: (filePath: string) => {
      return ignoreMatchers.some((match) => match(filePath));
    },
    awaitWriteFinish: {
      stabilityThreshold: 200,
      pollInterval: 100,
    },
  });

  const emitFileEvent = (action: 'started' | 'updated' | 'ended', filePath: string) => {
    if (!isTargetLogFile(filePath)) return;

    if (filePath.endsWith('transcript.jsonl') && action !== 'ended') {
      parseTranscriptDiff(filePath);
      return;
    }

    const relative = filePath.replace(os.homedir(), '~');
    const actionLabel =
      action === 'started'
        ? '新規ログファイルを検知しました'
        : action === 'ended'
          ? 'ログファイルが削除/終了しました'
          : 'ログファイルが更新されました';

    onSystemEvent({
      session_id: new Date().toISOString().slice(0, 10),
      from: 'LogWatcher',
      to: 'All',
      type: 'system',
      message: `${actionLabel}: \`${relative}\``,
      artifacts: [filePath],
    });
  };

  watcher
    .on('add', (filePath) => emitFileEvent('started', filePath))
    .on('change', (filePath) => emitFileEvent('updated', filePath))
    .on('unlink', (filePath) => emitFileEvent('ended', filePath))
    .on('error', () => {
      // 権限エラー等で監視が失敗してもプロセスをクラッシュさせない
    });

  return watcher;
}
