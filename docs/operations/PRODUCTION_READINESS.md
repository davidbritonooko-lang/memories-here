# Peshie — Production Readiness Checklist

**Status:** Checklist; not a production approval.  
**Current release environment:** Protected Vercel Preview with an isolated Neon branch.

## Infrastructure and data

- [ ] Confirm production Neon project, region, role grants and environment separation.
- [ ] Verify all migrations in a disposable production-like branch before production application.
- [ ] Verify automated backup coverage and retention on the actual plan.
- [ ] Complete a documented restore drill and record recovery time and recovery point.
- [ ] Verify private object-storage bucket policies, CORS, lifecycle and signed URL expiry.
- [ ] Test media cleanup outbox and scheduled worker execution end-to-end.
- [ ] Set database connection, storage, request and upload limits.

## Security

- [ ] Complete independent review of authentication, account recovery and session revocation.
- [ ] Run cross-world RLS tests for every table and every foreign-key relationship.
- [ ] Test storage access with guessed and modified object keys.
- [ ] Review rate limiting, abuse controls, secret rotation and dependency vulnerabilities.
- [ ] Confirm no diagnostic endpoints or test accounts are exposed in production.
- [ ] Verify data export and account-closure behaviour.

## Reliability and operations

- [ ] Configure error monitoring, structured logs and actionable alerts.
- [ ] Define incident severity, on-call ownership and escalation paths.
- [ ] Define deployment rollback and database rollback/forward-fix procedures.
- [ ] Verify scheduled jobs, retry behaviour and duplicate-job safety.
- [ ] Establish support response procedures and a status communication process.

## Product acceptance

- [ ] Complete real-user beta and resolve critical/high-severity defects.
- [ ] Complete supported-device and accessibility acceptance testing.
- [ ] Verify first-memory creation, editing, media upload/download, search, collections, chapters and rediscovery in an authenticated browser.
- [ ] Verify user export and account closure.
- [ ] Approve age eligibility, privacy notice, terms and music rights policies.
- [ ] Approve pricing, subscription terms and customer support capacity if billing is enabled.

## Deployment control

- [ ] Production environment variables reviewed and set by an authorised operator.
- [ ] Production migration plan reviewed and approved.
- [ ] Production deployment explicitly authorised by the product owner.
- [ ] Post-release monitoring window and rollback owner confirmed.
