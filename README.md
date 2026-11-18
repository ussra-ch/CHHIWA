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
