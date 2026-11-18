# Local fictional menu

With Docker Desktop running, from `chhiwa-api/`:

```sh
npm run db:up
npm run db:deploy
npm run db:backup
npm run db:seed
```

This adds 20 meals/drinks, six categories, 33 ingredients and 14 published French
FAQs. Prices range from 15 to 95 MAD. Recipes include explicit allergen flags,
vegetarian/vegan tags, preparation estimates and removable garnishes. All content
is fictional and must be reviewed before real restaurant use. Existing local
photos are used only for matching dishes; other dishes use the UI placeholder.

The seed runs in one transaction with a lock. Stable IDs and unique slugs/names
prevent duplicates. Existing rows and staff edits are preserved on reruns. It
fills missing photo URLs from `scripts/demo-menu-images.json`, preserving custom
staff photos. All twenty recipes have local image assets in the frontend.
The seed does not reset tables, create login credentials, or alter accounts or orders.
If a slug already exists, that dish is retained as-is. Existing ingredients with
the same name are retained too; review their allergen flags in the staff editor.

Published FAQs and available menu items are immediately searchable by the current
chatbot. This command does not call an AI provider or generate embeddings. The
older PDF pack is a separate versioned fictional snapshot, not a live menu export.

Use the normal frontend URL (without `?demo=1`) to see database content. Store
delivery options remain controlled by backend configuration, not FAQ text. The
FAQ says delivery is disabled in the initial local configuration; update it if
you explicitly enable delivery later.

## Verified local load — 16 November 2026

PostgreSQL was healthy and a pre-load backup was saved in ignored `backups/`.
The first run created 20 menu items; the second created zero. The app catalog
service returned 20 available items, including 13 vegetarian items. All 14
published FAQs were readable, and chatbot retrieval found both the chicken
tajine and the fictional opening hours. No AI provider calls were needed.

## Photo synchronization — 18 November 2026

After restoring Docker/PostgreSQL and taking a local backup, the seed filled
seventeen missing photo URLs and created zero duplicate meals. All twenty seeded
items are available, and their database image paths resolve to local frontend
assets. Existing staff photos, recipes, accounts and orders were preserved.
