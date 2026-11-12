# CHHIWA API · first implementation

Base path: `/api/v1`. All writes use JSON. UUID path parameters, request bodies,
pagination, enum values, and unknown fields are validated. Errors return
`{ "statusCode": 400, "message": "..." }`; validation messages may be an array.
Money is serialized as decimal strings and order numbers as strings. The UI
should format money using the store currency, rather than expecting fixed-width
JSON values. These endpoints implement the first backend slice, not every screen.

## Authentication and ownership

`POST /auth/register` accepts `{name,email,password,phone?}`. Email is normalized;
phone numbers use E.164. Passwords are 12–128 characters. `POST /auth/login` accepts
`{identifier,password}` with an email or phone identifier. Both return
`{token,tokenType,expiresAt,user}`. Send `Authorization: Bearer <token>` afterward.
Sessions last seven days; only their SHA-256 digests are stored. Passwords use
salted scrypt. Public registration always assigns `CUSTOMER`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/auth/me` | Current public profile |
| PATCH | `/auth/me` | Update `{name,phone?}` |
| POST | `/auth/password` | `{currentPassword,newPassword}`; revoke all sessions |
| POST | `/auth/logout` | Revoke current session |

For guests, generate 32 cryptographically random bytes on the client and encode
them as base64url (43 characters). Keep the value private and send it as
`X-Guest-Token` for order creation/tracking and conversation creation/read/write.
Keep it across retries. For example, Node can use
`randomBytes(32).toString('base64url')`; a browser should use
`crypto.getRandomValues`. Neither order UUIDs nor order numbers grant access.
Guest resources cannot be enumerated. Authenticated requests use account ownership
instead of the guest token. Account/guest merging is not implemented.

Do not put either kind of token in a URL. CORS permits only configured origins;
the API uses bearer authentication rather than ambient cookies. Responses are
marked `Cache-Control: no-store`. The frontend must protect token storage from XSS.

## Public menu and store

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Database readiness |
| GET | `/store` | Enabled fulfillment/payment modes, currency, delivery config |
| GET | `/menu/categories` | Active categories, ordered |
| GET | `/menu/items` | Available dishes in active categories |
| GET | `/menu/items/:id` | Dish, ingredients and allergen flags |
| GET | `/faqs?locale=fr` | Published FAQ entries |

Menu filters: `search`, `categoryId`, `vegetarian=true|false`, `offset`, `limit`.
Lists default to 20 entries and cap pages at 50. Vegetarian/vegan classifications
are explicit staff-entered tags, never inferred from missing allergen flags.
`isAllergen=false` does **not** mean absence of traces. Menu text is currently
single-language; FAQ and conversation locales support `fr`, `ar`, `en`.

## Quote and place an order

1. Fetch `/store` and show only enabled capabilities. Currently payment is CASH.
2. `POST /checkout/quote` with this basket:

```json
{
  "type": "PICKUP",
  "items": [{"menuItemId": "<uuid>", "quantity": 1}]
}
```

Each line optionally accepts `notes` and `excludedIngredientIds`. Only explicitly
optional ingredients may be removed. Quantities are 1–20 and baskets 1–50 lines.
Quotes and writes reject missing/unavailable dishes, inactive categories,
unsupported currencies, and client-supplied prices.

3. `POST /orders` with the same basket plus:

```json
{
  "checkoutKey": "<fresh uuid retained across retries>",
  "customerName": "Customer name",
  "customerPhone": "+212600000000",
  "expectedTotal": "65.00"
}
```

The example properties must be merged with `type` and `items`. Send a bearer
session or guest token. The server prices again in a serializable transaction,
checks the confirmed total, and writes snapshots and all lines atomically.
Retries with the same checkout key and same payload return the same order;
changed payloads return 409. Reuse the same checkout key on network or concurrency
errors. A different owner cannot read or replay another owner's checkout.

For DELIVERY, also send `deliveryAddress: {street,city,details?}`. Delivery defaults
to disabled. Configure real `DELIVERY_CITIES`, `DELIVERY_FEE_MAD`, and
`DELIVERY_ENABLED=true` before offering it. Validation currently checks the city,
not a geocoded street/service polygon. No sample delivery promises are assumed.

`GET /orders` lists the signed-in customer's orders. `GET /orders/:id` reads the
owner's order or the guest's private order with the original guest token. Fetch
this endpoint to poll tracking status. SSE, email/SMS tracking links and a payment
provider are not part of this slice.

## Staff operations

STAFF and ADMIN can manage menu content and orders. ADMIN alone can manage users.
Create the first account through registration, then run locally:

```bash
npm run admin:promote -- existing-account@example.com
```

Promotion requires an existing active password account, creates no default
password, and invalidates its sessions. Sign in again afterward.

| Method | Path | Input / behavior |
| --- | --- | --- |
| GET | `/staff/dashboard` | Counts/statuses and collected totals for the UTC day |
| GET | `/staff/orders` | Paginated, optional `status` |
| GET | `/staff/orders/:id` | Staff order view |
| PATCH | `/staff/orders/:id/status` | `{expectedStatus,status}` |
| POST | `/staff/orders/:id/collect-cash` | Staff acknowledgment of received cash |
| GET, POST | `/staff/categories` | List or create category |
| PUT | `/staff/categories/:id` | Replace category fields |
| GET, POST | `/staff/menu/items` | List or create menu item |
| GET, PUT | `/staff/menu/items/:id` | Read or replace menu item fields |
| PATCH | `/staff/menu/items/:id/availability` | `{isAvailable}` |
| GET, POST | `/staff/ingredients` | List or create ingredient |
| PUT | `/staff/ingredients/:id` | Replace ingredient fields |
| GET, POST | `/staff/faqs` | List or create FAQ |
| PUT | `/staff/faqs/:id` | Replace FAQ fields |
| GET | `/staff/users` | ADMIN only; public fields and activity status |
| PATCH | `/staff/users/:id/access` | ADMIN only; `{role,isActive}`; revokes sessions |

Category input: `name,slug,description?,sortOrder?,isActive?`.
Ingredient input: `name,description?,isAllergen`.
Dish input: `categoryId,name,slug,description?,price,currency?,imageUrl?,`
`isAvailable?,preparationMinutes?,dietaryTags?,ingredients`.
Price is a string with two decimal places. Dietary tags are `VEGETARIAN` and/or
`VEGAN`. Ingredients are objects with `ingredientId,isOptional,quantity?,unit?`;
the entire list is replaced transactionally. FAQ input:
`question,answer,locale,isPublished,sortOrder?`. Disabling content preserves history.

Allowed order transitions:
`PENDING → CONFIRMED → PREPARING → READY → COMPLETED`.
Unpaid PENDING/CONFIRMED orders can also become CANCELLED. COMPLETED requires PAID.
Cash may be acknowledged only on CONFIRMED/PREPARING/READY orders. Updates compare
the expected prior status, so stale staff actions fail with 409. There is no
public "mark paid" endpoint, no card success simulation, and no refund shortcut.

## Chatbot

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/chatbot/conversations` | `{locale?}`; account or guest capability |
| GET | `/chatbot/conversations` | Signed-in user's conversation list |
| GET | `/chatbot/conversations/:id` | Owner-only paginated messages |
| DELETE | `/chatbot/conversations/:id` | Owner-only deletion and message cascade |
| POST | `/chatbot/conversations/:id/messages` | `{requestKey,expectedVersion,content}` |
| POST | `/staff/knowledge/synchronize` | `{menuItemIds:[],faqIds:[]}`; up to 100 each |

New conversations start at `version: 0`. Retain a fresh UUID `requestKey` per
logical message and send the current `expectedVersion`. A completed turn stores
both messages atomically and increments the version. Retries return the existing
answer. Conflicting turns return 409; provider failures return 503 with no partial
message persisted. Responses contain `message.metadata.sources`, `mode` and
`handoff`. Source links are application routes, not permission bypasses.

The first retrieval implementation searches live available menu content and
published locale-specific FAQs, with at most five sources. It does not answer
from stale knowledge chunks. Source synchronization populates chunks for the
existing pgvector service; automatic embeddings, PDF ingestion, semantic ranking,
streaming and staff conversation review are future work.

Without provider configuration, Chhiwa returns matching source excerpts or an
honest fallback. For optional generated wording, configure `OPENAI_API_KEY` and
an explicit `OPENAI_CHAT_MODEL` supporting structured JSON responses. Only the
current question and retrieved public restaurant sources are sent to the provider;
conversation history and private order records are not sent. The integration uses
the [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
with `store:false`, a timeout, bounded output and source-ID validation. Provider
contract tests are mocked; no live paid request has been performed.

Allergy questions return a staff handoff. The assistant has no ordering, payment
or basket mutation tools. Its recommendations link to menu records; a future
frontend must ask for confirmation and submit normal checkout requests. Do not
render message text or source content as untrusted HTML.

## Verification and remaining services

```bash
npm run db:up
npm run db:deploy
npm run build
npm test
npm run lint
npm run test:e2e
npm run db:check
```

Integration tests exercise real PostgreSQL and create uniquely identified rows,
then remove their fixtures. They can consume sequence numbers. They never reset
the database. Unit tests mock the external AI boundary. No restaurant facts or
production users are seeded.

Before the remaining designed screens can be wired, implement verified email
delivery/password recovery, contact inbox, account export/deletion policy,
provider-backed card payments/refunds, delivery geocoding, complete menu
localization, staff knowledge/document review and persistent store settings.
Session expiry cleanup and a shared rate-limit store are also required when
operating long-lived multi-instance deployments. NestJS Observe is opt-in through
`OBSERVE_ENABLED=true` with actual credentials; local tests leave it disabled.
