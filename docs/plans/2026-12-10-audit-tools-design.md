# Unified audit and independent tools

Keep upload, comparison summary, scan coverage, finding filters, and evidence details together on the Firmware audit dashboard. Legacy section routes redirect to this dashboard.

BOM Explorer is a separate workflow for one CycloneDX inventory. Users can load a file or sample, search identities and file locations, filter software/crypto/AI families, inspect component evidence, and review field completeness. Completeness counts do not imply vulnerabilities. Tables paginate at 50 entries; files are limited to 20 MB.

Audit History stores explicitly saved, named snapshots in localStorage. Reopening restores normalized findings, scope, and demo/upload provenance to the main audit. Store up to 20 snapshots, report storage failures, and ask for confirmation before removing one. Browser site-data removal clears history. Snapshots include evidence paths but not raw uploaded files.

Reuse the ResearchPage component and stylesheet from the user-owned ryopchan UI repo. Use the installed Untitled UI icon package; no website icon copying was performed.

Validation: production build and lint; browser verification of combined dashboard, snapshot save/reload/reopen, sample inventory, search, family filter, and evidence details.
