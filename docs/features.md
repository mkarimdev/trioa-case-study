# Feature Inventory

What customers and staff can actually do inside the TrioA platform. Brand-specific pricing rules, limits, and internal thresholds are left out.

## Customer Storefront (21 Pages)

The public site focuses on fast mobile browsing, simple scent discovery, and low-friction checkout in Egypt.

- **Catalog and search:** Shoppers filter by audience, brand, price, stock status, and olfactory notes across top, heart, and base pyramids. Search matches product names, fragrance references, brands, and notes at once, and shoppers can toggle grid density.
- **Product pages:** Pages use incremental static regeneration, dynamic OpenGraph tags, and structured product data for search engines. Variant selection, scent pyramids, and a scroll-triggered sticky purchase bar stay consistent across products.
- **Curated bundles and Discovery Sets:** Shoppers can grab fixed-price collections or build a custom tester box by filling slots. The builder blocks duplicate fragrances, filters available testers in place, shows live savings, and lets buyers reopen and edit a box straight from the cart drawer.
- **Cart drawer:** Standalone bottles, curated bundles, and Discovery Sets sit together cleanly with expandable item lists. When a guest signs in, their cart merges into their account automatically. The drawer also tracks progress toward free shipping and active offers, compares coupons against automatic deals so customers know if they already have the better price, and suggests related scents.
- **Checkout:** Supports Egyptian governorates and cities with weight-based shipping calculated from the destination rate matrix. Phone numbers normalize automatically. Local payment options include cash on delivery with deposit support, InstaPay, and mobile wallets, guarded against accidental double submissions and retries.
- **Account area:** Order history, saved addresses, Clerk profile management, and a live order tracking view showing payment instructions, printable receipts, cancellation requests, and WhatsApp support links.
- **Bilingual pages and SEO:** Story, shipping, returns, privacy, and terms pages ship in both English and Arabic with RTL styling. Sitemaps and robots rules switch behavior automatically between staging and production.

| Catalog & Note Filtering | Discovery Set Builder |
| --- | --- |
| ![Storefront catalog with scent-note filtering](../assets/storefront-catalog.png) | ![Custom Discovery Set slot builder](../assets/storefront-discovery.png) |

<p align="center">
  <img src="../assets/storefront-mobile.png" alt="Mobile storefront view" width="300" />
</p>

## Admin Operations Portal (25 Routes)

Staff run daily work from a separate, denser workspace designed for laptop screens, with both light and scoped dark modes.

### Overview and Analytics

The overview page loads live numbers in parallel so staff immediately see urgent queues (pending deposits, orders ready to ship, low or out-of-stock items), daily KPIs, a recent sales chart, recent orders, and top-profit products.

Five analytics views use Cairo-timezone date presets built to stay accurate across daylight saving shifts:

- **Sales and trends** cover active orders, booked versus delivered AOV, gross/net figures, shipping margin, daily trends, governorates, and sales channels.
- **Profitability and COGS** use cost snapshots captured at checkout, so editing catalog prices later never rewrites past months. Virtual bundles push revenue and costs back into their component brands proportionally.
- **Inventory velocity** tracks stock valuation, turnover, recent run-rates, and depletion forecasts, flagging out-of-stock, critical, low, dead, and healthy items.
- **Payments** break down cash collected, outstanding receivables, payment method shares, and the deposit conversion and forfeiture funnel.
- **Customers** show buyer counts, repeat rates, net lifetime value, average order value, and address histories.

![Admin operations overview dashboard](../assets/admin-overview.png)

### Orders, Manual POS, and Returns

Plenty of Egyptian orders still happen in chat or on the phone. The admin portal includes a manual order terminal for WhatsApp, Instagram, Facebook, phone, and direct staff entry. While staff add bottles, curated bundles, or custom Discovery Sets, a live server quote computes totals, shipping, promotions, and deposits before submission. It also handles self-pickup orders and backdated order entry when staff catch up on offline logs.

Inside an order's detail page, staff step through validated status transitions, verify payments and deposits, attach courier tracking, issue refunds, print clean light-mode A4 packing slips, open prefilled WhatsApp messages, and claim guest or chat orders onto real customer accounts later.

Returns and exchanges follow their own tracked flow for refunds, exchanges, and damaged or wrong-item claims. The flow checks configurable eligibility windows, previews net refunds or exchange credits, restocks items optionally, and creates linked replacement orders in one place.

### Catalog, Promotions, and Inventory

- Catalog screens manage products, variants, brands, olfactory note lists, curated bundles, Discovery Sets, and ordered image galleries. A two-tier delete guard archives items tied to past orders or stock movements so history stays intact, while letting unused drafts be removed cleanly.
- The promotion builder supports automatic rules and coupon codes (including bulk random code batches) across percentage or fixed discounts, free shipping, Buy X Get Y, and spend-tier ladders targeting six catalog dimensions. Staff can dry-run draft rules against sample carts in an in-memory simulator before publishing.
- Inventory tools handle single and atomic batch stock adjustments with mandatory reason codes and checks blocking negative balances. Every change writes to an append-only ledger with unit cost snapshots, reference codes, and staff attribution.

![Admin promotions builder and rules](../assets/admin-promotions.png)

### Staff, Audit Logs, Settings, and Exports

- Customer directories pair order stats with account editing, Clerk-synced lockouts, and delete guards when orders exist.
- Super-admin staff screens provision accounts through PostgreSQL and Clerk together, block dangerous self-actions (demotion, lockout, deletion, reset), revoke other sessions on password resets, and force temporary password rotation before admin access opens.
- Audit logs track admin changes with staff attribution, sanitized readable IDs, and links directly to the affected record.
- Settings screens manage store contact details, payment instructions, social links, stock alert thresholds, and scheduled announcement bars.
- Exports download UTF-8 CSV and JSON files for orders, products/inventory, and bundles with Excel formula escaping, hashed customer keys, optional PII redaction, and optional cost stripping.

## Background Workers

Five background workers keep routine and slow jobs out of user requests. They expire unpaid stale orders (restoring reserved stock and logging the event), clean up abandoned guest carts, dispatch server-side Meta and TikTok conversion events from queued channels with retries, and run a staging-only order simulator so test environments always feel alive.
