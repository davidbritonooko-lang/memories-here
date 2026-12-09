# Peshie — Her World: Product Definition

**Status:** Proposed product baseline; subject to validation with prospective users and legal review.  
**Version:** 1.0  
**Date:** 2026-12-09

## 1. Product vision

Peshie is a private-first personal memory platform, designed with women as its primary audience, where a person can preserve experiences, organise a personal history, express herself intentionally, and rediscover meaningful moments over time.

Peshie should become more valuable as a person's history grows. Its primary value is not publishing content or maximising time spent in an app; it is helping people preserve and revisit the context and meaning of their lives.

## 2. Positioning

**Positioning statement:** Peshie is the personal digital world for preserving, organising and rediscovering the experiences that matter.

**Core promise:** Keep the moments that matter, in context, and find them again when they matter to you.

**Primary product job:** When a user experiences something worth remembering, Peshie helps her capture it with minimal effort, preserve its context, organise it over time and rediscover it later.

## 3. Audience and assumptions

- Primary audience: women who want a personal, private place to preserve and revisit their experiences.
- Product research must include women with different ages, cultures, abilities, devices, connectivity conditions and digital habits. Do not assume one set of preferences represents all women.
- Exact age eligibility, onboarding safeguards and age-appropriate social capabilities are unresolved product/legal decisions and must be settled before public availability.
- The product should not require a user to publish content or participate in social interactions to receive its core value.
- The product may be useful beyond its primary audience, but any broader audience decision requires product and brand approval.

## 4. Product principles

1. **Private by default:** a newly created memory is visible only to its owner unless the owner deliberately changes its audience through a supported, explicit sharing flow.
2. **Capture first, organise later:** a user can save a simple memory without completing a long form.
3. **Context matters:** a memory may contain media, a date, title, reflection, location, people references, tags and soundtrack associations. Optional fields remain optional.
4. **Time creates value:** chronology, life chapters, anniversaries and rediscovery help the archive become more useful over time.
5. **Ownership and portability:** users should understand ownership, access, export, retention and account-closure rules.
6. **No fabricated engagement:** synthetic comments, likes, followers or activity must never be presented as genuine user behaviour. Demo data must be clearly segregated from real accounts and production data.
7. **Respectful engagement:** no dark patterns, forced posting, popularity ranking or manipulative notification loops.
8. **Accessible everywhere:** responsive layouts, keyboard access, assistive-technology support, readable contrast and reduced-motion preferences are baseline requirements.
9. **AI is optional:** AI-assisted organisation must be consent-based, explainable, reviewable and privacy-conscious.

## 5. Core product model

### 5.1 Personal World

The authenticated user's private space and ownership boundary. It contains the user's profile, memories, media, collections, chapters, soundtrack data, preferences and any content they deliberately share.

### 5.2 Memory (current implementation name: Moment)

The primary first-class product object. A memory records an experience and may include:

- Title (required, with a sensible quick-capture default or draft flow to be evaluated).
- Event date (required in the current implementation and defaulted to today; revisit optional-date behaviour after user research).
- Description/reflection (optional).
- Photos and videos (zero or more).
- Location (optional and explicitly supplied or consented).
- People references (optional; avoid importing contacts without consent).
- Tags/category (optional).
- Soundtrack associations (optional).
- Life Chapter associations (zero or one primary chapter initially; multiple only if user research supports it).
- Collection associations (zero or more).
- Visibility and lifecycle state (private, draft, archived; sharing states only after sharing is designed).

The existing `/moments` route and `moments` database table may remain as internal compatibility names during a staged terminology migration. New user-facing language uses **Memories**; legacy `/moments` routes and database names remain for compatibility. Do not rename database objects merely for cosmetic consistency.

### 5.3 Media Asset

A separately stored private asset associated with one or more memories where the data model permits. The database record owns metadata and relationships; object storage holds bytes. Signed URLs are short-lived access capabilities, not public links.

### 5.4 Collection

A user-curated thematic grouping of existing memories. Collections must reference memories rather than duplicate them or their media.

### 5.5 Life Chapter

An optional time-bounded or user-ordered period of a person's life. Chapters group memories and can have a title, description, dates and cover media. Users are not required to organise their archive into chapters.

### 5.6 Soundtrack

Music and audio intentionally associated with memories, chapters or user-created playlists. Initial support should prioritise user-owned audio and links to licensed music services. Peshie must not redistribute copyrighted music without the necessary rights.

### 5.7 Peshtok (repository currently labels it PeshTok)

A distinct short-form expression experience. In the initial product, it remains inside the owner's private world. It is a private short-form video journal in the initial release. Personal notes may be attached to a clip; likes and social engagement are not part of the private-first experience. It is not a public cross-user social network. Cross-world discovery, comments, likes, sharing and public profiles require a separately approved social product specification, moderation design, age/safety policy and security review.

Synthetic sample comments may exist only in an isolated demo environment with unmistakable labels. They must not appear in real user feeds or be counted as engagement.

### 5.8 Rediscover

A personal discovery surface that can present memories from this date in prior years, anniversaries, related memories and curated periods. It must be optional, respectful and user-controllable.

## 6. Product boundaries

Peshie is not intended to be:

- A generic public social network whose core value depends on likes, followers or viral distribution.
- A replacement for a user's cloud backup without explicit backup, export and recovery guarantees.
- A music streaming service or a distributor of unlicensed music.
- An AI system that makes unreviewable claims about a person's identity, relationships or feelings.
- A platform that automatically publishes private memories.

## 7. Experience architecture

Proposed primary destinations:

1. **Home:** personal greeting, quick capture, recent memories and a restrained rediscovery preview.
2. **Memories:** capture, browse, edit, search and filter the personal archive.
3. **Journey:** chronological timeline and optional Life Chapters.
4. **Rediscover:** On This Day, anniversaries and related memories.
5. **Collections:** user-curated groups of memories.
6. **Soundtrack:** personal tracks, playlists and memory associations.
7. **Peshtok:** private short-form expression initially; sharing only after separate approval.
8. **Profile and Settings:** identity, privacy, theme, notifications, export, security and account controls.

The navigation should be adapted to screen size and usage research; this list is a product information architecture, not a requirement to display eight equally prominent navigation items on mobile.

## 8. Trust, privacy and safety requirements

- Enforce world-level access server-side and in PostgreSQL RLS; never rely on client-side filtering as an access control.
- Validate ownership of every relationship, not just the top-level row. For example, a comment or media association must not be attachable to another world's record.
- Keep media private and issue short-lived signed URLs only after authorization.
- Provide account recovery, session visibility/revocation and optional stronger authentication.
- Define data export, retention, deletion, anonymisation, backups and account closure with applicable legal review. Do not promise absolute or indefinite retention.
- Minimise collection of precise location and sensitive personal information; make collection optional and explain its purpose.
- Provide content reporting, blocking, moderation and age-appropriate safeguards before any cross-user social functionality is released.
- Do not use real user content to train or improve AI features without a separate, informed opt-in.

## 9. Success measures

Primary product outcome: users can reliably preserve and later rediscover meaningful experiences.

Track privacy-preserving, aggregate measures:

- Activation: percentage of new users who create their first memory.
- Time to first value: time from account creation to first successfully saved memory.
- Capture completion and upload failure rates.
- Weekly and monthly active memory creators.
- Search success and zero-result rates.
- Rediscovery engagement: users who intentionally open a previously saved memory.
- Retention by cohort, interpreted alongside user-reported value rather than screen time alone.
- Export completion and account-recovery success.
- Support incidents, privacy incidents and unauthorised-access attempts.

Do not optimise for raw time-on-app, notification opens or posting volume as standalone goals.

## 10. Monetisation direction

A freemium subscription model is a hypothesis, not a confirmed decision. Premium value may include additional storage, advanced organisation, enhanced export and optional AI assistance. Do not finalise prices or storage quotas until infrastructure cost modelling and user willingness-to-pay research are complete. Never hold existing user memories hostage behind a subscription or block export of a user's own data.

## 11. Explicit unresolved decisions

| Decision | Current position | Evidence/approval needed |
|---|---|---|
| Exact audience and age eligibility | Women-first; age gate unresolved | Founder decision, user research and legal review |
| Public sharing | Not in initial scope | Separate product, moderation and security approval |
| Peshtok name and purpose | Short-form personal expression; naming inconsistent | Brand decision and user testing |
| Memory vs Moment terminology | Memory is the product concept; Moment is legacy implementation | UX/content audit and migration plan |
| Location capture | Optional only | Privacy review and explicit consent design |
| AI processing | Optional, later phase | Vendor/data-flow review and opt-in design |
| Music integrations | Licensed provider links preferred | Provider API and licensing review |
| Subscription pricing | Not decided | Cost model and willingness-to-pay research |
| Retention/deletion policy | Must be legally compliant and transparent | Kenya and any target-market legal review |

## 12. Release gates

No public launch until the team has:

- Validated the core value proposition with prospective users.
- Completed the private memory capture, browse, edit and export workflows.
- Verified world-level isolation and media access with adversarial tests.
- Completed responsive and accessibility testing on supported devices.
- Verified backup restoration and incident response.
- Approved privacy, terms, retention, deletion and age-eligibility policies.
- Removed synthetic engagement from real-user experiences.
- Completed an invite-only beta and resolved critical/high-severity defects.
