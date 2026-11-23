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

### Menu reference update — 16 November 2026

Corrected the initial static interpretation of the supplied Pinterest video.
The menu now uses a single stage: plates slide and rotate in/out, photo backdrops
crossfade, and text fades with a staggered entrance. Swipe gestures, arrow buttons
and left/right keyboard keys cycle through dishes, wrapping at the ends. Inactive
cards are hidden/inert and reduced-motion preferences skip animation. Existing
filtering and server pagination are preserved. Production build and all 20
desktop/mobile browser tests passed, including checks of running animations,
keyboard navigation, reduced motion and adding a later dish to the basket.
An additional browser drag check confirmed swiping does not follow image links.
Screenshots are in `design/implementation/menu-desktop.png` and `menu-mobile.png`.
`menu-motion.mp4` samples browser-rendered transition frames using the system
encoder; it is a motion preview, not a real-time screen recording.

Follow-up: the user’s screenshot showed Accueil, whose featured grid had been
missed. Accueil now uses the same animated stage. Both pages automatically cycle
visible dishes every 3.5 seconds and expose pause/resume controls; reduced motion
disables automatic cycling. New desktop/mobile tests verify actual unattended
changes on Accueil, pause behavior and reduced-motion behavior. The updated
production build and all 22 browser tests pass.

### Home hero orbit reference

Applied the next Pinterest reference to the hero itself: a peach semicircular
backdrop, rotating ring of dish thumbnails and a large rotating/crossfading
featured plate. Name, MAD price and recipe link follow the selected database/demo
dish. Automatic cycling runs every 3.8 seconds while visible; thumbnail selection,
previous/next and pause controls also work. Timers stop on navigation and reduced
motion disables automatic rotation and transitions. The production build and all
24 desktop/mobile browser checks passed, including automatic hero changes and
matching recipe links. Visual captures are `hero-orbit-desktop.png` and
`hero-orbit-mobile.png` under `design/implementation/`.

### Full meals and drinks catalog — 18 November 2026

Accueil and La carte now list all returned items in visible category sections,
including the four drinks, with prices, recipe links and add buttons. The animated
featured stages remain. The preview contains all twenty fictional seed recipes;
previous three-item preview names/ingredients were replaced by the seed snapshot.
The connected frontend loads all API pages rather than twelve items per screen.
Both modes support category/search/vegetarian filtering, and demo vegetarian chat
selects explicitly tagged recipes rather than a hardcoded array position.

Validation: 28 desktop/mobile browser tests, six frontend unit tests and production
build passed. Browser checks cover 20 visible overview cards, six categories,
drinks filtering, adding tea, category jumps and a 51-item API fixture requiring a
second page. Screenshots are `catalog-1440.png` and `catalog-390.png`. A read-only
local PostgreSQL check could not complete and was stopped; no new live-database
verification or database mutation is claimed for this frontend update.

### Pictures and complete home carousels — 18 November 2026

Generated seventeen individual representative food/drink pictures and saved
optimized 768px JPEGs locally, retaining the original three photos. All twenty
preview items now have matching pictures. Both the hero wheel and home featured
carousel include the full catalog. Wheel spacing/rotation adapts to the number of
items, and a clipping track prevents overflow at different rotation angles.

Connected-mode items without a photo use the local slug mapping; custom staff
photo URLs are preserved. The additive backend seed shares the mapping and fills
only missing URLs. Its attempted run failed with P2028 while PostgreSQL was
unreachable, so database URL synchronization remains pending. No database changes
are claimed. Frontend image lookup works without that metadata backfill once the
API is available.

Validation: 30 browser tests and six unit tests passed. After the final wheel
containment change, all eight affected desktop/mobile browser checks also passed.
Checks cover image HTTP responses, selecting newly photographed dishes and the
last drink in both carousels, drink basket actions, full API pagination, missing
database-photo fallback and custom-photo preservation. Desktop/mobile visual
captures are `all-meals-hero-*`, `all-meals-carousel-*`, and `drink-pictures-*` in
`design/implementation/`. Production build and seed script syntax checks passed.

Follow-up: removed the Boissons category from the hero wheel only. It now cycles
through sixteen food items; the lower home carousel and complete catalog keep all
twenty items. Four affected desktop/mobile checks and the production build pass.

### Pre-chatbot checkpoint — 18 November 2026

Docker's stalled engine was restarted and the existing PostgreSQL container became
healthy. A fresh local backup was saved under the ignored API `backups/` directory.
Both committed migrations are applied. The seed added seventeen missing photo
URLs and created zero meals; a direct database/file check verified all twenty
available recipes have pictures. The earlier photo-sync blocker is resolved.

The connected browser → NestJS → PostgreSQL journey now orders a 65 MAD meal and
an 18 MAD drink, verifies the server total of 83 MAD and both persisted lines,
checks private tracking, and completes the staff flow through confirmation,
preparation, ready, cash received and completion. All test records are cleaned up.
Guest tracking, sourced chat persistence and staff metadata preservation also pass.

The initial combined regression attempt exhausted host disk space (ENOSPC).
Only task-created temporary preview media was removed. Connected system checks
were rerun separately with tracing disabled and passed; the backend integration
suite passed on retry. Database backups, final assets and user files were retained.

The API checkpoint is on local branch `backend`; frontend/design/docs are on
`main`. Both target `https://github.com/ussra-ch/CHHIWA.git`, as requested. The root
README documents cloning the backend branch into the ignored nested API checkout.

Final checkpoint results: 30 desktop/mobile browser tests, four connected system
tests, six frontend unit tests, eleven backend unit tests and eleven backend
integration tests passed (**62 total**). Both production builds, backend lint,
seed script syntax, image-map checks and Git whitespace checks passed.

The frontend feature checkpoint `493c5a3` was pushed to `main`, and the API
checkpoint `670b6ba` was pushed to `backend` in the same GitHub repository.
Only source/assets/docs were published; local environment files and database
backups remain ignored. Test-owned application servers were stopped; the healthy
local PostgreSQL container remains running.

Start the API on port 3000 and run `npm run dev` from `chhiwa-web/`. Open the
printed URL normally for connected mode or append `?demo=1` for the standalone
fictional preview. Open `/learn.html` for the explainer. Development servers used
for this task are stopped at handoff; Docker's pre-existing database is retained.

## Chatbot companion checkpoint — 2026-11-18

Implemented a portable, source-grounded decision layer for connected and demo
chat. It remembers preferences, exclusions, allergies and a MAD budget within a
conversation, recommends available dishes, explains listed ingredients and offers
an optional dessert subject to the same restrictions and combined budget. Unknown
or unspecified allergens require clarification/staff verification; conflicting
recipes are identified and never suggested as suitable. A new conversation starts
fresh. Server memory changes share the existing atomic version/idempotency lock.

Hours/contact/delivery/payment questions use published FAQs. Added friendly
onboarding, quick questions, dish links, complaint guidance and explicit order
capability limits. Optional OpenAI FAQ wording receives bounded recent history and
falls back on provider errors. No API key/model is configured locally; no paid
calls were made. Core features work without them. This is a bounded assistant,
not unrestricted natural-language reasoning; PDF ingestion and embeddings remain
future work and fictional restaurant facts still need replacement before launch.

Verification: 19 API unit tests, 12 PostgreSQL integration tests, six frontend unit
tests, 32 desktop/mobile browser tests and four connected system tests passed
(**73 unique tests**). After the final unspecified-allergy safeguard, reran all API
checks and the four chatbot browser checks plus all four connected system checks.
Both production builds, API lint, portable-source parity and Git whitespace checks
passed. Test fixtures and owned development servers were cleaned up; PostgreSQL
remains running. Changes are local; this request did not include a new push.

The canonical portable engine is `chhiwa-api/src/chatbot/assistant.ts`. Run
`node chhiwa-web/scripts/sync-assistant.mjs` after modifying it; the identical
frontend copy keeps each Git branch independently deployable.

## Darija and allergy corrections — 2026-11-20

Corrected both screenshot cases in the portable engine and browser demo. Default
replies now use Darija/Arabizi, with Arabic-script Darija for Arabic messages.
Sweet-and-savory requests select matching mains and the preference persists.
Canelle/cannelle/9erfa declarations resolve, including “en vers”; named rare
allergens stop the clarification loop. Cinnamon restrictions exclude unspecified
spice blends and retain the staff-confirmation warning.

Expanded the optional model path from FAQs to contextual non-allergy conversation,
passing bounded history, current restaurant sources, preferences and grounded
recommendations. Safety/action handoffs still bypass the model. API key/model
configuration remains absent locally at this checkpoint; user will configure it.
No live paid model request was made, so provider checks remain mocked. The demo
never calls the provider; use connected mode and restart the API after configuring.

Passed 24 API unit tests, 13 real-PostgreSQL integration tests, six frontend unit
tests, six desktop/mobile chatbot checks (including both screenshot regressions)
and four connected system checks: 53 targeted checks. Both builds, API lint,
portable-source parity and Git whitespace checks passed. Test-owned servers were
stopped and fixtures cleaned up. Source changes remain local and uncommitted.

## Le Comptoir admin workspace — 2026-11-20

First committed and pushed the previous work as requested: frontend checkpoint
`5397272` on main, API chatbot checkpoint `ee178c7` on backend. The credential-looking
local edit to prompts.md was deliberately excluded from both publications.

Implemented the responsive Chhiwa admin workspace at /#/admin, retaining /#/staff
aliases and existing role guards. Overview includes 1/7/30/90-day Casablanca
reporting, previous-period comparisons, paid-order value, order counts, average
paid basket, outstanding payments, daily chart-to-order filtering, best-selling
dish snapshots, service mix, content alerts, customer counts and aggregate chatbot
activity. Daily aggregates use a repeatable-read PostgreSQL transaction and exact
Decimal money; zero days are filled. Costs, profit, actual payment timestamps,
stock, visits and reviews are not fabricated. Cash-receipt-date reporting is not
claimed. Source semantics and current partial-day limitations are visible.

Added server-side order search/payment/type/date/state filters and pagination,
CSV exports for report data and displayed order pages, detailed kitchen/customer
views, print styles, existing safe status and cash controls, photo-based menu
management, preparation time editing, preserved bundled image paths and existing
recipe quantities, categories/ingredients/FAQ tools, source synchronization,
ADMIN-only access management and actual read-only restaurant configuration.
The fictional preview /?demo=1#/admin requires no real account and sends no writes;
connected admin views require an authorized session. CSV cells are escaped and
spreadsheet formulas neutralized. No provider credentials enter the client.

Verification: 26 API unit tests, 14 real-PostgreSQL integration tests, seven frontend
unit tests, 38 desktop/mobile browser checks and four connected system tests passed
(**89 unique checks**). The complete run initially found one retired-heading
assertion; corrected it and reran all four system checks plus all four admin
browser checks. Subsequently expanded chart-day/pagination assertions and reran
both admin checks on desktop/mobile. Both production builds, API lint, whitespace
checks and visual desktop/mobile QA passed. Test-owned servers stopped and
fixtures cleaned up; existing PostgreSQL retained. No schema migration required.

## Vercel demo publication — 2026-11-23

Confirmed both existing GitHub branches were up to date. User selected “Publish
the demo now” because PostgreSQL currently runs on the local computer. Added
frontend Vercel build configuration and upload exclusions, kept .vercel and all
environment files ignored, and pushed source checkpoint 592b676 to main. Backend
remains at 21d289f, already pushed. The user-edited credential-looking prompts.md
line remains local and was not included in GitHub or the frontend upload.

Created Vercel project chhiwa using the existing authenticated account and set
VITE_DEMO=true for production and preview. The GitHub integration could not attach
to ussra-ch/CHHIWA, so deployed the frontend directly through the CLI. Automatic
Git-based redeployment requires granting the Vercel GitHub app repository access.
No database, provider key, server environment, account data or backups were uploaded.

Production deployment dpl_5QWaQLswh5ypGd2bkrsBfGx11KZC reached READY and is aliased
at https://chhiwa.vercel.app. Anonymous HTTP checks returned 200 for the homepage
and /learn.html. Browser checks on the public alias confirmed the homepage, a
loaded featured-dish image, the reported Arabizi sweet-and-savory chatbot query,
four admin metric cards, and a 390px mobile admin layout without page overflow.
No browser runtime errors or API mutations occurred. The demo build and all seven
frontend unit checks passed before publication.

This is the requested fictional demo, not a connected production ordering system:
checkout stays browser-local, admin is read-only, and the chatbot uses its local
fallback. No paid live AI request or hosted PostgreSQL provisioning was performed.
