# Demo Data

SitePilot has no front-end demo mode. Every screen reads live data from the API, so a demo is a normal
organization with seeded records.

## Setting up a demo organization

1. Create a database and run the migrations: `pnpm --filter @sitepilot/backend exec prisma migrate deploy`.
2. Run the seed: `pnpm db:seed`. On an empty database it first creates the demo owner
   (`demo@shreeganesh.example`) and the "Shree Ganesh Constructions" organization (`prisma/seed-demo-account.ts`), then
   fills every organization that has an owner. Running it again skips whatever is already seeded.

The seed adds projects, team members for each role (project manager, site engineer, procurement, finance,
all with the password `SitePilot@2026!`, which `DEMO_PASSWORD` can override for the owner), workers and
attendance, materials, warehouses and stock, vendors, purchase orders and deliveries, vendor bills, payments,
budgets, cash flow, daily reports, one weekly report schedule, and billing: two client contracts with RA
bills in draft, submitted and certified states and client receipts (`prisma/seed-billing.ts`).

## One-click demo sign-in

Set `NEXT_PUBLIC_DEMO_PASSWORD` (the seed password) in `apps/frontend/.env.local`. The sign-in page then
shows "Explore the demo workspace", and `/demo` signs in as any seeded role with one click. Leave it unset in
production: the password ends up in the browser bundle, and every visitor would share one organization.

## What isn't seeded

- **Generated reports**: they need real PDF and Excel files, so generate one from the Reports page.
- **Subcontract billing**: only client contracts are seeded; create a subcontract from the Billing page.
- **AI insights**: connect an AI key in Settings → AI (or request a trial), then refresh insights on the
  AI Insights page. The dashboard shows the latest snapshot.

The dashboard only shows what exists: budget vs paid out comes from project budgets and released
payments, approvals from real pending requests, and attendance from marked attendance.
