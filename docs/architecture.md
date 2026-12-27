# Architecture Overview

TrioA is a monorepo with a headless `.NET 10` REST API and a `Next.js 16` frontend serving both the storefront and admin portal, backed by `PostgreSQL 16` inside Docker containers.

## Topology

```mermaid
flowchart LR
    Users["Customers & Staff"] --> Edge["Reverse Proxy & TLS"]
    Edge --> Web["Next.js Web App\n(Storefront + Admin)"]
    Web -->|"REST / SSR / CSRF"| Api["ASP.NET Core API"]
    Api --> Db[("PostgreSQL 16")]
    Api --> Media[("Media Volume")]
    Web -.-> Clerk["Clerk Auth"]
    Api -.->|"JWKS + Webhooks"| Clerk
    Api -.->|"Failover"| Email["SMTP Providers"]
    Api -.->|"Async Workers"| Pixels["Meta CAPI / TikTok"]
    Db -.->|"Scheduled"| R2["Offsite Object Storage"]
```

## Frontend and API Boundary

Next.js handles rendering, SEO, and interaction. The `.NET 10` API owns pricing, promotion evaluation, stock validation, permissions, and state transitions. The browser is never trusted for totals or authorization.

A shared API client switches cleanly between internal server URLs and browser URLs, unwraps typed responses, and pulls Clerk tokens dynamically so JWTs never sit in `localStorage`. Mutating browser calls carry antiforgery tokens and recover once automatically if a CSRF token goes stale. Overlapping requests for public settings and active promos share a single in-flight call.

## Integration Readiness

Payment states, transaction ledgers, courier records, and shipping calculators sit behind clean interfaces instead of being tied to one provider. Wiring in an online payment gateway webhook or a live courier API means adding a provider adapter and config rather than rewriting checkout, order tracking, or accounting.

## Identity and Access Control

Clerk handles authentication so the system never stores passwords, OTP codes, or custom refresh tokens:

- Incoming API tokens validate statelessly against Clerk's JWKS keys, skipping per-request database lookups for token checks.
- Signed webhooks keep local users synced across creates, updates, and soft deletes.
- If a new buyer reaches checkout before the webhook lands, just-in-time provisioning creates or links their local record safely.
- Admin and super-admin routes check JWT roles and confirm against PostgreSQL that the staff member is still active with the right role, so deactivation takes effect right away.
- New or password-reset staff accounts hit a global server quarantine until they rotate their temporary password.
- Staff accounts cannot use storefront carts or place customer orders.

## Data Integrity and Concurrency

PostgreSQL 16 holds 28 core entities across 30 migrations. Key records use a three-tier ID scheme: internal integer keys for compact joins and provider independence, non-enumerable prefixed ULIDs on API routes, and readable codes on invoices, receipts, and stock adjustments.

Product variants use optimistic row versioning. Critical writes (checkout, batch stock updates, cancellations, exchanges, promotion redemptions) wrap explicit transactions inside execution strategies and lock rows in ascending ID order to avoid deadlocks.

Database-level check constraints protect payment and fulfillment states, non-zero inventory ledger changes, single-dimension promotion targets, and positive prices and stock. Filtered unique indexes block duplicate payment or tracking references, while partial covering indexes keep expiration scans and sales-velocity queries quick. Order, payment, and stock history cannot be cascade-deleted; used catalog records are soft-archived instead.

## Analytics and Ad Attribution

Reporting runs in Cairo local time rather than naive UTC. Egypt's spring daylight saving shift skips midnight, so calendar helpers move invalid local midnights forward and guard end-of-day bounds so late orders land on the right day.

Profit reports read cost and shipping snapshots saved at checkout. Editing catalog prices later won't rewrite past months, and virtual bundles split revenue and costs across component brands proportionally.

Ad tracking pairs browser pixels with server-side Meta Conversions API and TikTok Events workers:

- Browser and server share the order number as an event ID so platforms deduplicate conversions cleanly.
- Client guards keep reloads from firing purchase events twice.
- Attribution cookies and click IDs pass through checkout to improve server-side matching.
- Emails and phone numbers are normalized and SHA-256 hashed before leaving the system.
- Server events drain from in-memory channels with timeouts and exponential retries, so ad-platform hiccups never slow down or break checkout.

## Separate UI Systems

Both interfaces live in one Next.js app under separate design guides. The storefront stays strictly light-mode with editorial typography, breathing room, square product frames, and RTL Arabic layouts on policy pages. The admin portal is denser, built for laptop screens, and uses a scoped dark mode that never bleeds into the storefront or printed invoices. Heavy blur effects are banned globally to keep scrolling smooth.

## Environments and Deployment

Both the API and web frontend build into multi-stage, non-root Docker images with health checks. Production and staging sit behind a reverse proxy with automated TLS, each wired to its own isolated PostgreSQL database. Staging runs synthetic traffic behind HTTP basic auth and `noindex` headers so test data never touches production records, backups, or ad pixels.
