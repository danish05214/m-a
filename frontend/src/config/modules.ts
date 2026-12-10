import { BadgeDollarSign, FileText, History, Laptop, UserCog, Users, type LucideIcon } from 'lucide-react';
import type { ColumnDef, ModuleConfig, ModuleKey, Row } from '../types';
import { formatCompactCurrency } from '../utils/format';

const count = (rows: Row[], key: string, value: string) => rows.filter((r) => r[key] === value).length;
const sum = (rows: Row[], key: string) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '0%');

/** Records whose date (YYYY-MM-DD) falls between today and `days` from now. */
const dueWithin = (rows: Row[], key: string, days: number) => {
  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  return rows.filter((r) => (r[key] ?? '') >= today && (r[key] ?? '') <= until).length;
};

/*
 * Vendor, Contract and IT columns come from the spreadsheets in backend/excel
 * (Vendor.xlsx, Contract.xlsx, Application.xlsx). Keys are the header in camelCase, the same rule the
 * server uses (backend/src/workstreams/config.ts). All spreadsheet columns are shown, grouped with related
 * columns; users can hide any of them in Settings → Columns. Columns added for SOT items 4–6 are also listed
 * in WORKSTREAMS[…].addedHeaders on the server.
 * FP&A comes from backend/excel/FPA/FPA.xlsx; its keys differ from the camelCase rule and are mapped
 * per header in WORKSTREAMS.fpa.headerKeys (backend/src/workstreams/config.ts).
 */
export const MODULES: Record<ModuleKey, ModuleConfig> = {
  vendor: {
    key: 'vendor',
    title: 'Vendor',
    path: '/vendor',
    icon: Users,
    description: 'Vendors, owners, spend and status (from Vendor.xlsx)',
    idKey: 'projectID',
    nameKey: 'vendorName',
    completeness: {
      identifierKeys: ['acquiredCompanyVendorID', 'caresourceSAPID'],
      actions: [
        { field: 'caresourceBusinessOwner', label: 'Assign a CareSource business owner' },
        { field: 'acquiredCompanyBusinessOwner', label: 'Assign an acquired-company business owner' },
        { field: 'sprint', label: 'Assign vendors to a sprint' },
        { field: 'caresourceSAPID', label: 'Add missing CareSource SAP IDs' },
      ],
    },
    columns: [
      // Only the fields on the Vendor field list (Fields Consolidated rows 3–18), in that order
      { key: 'projectID', label: "Project ID", required: true, width: 100 },
      { key: 'acquiredCompanyVendorID', label: "Acquired Company Vendor ID", width: 220 },
      { key: 'caresourceSAPID', label: "CareSource SAP ID", width: 156 },
      { key: 'vendorName', label: "Vendor Name", required: true, width: 210 },
      { key: 'vendorType', label: "Vendor Type", type: 'select', options: ["BPO", "Cloud Hosting", "Consulting", "Data Processing", "Hardware Supplier", "IT Services", "Managed Services", "Medical Services", "Printing/Mailing", "Professional Services", "Software License", "Staffing", "Telecom"], filterable: true, width: 108 },
      { key: 'toBEVendorType', label: "TO BE Vendor Type", width: 172 },
      { key: 'descriptionOfServices', label: "Description of Services", type: 'textarea', width: 240 },
      { key: 'active', label: "Active (Y/N)", type: 'select', options: ["Yes", "No"], badge: true, filterable: true, width: 120 },
      { key: 'medicalExpense', label: "Admin or Medical Expense", type: 'select', options: ["Admin Expense", "Medical Expense"], filterable: true, width: 200 },
      { key: 'acquiredCompanyBusinessOwner', label: "Acquired Company Business Owner", width: 220 },
      { key: 'caresourceBusinessOwner', label: "CareSource Business Owner", width: 220 },
      { key: 'annualSpendAmount', label: "Vendor Annual Spend Amount", type: 'number', currency: true, width: 220 },
      { key: 'vendorMonthlySpendAmount', label: "Vendor Monthly Spend Amount", type: 'number', currency: true, width: 220 },
      { key: 'sprint', label: "Sprint", type: 'select', options: ["Sprint 1", "Sprint 2", "Sprint 3", "Sprint 4", "Sprint 5", "Sprint 6", "Sprint 7", "Sprint 8", "Sprint 9", "Sprint 10", "Sprint 11", "Sprint 12"], width: 100 },
      { key: 'currentCareSourceVendor', label: "Current CareSource Vendor Y/N", type: 'select', options: ["Yes", "No"], width: 220 },
      { key: 'outcomes', label: "Outcomes", type: 'textarea', width: 240 },
    ],
    stats: (rows) => [
      { label: 'Total vendors', value: String(rows.length), tone: 'brand' },
      { label: 'Active', value: String(count(rows, 'active', 'Yes')), hint: pct(count(rows, 'active', 'Yes'), rows.length) + ' of total', tone: 'green' },
      { label: 'Medical expense', value: String(count(rows, 'medicalExpense', 'Medical Expense')), hint: 'vendors', tone: 'blue' },
      { label: 'Annual spend', value: formatCompactCurrency(sum(rows, 'annualSpendAmount')), tone: 'amber' },
    ],
  },
  contract: {
    key: 'contract',
    title: 'Contract',
    path: '/contract',
    icon: FileText,
    description: 'Contracts, PHI and BAA status, dispositions and terms (from Contract.xlsx)',
    idKey: 'projectID',
    nameKey: 'supplier',
    completeness: {
      identifierKeys: ['caresourceSAPID'],
      exclude: ['notes'],
      actions: [
        { field: 'reason', label: 'Record the reason for each disposition' },
        { field: 'expirationDate', label: 'Backfill missing expiration dates' },
        { field: 'acquiredCompanyBusinessOwner', label: 'Assign a business owner' },
        { field: 'baa', label: 'Confirm whether a BAA is in place' },
        { field: 'caresourceBusinessOwner', label: 'Assign a CareSource owner' },
      ],
    },
    // Only the fields on the Contract field list (Fields Consolidated rows 3–146), in that order.
    columns: [
      { key: 'projectID', label: "Project ID", required: true, width: 100 }, // 3 #
      { key: 'caresourceSAPID', label: "CareSource SAP ID", width: 156 }, // 5
      { key: 'vendorName', label: "Vendor Name", width: 210 }, // 6
      { key: 'acquiredCompanyBusinessOwner', label: "Acquired Company Business Owner", width: 220 }, // 12
      { key: 'caresourceBusinessOwner', label: "CareSource Business Owner", width: 220 }, // 13
      { key: 'sprint', label: "Sprint", type: 'select', options: ["Sprint 1", "Sprint 2", "Sprint 3", "Sprint 4", "Sprint 5", "Sprint 6", "Sprint 7", "Sprint 8", "Sprint 9", "Sprint 10", "Sprint 11", "Sprint 12"], width: 100 }, // 16
      { key: 'currentCareSourceVendor', label: "Current CareSource Vendor", type: 'select', options: ["Yes", "No"], width: 220 }, // 17
      { key: 'supplier', label: "Supplier", required: true, width: 210 }, // 19
      { key: 'inAriba', label: "In Ariba", type: 'select', options: ["Yes", "No"], width: 100 }, // 99
      { key: 'hierarchicalType', label: "Hierarchical Type", type: 'select', options: ["Child", "Parent", "Standalone"], width: 156 }, // 100
      { key: 'parentAgreement', label: "Parent Agreement", width: 148 }, // 101
      { key: 'notes', label: "Notes", type: 'textarea', width: 240 }, // 102
      { key: 'existingVendorUsedForSameService', label: "Existing Vendor Used For Same Service", type: 'select', options: ["Yes", "No"], width: 220 }, // 103
      { key: 'contractSpendOver500KAnnually', label: "Contract Spend Over 500K Annually", type: 'select', options: ["Yes", "No"], width: 220 }, // 104
      { key: 'sharingMemberPHIWithVendor', label: "Sharing Member PHI With Vendor", type: 'select', options: ["Yes", "No"], filterable: true, width: 220 }, // 105
      { key: 'baa', label: "BAA", type: 'select', options: ["Yes", "No"], badge: true, width: 100 }, // 106
      { key: 'disposition', label: "Disposition", type: 'select', options: ["Consolidate", "Migrate", "Replace", "Retain", "Retire", "TBD"], badge: true, filterable: true, width: 108 }, // 107
      { key: 'reason', label: "Reason", type: 'select', options: ["Better pricing available", "Business as usual", "Compliance requirement", "Consolidating vendors", "Merging into parent agreement", "Service no longer needed"], width: 100 }, // 108
      { key: 'crw', label: "CRW#", width: 100 }, // 109 Ariba CRW #
      { key: 'onceLoaded', label: "Once Loaded", type: 'select', options: ["Yes", "No"], width: 108 }, // 110
      { key: 'csPreferredVendor', label: "CS Preferred Vendor", type: 'select', options: ["Yes", "No"], width: 172 }, // 111
      { key: 'delegated', label: "Delegated", type: 'select', options: ["Yes", "No"], width: 100 }, // 112
      { key: 'willCSDataTransferredToVendor', label: "Will CS Data Transferred To Vendor", type: 'select', options: ["Yes", "No"], width: 220 }, // 113
      { key: 'regulatoryAddendums', label: "Regulatory Addendums", type: 'select', options: ["Yes", "No"], width: 180 }, // 114
      { key: 'slaInContract', label: "SLA In Contract", type: 'select', options: ["Yes", "No"], width: 140 }, // 115
      { key: 'stateNotification', label: "State Notification", type: 'select', options: ["Yes", "No"], width: 164 }, // 116
      { key: 'stateApprovedNoticePeriod', label: "State Approved Notice Period", type: 'select', options: ["30 days", "45 days", "60 days", "90 days", "N/A"], width: 220 }, // 117
      { key: 'caresourceCostCenterCode', label: "CareSource Cost Center Code", width: 220 }, // 118
      { key: 'caresourceGeneralLedgerCode', label: "CareSource General Ledger Code", width: 240 }, // 119
      { key: 'sharedContract', label: "Shared Contract", type: 'select', options: ["Yes", "No"], width: 140 }, // 120
      { key: 'fileName', label: "File Name", width: 100 }, // 121
      { key: 'pages', label: "Pages", type: 'number', width: 100 }, // 122
      { key: 'titles', label: "Titles", type: 'select', options: ["Amendment No. 1", "Business Associate Agreement", "Master Service Agreement", "Order Form", "Statement of Work"], width: 100 }, // 123
      { key: 'filledTitle', label: "Filled Title", type: 'select', options: ["Yes", "No"], width: 116 }, // 124
      { key: 'descriptionOfService', label: "Description Of Service", type: 'textarea', width: 240 }, // 125
      { key: 'amount', label: "Amount", type: 'number', currency: true, width: 100 }, // 126
      { key: 'newAnnualAmountCompletedBySourcing', label: "New Annual Amount Completed By Sourcing", type: 'number', currency: true, width: 220 }, // 127
      { key: 'annualAmountSpend', label: "Annual Amount Spend", type: 'number', currency: true, width: 172 }, // 128
      { key: 'commodity', label: "Commodity", type: 'select', options: ["Claims Processing", "Cloud/Infrastructure", "Consulting", "Facilities", "Hardware", "Medical Supplies", "Professional Services", "Software", "Staffing", "Telecom"], width: 100 }, // 129
      { key: 'contractType', label: "Contract Type", type: 'select', options: ["Amendment", "Business Associate Agreement", "Data Use Agreement", "Master Service Agreement", "Purchase Order", "Renewal Agreement", "Software License Agreement", "Statement of Work"], filterable: true, width: 124 }, // 130
      { key: 'expirationTermType', label: "Expiration Term Type", type: 'select', options: ["Auto-Renew", "Evergreen", "Fixed Term", "Month-to-Month"], width: 180 }, // 131
      { key: 'autoRenewal', label: "Auto Renewal", type: 'select', options: ["Yes", "No"], width: 116 }, // 132
      { key: 'maxAutorenewalsAlloweded', label: "Max Autorenewals Alloweded", type: 'select', options: ["0", "1", "2", "3", "Unlimited"], width: 220 }, // 133
      { key: 'effectiveDate', label: "Effective Date", type: 'date', width: 132 }, // 134
      { key: 'expirationDate', label: "Expiration Date", type: 'date', width: 140 }, // 135
      { key: 'aareteExpirationDate', label: "Aarete Expiration Date", type: 'date', width: 196 }, // 136
      { key: 'noticePeriod', label: "Notice Period", type: 'select', options: ["120 days", "30 days", "60 days", "90 days"], width: 124 }, // 137
      { key: 'terminationClauses', label: "Termination Clauses", type: 'select', options: ["None Specified", "Termination for Cause", "Termination for Convenience", "Termination for Convenience and Cause"], width: 172 }, // 138
      { key: 'terminationSectionNumber', label: "Termination Section Number", width: 220 }, // 139
      { key: 'terminationCosts', label: "Termination Costs", type: 'number', currency: true, width: 156 }, // 140
      { key: 'dateContractLetterSent', label: "Date Contract Letter Sent", width: 220 }, // 141
      { key: 'vendorContact', label: "Vendor Contact", width: 132 }, // 142
      { key: 'vendorContractAddress', label: "Vendor Contract Address", type: 'textarea', width: 240 }, // 143
      { key: 'region', label: "Region", type: 'select', options: ["Midwest", "National", "Northeast", "Southeast", "Southwest", "West"], width: 100 }, // 144
      { key: 'contractStatus', label: "Contract Status", type: 'select', options: ["Active", "Expired", "In Negotiation", "Pending Renewal", "Terminated"], badge: true, filterable: true, width: 140 }, // 145
      { key: 'masterRecord', label: "Master Record", type: 'select', options: ["Yes", "No"], width: 124 }, // 146
    ],
    stats: (rows) => {
      const phiNoBaa = rows.filter((r) => r.sharingMemberPHIWithVendor === 'Yes' && r.baa === 'No').length;
      return [
        { label: 'Total contracts', value: String(rows.length), tone: 'brand' },
        { label: 'PHI shared, no BAA', value: String(phiNoBaa), hint: 'Need a signed BAA', tone: phiNoBaa ? 'red' : 'green' },
        { label: 'Expiring ≤ 180 days', value: String(dueWithin(rows, 'expirationDate', 180)), hint: 'Review renewal terms', tone: 'amber' },
        { label: 'Annual spend', value: formatCompactCurrency(sum(rows, 'annualAmountSpend')), tone: 'blue' },
      ];
    },
  },
  it: {
    key: 'it',
    title: 'IT',
    path: '/it',
    icon: Laptop,
    description: 'Applications, PHI, data handling and dispositions (from Application.xlsx)',
    idKey: 'projectID',
    nameKey: 'appName',
    completeness: {
      identifierKeys: ['acquiredCompanyVendorID'],
      actions: [
        { field: 'encryptionMethod', label: 'Document the encryption method' },
        { field: 'whoCanAccessVendorData', label: 'Document who can access vendor data' },
        { field: 'decomOwnerOrContact', label: 'Assign a decommission owner' },
        { field: 'caresourceSAPID', label: 'Link applications to a vendor SAP ID' },
      ],
    },
    columns: [
      // Only the fields on the IT field list (Fields Consolidated rows 3–158, struck-through rows included), in that order.
      { key: 'projectID', label: "Project ID", required: true, width: 100 }, // 3
      { key: 'acquiredCompanyVendorID', label: "Acquired Company Vendor ID", linksTo: { module: 'vendor', key: 'acquiredCompanyVendorID', label: 'vendor' }, width: 220 }, // 4
      { key: 'caresourceSAPID', label: "CareSource SAP ID", linksTo: { module: 'contract', key: 'caresourceSAPID', label: 'contract' }, width: 156 }, // 5
      { key: 'vendorName', label: "Vendor Name", width: 210 }, // 6
      { key: 'vendorType', label: "Vendor Type", type: 'select', options: ["Contract", "Payee", "Provider"], width: 108 }, // 7
      { key: 'active', label: "Active", type: 'select', options: ["Yes", "No"], badge: true, width: 100 }, // 10
      { key: 'adminOrMedicalExpense', label: "Admin or Medical Expense", type: 'select', options: ["Admin Expense", "Medical Expense"], width: 212 }, // 11
      { key: 'acquiredCompanyBusinessOwner', label: "Acquired Company Business Owner", width: 220 }, // 12
      { key: 'caresourceBusinessOwner', label: "CareSource Business Owner", width: 220 }, // 13
      { key: 'sprint', label: "Sprint", type: 'select', options: ["Sprint 1", "Sprint 2", "Sprint 3", "Sprint 4", "Sprint 5", "Sprint 6", "Sprint 7", "Sprint 8", "Sprint 9", "Sprint 10", "Sprint 11", "Sprint 12"], width: 100 }, // 16
      { key: 'alias', label: "Alias", width: 156 }, // 20
      { key: 'serviceType', label: "Service Type", width: 156 }, // 71
      { key: 'appName', label: "App Name", required: true, width: 210 }, // 72 Name
      { key: 'targetState', label: "Target State", width: 172 }, // 73
      { key: 'caresourceCapability', label: "CareSource Capability", type: 'select', options: ["Care Management", "Claims Management", "Compliance", "Data & Analytics", "Finance", "Human Resources", "IT Infrastructure", "Member Services", "Provider Network", "Sales & Marketing"], width: 188 }, // 74 Capability
      { key: 'applicationDisposition', label: "Application Disposition", type: 'select', options: ["Consolidate", "Migrate", "Replace", "Retain", "Retire", "TBD"], badge: true, filterable: true, width: 204 }, // 75 Disposition
      { key: 'dateToBeMigrated', label: "Date To Be Migrated", type: 'date', width: 172 }, // 76
      { key: 'decomEndDate', label: "Decom End Date", type: 'date', width: 140 }, // 77 = decommission target date (SOT item 6)
      { key: 'description', label: "Description", type: 'textarea', width: 240 }, // 78
      { key: 'deploymentModel', label: "Deployment Model", type: 'select', options: ["Cloud", "OnPrep", "SaaS"], filterable: true, width: 148 }, // 79
      { key: 'commentsNotesReferenceAndHistoricalComments', label: "Comments/Notes/Reference and Historical Comments", type: 'textarea', width: 280 }, // 80
      { key: 'decommissionInScopeVendor', label: "Decommission in Scope Vendor", type: 'select', options: ["Yes", "No"], width: 220 }, // 81
      { key: 'outboundDataNeeds', label: "Outbound Data Needs", type: 'select', options: ["Yes", "No"], width: 172 }, // 82 (struck through)
      { key: 'inboundDataNeeds', label: "Inbound Data Needs", type: 'select', options: ["Yes", "No"], width: 164 }, // 83 (struck through)
      { key: 'isThereAnyAIOrMachineLearning', label: "Is There Any AI or Machine Learning", type: 'select', options: ["Yes", "No"], width: 220 }, // 84
      { key: 'dataIncludePHI', label: "Data Include PHI", type: 'select', options: ["Yes", "No"], badge: true, filterable: true, width: 148 }, // 85
      { key: 'typesOfPHI', label: "Types Of PHI", type: 'select', options: ["Behavioral Health Records", "Claims Data", "Diagnosis Codes", "Lab Results", "N/A", "Name, DOB, SSN", "Prescription History"], width: 116 }, // 86
      { key: 'historicalDataNeeds', label: "Historical Data Needs", type: 'select', options: ["Yes", "No"], width: 188 }, // 87
      { key: 'sourceDataLocation', label: "Source Data Location", type: 'select', options: ["AWS GovCloud", "AWS US-East-1", "Azure East US 2", "GCP us-central1", "On-Prem Columbus DC", "Vendor Managed Data Center"], width: 180 }, // 88 (struck through)
      { key: 'destinationDataLocation', label: "Destination Data Location", type: 'select', options: ["AWS GovCloud", "AWS US-East-1", "Azure East US 2", "GCP us-central1", "On-Prem Columbus DC", "Vendor Managed Data Center"], width: 220 }, // 89 (struck through)
      { key: 'amountOfDataRetained', label: "Amount of Data Retained", type: 'select', options: ["1 years", "10 years", "2 years", "3 years", "5 years", "7 years"], width: 204 }, // 90 (struck through)
      { key: 'vendorChargeToSendShareArchive', label: "Vendor Charge To Send/Share Archive", type: 'select', options: ["Yes", "No"], width: 220 }, // 91
      { key: 'methodDataWillBeSent', label: "Method Data Will Be Sent", type: 'select', options: ["API/REST", "Direct DB Connection", "Managed File Transfer", "SFTP", "Secure Email", "VPN Tunnel"], width: 212 }, // 92 (struck through)
      { key: 'encryptionMethod', label: "Encryption Method", type: 'select', options: ["AES-256", "N/A", "PGP", "SFTP with AES-256", "TLS 1.2", "TLS 1.3"], width: 156 }, // 93 (struck through)
      { key: 'datePhysicalDataSent', label: "Date Physical Data Sent", type: 'date', width: 204 }, // 94 (struck through)
      { key: 'whereWillDataBeStoreCS', label: "Where Will Data be Store:CS", type: 'select', options: ["AWS GovCloud", "AWS US-East-1", "Azure East US 2", "GCP us-central1", "On-Prem Columbus DC", "Vendor Managed Data Center"], width: 220 }, // 95 (struck through)
      { key: 'whoCanAccessVendorData', label: "Who Can Access Vendor Data", type: 'select', options: ["All Authorized Staff", "Business Owner + IT", "IT Security Team", "Restricted - Named Individuals", "Vendor Admins Only"], width: 220 }, // 96 (struck through)
      { key: 'decomOwnerOrContact', label: "Decom Owner or Contact", width: 196 }, // 97
      { key: 'deadline', label: "Deadline", type: 'date', width: 120 }, // 98
      { key: 'notes', label: "Notes", type: 'textarea', width: 240 }, // 102
      { key: 'descriptionOfService', label: "Description Of Service", type: 'textarea', width: 240 }, // 125 Description of Services
      { key: 'expirationTermType', label: "Expiration Term Type", type: 'select', options: ["Auto-Renew", "Evergreen", "Fixed Term", "Month-to-Month"], width: 180 }, // 131
      { key: 'effectiveDate', label: "Effective Date", type: 'date', width: 132 }, // 134
      { key: 'expirationDate', label: "Expiration Date", type: 'date', width: 140 }, // 135
      { key: 'contractNoticePeriod', label: "Contract Notice Period", type: 'select', options: ["30 days", "60 days", "90 days"], width: 196 }, // 137 NoticePeriod
      { key: 'documentLink', label: "Document Link", url: true, width: 220 }, // 147
      { key: 'itContract', label: "IT Contract", type: 'select', options: ["Yes", "No"], width: 108 }, // 148
      { key: 'csITOwner', label: "CS IT Owner", width: 108 }, // 149
      { key: 'csITOwnerRationale', label: "CS IT Owner Rationale", type: 'textarea', width: 240 }, // 150
      { key: 'triageNotesAssumptions', label: "Triage Notes & Assumptions", type: 'textarea', width: 240 }, // 151
      { key: 'earlyIntegrationRating', label: "Early Integration Rating", width: 196 }, // 152
      { key: 'acquiredCompanyITOwner', label: "Acquired Company IT Owner", width: 220 }, // 153
      { key: 'contractCost', label: "Contract Cost", type: 'number', currency: true, width: 124 }, // 154
      { key: 'totalSpendByYear', label: "Total Spend By Year", type: 'number', currency: true, width: 172 }, // 155
      { key: 'vendorInvoiceFrequency', label: "Vendor Invoice Frequency", type: 'select', options: ["Monthly", "Quarterly", "Semi-Annually", "Annually", "One-Time", "As Needed"], width: 200 }, // 156
      { key: 'placeholderOnPaymentDetails', label: "Placeholder on Payment Details", type: 'textarea', width: 240 }, // 157
      { key: 'paidInFull', label: "Paid in Full", type: 'checkbox', width: 120 }, // 157
      { key: 'laborNonLaborBoth', label: "Labor/Non-Labor/Both", type: 'select', options: ["Labor", "Non-Labor", "Both"], filterable: true, width: 196 }, // 158
    ],
    stats: (rows) => [
      { label: 'Applications', value: String(rows.length), tone: 'brand' },
      { label: 'Hold PHI', value: String(count(rows, 'dataIncludePHI', 'Yes')), hint: pct(count(rows, 'dataIncludePHI', 'Yes'), rows.length) + ' of applications', tone: 'red' },
      { label: 'Decommission in scope', value: String(count(rows, 'decommissionInScopeVendor', 'Yes')), tone: 'amber' },
      { label: 'Total spend / year', value: formatCompactCurrency(sum(rows, 'totalSpendByYear')), tone: 'blue' },
    ],
  },
  fpa: {
    key: 'fpa',
    title: 'FP&A',
    path: '/fpa',
    icon: BadgeDollarSign,
    description: 'Budgets, actual spend and synergy targets by vendor.',
    idKey: 'costId',
    nameKey: 'costCenter',
    completeness: {
      identifierKeys: ['vendorId', 'costCenter'],
      exclude: ['notes'],
      view: 'checklist',
      groups: [
        { title: 'Spend & forecast', hint: 'Unlocks spend, variance and synergy totals', fields: ['budget', 'actual', 'forecast', 'synergyTarget'] },
        { title: 'Accounting', hint: 'Needed to post spend to the right ledger', fields: ['costCenter', 'glAccount', 'category', 'fiscalYear'] },
        { title: 'Ownership & links', hint: 'Who is accountable, and which vendor it belongs to', fields: ['owner', 'vendorId'] },
      ],
      actions: [
        { field: 'glAccount', label: 'Map cost lines to a GL account' },
        { field: 'forecast', label: 'Add Q4 forecasts' },
        { field: 'synergyTarget', label: 'Set synergy targets' },
        { field: 'owner', label: 'Assign a finance owner' },
      ],
    },
    columns: [
      { key: 'costId', label: 'Cost Line ID', required: true, width: 110 },
      { key: 'vendorId', label: 'Acquired Company Vendor ID', width: 150 },
      { key: 'costCenter', label: 'Cost Center', width: 110 },
      { key: 'category', label: 'Category', type: 'select', options: ['Software', 'Hardware', 'Services', 'Medical', 'Facilities'], filterable: true, width: 110 },
      { key: 'fiscalYear', label: 'Fiscal Year', type: 'select', options: ['FY2025', 'FY2026', 'FY2027'], filterable: true, width: 100 },
      { key: 'budget', label: 'Annual Budget', type: 'number', currency: true, width: 120 },
      { key: 'actual', label: 'Actual Spend', type: 'number', currency: true, width: 120 },
      { key: 'synergyTarget', label: 'Synergy Target', type: 'number', currency: true, width: 120 },
      { key: 'owner', label: 'Finance Owner', width: 140 },
      { key: 'glAccount', label: 'GL Account', width: 110, defaultHidden: true },
      { key: 'forecast', label: 'Q4 Forecast', type: 'number', currency: true, width: 120, defaultHidden: true },
      { key: 'notes', label: 'Notes', type: 'textarea', width: 220, defaultHidden: true },
    ],
    stats: (rows) => {
      const budget = sum(rows, 'budget');
      const actual = sum(rows, 'actual');
      return [
        { label: 'Total budget', value: formatCompactCurrency(budget), tone: 'brand' },
        { label: 'Actual spend', value: formatCompactCurrency(actual), hint: pct(actual, budget) + ' of budget', tone: 'blue' },
        { label: 'Variance', value: formatCompactCurrency(budget - actual), hint: budget - actual >= 0 ? 'Under budget' : 'Over budget', tone: budget - actual >= 0 ? 'green' : 'red' },
        { label: 'Synergy target', value: formatCompactCurrency(sum(rows, 'synergyTarget')), tone: 'amber' },
      ];
    },
  },
};

export const MODULE_LIST = Object.values(MODULES);

export const AUDIT_COLUMNS: ColumnDef[] = [
  { key: 'timestamp', label: 'When', width: 170 },
  { key: 'user', label: 'User', width: 160 },
  { key: 'module', label: 'Module', type: 'select', options: ['Vendor', 'Contract', 'IT', 'FP&A', 'Users', 'All'], filterable: true, width: 100 },
  { key: 'action', label: 'Action', type: 'select', options: ['Edit', 'Bulk Edit', 'Import', 'Reset', 'Create', 'Update', 'Disable', 'Enable', 'Password reset'], filterable: true, width: 130 },
  { key: 'recordId', label: 'Record', width: 110 },
  { key: 'details', label: 'Change details', width: 380 },
];

/** User Management table (admin only). */
export const USER_COLUMNS: ColumnDef[] = [
  { key: 'name', label: 'Name', width: 210 },
  { key: 'username', label: 'User name', width: 130 },
  { key: 'email', label: 'Email', width: 210 },
  { key: 'accessLevel', label: 'Access level', type: 'select', options: ['Administrator', 'Editor', 'Viewer'], badge: true, filterable: true, width: 130 },
  { key: 'workstreams', label: 'Workstreams', width: 210 },
  { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Disabled'], badge: true, filterable: true, width: 100 },
  { key: 'lastLogin', label: 'Last sign-in', width: 130 },
  { key: 'department', label: 'Department', width: 160 },
  { key: 'designation', label: 'Designation', width: 170, defaultHidden: true },
  { key: 'employeeId', label: 'Employee ID', width: 110, defaultHidden: true },
  { key: 'location', label: 'Location', width: 130, defaultHidden: true },
  { key: 'createdAt', label: 'Created', width: 160, defaultHidden: true },
  { key: 'createdBy', label: 'Created by', width: 130, defaultHidden: true },
];

/** Every page whose table columns can be configured in Settings. */
export type ColumnPageKey = ModuleKey | 'audit' | 'users';
export interface ColumnPage {
  key: ColumnPageKey;
  title: string;
  icon: LucideIcon;
  columns: ColumnDef[];
  /** Column that can never be hidden (record identifier). */
  lockedKey: string;
}

export const COLUMN_PAGES: ColumnPage[] = [
  ...MODULE_LIST.map((m) => ({ key: m.key, title: m.title, icon: m.icon, columns: m.columns, lockedKey: m.idKey })),
  { key: 'audit', title: 'Audit Logs', icon: History, columns: AUDIT_COLUMNS, lockedKey: 'timestamp' },
  { key: 'users', title: 'User Management', icon: UserCog, columns: USER_COLUMNS, lockedKey: 'name' },
];

/** Route of each configurable page. */
export const columnPagePath = (key: ColumnPageKey) => (key === 'audit' ? '/audit-logs' : key === 'users' ? '/users' : MODULES[key].path);
