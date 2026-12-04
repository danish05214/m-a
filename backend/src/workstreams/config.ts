import type { ModuleKey } from '../types.js';

export interface WorkstreamSource {
  /** Spreadsheet in backend/mock-data. */
  file: string;
  /** Column (key) that uniquely identifies a record. */
  idKey: string;
  /** Columns that link a record to the rest of the data; a blank one counts as a "missing identifier" row. */
  identifierKeys: string[];
}

/** Kept in sync with idKey / completeness.identifierKeys in frontend/src/config/modules.ts. */
export const WORKSTREAMS: Record<ModuleKey, WorkstreamSource> = {
  vendor: { file: 'Vendor.xlsx', idKey: 'projectID', identifierKeys: ['acquiredCompanyVendorID', 'caresourceSAPID'] },
  contract: { file: 'Contract.xlsx', idKey: 'projectID', identifierKeys: ['caresourceSAPID', 'currentCareSourceVendorID'] },
  it: { file: 'Application.xlsx', idKey: 'projectID', identifierKeys: ['acquiredCompanyVendorID', 'vendorID'] },
  fpa: { file: 'FPA.xlsx', idKey: 'costId', identifierKeys: ['vendorId', 'costCenter'] },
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
