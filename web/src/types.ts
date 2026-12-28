export type AgentMessageType = 'delegate' | 'question' | 'report' | 'thought' | 'system';

export interface AgentEvent {
  id: string;
  timestamp: string;
  session_id: string;
  from: string;
  to: string;
  type: AgentMessageType;
  message: string;
  artifacts?: string[];
}

export type ViewMode = 'office' | 'timeline' | 'swimlane';
