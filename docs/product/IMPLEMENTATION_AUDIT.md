# Peshie — Existing Implementation Audit

**Audited ref:** `fix/release-hardening` at `b08998bec735a6c396b449ddb3851632a84ea622`  
**Audit date:** 2026-12-09  
**Scope:** repository inspection and local automated baseline; no production data inspected or changed.

## 1. Current stack

- Next.js 16.4.6, React 19.3, TypeScript 5, Tailwind CSS 4.
- Neon PostgreSQL 17 with Neon Data API/PostgREST.
- Application-managed ES256 world JWTs and HttpOnly recovery/session cookie.
- PostgreSQL RLS for world isolation.
- Private Neon Object Storage accessed through server-issued S3-compatible presigned URLs.
- Vercel Preview deployment and protected preview access.
- PWA manifest and service worker; no native Android/Capacitor package in the repository.

## 2. Existing capabilities found

| Capability | Evidence in repository | Audit status |
|---|---|---|
| World identity | `src/features/identity`, `src/lib/world`, identity API routes | Implemented; live end-to-end recovery needs runtime verification |
| Profile and preferences | `user_profiles`, `worlds.preferences`, settings page | Partial; confirm profile lifecycle and recovery UX |
| Moments with drafts | `/moments`, create/edit/detail components, `moments` table | Implemented baseline; lacks full memory context fields |
| Photo/video media | media components, storage validation/service and signed URL APIs | Implemented baseline; verify full runtime and large-file behaviour |
| Archive/restore/purge | archive page, RPCs, cleanup outbox migrations | Implemented baseline; backup/restore operations still require operational drills |
| Soundtrack | tracks, playlists, player and moment-track associations | Implemented baseline; licensing model and memory/chapter associations incomplete |
| Peshtok | video feed, upload modal, comments and likes | Implemented as world-scoped feature; not a public social network |
| Theme | theme provider and CSS tokens | Implemented baseline |
| PWA/offline | manifest, service worker and offline engine | PWA only; application routes require connectivity per README |
| Search | no unified memory search surface found in route inventory | Missing |
| Timeline | no dedicated Journey/timeline route found | Missing |
| Collections | no collection table or feature found in initial schema/source inventory | Missing |
| Life Chapters | no chapter table or feature found | Missing |
| Rediscover / On This Day | no dedicated feature found | Missing |
| Notifications | no in-app notification subsystem found in source inventory | Missing |
| Billing/subscriptions | no billing integration found | Missing |
| AI organisation | no AI integration found | Missing |
| Cross-world sharing | current data model and RLS are world-scoped | Not implemented; intentionally out of initial scope |

## 3. Findings requiring remediation or explicit acceptance

### P0 — Synthetic Peshtok comments

`src/features/peshtok/CommentsDrawer.tsx` imports `generateRandomSimulatedComment` and can create simulated comments. The code marks them with `is_simulated`, and the UI labels them, but the production user experience still contains synthetic engagement. The existing tests explicitly validate the simulated social engine. Remove this behaviour from real-user feeds; if demo data is retained, isolate it to a non-production demo fixture and never write it into user databases or analytics.

### P1 — Like consistency and idempotency

`peshtokRepo.toggleLike` in `src/lib/neon/db.ts` performs a read followed by a delete/insert, ignores mutation errors and returns a delta (`-1` or `+1`) rather than an authoritative count. Concurrent requests can race. The initial `likes` schema does not declare a unique constraint on `(world_id, video_id)`. Replace with an atomic database operation and enforce uniqueness. Counts should be derived or transactionally maintained, not trusted from a client-side delta.

### P1 — Social relationship ownership

Review RLS and database constraints for comments and likes to ensure a row owned by world A cannot reference a Peshtok item owned by world B. World-level RLS on the child row alone does not prove that referenced parent ownership matches. Apply composite ownership constraints or guarded RPCs and test with two worlds.

### P1 — Memory model is too narrow for the proposed product

The `moments` table currently contains title, date, location reference, draft/offline flags and presentation settings. Rich reflections, tags/categories, life chapters and collections are not represented as first-class domain relationships. Add only the fields and relationships validated by the PRD; avoid overloading JSON metadata for core queryable relationships.

### P1 — Home loads complete collections to display counts

The home page calls `listByWorld`, `listTracks` and `listFeed` and derives counts from returned arrays. This will scale poorly as personal archives grow. Add count/summary queries and paginated list APIs before large-user rollout.

### P1 — Media signing and processing verification

The repository contains signed URL and storage flows, but a successful unit suite does not prove that live upload, download, cleanup and browser CORS work in the deployed Preview runtime. Perform authenticated Preview smoke tests using a dedicated test world and disposable media, then verify cleanup.

### P2 — Product terminology is inconsistent

The product recommendation uses Memories, while the implementation uses Moments in navigation, page titles, routes and database entities. Plan a compatibility-preserving user-facing terminology migration; do not rename tables/routes without a migration and backward-compatibility plan.

### P2 — Soundtrack rights and data model

The current schema stores audio files and playlists. The product should prefer licensed provider links or user-owned audio and must not distribute copyrighted music without rights. Provider integration and licensing are unresolved.

### P2 — Operational readiness is incomplete

The README documents migration order, Preview configuration and cron protection, but scheduled execution, restore drills, physical-device testing, incident response and production monitoring require independent verification.

## 4. Baseline verification

Executed in a clean ephemeral development box against the audited branch:

- `npm ci`: passed; zero reported npm vulnerabilities. The box defaulted to Node 25.9, which did not satisfy the repository's `26.x` engine declaration.
- Node 26.14 was invoked explicitly for validation.
- TypeScript: `tsc --noEmit` passed.
- ESLint: passed.
- Vitest: 16 test files passed; 159 tests passed.
- Production build: not yet re-run in this audit session.
- Live Preview identity/session/media round trip: not established by this audit.
- Physical iOS/Android device acceptance: not performed.

## 5. Recommended remediation order

1. Remove synthetic engagement from production Peshtok and correct the corresponding tests.
2. Fix atomic/idempotent likes and verify parent-child ownership constraints.
3. Define and implement the Memory data model and user-facing terminology.
4. Add collections and chapters with RLS and integrity constraints.
5. Add efficient timeline, search and rediscovery queries.
6. Add responsive/accessibility and real-device acceptance coverage.
7. Complete operational, legal, user research and monetisation gates before public launch.
