# Key Engineering Decisions

The TrioA repository keeps 9 architecture decision records covering the main tradeoffs I ran into during the build. Here is the short version of each one, with internal code names and client-specific rules stripped out.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/order-lifecycle-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="../assets/order-lifecycle-light.png" />
  <img alt="Order Lifecycle and Atomic Checkout Flow" src="../assets/order-lifecycle-dark.png" width="100%" />
</picture>

## 1. Discovery Sets, Curated Bundles, and Margin Accounting

Problem: The brand sells fixed curated bundles and custom Discovery Sets where shoppers pick distinct testers for one box price. Those testers are real physical stock. They can't be bought individually, and bundle discounts shouldn't distort product-level profit reports.

Approach: I added a separate standalone-purchasable flag instead of overloading active status, so testers stay out of the main catalog while remaining pickable inside the builder. Carts and orders store bundles as parent-child rows: the parent carries the commercial price and rolled-up unit cost, while child rows point to the real physical variants for fulfillment and stock depletion.

Result: Shared bottle and tester counts stay accurate, duplicate scents are blocked inside a box, and margin reports stay honest.

## 2. Unified Promotion Engine and Penny-Exact Discounts

Problem: Supporting Buy X Get Y, spend-tier ladders, free shipping, and targeted brand, note, or bundle rules broke naive order-level discounts. Partial returns opened rounding drift and loopholes where buyers could return paid items while keeping free gifts at full value.

Approach: Every campaign runs through one qualifier-to-reward pipeline. Reward selection defaults to the cheapest eligible item to protect margins, and a single-promotion rule picks the best automatic product and shipping deal instead of allowing free stacking. Discounts split across participating line items using the Hamilton-Hare Largest Remainder Method down to the smallest currency unit.

Result: Zero rounding drift, exact partial refunds, and clear progress nudges in the cart drawer.

## 3. Realistic Staging Data via a Synthetic Order Simulator

Problem: Checking analytics charts, depletion forecasts, and fulfillment queues against an empty staging database hides pagination, date-bucketing, and UI edge cases until launch.

Approach: I built an idempotent catalog seeder and a hybrid simulator that loads realistic historical activity, backfills gaps on startup, and advances synthetic Egyptian orders on a schedule with regional weighting and transit curves. It is blocked from running in production and requires admin auth in staging.

Result: Staging feels like an active store every day without ever touching real customer data or ad pixels.

## 4. Staff Access and Password Rotation

Problem: Email-bound seeders can duplicate admin accounts after someone changes an email, and temporary passwords shouldn't rely on frontend redirects alone to force updates.

Approach: Seeding switched to role-based idempotency. A global server guard blocks quarantined staff accounts until they rotate their temporary password, and admin tools reject dangerous self-actions (demotion, lockout, deletion, reset) while revoking other sessions on password resets.

Result: Tighter internal access control enforced on the server, with full audit attribution.

## 5. Monorepo Layout, Three-Tier Testing, and Release Automation

Problem: As the storefront, admin portal, API, and scripts grew, manual version bumps and loose testing let frontend and backend contracts drift apart.

Approach: I organized the repo into clean source and test layers with three tiers: in-memory unit tests, PostgreSQL integration tests with architecture guardrails, and an E2E scaffold. Branch protection blocks direct commits to production branches, and a release helper keeps versions and Conventional Commits changelogs in sync across backend and frontend manifests.

Result: Repeatable releases with automated checks catching contract drift before merge.

## 6. Isolated Staging and Production on Lean Hosting

Problem: Running heavy duplicate stacks for staging and production on a lean host risks running out of memory during builds, and leaving staging crawlable hurts SEO and confuses shoppers.

Approach: Changes move through a staging-to-production pull-request flow with path-tiered CI checks so staging stays quick while production runs the full suite. Both environments use separate logical databases inside a managed PostgreSQL instance, builds serialize to avoid memory spikes, and staging stays behind basic auth and `noindex` headers.

Result: Safe pre-release verification without paying for idle servers.

## 7. Decoupled Auth Without Vendor Lock-In

Problem: Running custom JWT signing, client refresh locks, and password/OTP tables added security surface and caused race conditions between concurrent server and browser requests.

Approach: I moved auth to Clerk with stateless JWKS checks, signed webhooks, and just-in-time user provisioning to eliminate checkout races before webhooks land. Commerce tables still link on internal integer IDs, with the external auth ID kept purely as a mapping column.

Result: No self-hosted password storage, no refresh-token races, and the option to leave Clerk later without migrating orders or ledgers.

## 8. Separating Orders from User Accounts for Social Commerce

Problem: Requiring a registered user on every order broke WhatsApp, Instagram DM, and phone sales where buyers share delivery info without signing up. Creating fake accounts polluted customer lists and ruined repeat-buyer numbers.

Approach: I made the customer link nullable on orders and promotion redemptions so each order works as its own fulfillment and financial record. Staff enter manual orders cleanly, then attach them to real customer accounts later if those people register.

Result: Honest repeat-buyer metrics, zero ghost accounts, and one order pipeline across web and chat channels.

## 9. Automated 3-2-1 Backups and Recovery

Problem: Live orders, ledgers, and product images need to survive a full server loss without risking runaway cloud storage bills.

Approach: I set up 3-2-1 backups keeping rolling database snapshots locally for fast restores while mirroring database dumps and uploaded media to offsite object storage under strict retention and lifecycle rules. Automated alerts report success or failure, and documented disaster-recovery runbooks govern archive verification and single-transaction restores. Staging data stays excluded.

Result: Fast local recovery, reliable offsite durability, and predictable storage bills.
