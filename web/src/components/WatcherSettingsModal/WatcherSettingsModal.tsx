import { useEffect, useState } from 'react';
import styles from './WatcherSettingsModal.module.css';

interface WatcherSettings {
  watchTargets: string[];
  ignorePatterns: string[];
}

interface WatcherSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function WatcherSettingsModal({ open, onClose }: WatcherSettingsModalProps) {
  const [targetsText, setTargetsText] = useState('');
  const [ignoresText, setIgnoresText] = useState('');
  const [defaults, setDefaults] = useState<WatcherSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);

    fetch('/settings/watcher')
      .then(async (res) => {
        if (!res.ok) throw new Error('設定の取得に失敗しました');
        return (await res.json()) as {
          settings: WatcherSettings;
          defaults: WatcherSettings;
        };
      })
      .then((data) => {
        if (!active) return;
        setTargetsText(data.settings.watchTargets.join('\n'));
        setIgnoresText(data.settings.ignorePatterns.join('\n'));
        setDefaults(data.defaults);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : '設定の取得に失敗しました');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleResetDefaults = () => {
    if (!defaults) return;
    setTargetsText(defaults.watchTargets.join('\n'));
    setIgnoresText(defaults.ignorePatterns.join('\n'));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload: WatcherSettings = {
        watchTargets: parseLines(targetsText),
        ignorePatterns: parseLines(ignoresText),
      };
      const res = await fetch('/settings/watcher', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || '設定の保存に失敗しました');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '設定の保存に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <header className={styles.header}>
          <h2 className={styles.title}>監視ディレクトリ・パターン設定</h2>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </header>

        <div className={styles.body}>
          {error && <div className={styles.error}>{error}</div>}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="watch-targets-input">
              監視対象ディレクトリ / パターン（1行に1つ）
            </label>
            <p className={styles.hint}>
              例: <code>~/.gemini/antigravity/brain</code> や <code>~/Projects/**/logs/*.jsonl</code>
            </p>
            <textarea
              id="watch-targets-input"
              className={styles.textarea}
              value={targetsText}
              onChange={(e) => setTargetsText(e.target.value)}
              disabled={loading || saving}
              placeholder="~/.gemini/antigravity/brain"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="ignore-patterns-input">
              除外パターン（1行に1つ・正規表現または部分一致）
            </label>
            <p className={styles.hint}>
              例: <code>/tasks/</code> や <code>node_modules</code>
            </p>
            <textarea
              id="ignore-patterns-input"
              className={styles.textarea}
              value={ignoresText}
              onChange={(e) => setIgnoresText(e.target.value)}
              disabled={loading || saving}
              placeholder="/tasks/"
            />
          </div>
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={handleResetDefaults}
            disabled={!defaults || loading || saving}
          >
            デフォルトに戻す
          </button>
          <div className={styles.actionsRight}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={onClose}
              disabled={saving}
            >
              キャンセル
            </button>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleSave}
              disabled={loading || saving}
            >
              {saving ? '保存中...' : '保存して反映'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
