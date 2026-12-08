# Peshie â€” Her World

Peshie is a private personal archive for moments, photos, videos, notes, and soundtracks. The application uses Next.js 16, React 19, TypeScript, and Supabase.

## Implemented product areas

| Phase | Product area | Current implementation |
|---|---|---|
| 1â€“3 | Foundation, design system, application shell | Next.js app, shared UI primitives, responsive navigation and layout |
| 4 | World identity | Server-validated recovery identity, hashed recovery keys, HttpOnly session cookie, short-lived world-scoped JWT |
| 5â€“6 | Database and storage | Supabase schema, world-scoped access policies, private media buckets and signed URLs |
| 7 | Media management | Photo/video upload and media association workflows |
| 8â€“9 | Music engine and soundtrack library | Track management, playback queue and soundtrack browsing |
| 10â€“12 | Moments | Moment creation, listing, detail presentation and associated media/soundtrack data |
| 13 | Archive | Transactional archive/restore/purge with a durable Storage cleanup outbox |
| 14â€“16 | PeshTok | Short-video feed, playback, comments and likes |
| 17 | Installation | Installability detection and PWA manifest/service worker support |
| 18 | Offline | Opt-in, world-scoped media caching; application routes still require connectivity |
| 19 | Theme | Light/dark theme support following the device preference, with an in-app setting |
| 20 | Settings | World preference controls and cloud persistence |
| 21 | Home | Recent activ¶»§q«^