# excel — live Excel sync

Each workstream's Excel file lives in its folder (the sample files are here now — replace them with the real ones). `FPA/FPA.xlsx` was created from the app's generated FP&A sample data. While the backend is running it checks these
folders every few seconds (`EXCEL_POLL_SECONDS`, default 5) and applies any file that is added or saved.
Open app pages refresh by themselves within about 10 seconds.

| Folder | Workstream | Record ID column |
|---|---|---|
| `Vendor/` | Vendor | Project ID |
| `Contract/` | Contract | Project ID |
| `Application/` | IT | Project ID |
| `FPA/` | FP&A | Cost Line ID |

## Rules for the file
- `.xlsx` only. If a folder holds several, the most recently saved one is used. Excel's `~$…` lock files are ignored.
- The first sheet is read; row 1 must be the column headers (same headers as the files in `mock-data`).
- Every row needs a unique, non-blank value in its record ID column. A file that breaks this is **not applied**:
  the workstream keeps its current data and the backend log says what is wrong.

## Columns added for the SOT requirements (items 4–6)
These columns were added to the sample files and must be added to the SharePoint lists with the **same names**, because the
app finds a column by its header. Where a list already had a column for a requirement, that column is used rather than a new one.

| List | New columns | Existing columns used |
|---|---|---|
| Contract | Vendor Name, Current CareSource Vendor, CareSource Cost Center Code, CareSource General Ledger Code, CareSource Business Owner (the Contract list now holds only the 56 fields of the Contract field list) | Auto Renewal, Expiration Term Type, Notice Period (structured renewal terms); File Name |
| Vendor | TO BE Vendor Type, Outcomes (the Vendor list now holds only the 16 fields of the Vendor field list) | CareSource / Acquired Company Business Owner |
| Application | CareSource SAP ID (links the app to its vendor and contracts), plus the IT field list columns not in the export (the Application list now holds only the IT field list, rows 3–158) | Decom End Date (decommission target date), Acquired Company Vendor ID (link to the vendor) |

Paid in Full is a checkbox in the app, stored as Yes / No. Dates as YYYY-MM-DD.

The values in the sample files are made up from other columns in the same lists.If a list export doesn't have one of these columns yet, the app adds it empty (`addedHeaders` in `src/workstreams/config.ts`),
so it can still be filled in the app.

## What a sync changes
Each save is compared with the previously synced version of the file, and only what changed in Excel is applied:
- A cell changed in Excel overwrites the app's value (Excel wins).
- Cells not changed in Excel keep any edit made in the app.
- Rows added in Excel are added; **rows deleted from Excel are deleted in the app**.
- Changes made in the app are **not** written back to the Excel file.

The first time a folder is synced, edits already made in the app are kept (the file is compared with the version the app was loaded from).
**Reset sample data** (admin) reloads everything from these files and discards edits made in the app.

New columns in Excel are stored, but the app only shows columns listed in `frontend/src/config/modules.ts`.

Use a different folder with `EXCEL_DIR` in `backend/.env`. This folder can be synced with OneDrive / SharePoint.

These files are tracked in Git. Before committing real business data, consider adding `excel/**/*.xlsx` to `backend/.gitignore`.
