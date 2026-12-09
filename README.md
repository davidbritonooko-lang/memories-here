# Peshie — Her World

Peshie is a private personal world for preserving, organising and rediscovering meaningful life experiences. Memories are the core record; timelines, Life Chapters, Collections, media and Soundtrack add context around them. The application uses Next.js 16, React 19, TypeScript, Neon PostgreSQL, Neon Data API, and Neon Object Storage.

## Architecture

| Component | Technology | Responsibility |
|---|---|---|
| Web application and API | Vercel / Next.js | UI, server routes, identity validation, signed storage URLs |
| Relational database | Neon PostgreSQL 17 | World identities, preferences, media metadata, moments, comments, likes, archive |
| Browser database access | Neon Data API / PostgREST | Authenticated CRUD and RPC calls protected by PostgreSQL RLS |
| World authentication | Application-managed ES256 JWTs | HttpOnly recovery cookie, short-lived world-scoped JWT |
| Private media | Neon Object Storage | Private S3-compatible bucket with short-lived presigned URLs |
| Cleanup | Neon SQL outbox + Vercel Cron | Durable, retryable deletion of media after archive purges |

The browser never receives the PostgreSQL connection string, object-storage credentials, or JWT private signing key. World IDs are taken from a validated server-side recovery cookie when signing JWTs; the database enforces world isolation through RLS.

## Implemented product areas

| Product area | Current implementation |
|---|---|
| Personal world | Hashed recovery identity, HttpOnly session cookie, short-lived ES256 world JWT and world-scoped RLS |
| Memories | Create, edit, draft, archive, media associations, reflection, category, tags and indexed full-text search |
| Journey | Chronological year timeline and optional Life Chapters with one primary chapter association per memory |
| Collections | Curated groups that reference memories without duplicating records or media |
| Rediscover | On This Day query for saved memories from previous years |
| Media | Private photo/video/audio storage, signed URLs, upload validation and cleanup outbox |
| Soundtrack | Private track library and playback; upload-rights confirmation is required and recorded immutably |
| Peshtok | Private short-form video journal with personal notes; cross-world social sharing is not enabled |
| Archive | Transactional archive/restore/purge with durable media cleanup |
| Data portability | Authenticated streaming ZIP export with JSON manifest and original media files |
| Settings and Home | World preferences, theme, offline-cache controls, recent-memory summary and product navigation |

The application is intentionally private-first. Public profiles, cross-world sharing, AI-assisted organisation, notifications, subscriptions and billing are not implemented. The current archive export is not password-encrypted and should be stored securely. Large-export runtime limits still require Preview load testing.


## Requirements

- Node.js 26.x
- npm
- A Neon PostgreSQL project with the Neon Data API enabled
- A private Neon Object Storage bucket

## Local setup

1. Copy .env.example to .env.local.
2. Set the Neon database URL, Data API URL, ES256 private key, and private object-storage credentials.
3. Apply neon/migrations/001_initial_schema.sql, then 003 through 013, in numeric order. 002_storage_buckets.sql documents the separately provisioned Neon Object Storage bucket; it is not a SQL migration.
4. Install dependencies and start the app:

   ~~~bash
   npm ci
   npm run dev
   ~~~

5. Open http://localhost:3000.

Do not deploy against a database that has only some of the migrations applied. Migration 003_private_world_auth.sql hashes existing recovery keys, removes the raw key column, and replaces earlier access policies. Migration 006_world_preferences_update.sql permits authenticated worlds to update only their own preferences and updated_at columns. Migrations 008–013 harden private Peshtok engagement and RLS, add world-scoped memory organisation and search, record and enforce Soundtrack upload-rights attestations, and keep comment counters correct when notes move between videos.

## Neon project configuration

The Preview database uses PostgreSQL 17 in eu-central-1 (Frankfurt). The Neon Data API is configured with an external JWT provider that reads the public key from:

https://raw.githubusercontent.com/davidbritonooko-lang/memories-here/fix/release-hardening/public/.well-known/jwks.json

The provider requires the aud claim peshie-preview and a role claim of authenticated. The JWT subject is the world UUID. RLS policies use the private internal.current_world_id() helper, which reads the verified JWT subject from the Data API claims context and scopes access to that world.

The private object-storage bucket is peshie-media. Object keys use the form {world_id}/{photos|videos|audio|thumbnails}/{filename}. Upload, download and deletion URLs are short-lived and issued only after the server validates the active world cookie and path ownership.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| DATABASE_URL | Yes | Server-only Neon PostgreSQL connection string |
| NEXT_PUBLIC_NEON_DATA_API_URL | Yes | Public Neon Data API URL ending in /rest/v1 |
| WORLD_JWT_AUDIENCE | Yes | Expected audience for world-scoped JWTs |
| WORLD_JWT_PRIVATE_KEY_B64 | Yes | Base64-encoded ES256 private key; server-only |
| NEON_STORAGE_ENDPOINT | Yes | Neon Object Storage S3 endpoint |
| NEON_STORAGE_REGION | Yes | Object-storage region |
| NEON_STORAGE_BUCKET | Yes | Private media bucket name |
| NEON_STORAGE_ACCESS_KEY_ID | Yes | Server-only object-storage access key |
| NEON_STORAGE_SECRET_ACCESS_KEY | Yes | Server-only object-storage secret |
| CRON_SECRET | Yes for scheduled cleanup | Bearer token protecting the scheduled cleanup route |

Never expose DATABASE_URL, WORLD_JWT_PRIVATE_KEY_B64, or object-storage credentials to the browser, prefix them with NEXT_PUBLIC_, or commit their values.

World recovery keys are generated using cryptographic randomness. The server stores only their SHA-256 hashes and sets an HttpOnly session cookie. Treat a recovery key as a password. A recovery link containing the key can restore access on another device; the query parameter is removed from the address bar after it is read.

## Validation

Run these checks from the repository root:

~~~bash
npm ci
npm run type-check
npm run lint
npm test
npm run build
~~~

Unit tests use local-only client configuration and do not require a live Neon project. Live database policies, migrations, object-storage CORS and signed uploads, the authenticated archive-download round-trip, scheduled cleanup, and authenticated multi-device recovery must be verified against the non-production Preview project before production release.

## Deployment notes

The Preview Vercel project is configured independently from production. Its Neon credentials and signing keys are scoped to the fix/release-hardening Preview branch. Product work is maintained on product/peshie-roadmap and fast-forwarded to the isolated Preview branch for review. SQL migrations are applied separately; deploying the Next.js application does not apply database migrations automatically. Keep the cron route protected by CRON_SECRET and configure the Vercel Cron schedule from vercel.json.

The current installation experience is a Progressive Web App. A native Android/Capacitor package and physical-device acceptance test are not part of this repository checkout. User research, legal approval, pricing, beta participation and production deployment remain explicit release gates.
