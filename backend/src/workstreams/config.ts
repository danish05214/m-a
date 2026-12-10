import type { ModuleKey } from '../types.js';

export interface WorkstreamSource {
  /** Spreadsheet name (looked for in backend/excel/<excelFolder>, then backend/mock-data). */
  file: string;
  /** Folder in backend/excel whose .xlsx is synced live into this workstream. */
  excelFolder?: string;
  /** Spreadsheet header → column key, for headers whose key doesn't follow toKey() (e.g. "Cost Line ID" → costId). */
  headerKeys?: Record<string, string>;
  /** Column (key) that uniquely identifies a record. */
  idKey: string;
  /** Columns that link a record to the rest of the data; a blank one counts as a "missing identifier" row. */
  identifierKeys: string[];
  /**
   * SharePoint list columns added for the SOT requirements (items 4–6), by header. They are in the
   * backend/excel files; if a list export doesn't have one yet, it is added empty so it can still be edited in the app.
   */
  addedHeaders?: string[];
}

/** Kept in sync with idKey / completeness.identifierKeys in frontend/src/config/modules.ts. */
export const WORKSTREAMS: Record<ModuleKey, WorkstreamSource> = {
  vendor: {
    file: 'Vendor.xlsx',
    excelFolder: 'Vendor',
    idKey: 'projectID',
    identifierKeys: ['acquiredCompanyVendorID', 'caresourceSAPID'],
    addedHeaders: ['TO BE Vendor Type', 'Outcomes'],
  },
  contract: {
    file: 'Contract.xlsx',
    excelFolder: 'Contract',
    idKey: 'projectID',
    identifierKeys: ['caresourceSAPID'],
    addedHeaders: ['Vendor Name', 'Current CareSource Vendor', 'CareSource Cost Center Code', 'CareSource General Ledger Code', 'CareSource Business Owner'],
  },
  it: {
    file: 'Application.xlsx',
    excelFolder: 'Application',
    idKey: 'projectID',
    identifierKeys: ['acquiredCompanyVendorID'],
    addedHeaders: [
      'Alias', 'Service Type', 'Target State', 'Description', 'Comments/Notes/Reference and Historical Comments', 'Deadline', 'Notes',
      'Expiration Term Type', 'Document Link', 'CS IT Owner Rationale', 'Triage Notes & Assumptions', 'Early Integration Rating',
      'Expiration Date', 'Acquired Company IT Owner',
      'Vendor Invoice Frequency', 'Placeholder on Payment Details', 'Paid in Full', 'Labor/Non-Labor/Both',
      'CareSource SAP ID'],
  },
  fpa: {
    file: 'FPA.xlsx',
    excelFolder: 'FPA',
    idKey: 'costId',
    identifierKeys: ['vendorId', 'costCenter'],
    headerKeys: {
      'Cost Line ID': 'costId',
      'Acquired Company Vendor ID': 'vendorId',
      'Annual Budget': 'budget',
      'Actual Spend': 'actual',
      'Finance Owner': 'owner',
      'Q4 Forecast': 'forecast',
    },
  },
};

/**
 * Column key from a spreadsheet header: "CareSource SAP ID" → "caresourceSAPID", "CRW#" → "crw".
 * The frontend's column keys are written with the same rule.
 */
export function toKey(header: string): string {
  const words = header.replace(/[^A-Za-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return 'column';
  return words[0]!.toLowerCase() + words.slice(1).map((w) => w[0]!.toUpperCase() + w.slice(1)).join('');
}
