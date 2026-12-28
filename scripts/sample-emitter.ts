const PORT = Number(process.env.MONITOR_PORT || 3456);
const BASE_URL = `http://127.0.0.1:${PORT}`;

const SAMPLE_EVENTS = [
  {
    session_id: 'demo-session-01',
    from: 'Orchestrator',
    to: 'Researcher',
    type: 'delegate',
    message: '既存コードベースの認証フローとセッション管理の仕様を調査してください。',
    artifacts: ['src/auth/session.ts'],
  },
  {
    session_id: 'demo-session-01',
    from: 'Researcher',
    to: 'Orchestrator',
    type: 'report',
    message:
      '調査完了しました。\n\n- JWT + Cookie ベース\n- リフレッシュトークンは `src/auth/refresh.ts` で処理',
    artifacts: ['src/auth/session.ts', 'src/auth/refresh.ts'],
  },
  {
    session_id: 'demo-session-01',
    from: 'Orchestrator',
    to: 'FrontendDev',
    type: 'delegate',
    message: 'ログイン画面にエラーバナーとローディング状態を追加してください。',
    artifacts: ['web/src/pages/Login.tsx'],
  },
  {
    session_id: 'demo-session-01',
    from: 'FrontendDev',
    to: 'Orchestrator',
    type: 'question',
    message: '401 エラー時の文言は「セッションが切れました」で統一してよいですか？',
  },
  {
    session_id: 'demo-session-01',
    from: 'Orchestrator',
    to: 'FrontendDev',
    type: 'thought',
    message: 'セキュリティ上、具体的な失敗理由は出さず「認証に失敗しました」に統一する。',
  },
  {
    session_id: 'demo-session-01',
    from: 'FrontendDev',
    to: 'Orchestrator',
    type: 'report',
    message: '実装とビルド確認が完了しました。\n\n```bash\nnpm run typecheck && npm run build\n```',
    artifacts: ['web/src/pages/Login.tsx'],
  },
];

async function main() {
  for (const ev of SAMPLE_EVENTS) {
    const res = await fetch(`${BASE_URL}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ev),
    });
    if (!res.ok) {
      throw new Error(`Failed to emit event: HTTP ${res.status}`);
    }
    console.log(`Emitted: ${ev.from} -> ${ev.to} [${ev.type}]`);
    await new Promise((r) => setTimeout(r, 400));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
