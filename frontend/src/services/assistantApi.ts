import type { ModuleKey } from '../types';
import { apiRequest } from './authApi';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
export interface ChatLink {
  label: string;
  to: string;
}
export interface ChatReply {
  reply: string;
  links: ChatLink[];
  provider: 'aava' | 'claude';
}
export interface AssistantStatus {
  ready: boolean;
  provider: 'aava' | 'claude' | null;
}
export interface ChatModule {
  key: ModuleKey;
  title: string;
  idKey: string;
  nameKey: string;
  columns: { key: string; label: string }[];
  tracked: string[];
  identifierKeys: string[];
}

/**
 * Assistant API (Q&A over the user's workstreams). The browser sends the conversation and which columns
 * each workstream has; the server adds the rows from its own store, for the workstreams this user may open.
 */
export const assistantApi = {
  status: () => apiRequest<AssistantStatus>('/chat'),
  ask: (messages: ChatMessage[], page: { path: string; title: string }, modules: ChatModule[]) =>
    apiRequest<ChatReply>('/chat', { method: 'POST', body: JSON.stringify({ messages, page, modules }) }),
};
