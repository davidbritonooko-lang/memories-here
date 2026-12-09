# Peshie — Delivery Roadmap and Release Gates

This roadmap is a delivery sequence, not a claim that all work is complete. Each feature must pass its acceptance criteria and tests before it is considered done.

| Phase / steps | Scope | Required outcome | Current status |
|---|---|---|---|
| 1.1 | Product identity and definition | Approved product vision, boundaries, domain concepts and decisions | Draft documented; user research and founder decisions pending |
| 1.2 | Existing implementation audit | Capability inventory, architecture/security gaps and baseline checks | Repository audit documented; runtime verification pending |
| 1.3 | User research | Interviews, usability sessions and validated assumptions | Cannot be completed without real prospective participants |
| 2.4 | Information architecture | Sitemap, navigation, user flows and empty/error states | Proposed structure documented; UX validation pending |
| 2.5 | Design system | Tokens, components, responsive and accessibility specs | Existing system present; full audit and improvements pending |
| 3.6 | World identity | Secure identity, recovery, sessions and account lifecycle | Existing baseline; end-to-end verification and gaps pending |
| 3.7 | Memories | Capture, edit, browse, archive and metadata | Existing Moments baseline; richer Memory specification pending |
| 3.8 | Media pipeline | Validation, private storage, processing, retries and cleanup | Existing baseline; full runtime/large-file verification pending |
| 4.9 | Journey timeline | Chronological year/month navigation | Not implemented |
| 4.10 | Collections | Curated groups with non-duplicated memory records | Not implemented |
| 4.11 | Life Chapters | Optional time-bounded personal chapters | Not implemented |
| 5.12 | Search and filters | Indexed, world-scoped search and combined filters | Not implemented |
| 5.13 | Rediscover | On This Day, anniversaries and related memories | Not implemented |
| 6.14 | Soundtrack | Memory/chapter associations and rights-compliant provider links | Existing standalone soundtrack; richer associations pending |
| 6.15 | Peshtok | Explicit private-expression scope; social controls only after approval | Existing private feed; synthetic comments and like integrity need remediation |
| 7.16 | AI organisation | Consent-based, reviewable suggestions and search | Not implemented; requires privacy/vendor review |
| 8.17 | Security | RLS, ownership, session, media and abuse tests | Existing baseline; expanded adversarial audit pending |
| 8.18 | Operations | Monitoring, backup restoration, cron and incident runbooks | Partial documentation; drills and runtime verification pending |
| 8.19 | Responsive/accessibility | Supported-device, keyboard and screen-reader acceptance | Partial existing support; full test matrix pending |
| 9.20 | Commercial model | Cost model, pricing research and subscription policy | Not decided; requires business approval and research |
| 10.21 | Controlled beta | Real-user acceptance and defect resolution | Not started; requires recruited participants |
| 10.22 | Production launch | Legal/security/operations gates and explicit release approval | Not authorised or ready to claim complete |

## Delivery rules

- Work in an isolated branch and Preview environment.
- Do not merge to the production branch or change production data without explicit approval.
- Keep database migrations additive and reversible where practical; review destructive migrations separately.
- Every database feature requires world-isolation tests, including cross-world references.
- Every user flow requires loading, empty, success and failure states.
- Test mobile layouts and keyboard/accessibility behaviour throughout implementation.
- Do not mark user research, legal review, billing approval, music licensing or production release as complete without evidence from the responsible people.
