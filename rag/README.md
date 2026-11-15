# Fictional RAG source pack

The user authorized fictional restaurant details for development. Every PDF is
marked **FICTIF / DÉMONSTRATION** and must stay isolated from real restaurant facts.

- `pdfs/restaurant-profile.pdf`: fictional identity, hours, address and delivery.
- `pdfs/menu-and-ingredients.pdf`: three demo dishes, prices and allergy caveats.
- `pdfs/ordering-faq.pdf`: implemented ordering behavior and demo boundaries.
- `pdfs/assistant-policy.pdf`: source grounding, privacy and action restrictions.
- `sources/documents.json`: editable, versioned source material.
- `manifest.json`: source IDs, versions, fictional flags and PDF checksums.

Regenerate from `chhiwa-web/` using `npm run docs:pdf`. The generator uses local
Chromium and produces selectable text, not screenshots of text. A verification
run extracted every document with pypdf and checked its SHA-256 digest.
Re-run these checks from the repository root with `python3 rag/verify.py` when
the Python `pypdf` package is available.

Future ingestion must retain the fictional flag, locale, version and source ID on
every chunk; exclude demo data when serving real customers. Preserve publication
status and invalidate/re-embed edited chunks. The PDFs have **not** been imported
into the chatbot: its current implementation retrieves live menu and FAQ records.
No personal records, passwords, API keys or real payment data are in this pack.
