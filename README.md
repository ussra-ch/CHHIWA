# CHHIWA

Moroccan restaurant ordering application with a menu assistant.

- `design/chhiwa-complete/export.pdf`: complete approved design review.
- `design/chhiwa-preview/`: home, mobile home, and chatbot previews.
- `chhiwa-api/`: independently versioned NestJS API repository (intentionally excluded from this repository).
- `chhiwa-web/`: implemented responsive frontend, demo mode and browser/system tests.
- `rag/`: fictional source PDFs and version/checksum manifest for future ingestion.
- `faced_errors.md`: observed errors and their corrections.
- `chhiwa-web/public/learn.html`: short interactive project explainer.

The editable design is maintained in PEN as `CHHIWA.pen`. Exported designs are
concepts; restaurant content, service areas, payment providers, and legal text
require configuration before launch.

## Clone both repositories

Frontend/design and backend are kept in separate Git histories in the same GitHub
repository: `main` contains this workspace, and `backend` contains the API.

```sh
git clone https://github.com/ussra-ch/CHHIWA.git
cd CHHIWA
git clone --branch backend --single-branch https://github.com/ussra-ch/CHHIWA.git chhiwa-api
```

Follow `chhiwa-api/README.md` for database setup and `chhiwa-web/README.md` to start
the frontend. The nested API checkout is intentionally ignored by the root repo;
commit and push API changes from inside `chhiwa-api/`.


## Restaurant administration

Open `/#/admin` after signing in with an ADMIN or STAFF account. The redesigned
**Le Comptoir** workspace includes reporting, orders, kitchen details, menu,
ingredients/allergens, FAQs, knowledge sources and restaurant configuration.
Only ADMIN accounts can manage team access. Legacy `/#/staff` links still work.
For a read-only fictional preview, open `/?demo=1#/admin`; it sends no mutations.

To grant your own registered account administrator access, use the existing local
script from `chhiwa-api/`: `npm run admin:promote -- your-account@example.com`, then
sign in again. No default administrator password or public role-switch exists.

## Hosted demo

- Website: https://chhiwa.vercel.app
- Admin preview: https://chhiwa.vercel.app/#/admin
- Project explainer: https://chhiwa.vercel.app/learn.html

Published on Vercel in explicit demo mode. Menu content is fictional; checkout is
browser-local, the chatbot uses the local Darija fallback, and admin data is a
read-only preview. Real accounts/orders and provider AI require a hosted API and
PostgreSQL connection. Vercel's GitHub integration still needs repository access;
this release was deployed through the authenticated CLI.
