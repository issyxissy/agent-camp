import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FilterBar } from './components/FilterBar';
import { OfficeViewLoading } from './components/OfficeView/OfficeViewLoading';
import { TimelineCard } from './components/TimelineCard';
import { WatcherSettingsModal } from './components/WatcherSettingsModal';

const OfficeView = lazy(() =>
  import('./components/OfficeView').then((m) => ({ default: m.OfficeView })),
);
import type { AgentEvent, AgentMessageType, ViewMode } from './types';
import { getAgentColor } from './utils/agentColor';
import styles from './App.module.css';

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('office');
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<AgentMessageType | 'all'>('all');
  const [showSystemLogs, setShowSystemLogs] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const streamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/history')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { events?: AgentEvent[] } | null) => {
        if (data?.events) {
          setEvents(data.events);
        }
      })
      .catch(() => {
        // 履歴取得失敗時はSSEのみで待機
      });

    const es = new EventSource('/events');

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener('agent_event', (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data) as AgentEvent;
        setEvents((prev) => {
          if (prev.some((item) => item.id === parsed.id)) {
            return prev;
          }
          return [...prev, parsed];
        });
      } catch {
        // 不正なJSONは無視
      }
    });

    return () => {
      es.close();
    };
  }, []);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (!showSystemLogs && ev.type === 'system') return false;
      if (typeFilter !== 'all' && ev.type !== typeFilter) return false;
      if (selectedAgent && ev.from !== selectedAgent && ev.to !== selectedAgent) {
        return false;
      }
      return true;
    });
  }, [events, showSystemLogs, typeFilter, selectedAgent]);

  const scrollToBottom = useCallback(() => {
    const el = streamRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setAutoScroll(true);
  }, []);

  useEffect(() => {
    if (!autoScroll) return;
    const el = streamRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [filteredEvents, autoScroll]);

  const handleScroll = () => {
    const el = streamRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAutoScroll(distanceFromBottom < 48);
  };

  const handleClearHistory = async () => {
    setEvents([]);
    try {
      await fetch('/history', { method: 'DELETE' });
    } catch {
      // オフライン時はローカル表示のみクリア
    }
  };

  const handleExportJson = () => {
    const date = new Date().toISOString().slice(0, 10);
    downloadFile(
      `agent-events-${date}.json`,
      JSON.stringify(filteredEvents, null, 2),
      'application/json',
    );
  };

  const handleExportMarkdown = () => {
    const date = new Date().toISOString().slice(0, 10);
    const lines = filteredEvents.map((ev) => {
      const artifacts =
        ev.artifacts && ev.artifacts.length > 0
          ? `\n- Artifacts: ${ev.artifacts.map((a) => `\`${a}\``).join(', ')}`
          : '';
      return `### [${ev.type}] ${ev.from} ➔ ${ev.to} (${ev.timestamp})\n\n${ev.message}${artifacts}\n`;
    });
    downloadFile(`agent-events-${date}.md`, lines.join('\n---\n\n'), 'text/markdown');
  };

  const swimlaneAgents = useMemo(() => {
    const names = new Set<string>();
    for (const ev of filteredEvents) {
      names.add(ev.from);
    }
    return Array.from(names);
  }, [filteredEvents]);

  return (
    <div className={styles.layout}>
      <main className={styles.main}>
        <FilterBar
          connected={connected}
          totalEvents={events.length}
          selectedAgent={selectedAgent}
          onClearSelectedAgent={() => setSelectedAgent(null)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
          showSystemLogs={showSystemLogs}
          onToggleSystemLogs={() => setShowSystemLogs((v) => !v)}
          onClearHistory={handleClearHistory}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <div className={styles.content} ref={streamRef} onScroll={handleScroll}>
          {filteredEvents.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>イベント待機中...</p>
              <p className={styles.emptySub}>
                MCPツール <code>post_agent_message</code> でイベントを送信するとここにリアルタイム表示されます。
              </p>
            </div>
          ) : viewMode === 'office' ? (
            <Suspense fallback={<OfficeViewLoading />}>
              <OfficeView
                events={filteredEvents}
                onSelectAgent={(name) => {
                  setSelectedAgent(name);
                  setViewMode('timeline');
                }}
              />
            </Suspense>
          ) : viewMode === 'timeline' ? (
            <div className={styles.timeline}>
              {filteredEvents.map((ev) => (
                <TimelineCard key={ev.id} event={ev} />
              ))}
            </div>
          ) : (
            <div className={styles.swimlanes}>
              {swimlaneAgents.map((agentName) => {
                const laneEvents = filteredEvents.filter(
                  (ev) => ev.from === agentName || ev.to === agentName,
                );
                return (
                  <section key={agentName} className={styles.lane}>
                    <header
                      className={styles.laneHeader}
                      style={{ borderTopColor: getAgentColor(agentName) }}
                    >
                      <span>{agentName}</span>
                      <span className={styles.laneCount}>{laneEvents.length}</span>
                    </header>
                    <div className={styles.laneBody}>
                      {laneEvents.map((ev) => (
                        <TimelineCard key={ev.id} event={ev} compact />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {!autoScroll && filteredEvents.length > 0 && (
          <button type="button" className={styles.scrollBtn} onClick={scrollToBottom}>
            ↓ 最新へ戻る
          </button>
        )}
      </main>
      <WatcherSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
