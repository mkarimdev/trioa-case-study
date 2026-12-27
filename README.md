# TrioA Perfumes: Engineering Case Study

A full-stack e-commerce storefront, internal operations portal, and backend platform I built alone from scratch over 4+ months for [trioa-perfumes.com](https://trioa-perfumes.com). It is live in production.

[![Live Store](https://img.shields.io/badge/Live-trioa--perfumes.com-111111?style=flat)](https://trioa-perfumes.com)
![.NET 10](https://img.shields.io/badge/.NET_10-ASP.NET_Core_10-512BD4?style=flat&logo=dotnet&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?style=flat&logo=docker&logoColor=white)

> High-level engineering summary of a live commercial system. Source code, credentials, and client business rules are private.

[Features](docs/features.md) · [Architecture](docs/architecture.md) · [Key Decisions](docs/key-decisions.md) · [Reliability & Testing](docs/reliability-and-testing.md)

## Role and Ownership

I started with an empty repository and took this to production by myself over 4+ months. That meant owning the database schema, REST API, customer storefront, admin portal, automated tests, CI pipeline, deployment setup, and offsite backups.

## Why Build Custom?

The fair question with any custom store is why the brand didn't just use Shopify or a local hosted builder.

For a simple catalog, a hosted platform is faster. It gets expensive and messy once you need custom tester boxes that pull from real warehouse stock, advanced Buy X Get Y and spend-tier discounts that stay accurate on partial refunds, proper profit and cost tracking, returns handling, and bilingual English/Arabic pages. On hosted platforms, every one of those turns into another paid plugin with separate rules and disconnected data. Local selling makes that gap even wider: most orders come through WhatsApp or Instagram DMs, customers pay partial deposits on cash-on-delivery orders, and shipping depends on regional rate tables.

Building it custom put all of those pieces in one codebase. Features that normally live across half a dozen paid add-ons are built in natively, and the brand owns its data outright without monthly plugin sprawl.

Payments, order states, couriers, and shipping calculation are isolated behind clean interfaces. The system handles local transfers, cash on delivery with deposits, and regional shipping rate tables out of the box, and any online payment gateway or live courier API can be plugged in later as a new adapter without rewriting checkout or order logic.

## System Scale

| Area | Scope |
|---|---|
| Backend API | `.NET 10` REST API with 29 controllers, 150+ endpoints, 28 database entities, 30 migrations, 90+ domain services, and 5 background workers |
| Web Application | `Next.js 16` + `React 19` + `Tailwind CSS v4` with 46 pages (21 storefront, 25 admin) and 220+ UI components |
| Testing & Checks | 1,000+ automated tests across backend unit, PostgreSQL integration, and frontend suites, plus 36 frontend guardrail and browser layout checks |
| Operations & Docs | 9 architecture decision records, path-tiered GitHub Actions CI, automated releases, and 3-2-1 offsite backups |

## What It Does

Customers shop on a fast, mobile-first storefront with scent-note search, fixed bundles, and a slot-based Discovery Set builder. Guest carts merge into accounts automatically on sign-in, and the cart drawer shows live progress toward active promotions. Checkout handles Egyptian governorate shipping, local payment options, and order tracking, plus English and Arabic policy pages.

Staff run the business from a separate admin portal built for dense daily work on laptops. It covers five analytics views (sales, profitability, inventory velocity, payments, and customers) alongside a manual order terminal for WhatsApp, Instagram, Facebook, and phone sales. Returns, promotions, stock adjustments, audit logs, staff accounts, and safe CSV/JSON exports all live in the same workspace.

The `.NET 10` backend coordinates everything on PostgreSQL 16. It handles auth through Clerk, automatic email failover across SMTP providers, server-side conversion tracking for Meta and TikTok, stale cart and unpaid order cleanup, and scheduled offsite backups.

More detail on each module is in [docs/features.md](docs/features.md).

## Architecture

```mermaid
flowchart TD
    subgraph Clients["Clients"]
        Customer["Customer Storefront (Web & Mobile)"]
        Staff["Operations Staff (Admin Portal)"]
    end

    subgraph Platform["Containerized Platform"]
        Web["Next.js Web App (Storefront + Admin)"]
        Api["ASP.NET Core REST API (5 Background Workers)"]
        Db[("PostgreSQL 16 (Isolated Prod / Staging)")]
        Storage[("Persistent Media Volume")]
    end

    subgraph External["External Services"]
        Clerk["Clerk (Auth, Webhooks & Staff Sync)"]
        Email["Multi-Provider SMTP Failover"]
        Shipping["Regional Shipping Rate Matrix"]
        Pixels["Meta CAPI & TikTok Events"]
        Backups["Offsite Object Storage (3-2-1)"]
    end

    Customer --> Web
    Staff --> Web
    Web --> Api
    Web --> Clerk
    Api --> Db
    Api --> Storage
    Api --> Clerk
    Api --> Email
    Api --> Shipping
    Api --> Pixels
    Db -.-> Backups
    Storage -.-> Backups
```

See [docs/architecture.md](docs/architecture.md) for the boundaries between frontend, API, database, auth, analytics, and deployment.

## Tech Stack

| Layer | Choice | Why I Picked It |
|---|---|---|
| Backend | `.NET 10`, ASP.NET Core, EF Core | Strong typing, predictable speed, solid relational mapping, and native background workers |
| Frontend | `Next.js 16`, `React 19`, `TypeScript`, `Tailwind CSS v4` | Good SEO and server rendering for catalog pages, shared UI pieces, and strict types against the API |
| Database | `PostgreSQL 16` | Reliable constraints, row-level locking under concurrent checkouts, and honest accounting ledgers |
| Identity | `Clerk` | Offloads password storage, MFA, and session rotation while keeping internal keys decoupled |
| Email | Multi-provider SMTP (`MailKit`) | Fails over automatically with a circuit breaker so one relay outage doesn't drop mail |
| Testing | `xUnit`, `Respawn`, `Vitest`, `Playwright` | Fast unit tests, real PostgreSQL integration resets, and headless browser layout checks |
| Deployment | `Docker`, `Coolify`, `Traefik` TLS, Cloudflare R2 | Non-root containers, separated staging and production, and bounded offsite backups |

## Real Problems Solved

Here are a few of the practical issues that drove the design. All 9 decision records are in [docs/key-decisions.md](docs/key-decisions.md):

- **Shared stock inside custom tester boxes:** Discovery Sets needed to pull from real tester inventory without letting shoppers buy testers alone or skewing product profit reports. Storing bundles as parent-child line items kept warehouse counts and margins accurate.
- **Discounts that hold up on partial refunds:** Simple order-level discounts drift during rounding and open loopholes when someone returns a paid item while keeping a free gift. Splitting discounts proportionally with the Hamilton-Hare method solved it down to the smallest currency unit.
- **Chat and phone orders without fake accounts:** Requiring a registered user on every order breaks WhatsApp and Instagram sales. Making orders stand alone let staff log them cleanly and attach them to real customer accounts later if those buyers sign up.
- **Reporting that survives DST changes:** Egypt's daylight saving shift skips midnight, which quietly drops or misplaces orders in naive daily charts. Dedicated Cairo-time boundary handling and checkout-time cost snapshots keep historical reports steady.
- **Catching regressions alone:** With no QA team, I leaned on automated guardrails: 1,000+ tests, reflection checks that stop internal IDs or bad transaction patterns from slipping through, and headless browser checks verifying admin layouts on laptop screens.

## Testing and Operations

The test suite runs against real PostgreSQL 16 containers in GitHub Actions, resets state cleanly between tests, and checks brand and design rules on every pull request. Production deploys are always gated by the full suite, while staging uses path-tiered runs to stay fast. Details live in [docs/reliability-and-testing.md](docs/reliability-and-testing.md).

## Commercial and IP Notice

This repository is a high-level summary of a proprietary commercial platform built and sold to a client. Source code, credentials, infrastructure details, internal schemas, and brand-specific business rules are intentionally left out.
