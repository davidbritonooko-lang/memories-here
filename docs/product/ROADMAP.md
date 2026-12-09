# Peshie — Delivery Roadmap and Release Gates

This roadmap is a delivery sequence, not a claim that all work is complete. Each feature must pass its acceptance criteria and tests before it is considered done.

| Phase / steps | Scope | Required outcome | Current status |
|---|---|---|---|
| 1.1 | Product identity and definition | Approved product vision, boundaries, domain concepts and decisions | Product definition documented; unresolved founder/legal decisions remain |
| 1.2 | Existing implementation audit | Capability inventory, architecture/security gaps and baseline checks | Audit documented; Preview database checks completed; live browser round-trip pending |
| 1.3 | User research | Interviews, usability sessions and validated assumptions | Protocol prepared; sessions require real prospective participants |
| 2.4 | Information architecture | Sitemap, navigation, user flows and empty/error states | Navigation and core page routes implemented; usability validation pending |
| 2.5 | Design system | Tokens, components, responsive and accessibility specs | Existing tokens/themes reused; responsive/accessibility audit pending |
| 3.6 | World identity | Secure identity, recovery, sessions and account lifecycle | Existing baseline; end-to-end verification and gaps pending |
| 3.7 | Memories | Capture, edit, browse, archive and metadata | Reflection/category/tags, search and Memories terminology implemented; full capture/media runtime verification pending |
| 3.8 | Media pipeline | Validation, private storage, processing, retries and cleanup | Existing baseline; full runtime/large-file verification pending |
| 4.9 | Journey timeline | Chronological year/month navigation | Implemented with paginated query (first 100 on current page) |
| 4.10 | Collections | Curated groups with non-duplicated memory records | Create/delete and memory associations implemented; edit/reorder and pagination pending |
| 4.11 | Life Chapters | Optional time-bounded personal chapters | Create/delete and assign/unassign implemented; edit/reorder pending |
| 5.12 | Search and filters | Indexed, world-scoped search and combined filters | Full-text title/reflection/category search and category filter implemented; date/tag filters pending |
| 5.13 | Rediscover | On This Day, anniversaries and related memories | On This Day page/RPC implemented; notification preferences and related-memory suggestions pending |
| 6.14 | Soundtrack | Memory/chapter associations and rights-compliant provider links | Upload-rights attestation is enforced and immutable; provider links/chapter associations pending |
| 6.15 | Peshtok | Explicit private-expression scope; social controls only after approval | Synthetic comment UI removed; idempotent likes and qualified RLS policies implemented; public sharing remains disabled |
| 7.16 | AI organisation | Consent-based, reviewable suggestions and search | Not implemented; requires privacy/vendor review and approved provider credentials |
| 8.17 | Security | RLS, ownership, session, media and abuse tests | Peshtok and organisation cross-world tests passed; export auth/path checks and Soundtrack attestation enforcement added; broader adversarial/live browser testing pending |
| 8.18 | Operations | Monitoring, backup restoration, cron and incident runbooks | Readiness checklist documented; restore drills, scheduled execution and runtime verification pending |
| 8.19 | Responsive/accessibility | Supported-device, keyboard and screen-reader acceptance | Responsive layouts and keyboard semantics added; physical-device and screen-reader acceptance pending |
| 9.20 | Commercial model | Cost model, pricing research and subscription policy | Not decided; requires storage/AI cost modelling, willingness-to-pay research and business approval |
| 10.21 | Controlled beta | Real-user acceptance and defect resolution | Not started; requires recruited participants |
| 10.22 | Production launch | Legal/security/operations gates and explicit release approval | Not authorised; legal review, beta, production restore drills and owner approval remain required |

## Delivery rules

- Work in an isolated branch and Preview environment.
- Do not merge to the production branch or change production data without explicit approval.
- Keep database migrations additive and reversible where practical; review destructive migrations separately.
- Every database feature requires world-isolation tests, including cross-world references.
- Every user flow requires loading, empty, success and failure states.
- Test mobile layouts and keyboard/accessibility behaviour throughout implementation.
- Do not mark user research, legal review, billing approval, music licensing or production release as complete without evidence from the responsible people.


## Current technical delivery checkpoint

The product branch now contains the product definition, repository audit, UX specification, research protocol, memory metadata/search, Memories navigation, Journey, Collections, Rediscover, Peshtok integrity fixes, Soundtrack rights enforcement and a streaming private-world ZIP export. Database migrations through 011 have been applied and tested on the isolated Preview Neon branch. User research, age eligibility, privacy/terms/legal review, native-device acceptance, production restore drills, pricing, AI vendor/consent decisions, beta participation and production release are not complete because they require external evidence or explicit approvals.
