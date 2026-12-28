import { z } from 'zod';

export const AgentMessageTypeSchema = z.enum([
  'delegate',
  'question',
  'report',
  'thought',
  'system',
]);

export type AgentMessageType = z.infer<typeof AgentMessageTypeSchema>;

export const PostAgentMessageInputSchema = z.object({
  session_id: z.string().optional(),
  from: z.string().min(1),
  to: z.string().min(1),
  type: z.enum(['delegate', 'question', 'report', 'thought']),
  message: z.string().min(1),
  artifacts: z.array(z.string()).optional(),
});

export type PostAgentMessageInput = z.infer<typeof PostAgentMessageInputSchema>;

export const AgentEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  session_id: z.string(),
  from: z.string(),
  to: z.string(),
  type: AgentMessageTypeSchema,
  message: z.string(),
  artifacts: z.array(z.string()).optional(),
});

export type AgentEvent = z.infer<typeof AgentEventSchema>;

export const WatcherSettingsSchema = z.object({
  watchTargets: z.array(z.string().min(1)),
  ignorePatterns: z.array(z.string().min(1)),
});

export type WatcherSettings = z.infer<typeof WatcherSettingsSchema>;
