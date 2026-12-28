import { useEffect, useState } from 'react';
import styles from './OfficeViewLoading.module.css';

const STAGES = [
  { percent: 25, label: 'OfficeView.js (UIコンポーネント)' },
  { percent: 65, label: 'three.js (3D描画エンジン)' },
  { percent: 90, label: '3Dシーンを初期化中...' },
];

export function OfficeViewLoading() {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setStageIndex(1), 150),
      setTimeout(() => setStageIndex(2), 450),
    ];
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, []);

  const current = STAGES[stageIndex];

  return (
    <div className={styles.container} role="status" aria-live="polite">
      <div className={styles.title}>3Dオフィスを読み込み中...</div>
      <div className={styles.barTrack}>
        <div className={styles.barFill} style={{ width: `${current.percent}%` }} />
      </div>
      <div className={styles.meta}>
        <span className={styles.file}>{current.label}</span>
        <span>{current.percent}%</span>
      </div>
    </div>
  );
}
