import Markdown from 'react-markdown';
import type { AgentEvent, AgentMessageType } from '../../types';
import { getAgentColor, getAgentInitials } from '../../utils/agentColor';
import styles from './TimelineCard.module.css';

interface TimelineCardProps {
  event: AgentEvent;
  compact?: boolean;
}

const TYPE_META: Record<AgentMessageType, { label: string; className: string }> = {
  delegate: { label: '依頼・委譲', className: styles.badgeDelegate },
  question: { label: '質問・相談', className: styles.badgeQuestion },
  report: { label: '完了報告', className: styles.badgeReport },
  thought: { label: '判断メモ', className: styles.badgeThought },
  system: { label: 'システム', className: styles.badgeSystem },
};

export function TimelineCard({ event, compact = false }: TimelineCardProps) {
  const fromColor = getAgentColor(event.from);
  const toColor = getAgentColor(event.to);
  const typeMeta = TYPE_META[event.type];
  const timeStr = new Date(event.timestamp).toLocaleTimeString('ja-JP', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <article
      className={`${styles.card} ${event.type === 'system' ? styles.systemCard : ''} ${compact ? styles.compact : ''}`}
    >
      <header className={styles.header}>
        <div className={styles.agents}>
          <span className={styles.avatar} style={{ backgroundColor: fromColor }}>
            {getAgentInitials(event.from)}
          </span>
          <span className={styles.agentName} style={{ color: fromColor }}>
            {event.from}
          </span>
          <span className={styles.arrow} aria-hidden="true">
            ➔
          </span>
          <span className={styles.agentName} style={{ color: toColor }}>
            {event.to}
          </span>
        </div>
        <div className={styles.meta}>
          <span className={`${styles.badge} ${typeMeta.className}`}>{typeMeta.label}</span>
          <time className={styles.time} dateTime={event.timestamp}>
            {timeStr}
          </time>
        </div>
      </header>

      <div className={styles.body}>
        <Markdown>{event.message}</Markdown>
      </div>

      {event.artifacts && event.artifacts.length > 0 && (
        <footer className={styles.artifacts}>
          {event.artifacts.map((artifact) => (
            <span key={artifact} className={styles.artifactChip} title={artifact}>
              📎 {artifact}
            </span>
          ))}
        </footer>
      )}
    </article>
  );
}
