# CHHIWA frontend

PEN-based responsive interface built with semantic HTML, CSS and JavaScript modules
using Vite. No separate frontend framework is needed for this API-backed client.

## Run

```bash
# Terminal 1: from chhiwa-api/
npm run db:up
npm run db:deploy
npm run start:dev

# Terminal 2: from chhiwa-web/
npm ci
npm run dev
```

Open the printed local URL. `/api/v1` is proxied to port 3000. For another backend,
set `CHHIWA_API_PROXY` on the dev server, or set `VITE_API_BASE` at build time.
Cross-origin production deployments also require the API's CORS allowlist.

For a standalone fictional preview, append `?demo=1`. Demo baskets, checkout
drafts and local orders are stored separately from connected-mode data. Demo
orders never POST to the backend. No fake users are inserted in the database.
The preview catalog in `src/demo-catalog.json` contains the same twenty fictional
recipes as the database seed (six categories, including four drinks). Accueil and
La carte both show a complete category catalog alongside animated featured dishes.
Connected mode reads every public menu API page; it never substitutes demo data.
All twenty recipes have local pictures. Seventeen matching AI-generated menu
pictures are in `public/assets/meals/`; existing food photos are retained. The hero
wheel shows the sixteen food items, while the lower carousel and full catalog
retain all twenty items including drinks. Missing connected-mode photo URLs
resolve through `src/meal-images.json`, while staff-provided URLs take priority.

## Implemented screens

Home, complete filterable menu, dish detail and optional ingredient removal,
persistent basket, quote/review/cash checkout, confirmation and tracking,
registration/login/profile/password change, orders and reorder, help/story,
contact/recovery service-status pages, draft legal pages, chatbot drawer/full
page/history, staff dashboard/order processing/menu/category/ingredient/FAQ/source
management and administrator role management.

The UI uses actual API capabilities. Contact email delivery, recovery emails,
card payments, automated account deletion/export, persistent store settings and
PDF ingestion remain backend work and are never presented as successful actions.
Menu/profile/FAQ are French-first; full translated and RTL runtime interfaces
remain follow-up work. Design variants are represented through responsive layouts
and application states rather than one source file per PEN frame.

## Tests

```bash
npm test                  # dependency-free unit checks
npm run test:e2e          # desktop and mobile browser journeys
npm run test:system       # browser -> real API -> real PostgreSQL
npm run build            # production bundle
```

Install a supported browser with `npx playwright install chromium`. If a matching
download is unavailable, set `CHHIWA_BROWSER_EXECUTABLE` to an existing local
Chromium executable. The system suite builds and starts its own API on port 3105
and frontend on 4173. Stop other tests using 4173 first. It needs the nested API
repository, its installed dependencies, `.env`, a running development database and
applied migrations. Its fixtures have unique IDs and are removed afterward.
It never resets the database and can consume sequence values. AI credentials are
explicitly disabled in this suite, so no paid model requests are made.

Browser traces/screenshots and JSON results are written into ignored
`test-results/`. See the committed root `verification.md` for the completed run.

## RAG PDFs and explainer

`npm run docs:pdf` regenerates the four text-based PDFs and SHA-256 manifest under
the root `rag/` directory from `rag/sources/documents.json`. Browser configuration
uses the same environment variable as the tests. The PDFs are fictional fixtures,
not automatically ingested chatbot sources.

Open `/learn.html` for the short interactive explanation requested in prompts.md.
Technical reference links are included on that page.

## Deployment boundary

This task implements the existing local repository and API integration. It does
not publish the demo or expose the local database. Deploy `dist/` behind HTTPS
with `/api/v1` forwarded to NestJS and validate real restaurant/legal content
before launch. Routes use URL hashes, so static hosting does not need SPA rewrites.

## Chatbot

Open “Un coup de faim ?” or the `/chat` route. Try “Vos horaires ?”, “Un plat
végétarien, budget 60 MAD”, “Je suis allergique aux amandes et au lait”, then “Et
un dessert ?”. Restrictions remain active in that conversation; “Nouveau” starts
fresh. Dishes link to their normal detail pages. Confirm allergies and preparation
with the team; the assistant cannot guarantee absence of traces.

The connected API and explicit demo both support grounded guidance without an AI
key. Darija/Arabizi is the default; try “brit nakol chi haja malha w hlwa en meme temps” or “je suis allergique en vers la canelle”. Broader AI conversation is configured only on the server with `OPENAI_API_KEY` and `OPENAI_CHAT_MODEL`; restart the API after changing `.env` and use connected mode (without `?demo=1`). The demo always uses the local fallback. The portable decision
layer is maintained in `../chhiwa-api/src/chatbot/assistant.ts`; synchronize its
browser copy with `node scripts/sync-assistant.mjs` from this directory. Each repo
then builds independently. See the API documentation for memory and provider data
handling, current bounds, and remaining PDF/embedding work.


## Le Comptoir: admin workspace

- Connected: `/#/admin` with an authorized account (old `/#/staff` links remain valid).
- Fictional read-only preview: `/?demo=1#/admin`.
- Choose 1/7/30/90 days, export daily metrics as CSV, or select a chart bar to view
  that Casablanca day's orders. Reporting uses actual API aggregates in connected mode.
- Filter orders by status, service, payment, customer or number; paginate and
  export the displayed page. Open an order for notes, totals, kitchen printing,
  state changes and confirmed cash receipt.
- Manage menu photos, prep times, availability and existing ingredient/dietary
  records. Existing bundled photos are retained if no replacement URL is supplied.
- Manage categories, FAQs, knowledge sources and (ADMIN only) account access.

The payment metric is the current paid value of orders created during a period;
it is not profit or a receipt-date ledger. Restaurant service configuration is
read-only and reflects server settings. Stocks, reservations, costs and reviews
are not tracked. The preview's sample data is labeled and never substitutes for a
failed real API connection. CSV exports neutralize spreadsheet formulas.

## Vercel demo deployment

This frontend can deploy directly from `chhiwa-web/` with the committed
`vercel.json`. The Vercel project must set `VITE_DEMO=true` in production and
preview while no hosted backend/database is configured. This is a build-time
public feature flag, not a secret. It enables the working fictional menu, local
chatbot and read-only admin preview without a query parameter. It does not
simulate a connected account, paid AI provider or real order submission.

Run `vercel --prod` from this directory after linking the Vercel project. The
`.vercel` link and environment files remain ignored. Only frontend source and
public assets are deployed; local database credentials, backups and prompts.md
are not included. GitHub automatic deployments require the Vercel GitHub app to
have access to the repository. For a future connected deployment, configure a
hosted backend/database, set VITE_API_BASE and disable the VITE_DEMO build flag.
