import type { LucideIcon } from 'lucide-react';

export type ModuleKey = 'vendor' | 'contract' | 'it' | 'fpa';

/** A table record. Values are strings to keep CSV import/export simple. */
export type Row = Record<string, string>;

/** 'checkbox' is stored as "Yes" / "No" (blank = not ticked), the same values as the Excel / SharePoint column. */
export type FieldType = 'text' | 'textarea' | 'select' | 'date' | 'number' | 'checkbox';

export interface ColumnDef {
  key: string;
  label: string;
  type?: FieldType;
  options?: string[];
  required?: boolean;
  /** Show numeric value as USD currency. */
  currency?: boolean;
  /** Render the value as a coloured status pill. */
  badge?: boolean;
  /** Offer a quick-filter dropdown in the table toolbar. */
  filterable?: boolean;
  /** Minimum column width in px. */
  width?: number;
  /** Optional column: hidden until switched on in Settings → Columns. */
  defaultHidden?: boolean;
  /** The value is a web address (e.g. the contract document in SharePoint): shown as a link that opens in a new tab. */
  url?: boolean;
  /**
   * The value identifies records in another workstream: shown as a link to the records there whose
   * `key` column has the same value (e.g. an application's CareSource SAP ID → that vendor's contracts).
   */
  linksTo?: { module: ModuleKey; key: string; label: string };
}

export interface Stat {
  label: string;
  value: string;
  hint?: string;
  tone?: 'brand' | 'green' | 'amber' | 'red' | 'blue';
}

/** How a workstream's data completeness is measured and shown. */
export interface CompletenessConfig {
  /** Fields that link a record to the rest of the data; a blank one counts as a "missing identifier" row. */
  identifierKeys: string[];
  /** Optional fields that don't count toward completeness. */
  exclude?: string[];
  /** 'bars' = every field as a bar (default); 'checklist' = fields grouped into collection requests. */
  view?: 'bars' | 'checklist';
  groups?: { title: string; hint?: string; fields: string[] }[];
  /** Recommended fixes shown on the dashboards: one per field, counted from blank records. */
  actions: { field: string; label: string }[];
}

export interface ModuleConfig {
  key: ModuleKey;
  title: string;
  path: string;
  icon: LucideIcon;
  description: string;
  idKey: string;
  nameKey: string;
  columns: ColumnDef[];
  stats: (rows: Row[]) => Stat[];
  completeness?: CompletenessConfig;
}

export type AuditAction = 'Edit' | 'Bulk Edit' | 'Import' | 'Reset' | 'Create' | 'Update' | 'Disable' | 'Enable' | 'Password reset';

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  module: string;
  action: AuditAction;
  recordId: string;
  details: string;
}

export type ImportMode = 'upsert' | 'replace';
