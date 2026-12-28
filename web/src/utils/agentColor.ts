const PALETTE = [
  '#38bdf8', // sky
  '#a78bfa', // violet
  '#f472b6', // pink
  '#60a5fa', // blue
  '#fb923c', // orange
  '#e879f9', // fuchsia
];

export function getAgentColor(name: string): string {
  const lower = name.toLowerCase();
  if (lower === 'me' || lower === 'user' || lower === 'human') return '#10b981'; // emerald (人間・あなた)
  if (name === 'Orchestrator') return '#f59e0b'; // amber/gold (メインAI)
  if (name === 'LogWatcher') return '#94a3b8'; // slate (システム)
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export function getAgentInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/[-_\s]+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}
