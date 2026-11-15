# prompts.md · delivery and verification

Verified on 16 November 2026. Work is local to this repository; no hosted site or
database was published. Fictional restaurant information was authorized by the
user and is explicitly labeled in demo mode and the RAG source pack.

## Prompt completion

1. **Error log:** `faced_errors.md` records observed historical errors and the
   errors found during this implementation, with concise corrections.
2. **Frontend:** `chhiwa-web/` implements the PEN visual direction and customer,
   chatbot and staff flows supported by the existing API. Initial frontend commit:
   `adeb7ed`. Later fixes and tests are committed separately.
3. **End-to-end and system tests:** Playwright desktop/mobile journeys and real
   browser → NestJS → PostgreSQL tests are in `chhiwa-web/e2e/`.
4. **Run and fix:** all final tests below pass. Fixed the test environment loader,
   logout/navigation race, unavailable image fallback and staff-editor metadata
   preservation. Serialized builds after detecting a Prisma generation collision.
5. **RAG PDFs:** four versioned, text-based fictional PDFs are in `rag/pdfs/`, with
   editable source JSON, SHA-256 manifest and extraction verification. They are not
   ingested or automatically served as real restaurant facts.
6. **Final HTML explanation:** `chhiwa-web/public/learn.html` provides a short
   interactive introduction to vectors/RAG, NestJS versus Next.js, NestJS building
   blocks, the frontend, project structure and remaining integrations.

## Completed checks

| Check | Result |
| --- | --- |
| Frontend unit tests | 6 passed |
| Desktop/mobile browser tests | 18 passed |
| Full-system browser/API/database tests | 4 passed |
| Existing backend unit tests | 11 passed |
| Existing backend API integration tests | 11 passed |
| Total automated tests | **50 passed** |
| Frontend production build | Passed |
| API production build | Passed |
| API lint after bootstrap cleanup | Passed without warnings |
| Git whitespace check | Passed |
| RAG PDF text extraction + hashes | All 4 passed |
| Visual review | Desktop screenshot inspected; mobile/desktop viewport overflow tests passed |

The final system run additionally verifies staff edits retain the VEGAN tag and
ingredient quantity/unit metadata. Backend tests and system tests create unique
fixture records and remove them; they do not reset the database. AI credentials
are disabled in system tests, and no paid model requests were made.

The available Chromium revision 1243 was selected explicitly through
`CHHIWA_BROWSER_EXECUTABLE` because the matching browser download hit disk-space
limits. This verifies local behavior with that executable, not compatibility with
every browser engine. Exact commands and reproduction instructions are in the
frontend README. Playwright raw reports/traces remain in ignored test-results/.

## Limits that remain visible in the UI

- The backend does not yet implement card payments/refunds, email recovery,
  contact delivery, automated account export/deletion, persistent store settings,
  or document ingestion. The frontend explains these states instead of claiming
  a successful action.
- The interface is French-first; full translated/RTL runtime views remain work.
- Staff lists and account order lists currently show the first 50 records. Menu
  browsing has server-backed pagination. Chat history/messages show bounded pages.
- Demo orders are browser-local and never sent to the backend. Connected-mode
  server totals and ownership checks remain authoritative.
- Restaurant facts and legal content are fictional/drafts and must be replaced
  before operating a real restaurant. The current RAG uses menu/FAQ retrieval;
  the PDF ingestion/embedding pipeline remains a later task.

## Run the result

Start the API on port 3000 and run `npm run dev` from `chhiwa-web/`. Open the
printed URL normally for connected mode or append `?demo=1` for the standalone
fictional preview. Open `/learn.html` for the explainer. Development servers used
for this task are stopped at handoff; Docker's pre-existing database is retained.
