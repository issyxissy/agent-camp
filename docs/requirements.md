# 要件定義書：Agent Camp

## 1. プロジェクト概要
* **プロダクト名**: Agent Camp
* **目的**: Antigravity IDEにおける親エージェント（Orchestrator）とサブエージェント群のタスク委譲・質問・完了報告・稼働ステータスを、リアルタイムに人間が直感的に把握できるWebビューアを構築する。
* **構築方式**: Antigravity IDEのエージェント機能を用いて実装・テストを行う。
* **基本アーキテクチャ**:
  サブエージェント並列実行時のポート競合（`EADDRINUSE`）を防ぐため、MCPサーバーとWeb配信サーバーを分離する。
  1. **Collector & Stream Server（常駐バックエンド）**: イベント受信（HTTP POST）、ローカルログ監視、履歴保持、ブラウザへのSSE（Server-Sent Events）配信を担当。
  2. **MCP Bridge（Stdio MCPサーバー）**: AntigravityからMCPツールとして起動され、受け取ったメッセージをCollectorサーバーへHTTP転送する軽量プロセス。
  3. **Web Frontend（可視化UI）**: SSEを受信し、エージェント間の会話をタイムライン／スイムレーン形式でリアルタイム描画するSPA。

---

## 2. 機能要件

### 2.1 イベント収集機能（MCP Bridge & Collector）
* **MCPツール提供 (`post_agent_message`)**:
  * Antigravityエージェントが任意のタイミングで呼び出せるMCPツールを提供する。
  * 入力パラメータ：
    * `session_id` (string, optional): セッション識別子（未指定時はデフォルトまたは日付ベースでグルーピング）
    * `from` (string, required): 送信元エージェント名（例：`Orchestrator`, `Researcher`, `FrontendDev`）
    * `to` (string, required): 送信先エージェント名（例：`Subagent-1`, `Orchestrator`, `All`）
    * `type` (enum, required): `delegate`（依頼・委譲） / `question`（質問・相談） / `report`（完了報告） / `thought`（重要判断メモ）
    * `message` (string, required): やり取りの内容（Markdown対応）
    * `artifacts` (string[], optional): 関連ファイルパスやURLのリスト
* **フェイルセーフ自動起動**:
  * MCP Bridgeが起動した際、Collectorサーバー（デフォルト `http://127.0.0.1:3456/health`）へ疎通確認を行う。
  * 未起動の場合はバックグラウンド（`detached: true, stdio: 'ignore'` + `child.unref()`）で自動起動させ、万が一接続エラーが発生した場合でもエージェントのタスク実行自体はブロックせず正常レスポンスを返すこと。

### 2.2 ローカルログ監視機能（Collector）
* **監視対象**: `~/.gemini/` 配下およびカレントプロジェクト配下の `.gemini/` ディレクトリ内のセッションログ（`.jsonl`）およびSQLite WALファイル（`.db-wal`）。
* **検知イベント**:
  * 新規サブエージェントセッションの開始・終了、ファイル更新を検知し、`type: "system"` イベントとしてタイムラインへ補足情報を流す。
  * ディレクトリが存在しない場合や権限エラー時はクラッシュせず安全にスキップするフォールバック処理を備えること。
  * 設定により「システムログ（ファイル監視イベント）の表示/非表示」をフロントエンド側で切り替えられるようにする。

### 2.3 リアルタイム配信・永続化機能（Collector）
* **リアルタイム配信**: `GET /events` エンドポイントでSSEを提供し、新規イベント発生から100ms以内を目安に接続中の全ブラウザへプッシュ配信する。
* **履歴保持・復元**:
  * メモリ上およびローカルファイル（`logs/events-YYYY-MM-DD.jsonl`）に受信イベントを追記保存する。
  * ブラウザのリロードや途中参加時にも、直近の履歴（例：最新200件）を即座に再描画できること。
* **履歴クリア・エクスポート**:
  * UI上から表示履歴のクリア、および現在の会話ログのMarkdown / JSON形式でのダウンロードができること。

### 2.4 Webフロントエンド可視化機能（UI/UX）
* **マルチエージェント・タイムライン表示**:
  * 時系列のチャットストリーム表示を基本とし、エージェント名ごとに一意のアクセントカラーとアイコンバッジを自動割り当てする。
  * `from ➔ to` の方向性と、メッセージ種別（依頼・質問・報告）が視覚的に一目で区別できるカードデザインとする。
* **ビュー切り替え・フィルタリング**:
  * **表示モード切替**: 「タイムライン表示（1カラムチャット形式）」と「エージェント別スイムレーン／関係図表示」を切り替えられること（または左ペインにアクティブエージェント一覧と関係ステータスを表示）。
  * **フィルタ機能**: 特定のエージェント名、メッセージ種別（`system` ログの除外など）、キーワードでの絞り込みができること。
* **自動スクロール制御**:
  * 最新メッセージ到着時に自動追従するが、ユーザーが過去ログを遡ってスクロールしている間は自動スクロールを一時停止し、「最新へ戻る」ボタンを表示すること。
* **Markdown＆コードブロック描画**:
  * メッセージ内のコードスニペットや箇条書きを適切にレンダリングすること。

### 2.5 Antigravity連携設定（運用ルール定義）
* **MCP設定テンプレート (`mcp_config.json`)**: Auto-approve（自動承認）前提の設定ファイル例を同梱する。
* **エージェント行動規範 (`AGENTS.md` / `.agents/skills/`)**: 親エージェントおよびサブエージェントがタスクの節目で自然に `post_agent_message` を呼び出すためのシステムプロンプト／スキル定義ファイルをリポジトリに含める。

---

## 3. 非機能要件
* **技術スタック**:
  * ランタイム: Node.js (v24以上) + TypeScript
  * バックエンド: Hono または Express + `@modelcontextprotocol/sdk` + `zod` + `chokidar`
  * フロントエンド: React + Vite + CSS Modules
* **パフォーマンス・安定性**:
  * ポート番号は環境変数 `MONITOR_PORT`（デフォルト `3456`）で変更可能であること。
  * Antigravity本体のLLM推論やファイル操作のレイテンシに悪影響を与えないよう、MCPツール応答は50ms以内を目安に完了すること。
* **セキュリティ**:
  * ローカル開発環境専用とし、HTTPサーバーは `127.0.0.1`（localhost）のみにバインドすること。

---

## 4. ディレクトリ構成案

```text
agent-camp/
├── package.json
├── tsconfig.json
├── docs/
│   └── requirements.md          # 本要件定義書
├── src/
│   ├── collector/
│   │   ├── server.ts            # 常駐HTTP / SSEサーバー & 履歴管理
│   │   └── logWatcher.ts        # ~/.gemini 配下のファイル監視モジュール
│   ├── mcp/
│   │   └── index.ts             # Antigravity起動用 Stdio MCPサーバー
│   └── shared/
│       └── types.ts             # 共通イベント型定義
├── web/                         # フロントエンド (Vite + React + CSS Modules)
│   ├── index.html
│   └── src/
│       ├── App.tsx
│       ├── App.module.css
│       ├── index.css            # グローバルスタイル・CSS変数定義
│       └── components/
│           ├── TimelineCard/
│           │   ├── index.tsx
│           │   ├── TimelineCard.tsx
│           │   └── TimelineCard.module.css
│           ├── AgentSidebar/
│           │   ├── index.tsx
│           │   ├── AgentSidebar.tsx
│           │   └── AgentSidebar.module.css
│           └── FilterBar/
│               ├── index.tsx
│               ├── FilterBar.tsx
│               └── FilterBar.module.css
├── scripts/
│   └── sample-emitter.ts        # Antigravity無しでUI動作確認するためのダミー送信スクリプト
└── templates/
    ├── mcp_config.snippet.json  # Antigravity設定用スニペット
    └── AGENTS.snippet.md        # プロジェクト導入用プロンプトルール
```

---

## 5. 開発フェーズ（Antigravityへの実装指示単位）

1. **Phase 1: 基盤・Collector＆MCP Bridge構築**
   * `shared/types.ts`、`collector/server.ts`（SSE＋JSONL永続化）、`mcp/index.ts`（自動起動ロジック含む）を実装し、`curl` とダミーイベントでSSE配信が動くことを確認する。
2. **Phase 2: Webフロントエンド構築**
   * `web/` 配下にリアルタイムチャットUI、エージェント別カラーリング、フィルタリング、自動スクロール制御を実装する。
3. **Phase 3: ローカルログ監視（`logWatcher.ts`）とテストスクリプト実装**
   * `~/.gemini/` 配下のログ変更検知を追加し、`scripts/sample-emitter.ts` で複数エージェントの擬似会話を流してE2E検証を行う。
4. **Phase 4: Antigravity実環境への組み込み**
   * `templates/` の設定を実際のAntigravity環境へ適用し、サブエージェントを並列稼働させて可視化動作を検証する。