# Agent Camp

Antigravity IDE における親エージェント（Orchestrator）とサブエージェント群のタスク委譲・質問・完了報告・稼働ステータスを、リアルタイムに可視化する Web ビューアです。

## 必要環境

- Node.js v24 以上
- npm

## セットアップ

```bash
npm install
npm --prefix web install
npm run build
```

## 起動方法

1. サーバー＆Web UI の起動（1ターミナル・デフォルトポート: `3456`、`MONITOR_PORT` で変更可能）:
   ```bash
   npm start
   ```
   起動後、ブラウザで `http://127.0.0.1:3456` を開いてください。

2. （開発用・HMR が必要な場合）Web フロントエンドのみ別起動:
   ```bash
   npm run dev:web
   ```
3. サンプルイベントの送信（動作確認用）:
   ```bash
   npm run emit:sample
   ```

## Antigravity 連携

- [templates/mcp_config.snippet.json](templates/mcp_config.snippet.json) を参考に MCP 設定を追加してください。
- [templates/AGENTS.snippet.md](templates/AGENTS.snippet.md) をプロジェクトの `AGENTS.md` 等に組み込むと、エージェントが `post_agent_message` を自然に呼び出すようになります。

## 検証コマンド

```bash
npm run typecheck
npm run build
npm test
```
