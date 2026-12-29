# Reliability, Testing, and Operations

How TrioA catches regressions before release, protects data, and handles external outages.

## Testing Pyramid

The codebase carries 1,000+ automated test executions across three layers:

| Layer | Tooling | Scale | Focus |
|---|---|---|---|
| Backend unit tests | `xUnit`, `FluentAssertions` | 270+ executions (37 files) | Zero-I/O checks on pricing, promotion splits, bundle cost roll-ups, return math, safe CSV escaping, media rules, timezone boundaries, and DTO parity |
| Backend integration and guardrails | `WebApplicationFactory`, PostgreSQL 18, `Respawn` | 420+ executions (62 files) | Clean database resets between tests covering checkout concurrency, rate limits, idempotency, Clerk JWT fail-fast and webhook checks, SMTP failover, magic-byte uploads, analytics, and manual orders |
| Frontend unit and component tests | `Vitest`, `jsdom` | 350 cases (56 files) | Browser pixels and attribution, cart drawer, promotions UI, checkout flow, order timelines, API clients, and admin tools |
| End-to-end scaffold | `Playwright` | 1 smoke spec | Ready for broader full-stack browser journeys on staging |

Two integration suites act as automated architecture checks. Reflection tests catch background workers injecting scoped DB contexts, credential interpolation in logs, broken middleware ordering, transactions missing execution strategies, enums drifting from database check constraints, internal integer IDs leaking in promotion DTOs, and admin controllers returning raw entities or untyped objects.

## Frontend Guardrails (41 Checks)

Alongside TypeScript and ESLint, the frontend runs 41 synthetic guardrail and layout checks in CI:

- Six static checks enforce design tokens (blocking blur utilities, ad-hoc colors, raw unstyled inputs, and unsafe locale dates), asset hygiene, plain-language customer copy (no pretentious fluff or buzzwords), square image ratios, and a file-size ratchet that caps new files and only lets older large ones shrink.
- Three meta-checks plant fake violations to confirm scanners actually fail, block deprecated auth imports, and ban hardcoded support contact env vars.
- Two headless Chromium tests render real admin and storefront components with compiled Tailwind v4 styles across laptop and mobile sizes, verifying equal card heights, spacing, single-line KPI headers, and zero horizontal overflow.
- Twenty-five acceptance scripts check storefront flows, admin modules (including table width budgets), and campaign/funnel wiring.

## Security Practices

- Rate limiting separates routine session checks from sensitive auth endpoints and partitions checkout requests per authenticated user.
- PostgreSQL-backed idempotency keys hash payloads to stop duplicate orders or stock changes on retries, reject mismatched payloads, and clear stuck in-flight locks.
- Image uploads verify raw magic bytes against extensions and MIME types, decode fully, auto-orient, strip EXIF/IPTC/XMP metadata, re-encode to WebP under random filenames, and block path traversal.
- Antiforgery checks guard mutating browser routes alongside allowlisted CORS, HSTS, `nosniff` media headers, and strict frontend security headers.
- Customer order, address, and profile routes scope every query to the signed-in caller. Log sanitizers strip SMTP passwords, API keys, and auth headers before writing errors.
- Spreadsheet exports escape formula triggers, write UTF-8 with BOM for Arabic text in Excel, swap internal IDs for hashed keys, and allow optional PII redaction and cost stripping.

## CI/CD and Releases

GitHub Actions runs on pushes and pull requests with concurrency cancellation, a live PostgreSQL 18 container, Compose validation, release script tests, and cached browsers for layout tests. Brand guardrails run every time. Pull requests targeting production always execute the full blocking suite, while staging uses path-tiered runs so small edits stay fast.

A pre-commit hook stops accidental commits directly on production branches. A release helper checks git cleanliness and tag history, bumps versions across backend and frontend manifests together, builds the changelog from Conventional Commits, and opens promotion PRs and tagged releases. A small helper manages isolated git worktrees cleanly across Windows and Unix.

## Email Failover

Transactional email cycles through ordered SMTP providers behind a custom circuit breaker instead of depending on one relay:

- Quota and rate-limit errors put the exhausted provider on a long cooldown and fail over right away.
- Transient network or server errors apply a short cooldown before failing over.
- Permanent mailbox-not-found errors fail immediately without tripping the breaker or retrying another relay (unless a quota message appears too).

Auth emails stay isolated with Clerk so order traffic never competes with sign-ins or password resets.

## Shipping Rate Sync and Backups

An automated scraper refreshes the regional carrier rate matrix across Egyptian governorates and weight tiers using retry backoff and incremental caching. At runtime, the API keeps the matrix in memory for instant checkout quotes.

Backups follow a 3-2-1 layout: live production database and media volume, capped local rolling database snapshots for quick restores, and offsite object storage mirroring both dumps and uploaded media under automated lifecycle pruning. Alerts fire on success and failure, and documented disaster-recovery runbooks cover archive verification and atomic restores. Staging's synthetic data stays out of production backups.
