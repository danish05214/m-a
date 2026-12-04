# mock-data

Source spreadsheets for the workstream data. The server reads them **once**, the first time it
starts (or when an admin clicks **Reset sample data**), and saves the result to
`backend/data/workstreams.json`. After that, edits and imports made in the app are saved on the
server; these files are never changed by the app.

| File | Workstream | Record ID column |
|---|---|---|
| `Vendor.xlsx` | Vendor | Project ID |
| `Contract.xlsx` | Contract | Project ID |
| `Application.xlsx` | IT | Project ID |
| `FPA.xlsx` *(optional)* | FP&A | Cost Line ID |

- The first sheet of each file is read; row 1 must be the column headers.
- Each record needs a unique value in its record ID column.
- No `FPA.xlsx` yet, so FP&A uses generated sample data until one is added.

To load changed files: replace them here, then sign in as an admin and use
**Overall Completeness → Reset sample data** (this replaces all edits made in the app).
If you add, rename or remove columns, the app's column list in
`frontend/src/config/modules.ts` needs the same change.
