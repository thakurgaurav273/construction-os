# Architecture Decision Records (ADR)

> Product: SitePilot
>
> Version: 1.0
>
> Last Updated: July 2026

---

# Purpose

This document records important architectural decisions made throughout the development of SitePilot.

Every significant technical decision should answer:

- What decision was made?
- Why was it made?
- What alternatives were considered?
- What are the consequences?

The goal is to preserve engineering context for future developers and AI coding assistants.

---

# ADR-001 - Modular Monolith Architecture

**Status**

Accepted

**Date**

2026-07

---

## Context

SitePilot is a new SaaS product.

The MVP requires rapid iteration while maintaining clean architectural boundaries.

Microservices introduce deployment complexity, distributed debugging, and operational overhead that is not justified at the current scale.

---

## Decision

Adopt a **Modular Monolith Architecture**.

Each domain is implemented as an isolated NestJS module with clear boundaries.

Modules communicate through services rather than direct database access or controller-to-controller calls.

---

## Alternatives Considered

### Microservices

Pros

- Independent deployment
- Independent scaling

Cons

- Increased infrastructure complexity
- Distributed transactions
- Higher operational cost

Rejected for MVP.

---

### Traditional Monolith

Pros

- Simple deployment

Cons

- Risk of tightly coupled code
- Difficult long-term maintenance

Rejected.

---

## Consequences

Positive

- Faster development
- Easier onboarding
- Single deployment
- Clear module ownership

Negative

- Entire application deploys together
- Future extraction may require additional work

---

# ADR-002 - Next.js App Router

**Status**

Accepted

---

## Context

The frontend requires:

- Server rendering
- Fast navigation
- SEO readiness
- Modern React architecture

---

## Decision

Use **Next.js App Router**.

---

## Alternatives

React SPA

Rejected because:

- Less suitable for future marketing pages
- Limited server capabilities
- Less flexibility

---

## Consequences

Benefits

- Server Components
- Streaming
- Better routing
- Better performance

---

# ADR-003 - NestJS Backend

**Status**

Accepted

---

## Context

The backend requires:

- Strong architecture
- Dependency Injection
- Validation
- Guards
- Scalable module system

---

## Decision

Adopt NestJS.

---

## Alternatives

Express

Rejected because:

- Minimal structure
- Architecture enforced manually

FastAPI

Rejected because:

- Team expertise is primarily TypeScript
- Shared types become harder

---

## Consequences

Benefits

- Type safety
- Modular architecture
- Strong ecosystem

---

# ADR-004 - PostgreSQL

**Status**

Accepted

---

## Decision

Use PostgreSQL as the primary database.

---

## Alternatives

MongoDB

Rejected.

Construction ERP data is highly relational.

Relationships include:

Projects

↓

Purchase Orders

↓

Materials

↓

Invoices

↓

Payments

↓

Reports

PostgreSQL is a better fit.

---

# ADR-005 - Prisma ORM

**Status**

Accepted

---

## Decision

Prisma is the only ORM.

---

## Reasons

- Type-safe queries
- Excellent developer experience
- Strong migrations
- Great TypeScript support

Raw SQL should only be introduced for proven performance bottlenecks.

---

# ADR-006 - Multi-Tenant Database

**Status**

Accepted

---

## Decision

Use a **shared database with row-level tenant isolation**.

Every business entity references:

```
organizationId
```

All application queries must enforce organization filtering.

---

## Alternatives

Separate database per tenant.

Rejected.

Too much operational complexity for the target customer size.

---

## Consequences

Benefits

- Lower infrastructure cost
- Simpler backups
- Easier maintenance

Trade-off

Application code must rigorously enforce tenant isolation.

---

# ADR-007 - RBAC

**Status**

Accepted

---

## Decision

Permissions drive authorization.

Roles are collections of permissions.

Never hardcode authorization logic based solely on role names.

---

## Example

```
Role

↓

Permissions

↓

Endpoint Access
```

This allows organizations to define flexible role structures in future releases.

---

# ADR-008 - REST API

**Status**

Accepted

---

## Decision

Expose functionality through REST APIs.

---

## Alternatives

GraphQL

Rejected for MVP.

REST provides:

- Simpler debugging
- Better caching
- Easier onboarding
- Lower complexity

GraphQL may be reconsidered for public APIs in the future.

---

# ADR-009 - TanStack Query

**Status**

Accepted

---

## Decision

All server state is managed with TanStack Query.

Do not duplicate server state in Zustand.

---

## Rationale

Benefits

- Automatic caching
- Request deduplication
- Background refetching
- Optimistic updates
- Loading and error management

---

# ADR-010 - Zustand

**Status**

Accepted

---

## Decision

Use Zustand only for lightweight client-side state.

Examples

- Theme
- Sidebar
- Current Organization
- User Preferences

Do not store API data in Zustand.

---

# ADR-011 - S3-Compatible Object Storage

**Status**

Accepted

---

## Decision

Store uploaded files in S3-compatible object storage.

Supported providers include:

- AWS S3
- Cloudflare R2
- MinIO

The database stores metadata only.

---

# ADR-012 - Event-Driven Side Effects

**Status**

Accepted

---

## Decision

Business operations emit domain events.

Example

```
Purchase Approved

↓

PurchaseApprovedEvent

↓

Notification

↓

Audit Log

↓

Email

↓

Activity Timeline
```

Business logic should not directly trigger secondary effects.

---

# ADR-013 - AI Provider Abstraction

**Status**

Accepted

---

## Decision

Never call AI providers directly from feature modules.

Architecture

```
Feature

↓

Prompt Builder

↓

AI Service

↓

Provider Adapter

↓

LLM
```

This enables switching between:

- OpenAI
- Anthropic
- Gemini
- Ollama

without changing business logic.

---

# ADR-014 - Design System

**Status**

Accepted

---

## Decision

Every interface must use the shared design system.

Avoid page-specific styling wherever possible.

Reusable components take precedence over one-off implementations.

---

# ADR-015 - Authentication Strategy

**Status**

Accepted

---

## Decision

Use JWT Access Tokens with Refresh Tokens.

Recommendations

- Short-lived access tokens
- Rotating refresh tokens
- Secure HttpOnly cookies for web clients

---

# ADR-016 - Background Processing

**Status**

Accepted

---

## Decision

Long-running tasks should execute asynchronously.

Examples

- AI generation
- Report exports
- PDF generation
- Bulk emails
- Image processing

HTTP requests should return quickly and delegate heavy work to background workers.

---

# ADR-017 - Procurement Workflow

**Status**

Accepted

**Date**

2026-10-19

---

## Context

Procurement moved from demo data to real write flows: vendors, RFQs, purchase orders, deliveries and goods receipts.
Approvals and receipts carry financial weight, so the rules must hold regardless of which client calls the API.

---

## Decision

- Purchase orders follow `DRAFT → PENDING → APPROVED | REJECTED | CHANGES_REQUESTED`. Only drafts and orders sent back for changes are editable. Open orders can be cancelled until goods are received.
- The requester can't review their own order (segregation of duties). Rejections and change requests require a note.
- Awarding an RFQ creates a **draft** purchase order at the quoted rates. It still goes through normal approval.
- Goods are received against approved orders only, never beyond the outstanding quantity. Each receipt gets a GRN number.
- Totals, delivery status, overdue flags and vendor stats are derived on read, never stored.
- The backend is authoritative. The frontend mirrors these rules (`features/procurement/utils/order-rules.ts`) only to decide which actions to offer.

---

## Alternatives

- Letting the awarded RFQ auto-approve its purchase order: rejected, because it bypasses approval for the largest orders.
- Storing computed totals and statuses: rejected, because they drift whenever line items or receipts change.

---

## Consequences

- A single-user organization can't approve its own orders. A second member is needed to review.
- Receiving goods doesn't update inventory yet. Linking receipts to inventory stock is follow-up work.

---

# ADR-018 - Payables and Three-Way Match

**Status**

Accepted

**Date**

2026-10-20

---

## Context

Finance was read-only seeded data. Vendor bills weren't linked to vendors, purchase orders or receipts. "Overdue" was a stored status, and the vendor outstanding balance was a stored number that never changed.

---

## Decision

- Invoices are vendor bills (accounts payable): `DRAFT → PENDING_APPROVAL → APPROVED → PARTIALLY_PAID → PAID`, or `REJECTED` / `CANCELLED`. The bill number is unique per vendor.
- A bill may be raised against an approved purchase order. Its vendor and project come from the PO, and its lines may reference PO lines.
- **Three-way match** per line, computed on read: billed qty must not exceed received-but-unbilled qty, the rate must not exceed the PO's effective (post-discount) rate by more than 1%, and GST must match. A bill with a variance can still be approved, but only with a note explaining the override.
- Payments are requested against approved bills: `PENDING → APPROVED → PAID`. A payment can't exceed the bill's balance not already covered by pending, approved or paid payments; the invoice row is locked while checking. Marking a payment paid updates the bill's status in the same transaction.
- Maker-checker applies twice: whoever enters a bill can't approve it, and whoever requests a payment can't approve it.
- Overdue, balance due and vendor outstanding balance are derived, never stored (`vendors.outstandingBalance` was dropped).
- Invoice and payment history is written to the shared `Activity` feed against the invoice. No separate audit table.
- User-entered "can't be in the future" dates allow one day of slack. Dates are compared in UTC, but users ahead of UTC (India) enter them in local time.

---

## Alternatives

- Header-level matching (invoice total vs PO total): rejected, because it hides over-billing on one line behind under-billing on another.
- Blocking approval of mismatched bills: rejected. Price escalations and approved substitutions are normal in construction, so an explained override is more realistic than a hard stop.

---

## Consequences

- New payments always belong to an invoice. Older payments without one can still be approved and paid, but have no linked bill or history entry.
- Budgets (`spent`, `committed`) and the cash flow ledger are still entered data, not derived from POs and payments. Mapping PO categories to budget categories is follow-up work.

---

# ADR-019 - Permission-Based Access Control

**Status**

Accepted

**Date**

2026-10-20

---

## Context

Every endpoint checked only that the caller was signed in. Any member, including a viewer, could approve purchase orders, approve and release payments, or change organization settings. The role was read from the JWT, so role changes and removals took effect only when the token expired. Admins could also grant themselves or others the Owner role.

---

## Decision

- **Permissions, not roles, guard actions.** The catalogue (`Permission` in `@sitepilot/types`; labels and the role → permission map in `backend/src/common/permissions`) has one entry per business action: `po.approve`, `invoice.approve`, `payment.release`, `finance.view`, and so on. Code checks permissions; role names appear only in the map.
- **Reads are open, writes and money are not.** Any member can read operational data (projects, procurement, workforce, materials). Every write needs its own permission, and financial data (invoices, payments, budgets, cash flow, financial reports) needs `finance.view`.
- `@RequirePermission()` with `PermissionsGuard`. Class-level and route-level lists are combined, so the finance controllers carry `finance.view` and each write adds its own permission.
- **Role is looked up per request.** The JWT strategy reads the membership on every request, so a role change or removal applies immediately. `/auth/me` returns the current role and permissions, and the frontend hides actions with `useCan()` / `<Can>`.
- Status-dependent rules stay in services: only approvers can cancel an approved PO or invoice, or someone else's open one. Maker-checker still applies on top of permissions.
- Only owners can grant, change or remove the Owner role.
- A test (`npm test` in the backend) fails if any write endpoint lacks a route-level permission, or references a permission outside the catalogue.

---

## Alternatives

- Hardcoded role checks per endpoint: rejected, because they scatter business policy and make custom roles impossible later.
- Per-organization editable roles stored in the database: deferred. The map is a single data structure, so it can move to a table without touching guards or controllers.

---

## Consequences

- One extra membership lookup per authenticated request.
- Approval limits (e.g. a project manager approves POs up to ₹5L) aren't implemented yet. They'd sit beside the permission check in the approve services.
- Read access isn't scoped to project membership yet; any member reads all projects in the organization.

---

# ADR-020 - Receipts Post to Stock

**Status**

Accepted (resolves the inventory gap noted in ADR-017)

**Date**

2026-10-20

---

## Context

Goods receipts didn't touch inventory, so stock drifted from reality after every delivery. Stock is tracked at two levels: per store (`InventoryItem` + `InventoryTransaction`) and per material across the organization (`Material.quantity` + `MaterialMovement`, read by the Materials module). Stock adjustments updated only the store level. "Reorder" buttons only showed a toast.

---

## Decision

- **PO lines can link to a catalogue material** (`PoLineItem.materialId`), set when the PO is raised or on first receipt (the link is then saved on the line). Unlinked lines are services, hire or one-off items and never touch stock.
- **Units must match** (with common aliases: bag/Bags, cum/Cu.m, MT/tonnes). Mismatched units (MT vs kg) are refused instead of converted.
- **One stock ledger** (`StockLedgerService`) changes quantities. A receipt updates the store item, the material total, both movement logs and the material's moving-average cost (agreed rate after discount, excluding GST) in the GRN's transaction. Adjustments now also keep the material total in step. Invariant: `Material.quantity` = Σ store quantities.
- **Receiving store:** the chosen store, or the project's site store when it has exactly one; otherwise the user must choose. The GRN records the store (`Delivery.warehouseId`).
- **Reorder suggestion:** quantity = target level − available − open PO quantity (approved or awaiting approval), never negative. The target is the material maximum or twice the reorder level. Vendor and rate come from the last approved purchase. Reordering opens a prefilled draft PO; nothing is ordered without the normal approval.
- Procurement depends on Inventory, not the reverse. The reorder service reads PO tables but doesn't import the procurement module.

---

## Alternatives

- Converting between units (MT ↔ kg) automatically: rejected for now. Conversions need per-material factors (bag weight, density), and a wrong guess corrupts stock silently.
- Auto-linking existing PO lines to materials by name: rejected. Descriptions rarely match catalogue names exactly, so a wrong link would post stock to the wrong item.

---

## Consequences

- Existing PO lines are unlinked until their first receipt asks for the material.
- Direct edits to `Material.quantity` through the Materials form can still break the invariant. Stock changes should go through receipts, transfers and adjustments.
- The material and receipt pickers list up to 100 materials; larger catalogues will need a searchable picker.

---

# ADR-021 - Material Issues to Project Sites

**Status**

Accepted (closes the Material.quantity consequence of ADR-020)

**Date**

2026-10-23

---

## Context

Stock arrived through GRNs but never left a store except through transfers and adjustments, so project consumption (`MaterialProjectUsage.consumed`) was seed data only. The Materials form could still edit `quantity`, `reserved` and `incoming` directly, and stored a free-text warehouse name that didn't match the real stores.

---

## Decision

- **Issue and return notes.** Stock leaves a store for a site on a numbered Material Issue Note (`MIN-0001`) and comes back on a Material Return Note (`MRN-0001`), both stored as `MaterialIssue` with the store, project, quantity, carrying cost at the time, and who recorded it. Numbers are unique per organization and retried on a clash, like PO numbers.
- **Through the ledger.** `StockLedgerService.issueToProject` / `returnFromProject` update the store item, the material total, both movement logs and the project's consumed quantity in one transaction. The availability check (`quantity − reserved ≥ issue`) and the decrement are one SQL statement, so concurrent issues can't overdraw a store. A project can't return more than it has been issued.
- **Consumption means issued to site.** `MaterialProjectUsage.consumed` is the net quantity issued minus returned. `allocated` is the planned quantity (e.g. from the BOQ), set per project and material.
- **Catalogue edits don't touch stock.** The Materials form no longer accepts quantity fields or a warehouse name. Per-store stock is read from inventory items, and opening stock is recorded as a count adjustment at a store.
- **Archive, not delete.** Only materials with no stock on hand and nothing incoming can be archived. The SKU stays reserved so history remains traceable.
- New permission `material.issue` (project managers and store managers). Setting the plan needs `project.update`.

---

## Alternatives

- Issuing without a document, as a plain movement: rejected. Sites and auditors reconcile against numbered issue slips, and the note records who handed the material out.
- Valuing project consumption from issue notes rather than current cost: deferred. Seeded and historical consumption has no notes, so the project tab values consumption at the current moving-average cost. Each note still stores its own cost for later reporting.

---

## Consequences

- Material requests (site asks, store approves, then issues) aren't modelled. Issues are recorded directly by someone with `material.issue`.
- `Material.warehouse` is unused and can be dropped in a later migration.

---

# ADR-022 - Store Transfers and Adjustments Through the Ledger

**Status**

Accepted (extends ADR-020 and ADR-021)

**Date**

2026-10-23

---

## Context

Stock transfers could be completed straight from PENDING, the availability check ran before the transaction, and requester, approver and adjuster names were free text sent by the client. Stores and bin locations could only be created by seeding. Damaged stock was subtracted from availability twice: the adjustment already removed it from `quantity`.

---

## Decision

- **Transfer lifecycle:** PENDING → APPROVED → COMPLETED, with REJECTED (note required) or CANCELLED (requester only) before stock moves. The requester can never approve or reject their own transfer. Each step is a conditional update, so two people acting at once can't both win.
- **Stock moves on receipt** through `StockLedgerService.transferBetweenStores`, sharing the single-statement availability check with material issues. If the origin store no longer has the stock, receiving fails and the transfer stays approved.
- **Adjustments lock the store row** (`SELECT … FOR UPDATE`) so the before/after quantities match what was counted. Damage and loss can only reduce stock.
- **Actors are users, not text:** `requestedById`, `approvedById`, `completedById` and `adjustedById` come from the signed-in user. The migration attributes existing rows to the organization's owner, because the old free-text names can't be matched to users reliably.
- **Available = quantity − reserved.** `damaged` only records how much was written off.
- **Store setup** (stores and bins) needs the new `warehouse.manage` permission. Store codes are unique per organization (archived stores keep theirs) and bin codes are unique per store. Only empty stores with no open transfers or deliveries can be archived. Removing a bin unassigns its items without touching their stock.
- Transfer and adjustment numbers use the shared `nextDocumentNumber` + retry-on-clash pattern.

---

## Alternatives

- A separate "dispatch" step (IN_TRANSIT) between approval and receipt: deferred. Most site transfers move the same day; the status remains in the enum for when vehicle tracking is needed.
- Keeping the free-text actor columns next to the new foreign keys: rejected. They were unverified client input and would drift from the real actor.

---

## Consequences

- Transfers aren't linked to a project timeline yet. They will be covered by the audit log (T8).
- Stock reservations (`reserved`) are still only written by seed data.

---

# ADR-023 - Cookie Sessions and Token Hardening

**Status**

Accepted

**Date**

2026-10-23

---

## Context

Access and refresh tokens were returned in response bodies and kept in localStorage, where any injected script could read them. Both were signed with one secret read from `JWT_SECRET`, which has a hard-coded fallback. Docker-compose sets only `JWT_ACCESS_SECRET`, so deployments were signing with the fallback. Tokens had no unique id: two logins in the same second produced identical refresh tokens and failed on the unique index. Refresh tokens were stored in plain text, logout wasn't reachable from the UI, and there was no password reset.

---

## Decision

- **HttpOnly cookies.** `access_token` (15 min, path `/`), `refresh_token` (7 days, path `/api/auth` only) and `sp_session`, a flag with no secret. It lets the Next.js middleware gate pages while the access cookie is being refreshed. Cookies are `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true`, and shared across subdomains through `COOKIE_DOMAIN`. Tokens never appear in response bodies. A Bearer header is still accepted for API clients and Swagger.
- **Two secrets, no fallback.** `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` must both be set, differ, and be at least 32 characters, or the API won't start. Tokens carry `type` and a random `jti`.
- **Refresh tokens** are stored as SHA-256 hashes and rotated on every refresh. Presenting an already-rotated token revokes every session of that user, since it means the token was copied. Refresh also re-checks membership and account status.
- **Password reset** uses single-use random links (stored hashed) that expire after an hour. The request endpoint answers identically whether or not the email exists and returns before sending. A successful reset ends all sessions.
- **Rate limiting:** login, register, forgot and reset are limited to 10 per minute per IP. A global limit is deferred until production sets `TRUST_PROXY`; otherwise every user behind the proxy would share one counter.
- The notifications WebSocket verifies the access cookie with the same service. It previously had no secret configured and rejected every connection.

---

## Alternatives

- Keeping tokens in memory and using a refresh cookie only: rejected for now. Every page load would need a refresh round trip, and the Next.js middleware still needs a cookie to gate routes.
- CSRF tokens: not added. `SameSite=Lax` cookies aren't sent on cross-site POST/PATCH/DELETE, the API only accepts JSON bodies, and CORS is limited to configured origins. Revisit if a cross-site embed or form post is ever needed.

---

## Consequences

- Existing refresh tokens were deleted by the migration (they were stored in plain text), so everyone signs in once after deploying.
- Frontend and API must share a registrable domain (e.g. `app.example.com` and `api.example.com` with `COOKIE_DOMAIN=.example.com`) for the middleware to see the session cookie.

---

# ADR-024 - Declarative, Append-Only Audit Log

**Status**

Accepted

**Date**

2026-10-23

---

## Context

The handbook requires an immutable audit log (actor, action, timestamp, metadata) for every important action. There are close to a hundred write endpoints across modules, and adding hand-written audit calls to each service would be easy to forget and hard to keep consistent.

---

## Decision

- **Declared at the endpoint.** Every write route carries `@Audit('<action>')`, where the action comes from a typed catalogue (`common/audit/audit-actions.ts`) that also holds its readable label and entity type. A global `AuditInterceptor` writes the entry after the handler succeeds. Failed or rejected requests changed nothing, so they aren't recorded.
- **Enforced by a test.** Like route permissions, a unit test fails when a write endpoint has neither an `@Audit` action nor an entry on the short exemption list (token refresh, logout, forgot-password, personal notification actions).
- **What is stored:** actor id and a name snapshot (no foreign key, so entries outlive users), organization, entity type and id (route param or the response's id), project id, the request input with passwords, tokens and secrets redacted and size-capped, IP and user agent.
- **Append-only in the database.** A trigger rejects UPDATE, DELETE and TRUNCATE on `audit_logs`, and the API has only a read endpoint. Corrections are new entries.
- Events with no signed-in request, like a password reset, are recorded from their service through `AuditService`.
- Reading requires the new `audit.view` permission (owners and admins).

---

## Alternatives

- Calling `AuditService` inside each service's transaction: rejected as the default. It would be atomic with the change, but it means ~90 hand-written calls and no reliable way to notice a missing one. Services can still call it directly when an event has no endpoint.
- Prisma middleware on every write: rejected. It sees table rows, not business actions, so "approved a purchase order" would appear as several updates with no actor.

---

## Consequences

- The entry is written just after the change commits. If that write fails, the error is logged and the request still succeeds, so a crash in that gap can lose an entry.
- Entries record what was requested (the redacted input), not a before/after diff. Diffs can be added per action later if auditors need them.
- `ON UPDATE CASCADE` on the organization foreign key would be blocked by the trigger. Organization ids never change, so this is acceptable.

---

# ADR-025 - Archiving and Deleting Projects

**Status**

Accepted

**Date**

2026-10-23

---

## Context

Finished or abandoned projects cluttered every list and picker, and there was no way to remove a project created by mistake. Construction records (reports, orders, bills, stock, attendance) have to stay retrievable for years.

---

## Decision

- **Archive is the normal way out.** It sets status `ARCHIVED`, remembers the previous status (`archivedFromStatus`) and the time. Archived projects are hidden from the default list and from every picker (`GET /projects/options`) but remain readable. Their details and team can't change until restored. Restore returns the previous status. Needs `project.update`.
- **Delete is only for mistakes.** It's refused while the project has any daily reports, purchase orders, invoices, payments, material issues, attendance, documents, assigned workers or site stores, and the error names what's there. It's a soft delete that renames the code (`CODE~deleted-xxxx`) so the code can be reused. Needs the new `project.delete` permission (owners and admins).
- `GET /projects` is paginated on the server (search, status, priority, sort). Pickers use the separate lightweight options endpoint instead of paging.

---

## Consequences

- Other modules don't yet refuse new records on an archived project; they only stop offering it in pickers. Enforcing that belongs in each module's project check.
- A project always keeps at least one project manager on its team.

---

# ADR-026 - Notifications from Domain Events

**Status**

Accepted

**Date**

2026-10-24

---

## Context

A notification service, WebSocket gateway and push stub existed, but nothing ever called them, so the bell only showed seeded rows. The handbook asks for event-driven notifications: business logic shouldn't send messages directly.

---

## Decision

- **Audit entries are the domain events.** `AuditService` publishes every recorded action on `DomainEventsService`, a small in-process bus. It already knows the actor, organization, record and project for every write (ADR-024), so no business service had to change.
- **Rules map events to people.** `NotificationRulesService` holds one rule per action: who must act (approvers, found by permission through `rolesWithPermission`, preferring the project team) and who should hear an outcome (the requester). The actor is never notified about their own action. Adding a notification means adding a rule.
- **Delivery respects preferences.** Each member chooses in-app and email delivery per category: waiting for you, your requests, team, general. Without a saved choice the category default applies, and only "waiting for you" is emailed by default. In-app notifications are stored, pushed live over Socket.IO to an organization- and member-specific room, and sent to registered push devices.
- **Live updates** use the access cookie for the socket handshake and the API's CORS origins. The frontend falls back to polling every 60 seconds if the socket is down.

---

## Alternatives

- Calling `NotificationsService` from each service: rejected. It couples every module to notifications and duplicates the audit work.
- `@nestjs/event-emitter`: not needed for one publisher and one subscriber. The bus is a seam that a queue (T14) can replace when handlers need retries or a separate worker.

---

## Consequences

- Handlers run in the API process after the response. A crash at that moment can drop a notification; the queue in T14 is the fix.
- Rules read the current state of the record, so a notification reflects the record as it is when the rule runs.

---

# ADR-027 - AI Providers, Tenant Keys and Platform Trials

**Status**

Accepted

**Date**

2026-10-23

---

## Context

The AI screens were demos: templated replies on a timer, rendered with `dangerouslySetInnerHTML`. The product needs Gemini, Groq and Hugging Face now and OpenAI later. Tenants should be able to bring their own key, or try AI on SitePilot's key once a platform operator approves. There was no cross-tenant operator console.

---

## Decision

- **One path for every call:** feature → `AiService` → provider adapter → model. Features never see keys or provider SDKs. Adapters use plain `fetch`: Gemini has its own; Groq and Hugging Face share an OpenAI-compatible base class, so OpenAI is one more subclass. Base URLs and default models can be overridden by environment variable.
- **Key resolution:** a tenant's own active key always wins. Otherwise the platform's default key is used while an approved trial or top-up has requests left and hasn't expired. The allowance is the sum of live grants, minus successful platform-funded calls since the earliest grant began.
- **Key safety:** keys are tested with a tiny live call before saving and encrypted with AES-256-GCM using `AI_KEYS_ENCRYPTION_KEY`, with no fallback; without it, keys can't be saved. They are never returned (only the last four characters are shown), Gemini receives them in a header rather than the URL, and the audit redaction also covers API keys.
- **Trials:** one free trial per tenant (default 14 days and 100 requests), then top-ups. The platform admin can adjust the requests and days when approving, and a top-up extends any live allowance. The decision is written to the tenant's audit log, which also notifies the requester.
- **Platform super admins** are an environment allow-list (`PLATFORM_ADMIN_EMAILS`). The role can't be granted from inside the app. `/platform` and `/api/platform/*` check that list, never organization roles.
- **Grounding:** prompts carry a capped data block, wrapped in `<data>` and marked as untrusted. Models are told to answer only from it and to say when it doesn't cover a question. Output is rendered by a small Markdown renderer that only creates React elements.
- **Cost controls:** 20 AI calls per minute per client, a 10-minute cooldown on insight refreshes, cached insights and saved report summaries, and every call recorded in `ai_usage`.

---

## Alternatives

- Provider SDKs: rejected for now. Three SDKs for three similar REST APIs would add weight and hide the request shape; `fetch` adapters are a few dozen lines each.
- Storing keys unencrypted, or in environment variables per tenant: rejected. Tenant keys are customer secrets and need per-row encryption.
- A database flag for super admins: rejected. An allow-list in the environment can't be granted from inside the app.

---

## Consequences

- Two concurrent calls on a tenant's last trial request can both succeed, a slight overrun that is accepted.
- Model ids change often. They are editable per key, and saving re-tests the key against the chosen model.
- Rotating `AI_KEYS_ENCRYPTION_KEY` makes stored keys unreadable, so they must be saved again. Versioned ciphertexts (`v1:`) leave room for a re-encryption migration.

---

# ADR-028 - Saved AI Chat History

**Status**

Accepted

**Date**

2026-10-23

---

## Context

Assistant chats lived only in the browser and were lost on refresh. Members want to return to earlier answers, and owners want to see who asked the assistant what across the organization.

---

## Decision

- Every chat is saved as an `AiConversation` (organization, author, optional project, title from the first question) with `AiChatMessage` rows for each question and answer, including the model that answered.
- The server is the source of truth for the conversation. The client sends only the new question and a `conversationId`; earlier turns (the last 12) are loaded from the database, so a client can't change what the model is told was said.
- A turn is saved only after the model answers, so failed calls leave nothing half-finished and a retry simply sends the question again.
- Visibility: members see their own chats. The `ai.history.view` permission (owners and admins by default) shows the whole organization's. Only the author can continue a chat, and only in the scope it started in, so a project chat can't be continued with organization-wide data.
- Chats can't be deleted from the app, so the record of who asked what stays intact.

---

## Consequences

- Chat history grows with use. It is indexed by organization, author and last update; retention can be added later without changing the API.
- Viewing someone else's chat is read-only. Asking a follow-up starts a new chat of your own.

---

# ADR-029 - Spreadsheet Import with Learned Layouts

**Status**

Accepted

**Date**

2026-10-23

---

## Context

Every organization keeps materials, vendors, stock and purchase orders in its own spreadsheet format. Re-typing them into SitePilot during onboarding is slow and error-prone, and no single template fits every company.

---

## Decision

- An admin uploads a sheet (.xlsx or .csv) in their own format. The first time, its columns are mapped onto SitePilot fields and saved as an `ImportTemplate` (header row, headings, column mapping, fixed values, value translations such as "Urgent" → CRITICAL).
- AI only proposes the mapping. It sees the headings and five sample rows through `AiService` (feature `import_mapping`), never the whole sheet, and its answer is sanitized to known fields, real headings and allowed options. Without AI, columns are matched by name. The admin always confirms before saving.
- Later uploads whose headings match a saved layout skip mapping. Parsing, validation and writes are deterministic: no AI is involved in importing rows.
- Every upload is dry-run first (create / update / skip / problem per row). Rows are written one at a time through the existing services (`MaterialsService`, `VendorsService`, `InventoryAdjustmentsService`, `PurchaseOrdersService`) and validated with the endpoints' own DTOs, so imported records follow the same rules as records entered by hand.
- Opening stock is posted as stock adjustments, keeping the ledger consistent. Purchase orders are created as drafts and remember the organization's own number (`PurchaseOrder.externalReference`), so re-uploading a sheet never duplicates orders.
- The same template exports current data back in the organization's layout.
- Access: the `data.import` permission (owners and admins) plus the entity's own permission (e.g. `material.manage`).

---

## Alternatives

- **AI reads every row**: copes with messier sheets, but is costly, slow, sends all data to the model, and can invent values.
- **One fixed SitePilot template**: simple, but pushes the reformatting work back onto every customer.

---

## Consequences

- Imports run synchronously and are capped at 2,000 rows and 5 MB per file. Larger onboarding can move to a background job later without changing templates.
- A changed layout (columns added, renamed or reordered) is treated as a new layout and mapped again.

---

# ADR-030 - Visible Sessions and Self-Service Account Security

**Status**

Accepted

**Date**

2026-10-26

---

## Context

Members could sign out only the browser they were using. They had no way to see where else they were signed in, change their password without the email reset flow, or cut off a lost phone. An access token also stayed valid for up to 15 minutes after its session was revoked.

---

## Decision

- A session is a chain of refresh tokens. Every token row carries a `sessionId` (kept through rotation), the session's start time, and the latest user agent and IP. Access and refresh tokens carry the session as the `sid` claim.
- `JwtStrategy` checks on every request that the session still has a live refresh token, so signing out, ending a session from another device, a password change or a password reset cut off access tokens at once. Tokens issued before this change have no `sid` and expire on their own.
- Rotation revokes the old token and stores the next one in one transaction, so a session always has exactly one live token.
- Ending a session (one device, all other devices, or by changing the password) **deletes** its tokens instead of marking them revoked. A revoked token that comes back is treated as stolen and ends every session of that user; the ended device would otherwise do exactly that on its next refresh and sign the member out everywhere.
- Account endpoints live under `/auth` (`PATCH /auth/profile`, `POST /auth/password`, `GET/DELETE /auth/sessions`, `DELETE /auth/sessions/:id`) because the refresh cookie is only sent to that path, and it identifies "this device".
- A wrong current password answers 400, not 401: the client treats 401 as an expired session.
- Roles stay fixed collections of permissions defined in code. Settings shows them read-only (`GET /settings/roles`); custom roles are out of scope until customers need them.
- Settings → Integrations reports whether email and file storage are configured (`GET /settings/integrations`, owners and admins). It never returns keys or endpoints; the configuration itself stays in server environment variables.

---

## Alternatives

- **A separate `Session` table**: cleaner model, but every token query and the rotation path would change; the token rows already hold everything a session needs.
- **Revoke-and-keep for ended sessions**: preserves history, but collides with replay detection as described above.
- **Editable roles per organization**: more flexible, but needs a permission editor, migration of existing members and guardrails against locking everyone out.

---

## Consequences

- Each authenticated request makes one extra indexed lookup (`refresh_tokens.sessionId`), run in parallel with the membership check.
- Members' "last active" is the time of their latest token, i.e. sign-in or refresh, accurate to the 15-minute access token lifetime.

---

# ADR-031 - Billing: One RA Bill Model for Both Directions

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Contractors bill their clients in running account (RA) bills against a BOQ, and certify their subcontractors' RA bills the same way. Every organization keeps these in its own spreadsheet layout (see the MIPL "RA Bill 04" sample: an abstract plus a measurement book with Nos × L × B × H rows, steel weights, deductions for openings, and quantities held back). SitePilot needs one way to hold this data regardless of layout.

---

## Decision

- **One fixed model for everyone, with a direction per contract.** `Contract.direction` is CLIENT (we bill a `Client`, money in) or SUBCONTRACT (a `Vendor` bills us, money out). BOQ items, measurement books, bills, taxes and deductions are shared by both; only the party and the meaning of "certify" differ.
- **Measurements are the source of the claim.** Each bill has measurement rows per BOQ line (DIMENSIONS, STEEL, DIRECT, optionally deductions). The server computes every row and the line's claimed quantity; the client never sends quantities for computed rows.
- **Claimed vs certified per line.** Certifying records how much was accepted; the difference is held on that bill. "Previous" on a bill is the certified total of the contract's earlier certified bills, so bills run in sequence with at most one open bill per contract.
- **Rates freeze at certification.** Lines keep the BOQ rate they were certified at, so a later rate revision re-prices only the open bill.
- **Taxes and deductions are data, not code.** Each contract holds rules (percent of gross or fixed, add or deduct), copied onto every new bill and editable per bill. This covers GST, TDS, BOCW, security deposit, retention, safety holds and advance recovery without per-organization logic.
- **Certification rules differ by direction.** On a subcontract, certifying approves money we owe, so the preparer can't certify (maker-checker), like purchase orders and payments. On a client contract, certifying records the client's own certificate, so whoever has `billing.certify` can enter it.
- **Permissions:** `billing.view`, `contract.manage`, `billing.prepare`, `billing.certify`. Site engineers prepare measurement books; project managers certify; finance sets up contracts and prepares bills.
- Stored `grossAmount` / `netAmount` on each bill are refreshed with every change, so lists never recompute bills; the detail view recomputes the abstract from lines.

---

## Alternatives

- **Separate modules for client billing and subcontractor billing**: simpler individually, but would duplicate BOQs, measurement books and the abstract, and block the planned margin view (client rate vs subcontract rate per item).
- **AI reading each organization's bill sheet every time**: flexible, but not deterministic or auditable for money. Spreadsheet import (phase 3) will instead learn a layout once and apply it in code, as in ADR-029.
- **Per-organization code or "skills" for their formats**: doesn't scale and hides business rules; layouts and deduction rules are data instead.

---

## Consequences

- Finance integration comes next (phase 2): subcontract bills will create vendor bills; client bills will become receivables. Until then, certified bills don't move money in Finance.
- A cancelled bill keeps its sequence number, so numbering can have gaps (RA-02 cancelled, next is RA-03). This keeps the history honest.
- Bills are capped at 300 measurement rows per BOQ line and 500 BOQ lines per contract.

---

# ADR-032 - Billing Settlement: Vendor Bills, Receivables and Retention

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Phase 1 (ADR-031) stopped at certification: a certified RA bill moved no money. Subcontract bills need paying through the existing Finance flow (vendor bill → payment request → approval → release), client bills need collecting, and security deposit / retention held back on bills needs tracking until it is released.

---

## Decision

- **A certified subcontract bill raises an APPROVED vendor bill in Finance**, linked by `Invoice.raBillId`. Certification is already maker-checker (the preparer can't certify), so it stands in for invoice approval; payments still go through request → approval (maker-checker) → release. Finance exposes `BillingPayablesService` for this; Billing never writes Finance tables directly.
- **The vendor bill total equals the RA bill net to the paisa.** Its lines are the certified work lines plus one line per tax or deduction with its signed amount (deductions negative), all at 0% tax. Payments are capped at the invoice total, so this is what stops finance paying out TDS or retention. A unit test holds the two totals equal.
- The vendor bill uses the subcontractor's own bill number when given, falling back to `CT-0003/RA-01` if that number is already recorded for the vendor.
- **Billing-raised vendor bills can't be cancelled in Finance**: they mirror a certified bill or a retention release, and cancelling one would orphan it. Correcting a certified bill is a later feature.
- **Client bills become receivables in Billing**, not Finance's payables model: due date = certification + the contract's `paymentTermDays`; finance records receipts (`billing.receipts`), which are voided with a reason rather than deleted. Receivables are listed with ageing buckets.
- **Retention is a flag on deduction lines** (`isRetention`), not a separate calculation. Held = retention lines on certified bills; released = `RetentionRelease` records. Releasing on a subcontract raises another approved vendor bill (`Invoice.retentionReleaseId`); on a client contract it records the retention received.

---

## Alternatives

- **Create subcontract vendor bills as drafts or pending approval**: a second approval of the same money, adding a step without adding a check.
- **Put tax on vendor bill lines (taxPercent) and deductions elsewhere**: per-line GST rounding drifts from the bill's net by paise, and deductions would still need representing.
- **Model client receivables as Finance invoices**: Finance invoices are vendor-shaped (vendor, PO match, approval); bending them to clients would complicate every payables screen.

---

## Consequences

- Finance's payables, overdue and cash-out figures now include subcontract bills automatically; receivables and retention are not yet on the Finance dashboard.
- A mistakenly certified bill can't be reversed yet; its vendor bill stays approved until a correction flow exists.

---

# ADR-033 - Importing BOQs and Measurement Books in Each Organization's Layout

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Organizations keep BOQs and measurement books in their own spreadsheets (see MIPL's RA Bill 04: an Abstract tab, and an MB tab where an item row is followed by "RA Bill 1st/2nd" sections, measurement rows, deduction rows, notes and total / hold / paid rows). ADR-029 already learns flat sheet layouts once and reuses them. Measurement books aren't flat, and contracts brought in mid-way (at RA-04) need their earlier certified quantities.

---

## Decision

- **Reuse ADR-029's layouts.** `BOQ` and `MEASUREMENT_BOOK` are two more import entities with field lists; column mapping (AI-proposed once, name-matched without AI, confirmed by a person) and saved templates work unchanged. They are marked with a `context` and imported from the contract or bill page, not the generic Imports page, through Billing routes that check billing permissions.
- **Measurement books are parsed by fixed rules, never AI.** A row with an item number starts an item; text-only rows are section markers ("RA Bill …"), totals ("Total … / hold / paid") or notes; rows with a quantity are measurements; deduction wording (Deduction, Desuction, Less, Minus, (-)) or a negative quantity marks deductions. The words are built in for now.
- **The sheet's quantity is the truth.** A row keeps its Nos × L × B × H only when the stored (4-decimal) dimensions reproduce the sheet's quantity within its 2-decimal display rounding; otherwise the row keeps the sheet's quantity, with the full dimensions in its description. The preview shows exactly what will be claimed.
- **Cross-checks, not corrections.** Each item's rows are compared with the sheet's own total; differences (e.g. a sheet that adds its deductions) and held quantities are shown as warnings for a person to judge. Nothing is written until the preview is accepted; each item's rows replace that item's measurements through the same path as the measurement screen.
- **Opening balance.** A BOQ column of quantities certified before SitePilot becomes one certified bill (`isOpeningBalance`) numbered as the organization's last bill, so the next bill continues their numbering with correct previous quantities. It raises no vendor bill, receivable or retention.
- **Output.** A print view (landscape A4) and an Excel workbook (Abstract + Measurement Book); the MB sheet uses the organization's own saved MB columns when there is one.

---

## Alternatives

- **AI parses every measurement book**: copes with odd layouts, but money quantities must be reproducible and auditable, and it costs time and money on every upload.
- **Per-organization parser code**: precise for one customer, unmaintainable across many.
- **Import previous bills one by one**: more history, but most organizations only have the latest cumulative sheet.

---

## Consequences

- Layouts that break the item-row convention (e.g. item numbers only in a merged heading) need mapping to a column that carries them, or editable row rules later.
- .numbers files must be exported to Excel first; there is no maintained reader.

---

# ADR-034 - Material Recovery and Margin per Item

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Contractors routinely supply material (cement, steel, blocks) to subcontractors and recover its cost from their RA bills, and want to know, item by item, how much they bill the client against what they pay subcontractors for the same work.

---

## Decision

- **Issues name the subcontract.** `MaterialIssue.contractId` records the subcontract a material issue (or return) was for, with a `recoveryRate` that defaults to the carrying cost; returns default to the rate it was issued at. Returns can't exceed what that subcontractor was issued. The stock ledger is unchanged: it is still an issue to the project.
- **Recovery is an ordinary bill deduction.** Recovering adds a FIXED DEDUCT `RaBillAdjustment` of kind `MATERIAL_RECOVERY` per material, and the issue notes it covers point at it (`recoveryAdjustmentId`). Totals, the vendor bill raised at certification (ADR-032), print and Excel need no special handling. An issue is pending while it is unlinked or linked to a cancelled bill, so cancelling a bill frees its material without rewriting history; removing the line unlinks it. Manual edits of a bill's taxes and deductions replace only `MANUAL` lines.
- **Margin is measured on links, not guesses.** A subcontract BOQ line points at the client BOQ line it delivers (`ContractItem.clientItemId`, same project). Suggestions are deterministic (rate code, then description, then item number with the same unit) and only offered when exactly one client line matches; a person confirms.
- **Margin figures are certified work value** at the rates frozen on each certified bill, before taxes and deductions: client billed minus linked subcontract cost per client line, with unlinked subcontract work shown as cost not set against any line. Material recovered is reported separately, because the material's own cost sits in procurement. The report needs `finance.view` on top of `billing.view`.

---

## Alternatives

- **A separate "recoveries" ledger on the bill**: cleaner separation, but every total, the vendor bill, print and export would need to learn about it.
- **Recover automatically on the next bill**: convenient, but subcontract terms differ (some recover monthly, some at completion), so recovery stays a deliberate step.
- **Margin from matching item numbers at report time**: no setup, but silently wrong whenever numbering differs between the client and subcontract BOQs.

---

## Consequences

- Material issued before this change has no subcontract and isn't recoverable through Billing.
- Margin ignores material and overheads; it answers "what do we keep on the work we subcontract", not project profit.

---

# ADR-035 - Background Jobs and Generated Reports

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Reports were generated inside the request and saved as a raw JSON dump. Nothing produced a file, nothing ran on a schedule, and the next run time ignored the schedule's time zone. Report generation, emails with attachments and AI summaries are too slow for a request, and they need retries.

---

## Decision

- **One queue behind a small interface.** `JobsService` (common/jobs) offers `register`, `enqueue` and `every`. With `REDIS_URL` set, jobs go through a BullMQ queue (`sitepilot`) with three attempts and exponential backoff, and recurring jobs use a BullMQ job scheduler, so several API instances tick once between them. Without Redis (local development, tests) the same handlers run in-process with the same retry rules. Feature code never imports BullMQ. Job ids can't contain `:` (BullMQ reserves it), and `enqueue` rejects them.
- **Reports are built once and rendered many ways.** Each report type has a builder that returns a `ReportDocument` (headline metrics, sections with typed tables or bullets). The PDF (pdfmake, Roboto, so ₹ renders), the Excel workbook (exceljs, one sheet per table, real numbers and dates) and the in-app preview all render that same document. The document is stored on `GeneratedReport.data`, and the files go to object storage (`pdfKey`, `excelKey`).
- **Requests only queue.** `POST /reports/generate` creates a PENDING report for whole UTC days in a chosen period (30 days by default, 366 at most) and enqueues `reports.generate`. The page polls while anything is pending. Failures on the last attempt are saved as a message a member can act on.
- **Schedules claim their run.** A once-a-minute tick finds due schedules and moves each one's `nextRunAt` forward with a conditional update before queueing, so a run is never produced twice. Next runs step in the schedule's own time zone (09:00 stays 09:00 through DST), and runs missed during downtime are skipped rather than sent in a burst. One-off schedules switch themselves off after running. Each run covers the frequency's window (last day, 7 days, 30 days).
- **Recipients are roles, not labels.** Schedule recipients are `OrgRole` values plus extra addresses. Financial reports only go to roles with `finance.view`. Each person gets their own email with the files attached (links only above 10 MB) and 7-day signed download links. The outcome (DELIVERED, PARTIAL, FAILED, NO_RECIPIENTS) is shown on the schedule.
- **Downloads use short-lived signed links** that save as an attachment. A local-disk storage driver (`STORAGE_DRIVER=local`) serves HMAC-signed links from `/api/files/:token` for development without S3.
- **The AI summary is optional and never blocks a report.** It goes through `AiFeaturesService.summarizeReport` (feature `report_summary`). Without AI access the report is delivered without it.

---

## Alternatives

- **Node cron inside the API**: no retries or persistence, and every instance would fire every schedule.
- **Rendering PDFs with a headless browser**: pixel-perfect HTML, but a heavy Chromium dependency on every server. pdfmake is pure JavaScript and fast enough for tabular reports.
- **Storing only the files**: the in-app preview would have to parse PDFs; storing the document also lets reports be re-rendered later.

---

## Consequences

- Production needs Redis for durable jobs; without it, queued work is lost on restart (the API logs a warning).
- The PDF shows at most 200 rows per table; the Excel file and preview point there for the rest. A report stores at most 5,000 rows per table.
- Seeded demo data no longer includes generated reports without files; generate one from the Reports page.

---

# ADR-036 - Archived Projects Are Closed for New Site Work

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Archiving hid a project from pickers and made its details read-only, but every other module still accepted new work against it through the API: reports, attendance, orders, material issues, documents.

---

## Decision

- One shared guard (`modules/projects/project-guards.ts`): `findProjectInOrganization` for reads and `findOpenProject` / `assertProjectOpen` for new work. It replaces five copies of the same project lookup and answers 409 with "This project is archived, so you can't …. Restore it from the project menu first."
- **Blocked:** creating, editing or submitting daily reports; marking attendance and check-in/out; assigning workers; creating, editing, submitting or approving purchase orders; RFQs and awards; material issues and plans; linking stores; uploading documents; contracts and new RA bills.
- **Still allowed:** reading everything; approving or rejecting reports already submitted; rejecting or cancelling orders; returning leftover stock to a store; editing workers already on the site; vendor bills, payments and client receipts, because money owed doesn't end when a site closes.

---

## Alternatives

- **Block everything**: would strand pending approvals and unpaid bills on closed sites.
- **Frontend-only hiding**: the API would still accept the work.

---

## Consequences

- Draft daily reports and purchase orders on an archived project are frozen until it's restored; pending orders can be rejected or cancelled.

---

# ADR-037 - Budget Heads with Derived Commitments and Spend

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Budget lines held allocated, committed and spent amounts that only the seed ever wrote, so they never moved with real purchase orders or bills. Their names ("Steel & Rebar") also didn't match the categories orders and bills use ("Steel").

---

## Decision

- A budget line is a **head**: a project, a category name and an allocation. Only those are stored.
- **Committed** = approved purchase orders in that category not yet billed (order total minus approved bills against it, never below zero). **Spent** = approved, part-paid and paid vendor bills in that category. Both include GST, like order and bill totals.
- Categories match case-insensitively, ignoring surrounding spaces. Orders and bills whose category has no head show as **Unbudgeted** on the project, so nothing silently disappears.
- PO and vendor-bill forms list the project's heads first (`GET /projects/:id/budget/categories`, names only, open to every member). The money view (`GET /projects/:id/budget`) needs `finance.view`; changing heads needs the new `budget.manage`.
- One `BudgetService` feeds the project Budget tab, Finance → Budget, the finance summary and the Cost report.

---

## Alternatives

- **A budget-line field on every PO and bill**: more precise, but adds a choice to every order and needs existing records mapped.
- **Typed-in figures**: drift from what procurement and finance record.

---

## Consequences

- The `spent` and `committed` columns were dropped (migration `20261101090000`); the seed now uses heads named like its orders and bills.
- Utilisation on heads now includes commitments, so budget risk warnings fire before money is actually spent.
- Labour paid outside vendor bills isn't counted yet.

---

# ADR-038 - In-App Help, Product Tours and the Getting-Started Checklist

**Status**

Accepted

**Date**

2026-10-24

---

## Context

New members had no guidance inside the product: workflows such as RA billing (BOQ → measurement book → certification → receivables) take several screens to learn, and nothing told a new organization what to set up first.

---

## Decision

- **Guides are code.** One typed file per module in `features/help/content/` (title, short steps, tip, keywords, optional permission). They ship and change with the feature they describe; no CMS.
- **Role-aware.** A guide or module with a permission is hidden from members whose role lacks it, using the same `useCan` checks as the rest of the UI.
- **One help center.** A side drawer opened from the header `?`, the account menu, ⌘K (which also searches guide titles), empty states (“Learn how contracts work”) and contextual `?` links on complex screens. It opens on the current page's module.
- **Tours highlight `data-tour` anchors.** A welcome tour plays on the first dashboard visit; each module's mini tour plays the first time its page opens (after the welcome tour). Steps whose element is hidden at the current screen size are skipped, so one tour works on desktop and phone. Escape exits, focus stays in the card, motion respects reduced-motion.
- **Progress lives on the server** in `help_progress` (per member and organization: `tour.<key>` completed or skipped, plus the checklist dismissal), so it follows people across devices. Tour keys are shared through `@sitepilot/types`; the API rejects unknown keys.
- **The checklist is derived.** Each step (invite team, create project, submit a daily report, record attendance, add a store, raise a PO, add a BOQ) is an existence check on the organization's real data, never a click. Members only see steps their role can do.
- Help endpoints are personal (like notification preferences): no permission and no audit entry.

---

## Alternatives

- **A third-party tour/help SaaS**: faster to start, but content drifts from the code, can't use our permissions, and sends usage data out.
- **Tour progress in localStorage**: simpler, but replays tours on every new device.
- **Checklist ticked by the member**: easy to fake and goes stale; derived steps stay true.

---

## Consequences

- New pages that deserve a tour need `data-tour` attributes on their key elements and an entry in `features/help/tours/`.
- Guides have no screenshots or clips yet; text only.
- The AI “Ask SitePilot how to…” can later answer from the same guide files.

---

# ADR-039 - Worker Certifications Derive Their Status

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Certifications were a JSON list on each worker with a typed-in `status`. Nothing updated it as dates passed, so certificates that expired months ago still showed as "expiring", and they couldn't be added or edited in the app.

---

## Decision

- Certificates live in their own table, `worker_certifications` (name, issuer, certificate number, issue and expiry dates, who added and last changed them), scoped by organization.
- Status is never stored. `certificationState(expiresOn, today)` returns valid, expiring (30 days or fewer left, including the expiry day itself) or expired (from the day after), with the days left. "Today" is the organization's calendar day in its time zone, the same rule attendance uses.
- Reports judge certificates at the end of their period, or today if the period is still running.
- Add, edit/renew and remove need `workforce.manage` and are audited against the worker.

---

## Alternatives

- **Keep the JSON and recompute status on read**: avoids a migration, but can't be queried or indexed and has no per-certificate audit trail.
- **A nightly job updating a stored status**: stays wrong between runs and adds a moving part for no gain.

---

## Consequences

- The migration copies the old entries (name and a well-formed expiry date) and drops the JSON column.
- Renewal reminders (added the same day): the stage last reminded about is stored on the certificate (`remindedStage`: EXPIRING_SOON, EXPIRING_THIS_WEEK, EXPIRED) and claimed with a conditional update before sending, so each stage is sent once even across instances; a new expiry date clears it. Digests go per project to members with `workforce.manage`, preferring the project team, after 08:00 local time, in a new "Reminders" notification category.

---

# ADR-040 - Switching Organizations Within a Session

**Status**

Accepted

**Date**

2026-10-24

---

## Context

A person can belong to several organizations (for example a consultant, or a subcontractor's engineer working for two contractors), but sign-in always opened the one they joined first and there was no way to move between them.

---

## Decision

- Tokens keep carrying a single `organizationId`. Switching re-issues them for the chosen organization by rotating the current refresh token on the **same session**: the session list stays accurate, and the old organization's refresh token can't be replayed.
- The server checks membership and account status, and that the refresh cookie belongs to the person making the request, before touching the session.
- `users.lastOrganizationId` remembers the organization last used; sign-in reopens it while they're still a member, otherwise the earliest-joined one.
- The switch is audited in the organization being entered (`auth.switched_organization`), like a sign-in there.
- The frontend reloads into the new organization's dashboard after switching, rather than patching state in place: cached queries, the notification socket's rooms and the brand colour all belong to the previous organization. Cached permissions are keyed by user and organization.

---

## Alternatives

- **Several organizations in one token**: every query would need to pick one, and a bug could read across tenants.
- **Sign out and back in**: works, but loses the session and is clumsy for people who move between organizations daily.

---

## Consequences

- An access token for the previous organization stays valid until it expires (15 minutes), but the browser no longer holds it.
- Organization logos aren't shown in the switcher yet (names and roles only).

---

# ADR-041 - Material Requests From Site to Stores

**Status**

Accepted

**Date**

2026-10-24

---

## Context

Material could only reach a site when someone with store rights issued it directly. Sites had no way to ask for material, and the stores had no queue of what sites were waiting for.

---

## Decision

- A **material request** (`MRQ-0001`) is raised for one project with one or more material lines and an optional needed-by date. It moves no stock. Raising needs the new `material.request` permission, given to site roles (site engineers and project managers).
- Lifecycle: `PENDING → APPROVED → PARTLY_ISSUED → ISSUED`. The exits are `REJECTED` (stores, before approval, with a note), `CANCELLED` (the requester, while nothing is issued) and `CLOSED` (stores, when the rest won't be sent, with a note). Approving, rejecting, issuing and closing need `material.issue`. Maker-checker applies: whoever raised a request can't approve or reject it. Status changes are conditional updates, so two reviewers can't both act on the same request.
- Issuing against a request goes through the same path as a direct issue (`ProjectMaterialsService.writeNote`). Each line becomes a normal `MIN` issue note through the stock ledger, linked to its request line by `material_issues.requestItemId`. Store availability, project consumption, the project timeline and subcontract reports therefore work unchanged. One issue call uses one store. A request can be filled in several calls from different stores.
- The request row is locked (`SELECT … FOR UPDATE`) while issuing, and each line's `issuedQuantity` is updated in the same transaction. Concurrent issues take turns, and no line can be issued beyond what was requested.
- Archived projects can't get new requests, approvals or issues. Rejecting and closing stay possible so the stores can clear their queue.
- Notifications reuse the audit-driven rules: the stores on the project hear about new requests, and the requester hears approval, rejection, each issue (partly or in full) and closure. Links open the request on the project's Materials tab (`?request=<id>`).

---

## Alternatives

- **Reserve stock on approval**: it would keep the stores honest about what they've promised. But `reserved` already belongs to purchase-order and transfer flows, and stores often fill requests from whichever store has stock on the day. Not done for now.
- **Let stores approve a smaller quantity**: issuing in parts and then closing covers the same ground without a second quantity to keep in step.
- **Turn requests into stock transfers to the site store**: only works for sites with their own store, and adds a receiving step that sites asking for a few bags don't need.

---

## Consequences

- Direct issues still work for stores that don't use requests.
- Subcontractor material recovery is set on direct issues only; issues made against a request are the project's own consumption.
- A requested quantity can't be raised after approval; the site raises a second request for more.

---

# ADR-042 - Project Spend Is Derived From Vendor Bills

**Status**

Accepted

**Date**

2026-10-24

---

## Context

`Project.spent` was a number typed in when a project was edited, while Finance and the budget heads (ADR-037) derived spend from vendor bills. The same seeded data showed 64.5% of budget used on the Dashboard and 3% in Finance.

---

## Decision

- A project's spend is the total of its approved, part-paid and paid vendor bills incl. GST (`projectSpend()` in the finance module, the same statuses as the budget heads). It is never stored: the `projects.spent` column is dropped (`20261107090000_derive_project_spend_from_bills`) and `spent` is no longer accepted when a project is updated.
- The project list and header, the Dashboard, the AI context and the Executive and Financial reports all read it from `projectSpend()`.

---

## Alternatives

- **Keep the column and update it on every bill status change**: a second copy of the truth that drifts whenever a path forgets to update it.

---

## Consequences

- Dashboard and Finance now agree on spend. They can still differ slightly on "budget used": Finance divides by the budget heads, which exclude bills filed under no head (Unbudgeted), while the Dashboard divides by the project budget.
- Projects carried over from before have no typed-in spend to fall back on; only bills count.

---

# ADR-043 - Reopening a Certified RA Bill; Receivables and Retention in Finance

**Status**

Accepted

**Date**

2026-10-24

---

## Context

A certified RA bill could not be corrected: certification froze its quantities and rates, and a subcontract bill had already raised an approved vendor bill. Receivables and retention lived only in Billing, so Finance's dashboard and cash flow showed only money going out.

---

## Decision

- Certifiers (`billing.certify`) can **reopen** a certified bill with a reason: `CERTIFIED → CHANGES_REQUESTED`, keeping the claims and clearing the certification, due date, invoice number, certified quantities and frozen rates. On a subcontract the vendor bill it raised is cancelled and unlinked, so certifying the corrected bill raises a fresh one (numbered with a `-R2`, `-R3` revision if needed).
- Reopening is refused while anything depends on the bill: a later bill on the contract that isn't cancelled, a receipt that isn't voided, a payment requested, approved or made against its vendor bill, or retention already released beyond what is held without it. Opening balances and bills on closed contracts can't be reopened. The checks run inside the transaction, with the bill, contract and invoice rows locked the same way receipts, retention releases and payment requests lock them.
- The Finance summary adds **receivables** (outstanding certified client bills, overdue and due this week), **retention** in both directions, and a **cash forecast** of money already owed both ways by due date (overdue, next 30 days, 31–60, 61–90, later), built from bills rather than projections.

---

## Alternatives

- **Credit notes against the certified bill**: closer to how accounts are kept, but heavier than needed while bills can only be corrected before money moves.

---

## Consequences

- Once money has moved, the fix is on the next bill (or by voiding receipts and cancelling payments first), which matches site practice.
- The monthly cash-flow ledger still holds typed-in figures; the bill forecast sits next to it.

---

# ADR-044 - Profile Photos Served From Unguessable Links

**Status**

Accepted

**Date**

2026-10-26

---

## Context

`User.avatar` existed but nothing could set it, and the app showed initials everywhere. A person belongs to several organizations, and their photo is shown wherever their name is: teams, member lists, the sidebar.

---

## Decision

- Members upload their own photo from Settings → Profile (`POST` / `DELETE /auth/profile/avatar`, PNG, JPG or WebP up to 2 MB, the same checks as the organization logo). It is stored under the user (`users/<id>/avatars/<uuid>.<ext>`), not a tenant.
- `User.avatar` stores the API path it is served from (`/api/avatars/<userId>/<uuid>.<ext>`), so every response that already returned `avatar` needs no change. The route needs no session: `<img>` tags can't send credentials across origins, and the random file name works like a presigned link. Only a person's current photo is served; replacing or removing it frees the old link. A new photo gets a new name, so responses are cached as immutable.
- Files served to `<img>` tags (`/api/files`, `/api/avatars`) send `Cross-Origin-Resource-Policy: cross-origin`, since helmet's default blocks embedding them from the app's origin.

---

## Alternatives

- **Signed links resolved in every response**, as for logos: correct, but every view returning people would need the storage service, and links would expire in cached pages.

---

## Consequences

- Anyone holding a photo's link can view it, as with most products' avatars. Photos are not private documents.

---

# ADR-045 - API-Wide Rate Limit Counted Per Person

**Status**

Accepted

**Date**

2026-10-26

---

## Context

Only sign-in, password, invitation and AI routes were rate-limited, all per IP. A global per-IP limit would throttle a whole office behind one NAT, and every user at once when the API sits behind a proxy without `TRUST_PROXY`.

---

## Decision

- A global `ApiThrottlerGuard` applies `API_RATE_LIMIT_PER_MINUTE` (default 300) to every route. Requests with a valid access token are counted per user; others per client IP. Route limits (`@Throttle`) go through the same guard, so password changes and AI calls are now counted per person too.
- Signed file and photo links are exempt (`@SkipThrottle`), since a page shows many images at once.
- In production without `TRUST_PROXY` the API logs a warning at startup: anonymous limits (sign-in) then key on the proxy's address.

---

## Alternatives

- **Wait for `TRUST_PROXY` before enabling a global limit**: leaves the API unprotected wherever it is forgotten.

---

## Consequences

- Behind a proxy with `TRUST_PROXY` unset, signed-in people are unaffected, but everyone shares the sign-in limit.

---

# ADR-046 - Night Shifts Belong to the Evening They Start

**Status**

Accepted

**Date**

2026-10-26

---

## Context

Check-ins were recorded on the calendar day. A night worker checking in at 21:00 couldn't check out at 06:00 the next morning ("hasn't checked in today"), and an arrival at 01:30 was put on the next day and never counted as late.

---

## Decision

- A check-in's attendance day comes from the worker's shift (`shiftMoment()`): day shifts follow the calendar; for night shifts (20:00 start) anything before 12:00 belongs to the shift that started the evening before. Lateness is minutes after that shift's start.
- Check-out closes the worker's latest open check-in from the last 16 hours, whatever day it was recorded on, so night shifts and day shifts running past midnight can check out. Older open check-ins are treated as forgotten.

---

## Consequences

- At 02:00 a night crew that checked in last evening shows on yesterday's attendance, which is the shift it is working.

---

# ADR-047 - File Storage on Amazon S3 or Cloudflare R2

**Status**

Accepted

**Date**

2026-10-28

---

## Context

Storage was picked implicitly: R2 when `R2_ACCOUNT_ID` was set, an S3-compatible endpoint when `STORAGE_ENDPOINT` was set, and otherwise a MinIO at `localhost:9000` with `minioadmin` keys. Amazon S3 itself could not work (region fixed to `auto`), `STORAGE_BUCKET` was ignored, and docker-compose set `STORAGE_PROVIDER`, which nothing read, so production fell back to a MinIO that doesn't exist.

---

## Decision

- `STORAGE_DRIVER` chooses the backend: `local` (default, this server's disk), `s3` (Amazon S3, or any S3-compatible server when `STORAGE_ENDPOINT` is set) or `r2` (Cloudflare R2 via `R2_ACCOUNT_ID`). All share `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY` and `STORAGE_SECRET_KEY`; `s3` also needs `STORAGE_REGION`.
- Storage is set for the whole install, not per organization. ADR-048 lets platform admins set it in the app as well.
- Misconfiguration fails at startup (missing bucket, region or one half of a key pair, an unknown driver, an http endpoint in production). There are no fallback credentials. A `HeadBucket` check at startup logs a wrong bucket or key.
- On Amazon S3 the access keys are optional: without them the SDK's default chain is used (IAM role, instance profile), so hosts can avoid long-lived keys.
- Buckets stay private. `upload` returns the key, never a public URL; every download is a short-lived presigned link. `STORAGE_PUBLIC_URL` / `R2_PUBLIC_URL` are no longer read.
- Cloudinary is not supported: it is a media CDN, not an S3-compatible store, and would need its own adapter for PDFs and Excel files.

---

## Consequences

- Deployments that relied on the implicit MinIO fallback must set `STORAGE_DRIVER=s3` with `STORAGE_ENDPOINT`, or they get local disk.
- Moving between backends does not copy existing files; copy the bucket (or `.storage` directory) across when switching.

---

# ADR-048 - Platform Admins Manage Email and Storage in the App

**Status**

Accepted

**Date**

2026-10-28

---

## Context

Email (Resend) and file storage (ADR-047) could only be changed through server environment variables, so the Integrations page had no way to connect them.

---

## Decision

- Email and storage stay one setup for the whole install. Only platform super admins (`PLATFORM_ADMIN_EMAILS`) can change them, through `/platform/integrations` (guarded by `PlatformAdminGuard`). Organization owners see the status only.
- Settings are saved in `platform_integrations`, one row per kind (`STORAGE`, `EMAIL`). Secrets are sealed as one JSON value with `SecretBoxService` (AES-256-GCM, `AI_KEYS_ENCRYPTION_KEY`), and the API only returns a hint (the last four characters). Without the encryption key, saving is refused.
- A saved setting takes precedence over the environment, and removing it falls back to the environment's settings.
- Every save is tested first: storage uploads, reads and deletes a probe file in the bucket; email sends a test message to the admin. A failing setting is never saved, and provider errors are turned into messages the admin can act on.
- `StorageService` and `MailService` cache the active client. The instance that saves reloads at once, and other instances re-check `updatedAt` every 30 seconds.
- These are platform changes, so they are logged with the admin's email rather than written to a tenant's audit log, as with platform AI keys.

---

## Consequences

- Switching buckets doesn't move existing files; copy them across first. Local-disk links keep working after a bucket is connected.
- Rotating `AI_KEYS_ENCRYPTION_KEY` makes saved email and storage keys unreadable; save them again.

---

# ADR-049 - Site Engineers Manage Workers; Trades Are Open

**Status**

Accepted

**Date**

2026-10-28

---

## Context

Only owners, admins and project managers could add or edit workers, and the worker form only offered ten fixed trades, so sites needing welders, scaffolders or HVAC technicians had to misfile them.

---

## Decision

- `SITE_ENGINEER` gets `workforce.manage` by default: site engineers onboard the crews they run. Worker records hold no pay data, so this exposes nothing financial.
- A worker's trade stays free text. The form suggests the common trades plus every trade the organization already uses, and accepts a new one. A typed trade reuses an existing one in any casing and capitalises lowercase words, so the directory doesn't split one trade into several spellings.

---

## Consequences

- Trades without a preset get the default colour and icon in the Trades tab.
- There is no managed trade list yet; renaming a trade means editing its workers.

---

# ADR-050 - Module View Permissions and Customisable Access

**Status**

Accepted

**Date**

2026-10-28

---

## Context

Reading operational data needed no permission, so every member saw every module in the menu and could open it. Roles were fixed in code: an organization couldn't adjust what a role or one person may do.

---

## Decision

- **View permissions per area:** `project.view`, `dailyReport.view`, `procurement.view`, `material.view`, `inventory.view`, `workforce.view`, `report.view` (finance and billing already had theirs). Every read route in those areas requires its view (a test fails otherwise). Lookups other areas' forms depend on accept any of several views (`@RequireAnyPermission`), e.g. vendors for procurement, finance or billing. `/projects/options` stays open: it holds names only.
- **Defaults trimmed by role.** Project managers and site engineers see every site area; store and procurement roles see projects, procurement, materials and inventory; finance sees projects, procurement and reports; viewers see projects and daily reports. Every role holds the view of each area it acts in (tested).
- **Organizations adjust roles; admins adjust people.** `org_role_permissions` stores a role's grants and removals per organization; `user_organizations.grantedPermissions/revokedPermissions` store a member's. A member's access is: role defaults, plus/minus the role's changes, plus/minus their own. Changes are stored as differences, so permissions added to the product later still reach customised roles. Resolved on every request, so changes apply at once.
- **Guardrails** (`roles.manage`, Owner and Admin by default): the owner role always has everything; only the owner changes the admin role or an admin's access; nobody changes their own role's or their own access; nobody grants a permission they don't hold. Changes are audited (`role.permissions_changed`, `member.permissions_changed`).
- **Everything that reads across areas follows the reader's access:** the sidebar, ⌘K search, project tabs and a page guard on the frontend; the dashboard (no projects or workforce figures without their views); report types (each needs its area's view; cost reports need `finance.view`); report emails and notifications (recipients by effective permissions, not role); AI chats and daily report summaries (sections the reader can't view are left out). AI insights are shared, so each snapshot records the areas it drew on and is shown only to members who can view all of them.

---

## Consequences

- Members lose access to modules their role no longer views by default (e.g. Procurement members no longer open Workforce). Admins can grant it back per role or person.
- The activity feed mixes every area; the dashboard shows it to anyone with `project.view`, and AI includes it only for members who can view every area.
- Two migrations: `add_custom_permissions`, `record_ai_insight_areas`.

---

# ADR-051 - Phone Layout: Drawer, Tab Bar, Bottom Sheets and Card Lists

**Status**

Accepted

**Date**

2026-10-28

---

## Context

Below the `md` breakpoint the app showed desktop layouts squeezed: the hamburger did nothing, tables scrolled sideways, dialogs floated mid-screen and long labels pushed cards off the screen.

---

## Decision

- **Navigation:** the sidebar opens as a left drawer (the same component and permissions as the desktop sidebar), plus a bottom tab bar with Home, the member's three most useful areas they can open, and More (the drawer). The header becomes an app bar with the page title.
- **Page headers:** every module page uses `PageHeader`/`PageAction`. On phones secondary actions become icon buttons and only the primary action keeps its label.
- **Dialogs are bottom sheets on phones,** set once in the shared `DialogContent`: docked to the bottom, rounded top, scrollable up to 92% of the screen, padded for the home indicator. From `sm` up they are centred dialogs as before.
- **Detail drawers rise as tall sheets on phones** (94% of the screen, shared `SheetContent` right side); from `sm` up they slide in from the right. The menu drawer stays on the left.
- **Lists:** tables stay tables from `md` up. Below that, `MobileCardList` shows the same rows as cards in one scroll that loads more as the end comes into view: `useIncrementalItems` reveals client-side lists in batches, and `useAccumulatedPages` keeps server pages so the phone list grows while the desktop pager still shows one page. Filters reset both.
- **No sideways overflow:** responsive grids always declare `grid-cols-1` for phones so a long single-line label can't widen its column; shared tab rows scroll sideways. The main content area never scrolls sideways (`overflow-x-hidden`), and `pnpm --filter @sitepilot/frontend check:mobile` (Playwright with the installed Chrome) opens every module page and a project's tabs at 375 and 393 px and fails on anything that sticks out past the screen.

---

## Consequences

- Detail-heavy financial tables (budget, cash flow, invoice matching) and print layouts keep horizontal scrolling on phones.
- A list converted to cards renders both views; only one is visible at a time.

---

# ADR-052 - Variation Orders Change the BOQ Only When Approved

**Status**

Accepted

**Date**

2026-12-10

---

## Context

Contracts change after award: new (extra) items and more or less of BOQ items. Bills must only be measured against work the client (or, on a subcontract, we) agreed to, and the contract page must show what the contract was worth at award and what it is worth now.

---

## Decision

- A `VariationOrder` belongs to a contract and is numbered `VO-0001` per contract. It is either a **new item** (own description, unit, rate and rate basis: DSR, market rate analysis or agreed) or a **quantity change** to a BOQ item (a signed change, always at that item's contract rate; excess quantity at a new rate is raised as a new item).
- Workflow: RAISED (editable) → SUBMITTED → APPROVED (with the approved quantity and, for new items, rate) or REJECTED (with a reason). Each step is audited and appears on the project activity feed. On a subcontract, whoever raised it can't approve it.
- **Approval is the only step that touches the BOQ.** A new item becomes an extra `ContractItem` with `originalQuantity = 0`; a quantity change updates the item and sets `originalQuantity` to its quantity at award the first time. Raised or submitted variations aren't in the BOQ, so they can't be measured on a bill. A quantity can't be cut below what is already certified.
- The contract's revised value is the BOQ as it stands. Original value = revised value − approved variations, so the three figures always add up even after direct BOQ edits.
- Attachments reuse project documents (`entityType = variation_order`), downloaded through the existing document endpoint. They stay once the variation is decided.

---

## Consequences

- Direct BOQ edits still work and are not recorded as variations; teams that want a full trail should use variations after award.
- A variation's new item can still be removed in the BOQ editor while it is on no bill; the variation then keeps its record without a linked item.

---

# ADR-053 - Plan Limits Block Creation, Never Delete

**Status**

Accepted

**Date**

2026-12-10

---

## Context

The public site offers a free Starter plan and a paid Growth plan with limits on active projects, members and warehouses. Nothing enforced them, and online payments are not built yet.

---

## Decision

- `Organization.plan` (STARTER, GROWTH, ENTERPRISE) and `trialEndsAt`. New signups get Starter with a 14-day trial; while the trial runs, Growth limits apply. When it ends the organization is on Starter without any job running.
- Limits live in one table (`modules/plans/plan-limits.ts`) and are checked by `PlansService.assertCanAdd` in the services that create the counted thing: projects (create, reopen from completed or cancelled, restore), invitations (members plus pending invitations), invitation acceptance (members only) and stores.
- Over a limit, nothing is removed or locked. Adding more is refused with a 403 carrying `code: PLAN_LIMIT`, which the app shows with a link to Settings → Plan & Usage.
- Organizations that existed before plans were moved to Growth, so no current tenant is suddenly blocked.
- Until payments exist, platform staff change plans and trials from the Tenants tab in `/platform`.

---

## Consequences

- Feature gating by plan (e.g. billing or AI only on Growth) is not enforced; only the three counted limits are.
- Two simultaneous creates can both pass a check at the limit. Acceptable for limits that exist to prompt an upgrade, not to protect resources.

---

# ADR-054 - Escalation Bills Store Their Own Working

**Status**

Accepted

**Date**

2026-12-10

---

## Context

Government contracts (CPWD clause 10CC and similar state clauses) pay price variation from published monthly indices: V = W × X% × (Iₜ − I₀) ÷ I₀ per component. Contractors work this out by hand in Excel. Indices are revised after publication, and RA bills are reopened and certified again, so the inputs can change after a bill has gone to the client.

---

## Decision

- Indices are an organization-wide table (`PriceIndexSeries`, `PriceIndexValue` by month), entered or imported from Excel, because every contract on the same clause reads the same WPI and CPI-IW figures.
- Each contract has at most one `EscalationRule`: clause name, base month, and components with a share and an index series.
- An `EscalationBill` covers whole months. W is the gross of the certified, non-opening RA bills whose period ends in those months, less lines on items added by approved market-rate variations, which carry no escalation. Iₜ is the average of the period's monthly indices.
- Each RA bill can count in only one escalation bill (unique `EscalationBillSource.raBillId`), and periods cannot overlap.
- The bill stores its full working: W per RA bill, each component's base and monthly indices, and the amounts. Drafts are recalculated on request; finalising recalculates once more and then fixes the bill, so later index or clause edits never change a bill that has been sent.
- A negative result (indices fell) is a recovery and is shown as such.

---

## Alternatives

- Compute escalation on the fly from current data: rejected, because revised indices would silently change bills already submitted.
- Escalate per RA bill instead of per period: rejected, because clauses average indices over the period of work and clients certify escalation separately from RA bills.

---

## Consequences

- Escalation bills are worked out and printed, but not yet posted as receivables or into finance; the amount is recorded on the client's certificate outside SitePilot for now.
- Only the clause 10CC style formula is supported. Clauses with a fixed threshold (e.g. pay only above 5%) or per-item escalation need a rule option later.

---

# ADR-055 - Material Reconciliation Is Computed, Not Stored

**Status**

Accepted

**Date**

2026-12-10

---

## Context

Clients and auditors ask for theoretical against actual consumption of cement and steel, and free-issue (client-supplied) material must be accounted for before the final bill, with penal recovery on wastage beyond the allowance. Contractors keep this in Excel from norms, RA bills and store registers.

---

## Decision

- Consumption norms are an organization-wide library (`ConsumptionNorm`, components with quantity per unit of work in the material's own stock unit and a wastage %). A starter library in the app (nominal mixes, masonry, plaster, reinforcement) creates ordinary norms that the organization then edits.
- A BOQ item points to at most one norm (`ContractItem.normId`), and only to a norm measured in the item's unit.
- The statement is worked out on request from current data, as at a chosen date: theoretical = certified quantity (RA bills certified for periods ending by that date) × norm; allowed = theoretical × (1 + wastage).
- Actual = store issues less returns. On a client contract that is every issue to the project, because the contractor is answerable to the client for all of it. On a subcontract only issues tagged to that subcontract count.
- Client-supplied material is listed on the client contract with an issue rate and a penal rate. Receipts (CMR) and returns (CRN) move stock through the normal stock ledger: receipts are valued at the issue rate and do not count against PO incoming quantities; returns are a new `RETURN_TO_SUPPLIER` stock movement. Penal recovery = consumption above the allowance × penal rate.

---

## Alternatives

- Store a reconciliation per RA bill: rejected for now. The statement changes as bills are certified and issues are corrected, and clients ask for it at arbitrary dates, so a fixed snapshot would mostly be out of date.
- Norms per contract only: rejected, because the same mix norms are reused across contracts; a contract-specific norm is simply another library entry.

---

## Consequences

- Penal recovery is shown on the statement but not posted to RA bills as a deduction automatically; the billing engineer adds it as a bill adjustment when the client applies it.
- Material issued for work not yet certified shows as excess until that work is billed; the statement says so.
- Norms are in stock units, so changing a material's unit after norms exist needs the norms reviewed.

---

# ADR-056 - Spreadsheet-Style Editing Uses react-datasheet-grid

**Status**

Accepted

**Date**

2026-12-10

---

## Context

Contractors keep measurement books, BOQs and rate sheets in Excel. Entering them one form field at a time is slow; they expect to paste a block of rows, move with the arrow keys and fill down.

---

## Decision

- One shared component, `components/shared/data-sheet/DataSheet`, wraps react-datasheet-grid (MIT). Features use it with their own columns and keep validating rows with their Zod schemas, so a sheet never saves anything a form would refuse.
- Its colours come from the design-system tokens through the grid's CSS variables, so it follows light and dark mode without a second design system.
- Only `components/shared/data-sheet/` imports the library; features take its column helpers and types from there, and ESLint (`no-restricted-imports`) rejects a direct import. Replacing the library means rewriting that folder, not every sheet.
- Shared column helpers (`numberColumn`, `numberOrZeroColumn`, `stringColumn`, `selectColumn`, `computedColumn`) read numbers the way Excel copies them ("1,250.5", "₹ 3,400") and match pasted text to options by label or alias.
- Sheets are for screens 768 px and wider and are loaded lazily; phones keep the card list for the same data.
- Used by the RA bill measurement book, where only the columns the item needs are shown (L × B × H, or a bar schedule for steel) so a block pasted from Excel lands in the right columns, and by the BOQ editor, whose columns follow the usual Excel order (Item no, Code, Description, Unit, Quantity, Rate). A sheet edit that would remove a BOQ line already on an RA bill is refused, however the row was deleted. The price index table uses it too: months down the side as a row header, one column per series, so a block from the published WPI or CPI-IW tables pastes in; unsaved cells are tinted until saved together.

---

## Alternatives

- MUI X Data Grid and AG Grid: clipboard paste and range selection are in their paid tiers, and MUI brings its own styling system alongside Tailwind.
- Handsontable: not free for commercial use.
- Glide Data Grid: fast, but canvas-drawn, so cells can't use our inputs or Tailwind styles.
- A full spreadsheet (Univer): formulas and tabs, but sheets would sit beside our records instead of feeding them.

---

## Consequences

- The library has a single maintainer; that risk is why it is kept behind our own folder.
- Pasting is by column position, so column order is part of each sheet's design.
- The grid has no undo; Cancel on the surrounding panel discards unsaved rows.

---

# ADR-057 - Fonts Are Served From The App, Not Google Fonts

## Status

Accepted

---

## Context

`next/font/google` downloads fonts from fonts.gstatic.com during `next build`. A Docker build on the deploy server could not reach it, and Next 14.2 then crashed ("Cannot read properties of null") instead of falling back, so a network problem stopped every deploy.

---

## Decision

- Inter (the app) and IBM Plex Sans and Plex Sans Condensed (the public site) live in `apps/frontend/public/fonts/` as woff2 files, declared with plain `@font-face` in `app/fonts.css` and `features/marketing/marketing.css`.
- Each face keeps Google's split: a latin file, and a latin-ext file the browser fetches only when a page shows ₹ or accented letters.
- Each face has an Arial fallback resized to its metrics, as `next/font` generated, so text doesn't shift when the font arrives. The latin files are preloaded.
- The build needs no network for fonts. Don't reintroduce `next/font/google`.

---

## Consequences

- Updating a font means replacing its files by hand; all three are under the SIL Open Font License, so shipping them is allowed.
- Visitors no longer contact Google to view the site.

---

# Future ADRs

Future architectural decisions should be recorded here.

Examples:

- WebSocket introduction
- Event bus adoption
- Elasticsearch integration
- Public API strategy
- Mobile synchronization
- Offline support
- Multi-region deployment
- Plugin system
- Workflow engine
- AI agent framework

---

# ADR Guidelines

Every new ADR should include:

- Title
- Status
- Date
- Context
- Decision
- Alternatives
- Consequences

Never overwrite historical decisions.

If a decision changes:

- Mark the previous ADR as **Superseded**
- Create a new ADR referencing the old one
- Explain why the change was made

This preserves the architectural history of the project and helps future contributors understand the evolution of SitePilot.