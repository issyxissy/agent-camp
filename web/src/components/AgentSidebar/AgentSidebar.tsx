import { getAgentColor, getAgentInitials } from '../../utils/agentColor';
import styles from './AgentSidebar.module.css';

export interface AgentSummary {
  name: string;
  count: number;
  lastActive: string;
}

interface AgentSidebarProps {
  agents: AgentSummary[];
  selectedAgent: string | null;
  onSelectAgent: (name: string | null) => void;
  connected: boolean;
  totalEvents: number;
}

export function AgentSidebar({
  agents,
  selectedAgent,
  onSelectAgent,
  connected,
  totalEvents,
}: AgentSidebarProps) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <div className={styles.title}>Antigravity Monitor</div>
        <div className={styles.statusRow}>
          <span className={`${styles.dot} ${connected ? styles.online : styles.offline}`} />
          <span className={styles.statusText}>{connected ? 'SSE 接続中' : '再接続待機中'}</span>
        </div>
      </div>

      <div className={styles.sectionHeader}>
        <span>エージェント一覧</span>
        <span className={styles.totalCount}>{totalEvents} 件</span>
      </div>

      <ul className={styles.list}>
        <li>
          <button
            type="button"
            className={`${styles.item} ${selectedAgent === null ? styles.active : ''}`}
            onClick={() => onSelectAgent(null)}
          >
            <span className={styles.allBadge}>ALL</span>
            <span className={styles.name}>すべて表示</span>
          </button>
        </li>
        {agents.map((agent) => {
          const color = getAgentColor(agent.name);
          const isActive = selectedAgent === agent.name;
          return (
            <li key={agent.name}>
              <button
                type="button"
                className={`${styles.item} ${isActive ? styles.active : ''}`}
                onClick={() => onSelectAgent(isActive ? null : agent.name)}
              >
                <span className={styles.avatar} style={{ backgroundColor: color }}>
                  {getAgentInitials(agent.name)}
                </span>
                <span className={styles.name}>{agent.name}</span>
                <span className={styles.count}>{agent.count}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
