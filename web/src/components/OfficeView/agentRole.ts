import type { AgentMessageType } from '../../types';

export type AgentRole =
  | 'orchestrator'
  | 'user'
  | 'service'
  | 'researcher'
  | 'frontend'
  | 'backend'
  | 'qa'
  | 'system'
  | 'general';

export const ROLE_META: Record<AgentRole, { label: string; icon: string; displayName?: string }> = {
  orchestrator: { label: 'メインAI', icon: '👑' },
  user: { label: 'わたし', icon: '🧑', displayName: 'わたし (Me)' },
  service: { label: '外部サービス', icon: '🔌' },
  researcher: { label: '調査・分析', icon: '🔍' },
  frontend: { label: 'フロントエンド', icon: '🎨' },
  backend: { label: 'バックエンド', icon: '⚙️' },
  qa: { label: '品質・レビュー', icon: '🛡️' },
  system: { label: '監視システム', icon: '🤖' },
  general: { label: 'エージェント', icon: '💻' },
};

export const TYPE_ACTION_LABEL: Record<AgentMessageType, { icon: string; action: string }> = {
  delegate: { icon: '📋', action: 'タスクを依頼中' },
  question: { icon: '❓', action: '質問・確認中' },
  report: { icon: '✅', action: '完了を報告' },
  thought: { icon: '💭', action: '方針を判断中' },
  system: { icon: '⚙️', action: 'システム検知' },
};

export function detectRole(name: string): AgentRole {
  if (/^[📝🎨📋📁🔌🌐☁️🏗️🐳☸️🔧🐙🦊⚡🔺🐘🐬🗄️🟥🎭🐍🦀🐹📦▲]/.test(name)) {
    return 'service';
  }
  const lower = name.toLowerCase();
  if (lower === 'me' || lower === 'user' || lower === 'human') {
    return 'user';
  }
  if (lower.includes('orchestrator') || lower.includes('pm') || lower.includes('manager')) {
    return 'orchestrator';
  }
  if (lower.includes('research') || lower.includes('analyst') || lower.includes('explore')) {
    return 'researcher';
  }
  if (lower.includes('front') || lower.includes('ui') || lower.includes('design')) {
    return 'frontend';
  }
  if (
    lower.includes('back') ||
    lower.includes('api') ||
    lower.includes('infra') ||
    lower.includes('db')
  ) {
    return 'backend';
  }
  if (
    lower.includes('qa') ||
    lower.includes('test') ||
    lower.includes('review') ||
    lower.includes('gate')
  ) {
    return 'qa';
  }
  if (lower.includes('watcher') || lower.includes('system')) {
    return 'system';
  }
  return 'general';
}
