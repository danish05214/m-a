import type { ModuleKey } from '../types.js';

export type Row = Record<string, string>;

/** One workstream's data for the assistant (rows come from the server's store). */
export interface ChatModule {
  key: ModuleKey;
  title: string;
  idKey: string;
  nameKey: string;
  columns: { key: string; label: string }[];
  /** Fields that count toward completeness. */
  tracked: string[];
  identifierKeys: string[];
  rows: Row[];
  /** Record ID → when it was last changed in the app and by whom. */
  changes: Record<string, { at: string; by: string }>;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  page: { path: string; title: string };
  modules: ChatModule[];
}

export interface ChatLink {
  label: string;
  to: string;
}

export type ChatProvider = 'aava' | 'claude';

export interface ChatReply {
  reply: string;
  links: ChatLink[];
  provider: ChatProvider;
}

export interface FieldStat {
  key: string;
  label: string;
  filled: number;
  blank: number;
  pct: number;
}
