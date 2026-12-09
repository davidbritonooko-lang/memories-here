# Peshie UX and Information Architecture Specification

**Status:** Implemented baseline with validation outstanding.  
**Date:** 2026-12-09

## Navigation model

### Desktop

The desktop side navigation exposes Home, Memories, Journey, Rediscover, Collections, Peshtok, Soundtrack, Archive and Settings.

### Mobile

The bottom navigation keeps four high-frequency destinations visible: Home, Memories, Journey and Rediscover. A clearly labelled More sheet provides Collections, Peshtok, Soundtrack, Archive and Settings. Controls retain minimum touch-target dimensions and visible focus states.

## Page responsibilities

- **Home:** personal greeting, recent memory, high-level counts and shortcuts. Counts must use count queries; do not load complete media collections just to calculate dashboard totals.
- **Memories:** create, search, filter, browse, edit and archive. Search is debounced and server-side. Drafts remain available to their owner and are not included in Rediscover.
- **Memory detail:** title, event date, optional reflection, category, tags, location, media and associated soundtrack.
- **Journey:** chronological timeline and optional Life Chapters. Chapters are organisational containers, not copies of memories.
- **Collections:** thematic groups. A memory may appear in multiple collections through join records.
- **Rediscover:** previous-year memories for the current calendar date. No push notification is sent by this first implementation.
- **Peshtok:** existing private short-form feed. No public cross-world feed or simulated engagement.
- **Soundtrack:** existing private audio and playlist experience. Provider links and licensing workflow remain future work.
- **Archive:** recoverable archived items with explicit permanent deletion safeguards.
- **Settings:** profile, preferences, theme, installation and account controls.

## Core flows

### Quick capture

1. Open Memories or use the global capture action.
2. Enter a title and date.
3. Optionally add a reflection, category and comma-separated tags.
4. Save as a draft or add to the private archive.
5. Add photos, videos and soundtrack later.

### Organise a memory

1. Create a Collection or Life Chapter.
2. Select an existing memory.
3. Associate it with the selected container.
4. Remove the association without deleting the memory.

Deleting a Collection or Chapter must never delete the underlying memories or media.

### Rediscover

1. Open Rediscover.
2. The app requests memories for today's month/day from previous years.
3. Select a memory to open its detail page.
4. Empty state explains that the archive will populate over time.

## Interaction and accessibility requirements

- Every form has a visible label, validation, loading state and actionable error state.
- Destructive actions require a clear confirmation and explain what is and is not deleted.
- Buttons and links must be keyboard accessible and expose accessible names.
- Active navigation exposes `aria-current="page"`.
- Mobile controls maintain at least 44 CSS px target size; the navigation uses a 52 px minimum height.
- Respect system light/dark preference and reduced-motion settings.
- Avoid colour-only status communication and ensure text contrast.
- Do not use infinite scroll without an accessible alternative or clear pagination semantics.
- Search and timeline results must be paginated for large archives.

## Archive export

Settings provides a private-world ZIP export. It contains a JSON manifest, relational records and the original photo, video and audio objects streamed from private object storage. The ZIP is not password-encrypted; the interface warns users to store it securely. The export endpoint requires the HttpOnly private-world session, rejects cross-origin requests, validates every object path against the current world and does not expose storage credentials or signed URLs in the manifest.

## Known UX limitations

- Timeline and Collection/Chapter pickers currently load at most 100 recent memories; add cursor pagination before supporting large archives.
- Search has a 100-result page limit and does not yet expose date-range or tag filters in the interface.
- Collection and Chapter editing/reordering is not yet exposed in the UI.
- On This Day is a page-level feature; notification preferences and delivery are not implemented.
- Mobile/desktop behaviour has automated component coverage but has not been verified on a physical device matrix.
