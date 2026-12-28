import { useState } from 'react';
import type { AgentMessageType, ViewMode } from '../../types';
import styles from './FilterBar.module.css';

interface FilterBarProps {
  connected: boolean;
  totalEvents: number;
  selectedAgent: string | null;
  onClearSelectedAgent: () => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  typeFilter: AgentMessageType | 'all';
  onTypeFilterChange: (type: AgentMessageType | 'all') => void;
  showSystemLogs: boolean;
  onToggleSystemLogs: () => void;
  onClearHistory: () => void;
  onOpenSettings: () => void;
}

export function FilterBar({
  connected,
  totalEvents,
  selectedAgent,
  onClearSelectedAgent,
  viewMode,
  onViewModeChange,
  typeFilter,
  onTypeFilterChange,
  showSystemLogs,
  onToggleSystemLogs,
  onClearHistory,
  onOpenSettings,
}: FilterBarProps) {
  const [collapsed, setCollapsed] = useState(true);

  return (
    <header className={`${styles.bar} ${collapsed ? styles.barCollapsed : ''}`}>
      <div className={styles.left}>
        <div className={styles.brandStatus}>
          <span className={`${styles.dot} ${connected ? styles.online : styles.offline}`} />
          <span className={styles.brandTitle}>Antigravity Monitor</span>
          <span className={styles.countBadge}>{totalEvents}</span>
        </div>

        <div className={`${styles.slideGroup} ${collapsed ? styles.slideCollapsed : ''}`}>
          <div className={styles.segmented} role="group" aria-label="表示モード">
          <button
            type="button"
            className={`${styles.segBtn} ${viewMode === 'office' ? styles.segActive : ''}`}
            onClick={() => onViewModeChange('office')}
          >
            ✨ 可視化
          </button>
          <button
            type="button"
            className={`${styles.segBtn} ${viewMode === 'timeline' ? styles.segActive : ''}`}
            onClick={() => onViewModeChange('timeline')}
          >
            タイムライン
          </button>
          <button
            type="button"
            className={`${styles.segBtn} ${viewMode === 'swimlane' ? styles.segActive : ''}`}
            onClick={() => onViewModeChange('swimlane')}
          >
            スイムレーン
          </button>
        </div>

        <select
          className={styles.select}
          aria-label="メッセージ種別"
          value={typeFilter}
          onChange={(e) => onTypeFilterChange(e.target.value as AgentMessageType | 'all')}
        >
          <option value="all">すべての種別</option>
          <option value="delegate">依頼・委譲 (delegate)</option>
          <option value="question">質問・相談 (question)</option>
          <option value="report">完了報告 (report)</option>
          <option value="thought">判断メモ (thought)</option>
        </select>

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={showSystemLogs}
            onChange={onToggleSystemLogs}
          />
          <span>LogWatcher (システム)</span>
        </label>

          {selectedAgent && (
            <button
              type="button"
              className={styles.agentFilterChip}
              onClick={onClearSelectedAgent}
              title="エージェント絞り込みを解除"
            >
              👤 {selectedAgent} ✕
            </button>
          )}
        </div>
      </div>

      <div className={styles.right}>
        <div className={`${styles.slideGroup} ${collapsed ? styles.slideCollapsed : ''}`}>
          <button
            type="button"
            className={`${styles.actionBtn} ${styles.dangerBtn}`}
            onClick={onClearHistory}
          >
            クリア
          </button>
        </div>
        <button
          type="button"
          className={styles.actionBtn}
          onClick={onOpenSettings}
          title="監視ディレクトリ・パターン設定"
        >
          ⚙️ 設定
        </button>
        <button
          type="button"
          className={styles.actionBtn}
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? 'メニューを展開' : 'メニューを格納'}
        >
          {collapsed ? '▶' : '◀'}
        </button>
      </div>
    </header>
  );
}
