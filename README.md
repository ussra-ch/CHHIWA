# CHHIWA API

NestJS backend for the CHHIWA restaurant ordering application. The first API
slice includes accounts and revocable sessions, role-protected catalog management,
server-priced checkout, private order tracking, cash collection, and grounded
chatbot conversations with an optional AI provider.

See [the API contract](docs/API.md) for endpoints, request shapes, guest tokens,
configuration, test commands, and the remaining integrations. API routes live
under `/api/v1`; readiness is `GET /api/v1/health`.

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->


## Chhiwa database

The API uses PostgreSQL 16 with pgvector and Prisma 7. All twelve application tables
are defined in `prisma/schema.prisma`; checked-in SQL migrations also install the
vector extension, HNSW cosine index, validation constraints, and update triggers.

### Local setup

The current installation reuses the original database volume, with its name saved
in `.env`. Docker Compose runs `chhiwa-postgres` on **127.0.0.1:5433** to avoid the
other local PostgreSQL server on port 5432. The original `chhiwa-db` container is
stopped; do not start both containers against the same volume.

For a fresh checkout:

1. Copy `.env.example` to `.env`, choose a password, and update both
   `DATABASE_URL` and `POSTGRES_PASSWORD` to match. URL-encode special characters
   in the URL password. Keep the local port at 5433.
2. Run `docker volume create chhiwa_database` (fresh installations only).
3. Run `npm install`, `npm run db:up`, and `npm run db:deploy`.
4. Run `npm run db:generate`, then `npm run start:dev`.

`DatabaseService` is available throughout NestJS through `DatabaseModule`.
Startup checks the connection and shutdown closes the pool. Never commit `.env`.
The Compose configuration is for local development; production needs its own
credentials, network configuration, backups, and TLS settings.

### Schema and defaults

| Tables | Purpose |
| --- | --- |
| `menu_categories`, `menu_items` | Ordered categories, availability, descriptions, decimal prices, currency |
| `ingredients`, `menu_item_ingredients` | Ingredients, allergen flags, optional ingredients, quantities and units |
| `users`, `sessions` | Customer/staff/admin roles; normalized contact data; password and session token hashes only |
| `orders`, `order_items` | Guest or registered orders, fulfillment/payment status, customer and price snapshots |
| `faqs` | Localized questions/answers with a publication flag |
| `chatbot_conversations`, `chatbot_messages` | Optional user ownership, message roles, timestamps, metadata |
| `knowledge_chunks` | Document/menu/FAQ chunks with source references and optional embeddings |

Defaults are currency **MAD**, locale **fr**, UUID identifiers, and UTC-aware
timestamps. Use locale values such as `ar` or `en` for other languages. Normalize
email to lowercase and phone numbers to E.164 in application inputs. Authentication,
password hashing, authorization, and the initial public endpoints are implemented;
see the API contract for their behavior and the remaining recovery/email work.
Never expose password hashes in API responses. Order numbers are PostgreSQL bigint;
serialize them as strings in JSON responses. Monetary fields use Prisma Decimal.

Order items snapshot their item name and price, so menu changes do not rewrite
history. Database checks enforce positive quantities, nonnegative amounts, line
arithmetic, and order total arithmetic. When implementing checkout, calculate
prices from the database and create the order and all items in one transaction;
the application must ensure subtotal equals the sum of its items and enforce
allowed payment/status transitions. Deleting a user keeps order snapshots and
anonymizes ownership references; deleting a conversation deletes its messages.
Category/ingredient deletion is restricted while referenced. Prefer disabling menu
items instead of deleting them. Retention and removal of customer snapshot data
must be handled explicitly by future account/privacy features.

### Vector search

`VectorSearchService.setEmbedding(chunkId, expectedContent, vector, model)` stores
an embedding, and `search(vector, model, locale, limit)` returns cosine-ranked
chunks. Queries use bound parameters. Search filters by embedding model and locale,
and excludes unpublished FAQs and unavailable menu items/inactive categories.
Updating chunk content clears its embedding automatically; the content comparison
also rejects a vector computed before a concurrent edit.

Embeddings are **1536 dimensions**. Generate document and query embeddings using
the same model and preprocessing, then pass its identifier consistently. Generated
chat answers support an optional configured provider; embeddings are not generated automatically. No sample
restaurant facts, user accounts, or passwords have been inserted. Populate real
content and generate vectors as part of the ingestion pipeline.

When a menu item or FAQ changes, regenerate its knowledge chunk content and then
its embedding; source-to-chunk synchronization is the ingestion pipeline's job.
Use the source ID as `sourceKey` for menu items/FAQs and a stable document identifier
for documents. `sourceType + sourceKey + locale + chunkIndex` prevents duplicate
chunks. To switch dimensions, create a migration changing the vector column,
rebuild its HNSW index, update vector validation, and regenerate all embeddings.

Prisma 7 models vectors as `Unsupported("vector(1536)")`; use the provided service
for vector operations and Prisma for ordinary table CRUD. See the
[Prisma pgvector documentation](https://www.prisma.io/docs/postgres/database/postgres-extensions)
and [pgvector Node integration](https://github.com/pgvector/pgvector-node).

### Operations and verification

```bash
npm run db:up        # Start the Docker database and wait for health
npm run db:deploy    # Apply committed migrations (no database reset)
npm run db:status    # Show migration state
npm run db:generate  # Regenerate the Prisma client after schema changes
npm run db:check     # Build and exercise all tables/vector search, then roll back test rows
npm run db:studio    # Browse records in Prisma Studio
npm run db:backup    # Save a custom-format pg_dump in ignored backups/
npm run db:seed      # Add fictional meals and FAQs, preserving existing records
npm run db:stop      # Stop the database while keeping its volume
```

See [demo data](docs/DEMO-DATA.md) for the menu seed contents and rerun behavior.

For future schema changes, use `npm run db:migrate -- --name describe_change`.
Vector indexes, constraints, and triggers require explicit SQL in migrations;
review generated SQL and avoid `db push`, which is not the migration workflow.
`db:check` rolls back all test rows but may consume order sequence numbers.

Backups contain private data: keep them protected and copy them to separate
storage. To validate a restore, use a separate empty pgvector database and feed the
dump to `pg_restore --no-owner --no-privileges`; never overwrite your working
database as a restore test. The external volume is retained by Compose. Back up
before deleting any Docker volume or database container storage.

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. To connect it, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It writes the app key and secret into `.env` and makes every `nest start` script (`start`, `start:dev`, `start:debug`) load it. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand: create an application and an API key at [observe.nestjs.com](https://observe.nestjs.com), and set the pair as `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment the app runs in.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
