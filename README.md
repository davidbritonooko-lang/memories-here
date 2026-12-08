# Peshie — Her World

Peshie is a private personal archive for moments, photos, videos, notes, and soundtracks. The application uses Next.js 16, React 19, TypeScript, and Supabase.

## Implemented product areas

| Phase | Product area | Current implementation |
|---|---|---|
| 1–3 | Foundation, design system, application shell | Next.js app, shared UI primitives, responsive navigation and layout |
| 4 | World identity | Server-validated recovery identity, hashed recovery keys, HttpOnly session cookie, short-lived world-scoped JWT |
| 5–6 | Database and storage | Supabase schema, world-scoped access policies, private media buckets and signed URLs |
| 7 | Media management | Photo/video upload and media association workflows |
| 8–9 | Music engine and soundtrack library | Track management, playback queue and soundtrack browsing |
| 10–12 | Moments | Moment creation, listing, detail presentation and associated media/soundtrack data |
| 13 | Archive | Transactional archive/restore/purge with a durable Storage cleanup outbox |
| 14–16 | PeshTok | Short-video feed, playback, comments and likes |
| 17 | Installation | Installability detection and PWA manifest/service worker support |
| 18 | Offline | Opt-in, world-scoped media caching; application routes still require connectivity |
| 19 | Theme | Light/dark theme support following the device preference, with an in-app setting |
| 20 | Settings | World preference controls and cloud persistence |
| 21 | Home | Recent activity, library summaries and contextual greeting |

The phase labels reflect the implementation history in this repository; they are not a substitute for a separate product acceptance specification. A successful build and unit-test suite do not establish that every workflow has been verified against a live Supabase project or on physical mobile devices.

## Requirements

- Node.js 22 or later
- npm
- A Supabase project with the required Storage and database features

## Local setup

1. Copy `.env.example` to `.env.local` and fill in the values from your Supabase project.
2. Apply every SQL migration in `supabase/migrations/` in numeric order (`001` through `006`). Review the migrations against the target project before applying them.
3. Install dependencies and start the app:

   ```bash
   npm ci
   npm run dev
   ```

4. Open <http://localhost:3000>.

Do not deploy against a database that has only some of the migrations applied. Migration `003_private_world_auth.sql` replaces the earlier access model, hashes existing world recovery keys, removes the raw key column, and replaces the earlier broad policies. Migration `006_world_preferences_update.sql` permits authenticated worlds to update only their own `preferences` and `updated_at` columns.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL used by the browser SDK |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key used for world identity operations and private cleanup |
| `SUPABASE_JWT_SECRET` | Yes | Server-only HS256 signing secret for short-lived world-scoped JWTs |
| `SUPABASE_URL` | No | Optional server-side URL; defaults to `NEXT_PUBLIC_SUPABASE_URL` |
| `CRON_SECRET` | Yes for scheduled cleanup | Bearer token used to authenticate the scheduled Storage cleanup route |

Never expose `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_JWT_SECRET` to the browser, prefix them with `NEXT_PUBLIC_`, or commit their values. The service-role key bypasses row-level security. Use the JWT signing secret configured for the target Supabase project.

World recovery keys are generated using cryptographic randomness. The server stores only their SHA-256 hashes and sets an HttpOnly session cookie. Treat a recovery key as a password. A recovery link containing the key can restore access on another device; the query parameter is removed from the address bar after it is read.

## Validation

Run these checks from the repository root:

```bash
npm ci
npm run type-check
npm run lint
npm test
npm run build
```

Unit tests use a local-only Supabase URL fallback and should not require a live project. Live database policies, migrations, Storage permissions, scheduled cleanup, and authenticated multi-device recovery must still be verified against a non-production Supabase project before production release.

## Deployment notes

Configure all required environment variables in the appropriate Vercel environments. Apply and verify the database migrations separately; deploying the Next.js application does not apply SQL migrations automatically. Keep the cron route protected by `CRON_SECRET` and configure the Vercel Cron schedule from `vercel.json`.

The current installation experience is a Progressive Web App. A native Android/Capacitor package and physical-device acceptance test are not part of this repository checkout.
