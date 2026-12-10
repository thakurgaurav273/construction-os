# SitePilot - Completion Tasks

Source: completeness audit of 2026-10-19. Work top to bottom; each task is shippable on its own.

Phases 1–4 (T1–T22) complete the MVP. Phases 5–12 (T23 onwards, at the end of this file) are the launch and competitive roadmap, kept up to date as competitors and customers show new gaps.

Legend: `[ ]` todo · `[~]` in progress · `[x]` done

Verification for every task: `pnpm typecheck`, `pnpm lint`, `pnpm build` (fix only what the task introduced).

---

## Phase 1 - Core site workflows

### T1. Daily Reports - make submission actually work  `[x]`
- [x] Backend: add class-validator decorators to `CreateDailyReportDto` (today every POST is rejected with 400 by `forbidNonWhitelisted`)
- [x] Backend: typed nested DTOs for labour, materials, equipment, issues; remove `any` in service
- [x] Backend: verify `projectId` belongs to the caller's organization before create/read
- [x] Backend: `PATCH /projects/:projectId/daily-reports/:reportId` - edit a draft (submitted reports are locked)
- [x] Backend: `POST .../:reportId/submit` - submit an existing draft
- [x] Backend: `POST .../:reportId/approve` and `.../reject` with review note (new `APPROVED` / `REJECTED` statuses + reviewer fields, migration)
- [x] Backend: write project Activity entries for submitted / approved / rejected
- [x] Frontend: rebuild the new-report form with React Hook Form + Zod (no refs, no fake defaults, no `Math.random` labour counts)
- [x] Frontend: send labour, materials, equipment and issues to the API
- [x] Frontend: edit-draft page reusing the same form
- [x] Frontend: report detail - Submit / Approve / Reject actions, status badges for all four states
- [x] Frontend: real photo/attachment upload linked to the report
- [x] Frontend: remove the hardcoded "AI summary" stream (real AI lands in T17)
- [x] Frontend: global Daily Reports page lists actual reports across projects (not just projects)
- [ ] Verify attachment upload against running MinIO/R2 (validation paths tested; storage write not exercised locally)

> Verified 2026-10-19: migrations applied on a fresh DB, seed ran, and 23 HTTP checks passed - create → edit → submit → lock → send back with note → resubmit → approve, maker-checker, validation errors, org isolation, activity timeline, paginated org list + summary.

### T2. Attendance & Workforce  `[x]`
- [x] Schema: `Attendance` model (worker, project, date, status, checkIn, checkOut, hours, markedBy, notes) with one row per worker per day + migration
- [x] Backend: mark single attendance, bulk-mark a crew for a date, check-in / check-out
- [x] Backend: attendance list for a project + date, worker attendance history
- [x] Backend: worker create / update / deactivate, assign worker to project (validated DTOs)
- [x] Backend: compute `presentToday`, `absentToday`, attendance % and weekly trend from Attendance rows (not seeded strings)
- [x] Frontend: "Mark Attendance" sheet for a project + date (bulk present/absent/late/half-day)
- [x] Frontend: Add Worker and Assign to Project wired to the API
- [x] Frontend: Attendance and Trades tabs driven by API data; remove `workforce-demo` fallbacks
- [x] Frontend: project Workforce tab shows today's attendance
- [x] Dashboard: "Workforce Today" from attendance (remove "coming soon")
- [x] Compliance: certifications moved from a JSON list with a typed-in status to a `worker_certifications` table (ADR-039; migration copies existing entries). Valid / expiring (≤ 30 days) / expired is derived from the expiry date in the organization's time zone, so it changes as days pass. Add, edit/renew and remove from the worker drawer (`workforce.manage`, audited against the worker); stats count workers with expiring and with expired certificates; Compliance tab, Workforce alerts and KPI, and the Safety and Workforce reports list each certificate by name and date; seed dates are relative to today. Fixed on the way: "Fully compliant" ignored certificates, compliance % divided by zero with no workers, and the worker drawer was wider than the screen (Radix scroll content laid out as a table)
  > Verified 2026-10-24: migration tested on old-format rows (trimmed names, empty/malformed entries skipped, bad dates → no expiry, non-array and null JSON ignored, column dropped), 7 unit tests for the status rules (expiry day itself, 30-day boundary, no expiry, calendar moving on), 5 integration tests (order, stats, renew, expiry-before-issue, cross-worker and cross-organization refusals), 16 HTTP checks (seed mix, status agrees with days, stats, validation, derived status not accepted from clients, site engineer 403 but can read, audit entries on the worker, Safety and Workforce reports name each certificate with its date) and a 15-step headless-browser run (KPI and alerts, compliance order, add with validation, renew, remove with confirmation, site engineer read-only on a phone; drawer fits at 1440px and 390px)
- [x] Certificate renewal reminders: an hourly queue job (plus one pass at startup) sends a digest per project to members with `workforce.manage` (the project team where it has any), after 08:00 in the organization's time zone, when a certificate is 30 days from expiry, in its final week, and once expired. Each stage goes out at most once per certificate (claimed with a conditional update; a renewal starts over); deactivated workers are skipped. New "Reminders" notification category (in-app and email on by default, changeable in Settings → Notifications); `NotificationsService.send` now accepts system sources as well as user actions
  > Verified 2026-10-24: 3 unit tests (stages, skipping stages already passed, wording), 7 integration tests (waits for the local morning, per-project digests to the team vs everyone, urgency order and grouping by worker with "and N more", ERROR vs WARNING, site engineers excluded, no repeats including two concurrent runs, next stages days later, renewal resets, deactivated workers, organizations kept apart), and an end-to-end run on seeded data (27 certificates → one digest per project for the owner and PM, a restart sends nothing new, bell shows the digest and opens Workforce, Reminders listed in notification settings)
- [x] Night shifts belong to the evening they start (ADR-046): check-ins before noon count towards the previous night, lateness is measured from the shift start, and check-out closes the latest open check-in from the last 16 hours

> Verified 2026-10-19: migration on a fresh DB, seed generates 21 days of history, 31 HTTP checks (derived stats, roster, bulk mark validation, check-in lateness by shift + org timezone, worker CRUD/assign/deactivate, timeline, dashboard, org isolation) and a 19-step headless-browser run as owner and site engineer.

---

## Phase 2 - Security & foundations

### T3. Organization isolation  `[x]`
- [x] Verify `projectId` belongs to org in documents upload, purchase-order create, materials category/supplier, report aggregation (report project filter had no org scope; document upload wrote to storage before checking; upload names are now sanitised)
- [x] Remove raw-body passthrough in `ReportsService.updateSchedule` (DTOs for generate / schedule create + update / history)
- [x] Verify `locationId` on inventory item update (done in T11)

### T4. RBAC (permission-based)  `[x]`
- [x] Permission constants per module + role → permission map (`packages/types` permissions, `permission-catalogue.ts`; Settings → Roles shows it)
- [x] `@RequirePermission()` decorator + `PermissionsGuard`; a route-coverage test fails if a write route has no permission (or isn't listed as open)
- [x] Applied to every mutating endpoint (PO approve, documents delete, transfers, adjustments, settings, org update…)
- [x] Daily report approve / reject → `dailyReport.approve`
- [x] Attendance marking → `attendance.mark`; worker create/edit/deactivate → `workforce.manage`
- [x] OWNER escalation fixed: only owners can invite, promote to or remove owners
- [x] Rate limiting (ADR-045): API-wide `API_RATE_LIMIT_PER_MINUTE` (default 300) counted per signed-in person, per IP when signed out; auth endpoints keep 10/min, AI 20/min (now per person); file and photo links exempt; startup warning in production without `TRUST_PROXY`

### T5. Auth hardening  `[x]`
- [x] Bug: two logins in the same second → 500; every token now has a random `jti`
- [x] Separate access / refresh secrets + `type` claim; each rejects the other
- [x] Remove hardcoded fallback JWT secrets (API refuses to start without two distinct secrets of 32+ chars). Note: docker-compose only passed `JWT_ACCESS_SECRET`, so production was signing with the hardcoded fallback until now
- [x] Re-check organization membership on refresh and in the JWT strategy; deactivated users lose access immediately
- [x] HttpOnly cookies (`access_token`, `refresh_token` on `/api/auth`, `sp_session` flag); nothing in localStorage or response bodies; legacy tokens cleaned up
- [x] Refresh tokens hashed at rest, rotated, and replay of a rotated token ends all of the user's sessions
- [x] Sign out from the account menu (sidebar + mobile header)
- [x] Forgot / reset password: single-use hashed links, 1 hour, no account enumeration, resets end all sessions
- [x] Login honours `?redirect=` (same-site paths only); unknown email and wrong password give the same answer

> Verified 2026-10-23: 40 HTTP checks (cookies, rotation, reuse detection, logout, deactivation, reset flow, enumeration, report/document isolation, rate limit), 6 token unit tests, startup refuses missing/short secrets, and a headless-browser run (redirect, HttpOnly, silent refresh after access expiry, sign out, forgot/reset pages).

### T6. Invitations  `[x]`
- [x] `GET /invitations/:token` preview + `POST /invitations/:token/accept`: new people set name + password; existing accounts confirm with their current password; accepting signs in to the inviting organization (cookies). Single-use (claimed atomically), expired links refused, rate-limited
- [x] `/accept-invitation/[token]` page; public in middleware (the old `/invite` prefix didn't match the emailed link)
- [x] Align frontend role list with `OrgRole` enum (already done with RBAC)
- [x] Removed the unused settings `acceptInvitation`, which would have created users with an empty password; invite emails normalised; invitation responses no longer include the token hash
- [x] Organization switcher for people who belong to several organizations (ADR-040): `GET /auth/organizations`, `POST /auth/switch-organization` (membership and account status checked, refresh cookie must belong to the caller, tokens re-issued on the same session so Settings → Security still shows one device and the old refresh token is used up, recorded as `auth.switched_organization` in the organization switched into). Sign-in reopens the organization used last (`users.lastOrganizationId`), falling back to the earliest-joined one after leaving it; registering and accepting an invitation set it too. Switcher on the sidebar's organization name and in the account menu (phones), hidden for people in one organization; switching reloads into the new organization's dashboard (query cache, live notifications and brand colour start fresh) and cached permissions are now kept per organization
  > Verified 2026-10-24: 8 integration tests (listing, same session id, old refresh token refused, last-used reopened, fallback after leaving, foreign and unknown organizations refused without touching the session, another person's refresh token refused and left intact, audit in the target organization, inactive accounts), unit coverage tests for the new route, and an 18-step headless-browser run (site engineer in one organization and project manager in another: permissions and data follow the switch, one session before and after, sign-in reopens the last one, account-menu switcher on a phone, no switcher for single-organization owners)

> Verified 2026-10-23: 25 HTTP checks (preview, new and existing accounts, wrong password keeps the link usable, concurrent accept, reuse, expiry, case-insensitive member check) and a headless-browser run (open link → set password → dashboard; reused link shows the expiry message).

### T7. Validation everywhere  `[x]`
- [x] DTOs for settings (role change, invite), notifications (device register), reports (generate, schedule create/update); every `@Body()` is a validated DTO (refresh/logout take no body)
- [x] No `any` left in backend source

### T8. Audit log  `[x]`
- [x] `AuditLog` model (actor snapshot, action, entity, project, redacted input, IP, user agent, timestamp) + migration; a Postgres trigger rejects UPDATE / DELETE / TRUNCATE
- [x] Every write endpoint declares `@Audit('<action>')` from a typed catalogue (87 endpoints); a global interceptor records successful calls; a test fails if a new write endpoint isn't audited. Exempt: token refresh, logout, forgot-password, personal notification actions. Password resets are recorded by the service in each of the person's organizations
- [x] `GET /audit-logs` (new `audit.view` permission, owners/admins) with search, record type, action prefix, project, actor and date filters
- [x] Settings → Audit Logs tab reads real data (filters, pagination, detail sheet, loading / empty / error / restricted states)
- [x] Per-record history panels: a collapsible History section (who did what, when; expand an entry for the details sent, with readable labels; "Show older" up to 100, then a link to the full log) on purchase orders, vendors, RFQs, materials, stores, transfers, vendor bills, workers (including their certificate changes), contracts and RA bills. Shown only to members with `audit.view` and fetched only when opened; reads `GET /audit-logs?entityType=&entityId=`. Checked that nested routes (bins, quotes, measurements, receipts) are recorded against their parent record
  > Verified 2026-10-24: a vendor edited, deactivated and reactivated shows exactly those three changes newest first, another vendor's edit stays out, expanded details read "Contact person · Meera Iyer" and "Payment terms · Net 45", nothing is requested until opened, a seeded order with no entries shows the empty state, the worker drawer has it, and a site engineer on a phone sees no History section (11-step headless-browser run)

> Verified 2026-10-23: 21 HTTP checks (sign-in with IP/agent, password redaction, PO approval with entity id, failed actions not recorded, project-scoped ids, nested id params, filters, 403 for non-admins, org isolation, password reset, trigger blocks update/delete/truncate) and a headless-browser run (owner filters and opens an entry; project manager sees the restricted state on mobile).

---

## Phase 3 - Module write flows

### T9. Procurement  `[x]`
- [x] New Purchase Order dialog wired to `POST /purchase-orders` (procurement page and project tab)
- [x] Vendor create / edit / deactivate / reactivate
- [x] RFQ create, invite vendors, record quotes, compare, award (creates the PO)
- [x] Delivery receive / GRN linked to the PO by foreign key, receiving into a store's stock
- [x] PO state machine guards, edit / cancel, GET by id, maker-checker approval
- [x] Project → Purchase Orders tab filtered by project
- [x] Analytics/KPIs from API data with error states and skeletons

### T10. Materials  `[x]`
- [x] Fix create with empty category/supplier (FK error → 500); category/supplier verified to belong to the org; duplicate SKU → 409
- [x] Edit material UI, archive (only when no stock on hand or incoming)
- [x] Issue material to project / record returns - numbered MIN/MRN notes through the stock ledger, race-safe availability check, project activity
- [x] Single source of truth for stock: catalogue form no longer edits quantities or a free-text warehouse; drawer and Inventory tab read real per-store stock; opening stock via count adjustment
- [x] Project → Materials tab: consumption vs planned quantity, issue/return, recent notes
- [x] Material requests (ADR-041): sites raise `MRQ-` requests with several materials and a needed-by date (new `material.request` permission for site engineers and project managers). The stores approve or reject with a note (never their own request), then issue in one go or in parts from different stores. Each line goes out as a normal MIN through the stock ledger, linked to its request line and never beyond what was asked; a part-issued request can be closed with a note, and the requester can cancel until something is issued. Archived projects take no new requests, approvals or issues. Requests section on the project's Materials tab (opened from notifications via `?request=`), Materials → Requests queue across projects (open first, status/project filters, search by code or material), drawer with timeline, issue notes and History; notifications to the stores and back to the requester; audit filter and help guides
  > Verified 2026-10-24: 7 integration tests (numbering, maker-checker, issuing only after approval, part issues from two stores, over-issue and empty-store refusals, consumption counted, concurrent issue of one line, reject / cancel / close rules, archived projects, organization isolation), 22 HTTP checks against a seeded DB (validation, role permissions, notifications to the stores and the requester, audit trail with project) and a headless-browser run (engineer raises on desktop with validation, manager approves and issues in two parts from the Requests tab, engineer opens the notification link on a phone, no horizontal scroll at 390px)

> Verified 2026-10-23: migration on a fresh DB, seed, 36 HTTP checks (create/edit/archive validation, issue/return/plan, permissions, over-issue, concurrent issues, org isolation, material total = Σ store stock) and a headless-browser run as a project manager (desktop + 390px mobile).

### T11. Inventory  `[x]`
- [x] Store create / edit / archive (empty stores only) and bin locations add / edit / remove; new `warehouse.manage` permission
- [x] Transfers: PENDING → APPROVED → COMPLETED enforced; requester can't approve or reject their own request; reject needs a note; only the requester cancels
- [x] Actors from the auth context (requestedById / approvedById / completedById / adjustedById, FK to users; migration backfills existing rows with the org owner)
- [x] Stock moves through the ledger with an atomic availability check; adjustments lock the row; TRF / ADJ codes retry on clash; double completion can't double-move stock
- [x] Damaged stock no longer subtracted twice from availability; item PATCH limited to reorder level + bin (bin must be in the same store)
- [x] Real CSV export of all store lines; transfer toasts fixed; server error messages shown
- [x] Verify `locationId` on inventory item update (from T3)

> Verified 2026-10-23: migration backfill tested on legacy rows, fresh DB + seed, 46 HTTP checks (store/bin setup, transfer state machine + maker-checker, concurrent receive, concurrent adjustments, damaged availability, material total = Σ store stock, permissions, org isolation) and a headless-browser run (owner requests, project manager approves and receives).

### T12. Finance  `[x]`
- [x] Create / submit / approve / reject / cancel vendor bills (maker-checker, PO matching)
- [x] Request / approve / release / cancel payments (maker-checker)
- [x] Budget heads per project (ADR-037): add / rename / re-allocate / remove from the project Budget tab (`budget.manage`: owners, admins, project managers, finance). Committed (approved POs not yet billed) and spent (approved, part-paid and paid vendor bills), both incl. GST, are derived from the matching category, never typed in; anything outside the heads shows as Unbudgeted. PO and vendor-bill category pickers list the project's heads first. Finance, the finance summary and the Cost report use the same figures
  > Verified 2026-10-24: 4 unit tests, 38 HTTP checks (figures match orders and bills in the DB, case-insensitive matching, unbudgeted moves when heads are added or removed, a new PO counts only once approved, permissions per role, validation, cross-project isolation, finance summary and Cost report agree, audit) and a headless-browser run (add/remove a head, PO category picker, phone layout, site engineer restricted state).
- [x] `Project.spent` derived from approved, part-paid and paid vendor bills (ADR-042); the stored column is dropped
- [x] KPI formatting (₹, utilisation %), error states

### T13. Projects & Settings  `[x]`
- [x] Archive / restore (back to the previous status), delete only for projects with no history (new `project.delete` permission, code freed for reuse), remove member (never the last project manager), change project role
- [x] Server-side pagination, search, status and priority filters, sorting; archived projects hidden by default; `GET /projects/options` for pickers (archived excluded)
- [x] Archived projects are read-only for project details and team, with a banner and Restore in the project menu
- [x] Remove "Coming Soon" `[tab]` route; Timeline's dead Export button removed
- [x] Settings → Organization tab wired to `GET/PATCH /settings/organization` (validated GSTIN, currency, IANA time zone) + logo upload/remove (PNG/JPG/WebP ≤ 2 MB, signed URLs); onboarding uses the same endpoint; `PATCH /auth/organization` removed; header shows the real organization name
- [x] Error states on projects list, project layout (covers budget, team, timeline), team, organization settings
- [x] Block new work on archived projects in the other modules (ADR-036): new or edited daily reports, attendance and check-ins, assigning workers, purchase orders (create, edit, submit, approve), RFQs and awards, material issues and plans, site stores, document uploads and RA bills are refused with a 409 explaining how to restore. Still allowed: reading, approving or rejecting reports already submitted, rejecting or cancelling orders, returning leftover stock, editing workers already there, and all money flows (vendor bills, payments, receipts). Project tabs hide the blocked actions and the banner says what's paused
  > Verified 2026-10-24: 3 unit tests for the shared guard, 30 HTTP checks (every blocked action, every action that stays open, other projects unaffected, restore reopens drafts and orders) and a headless-browser run of each project tab on an archived project.
- [ ] Verify logo upload against running MinIO/R2 (validation paths tested; storage write not exercised locally)
- [x] Settings completed: grouped navigation (Account / Workspace) with tabs kept in the URL hash; no placeholder tabs left
- [x] Profile: edit your name (`PATCH /auth/profile`), shown at once in the sidebar and menus; "Your profile" in the account menu
- [x] Security: change password with the current one (`POST /auth/password`, rate-limited, signs out other devices); active sessions with device, IP and last activity; sign out one device or all others. Ended sessions lose access immediately (ADR-030)
- [x] Members & Roles: moved out of the page into feature components; invite form uses React Hook Form + Zod with a role description; real member status and last active; error states; read-only Roles & Permissions view from `GET /settings/roles`
- [x] Integrations: email and file storage status from `GET /settings/integrations` (owners/admins) plus the organization's AI status
- [x] Profile photo upload and removal in Settings → Profile (ADR-044); shown in the sidebar, mobile header, member list, project team and key personnel, with initials as the fallback

> Verified 2026-10-26 (Settings): 65 HTTP checks (sessions listed with device, session id kept through refresh, ending one device or all others cuts off its access token at once without signing out the current one, own session protected, cross-user session ids refused, profile validation, password change rules and sign-out of other devices, role catalogue, integrations restricted to admins, member last active, audit entries with redacted passwords) and a headless-browser run (profile save updates the sidebar, password form validation and wrong-password message without sign-out, invite form validation, role view, integrations, viewer restrictions on a phone viewport with no horizontal scroll, ending a session sends that browser to sign-in).

> Verified 2026-10-23: 41 HTTP checks (pagination, search, sort, options, archive/restore/delete rules, permissions, team changes, organization validation, logo validation, audit entries) and a headless-browser run (search, archive banner, restore, team role change, organization save updating the sidebar).

---

## Phase 4 - Platform

### T20. Branding  `[x]`
- [x] Settings → Branding: logo (moved here from Organization), brand colour from presets or any hex, live light/dark preview, restore default
- [x] Brand colour applied app-wide for every member (buttons, links, focus rings, active navigation) via theme tokens; button text colour and a dark-mode shade derived automatically
- [x] Contrast rule (≥ 3:1 on white) enforced in the API and shown live in the UI; `organization.branding_updated` audited; owners/admins only
- [x] Sidebar shows the organization logo and current name
- [x] Personal appearance (light / dark / match device) for every member
- [ ] Use logo and colour on generated PDFs and emails once report/PO PDFs exist (T16)

> Verified 2026-10-24: 45 backend unit tests (incl. contrast), 6 API checks (hex/contrast validation, permissions, audit, members read it) and a headless-browser run (preset → save re-themes the app instantly, other member in dark mode gets the lighter shade, read-only for non-admins, too-light colour blocked, default restored).

### T21. Billing (RA bills) - phase 1  `[x]`
- [x] One module for both directions (ADR-031): client contracts (we bill a client) and subcontracts (a vendor bills us); new `Client` records; contracts per project with the party's WO/PO number
- [x] BOQ per contract (item no, DSR/NS code, unit, quantity, rate, extra items), saved as a whole list; lines already billed can be edited but not removed; paste rows straight from Excel/Numbers
- [x] Taxes and deductions per contract (percent of gross or fixed: GST, TDS, BOCW, security deposit, retention, safety hold, advance recovery), copied onto each bill and editable per bill
- [x] RA bills in sequence (one open bill per contract); measurement book per BOQ line: Nos × L × B × H, steel (nos × cut length × kg/m), direct quantity, deduction rows; claimed quantity = measurement total
- [x] Abstract: previous (certified on earlier bills) / this bill / up to date, quantities and amounts, over-BOQ flag; gross → taxes/deductions → net payable
- [x] Workflow: Draft → Submitted → Certified, or sent back with a note; cancel open bills. Certifying records certified quantity per line (less than claimed = held, with reason) and freezes the rate. Subcontract bills are maker-checker; client bills record the client's certificate
- [x] Permissions `billing.view`, `contract.manage`, `billing.prepare`, `billing.certify`; audit log, project activity, bill timeline, notifications (subcontract bill awaiting certification, bill certified / sent back)
- [x] `/dashboard/billing` (RA bills, contracts, clients), contract page, bill page; loading, empty, error and restricted states; phone layout
- [x] Phase 2 (ADR-032): certifying a subcontract bill raises an approved vendor bill in Finance for the exact net (work lines + one line per tax/deduction), paid through the usual payment request → approval → release; bill page shows its payment status with a link into Finance; billing-raised vendor bills can't be cancelled in Finance
- [x] Client bills become receivables: due date from the contract's payment terms (default 30 days), our tax invoice number captured at certification, receipts recorded by finance (`billing.receipts`, part payments, no future dates, never more than outstanding) and voided with a reason; Billing → Receivables tab with ageing (not yet due, 1–30, 31–60, 61–90, 90+)
- [x] Retention ledger: deduction lines can be marked as retention; each contract shows held / released / balance by bill; releasing subcontract retention raises an approved vendor bill, client retention is recorded as received
- [x] Finance notified when a certified subcontract bill is ready for payment; audit entries for receipts, voids and retention releases
- [x] Reopening a certified bill for correction (ADR-043): cancels its vendor bill; refused once a later bill, receipt, payment or retention release depends on it
- [x] Receivables and retention on the Finance dashboard, and a cash forecast from bills by due date (ADR-043)
- [x] Phase 3 (ADR-033): BOQ import on the contract page and measurement book import on a draft RA bill, using the same saved layouts as Data Import (AI-proposed once, name-matched without AI, applied by code after that); layouts also listed in Settings → Data Import
- [x] BOQ import: lines matched by item number (add / update / skip), NS codes marked extra; an optional "certified before SitePilot" column becomes one certified opening-balance bill numbered after the organization's last bill (e.g. up to RA-03, so the next bill is RA-04); opening bills move no money and aren't receivables
- [x] Measurement book import: nested MB sheets parsed by fixed rules (item rows, "RA Bill 1st/2nd" sections, measurement rows, Deduction/Desuction rows, notes, total/hold/paid rows); dimensions kept only when they reproduce the sheet's quantity exactly, otherwise the sheet's quantity is kept (with full dimensions in the description); preview checks each item against the sheet's own totals and flags holds; pick sections; each item's rows replace that item's measurements
- [x] Workbook picks the right tab (Abstract / MB) automatically; .numbers uploads explain how to export to Excel
- [x] Print view (landscape A4: header, abstract, amounts, signature block, measurement book) and Excel export (Abstract + Measurement Book, MB in the organization's own saved columns); print hides the app chrome everywhere
- [ ] Editable row-classification words (today: built-in list of section, total, hold, paid and deduction words)
- [x] Phase 4 (ADR-034): material issues and returns can name the subcontract they went to, with a recovery rate (defaults to stock cost; returns credit the issue rate); returns can't exceed what the subcontractor was issued
- [x] Subcontract bills list material still to recover by material (issued less returned); recovering adds a fixed deduction linked to those issue notes, so nothing is recovered twice; removing it or cancelling the bill frees them; manual tax/deduction edits never touch recovery lines; recovery flows into the vendor bill, print and Excel like any deduction; the contract shows issued / recovered / still to recover
- [x] Subcontract BOQ lines link to the client BOQ line they deliver, with suggestions (same rate code, then description, then item number and unit) only where the match is unique; links survive BOQ edits
- [x] Billing → Margin (needs finance view): per client item, certified value billed vs certified subcontract cost at frozen rates, margin %, margin per unit when units match; unlinked subcontract work listed separately; project totals including material recovered

> Verified 2026-10-24 (phase 4): 46 HTTP checks (link suggestions by rate code and description, none when ambiguous or absent, permissions, cross-direction and cross-project refusals, links kept through BOQ edits, issues to client contracts / other projects / rates without a subcontract refused, over-returns refused, returns at the issue rate, pending recovery 8 × ₹400, recover / no double recovery / manual edits keep recovery / remove / cancelled bill frees issues, vendor bill carries the recovery line, recovered vs pending on the contract, recovery refused on client bills, margin per item incl. rate margin and unlinked cost, margin restricted to finance view, audit), phases 1–3 re-run on the same database (71 + 63 + 73), and a headless-browser run (issue material to a subcontractor from the project's materials tab, recover it on their bill, link with a suggestion, margin tab with expandable rows, site engineer without Margin, phone layout).

> Verified 2026-10-24 (phase 3): 73 HTTP checks against MIPL's real RA Bill 04 workbook (converted from .numbers) and a BOQ in its abstract layout (header row under a title block, name-matched columns, layout saved and recognised, generic importer refusing billing layouts, add/skip/update, opening balance up to RA-03 so the next bill is RA-04 with previous quantities, MB tab chosen, sections, 50.4's deduction mismatch flagged, holds explained, steel and over-precise rows kept as the sheet's quantity, preview equals claim, re-import replaces, submitted bills refused, permissions, Excel with MIPL's own MB headings, audit), 9 parser unit tests on MIPL rows, phases 1 and 2 re-run (71 + 63), and a headless-browser run (BOQ upload → column matching → opening balance → import; RA-04 → MB recognised → sections → import; print view without app chrome; Excel download; site engineer imports measurements on a phone but can't import a BOQ).

> Verified 2026-10-24 (phase 2): 63 HTTP checks (payment terms and due dates, client invoice number, receivables and ageing totals, receipt permissions, part/over/future receipts, void and history, client and subcontract retention held/released/over-release, vendor bill = RA net with negative deduction lines, their bill number with fallback when already used, billing-raised bills not cancellable, full payment request → approval (maker-checker) → release marks the RA bill paid, retention release raises a vendor bill, finance notification, audit), 2 more unit tests (vendor bill total equals RA net to the paisa; ageing buckets), phase 1's 71 checks re-run, and a headless-browser run (certify → payment card → open in Finance with its source and no Cancel; release retention; record and void a client receipt; receivables on a phone).

> Verified 2026-10-24: 71 HTTP checks (permissions per role, client validation, contract party rules, BOQ duplicates and in-use protection, measurement maths incl. deductions and steel, totals with five tax/deduction lines, one open bill, locked submitted bills, certified ≤ claimed, held quantities, frozen rates after a rate revision, previous quantities on the next bill, over-BOQ flag, send back / cancel / close rules, subcontract maker-checker, list filters, notifications, audit, timeline), 5 unit tests for the billing maths, and a headless-browser run (finance creates a contract, pastes a BOQ, starts and measures a bill with a deduction, submits; the PM records certification with a hold; site engineer read-only on a phone with no horizontal scroll; procurement sees the restricted state).

### T22. Help center & product tour  `[x]`
- [x] Help button (`?`) in the header next to notifications, "Help & guides" in the account menu and the ⌘K palette (the palette also searches guide titles and keywords; its navigation now uses the real `/dashboard/...` routes)
- [x] Help center side drawer opening on the current page's module: searchable guides for Getting started, Projects, Daily Reports, Workforce & attendance, Materials & inventory, Procurement, Finance, Billing (contracts, BOQ import, RA bills, measurement book, MB import, abstract, certification, receivables, retention, material recovery, margin), Reports, AI and Settings
- [x] Guides written as short task-based steps, kept as typed files per module in `features/help/content/` (ADR-038)
- [ ] Screenshots or short clips in guides
- [x] Guides respect roles: modules and guides carry permissions (e.g. no "Certify or send back a bill" for site engineers, no Finance guides without `finance.view`)
- [x] Contextual "?" links on the bill abstract, BOQ and measurement book import reviews, column matching (data import and billing imports) and margin
- [x] Welcome tour on the first dashboard visit: spotlight with Next / Back / Skip covering modules (sidebar, or the menu on phones), ⌘K, notifications, help, New Project (if allowed) and the member's main module, chosen by permission
- [x] Mini tours the first time a member opens Projects, Daily Reports, Procurement, Materials, Inventory, Workforce, Finance, Billing and Reports; replayable from each guide ("Take the … tour")
- [x] Tour progress stored per member on the server (`help_progress`: completed / skipped per tour, follows them across devices); "Restart tours" in the help center
- [x] Getting-started checklist on the dashboard (invite your team, create a project, submit a daily report, record attendance, add a store, raise a PO, add a BOQ) ticked from real data, only the steps the member's role can do; dismissable and restorable from the help center
- [x] Accessible: Escape exits, arrow keys move, focus kept inside the tour card, reduced motion respected, full-width card on phones, steps for elements hidden at the current screen size skipped
- [x] Empty states link to the relevant guide (contracts, RA bills, purchase orders, vendor bills, workers)
- [ ] Later: AI "Ask SitePilot how to…" answering from the same guide content

> Verified 2026-10-24: migration on a fresh DB, 98 backend unit tests (route-permission and audit coverage include the new endpoints), 30 HTTP checks (validation of tour keys/statuses/extra fields, string "false" refused for the checklist, upsert without duplicates, restart one / all tours keeps the checklist dismissal, per-member isolation in the same org, checklist derived from seeded data and from a brand-new org as a project and invitation are added) and a 42-step headless-browser run (fresh owner: welcome tour with focus and every step, no replay after reload, checklist 0 of 7, help center on this page, search and no-results, guide → Billing tour on its page, arrow keys / Tab trap / Escape, skipped tour stays skipped, empty-state link, procurement tour spotlight, ⌘K guide search and navigation, dismiss / restore checklist from the account menu; site engineer on a 390px phone: menu step instead of sidebar, card clear of toasts, no horizontal scroll, header fits, role-filtered checklist and guides).

### T14. Background jobs  `[x]`
- [x] BullMQ + Redis queue module (`common/jobs`): `register` / `enqueue` / `every`, three attempts with exponential backoff, shared job scheduler for recurring jobs; runs in-process when `REDIS_URL` isn't set (ADR-035)
- [ ] Move other slow work onto the queue (notification emails, AI insight refresh, imports)

### T15. Notifications  `[x]`
- [x] Emit notifications from domain events: every audited action is published on an in-process event bus; rules turn them into notifications - PO submitted/approved/rejected/sent back, daily report submitted/approved/sent back, bill submitted/approved/rejected, payment requested/approved (+ "ready to release")/rejected/released, transfer requested/approved/rejected/received, role changed, added to a project. Approvers are found by permission (preferring the project team), and nobody is told about their own action
- [x] Fix WebSocket gateway secret (done in T5); rooms per organization + member; socket CORS uses the API's allowed origins; frontend socket client (`socket.io-client`) with toast + Open, 60 s polling fallback
- [x] Header bell: type icons by severity, relative timestamps, real unread count, click opens the linked page and marks it read, working "Mark all as read" (opening the bell no longer marks everything read)
- [x] Notification preferences: `GET/PUT /notifications/preferences`, per category (waiting for you / your requests / team / general) × in-app / email; Settings → Notifications tab; approvals are emailed by default. Replaced the unused legacy `notification_preferences` table
- [x] DTOs for list query, device registration and preferences (removed `any`)
- [ ] Email delivery depends on `RESEND_API_KEY` (stubbed to the log without it); push needs a real Firebase provider
- [x] Notification history at `/dashboard/notifications`: all / unread, by category, paged, mark read, delete; "View all" from the bell

> Verified 2026-10-24: migration on a fresh DB (matches the schema exactly), 34 unit tests, 21 HTTP/socket checks (live delivery, permission-based recipients, no self-notifications, preferences mute in-app, email routing, read state, isolation, transfer flow) and a headless-browser run (live toast while the app is open, bell → open link → marked read, preferences tab).

### T16. Reports  `[x]`
- [x] Real PDF / Excel generation (queued), stored in object storage, download button: branded PDF (logo, brand colour, ₹) and Excel workbook (one sheet per table), short-lived signed download links, in-app preview of the same content; polling while reports generate
- [x] Per-type report data for a chosen period and projects: Executive, Cost, Workforce, Schedule, Procurement, Inventory, Financial (finance access only), Safety
- [x] Scheduled reports executed by the queue, emailed to recipients: once-a-minute tick with claim-before-run, next run in the schedule's own time zone (DST-safe, missed runs skipped), recipients by role plus extra emails with files attached, delivery outcome on each schedule, Run now, edit, pause/resume
- [x] Optional AI summary at the top of a report (skipped when AI isn't available)
- [x] Local-disk storage driver with signed links for development (`STORAGE_DRIVER=local`)
- [ ] Real email delivery needs `RESEND_API_KEY` (stubbed to the log without it)

> Verified 2026-10-24: 11 new unit tests (time-zone/DST scheduling, missed runs, period rules, schedule health, issue parsing, renderers don't change stored content), 138 HTTP checks run against both Redis-queue and in-process modes (all 8 types produce valid PDF + Excel files with stored content, downloads save as attachments, project scope, period validation, finance-only visibility for reports, templates and downloads, schedule validation, run now → role-based emails with attachments, minute tick runs due schedules, one-off switches off, missed daily runs produce one report, pause/resume, edit re-times in the new zone, delete removes files, audit; no job fell back to in-process with Redis on), and a headless-browser run (generate with validation → ready without reload → download → preview and email deep link, edit and run a schedule, schedule from a template, phone layout with no horizontal scroll, site engineer read-only without financial reports).

### T17. AI  `[x]`
- [x] `AiService` + provider adapters: Google Gemini, Groq and Hugging Face (Groq/HF share an OpenAI-compatible adapter, so OpenAI is one more class); base URLs and default models overridable by env
- [x] Bring-your-own-key: Settings → AI, keys tested live before saving, AES-256-GCM encrypted with `AI_KEYS_ENCRYPTION_KEY`, never returned (last 4 only), never written to the audit log
- [x] Free trial (14 days / 100 requests) and top-ups requested by tenant admins, approved/declined by platform super admins on the platform key; allowance counted from successful platform-funded calls; requester notified
- [x] Platform console at `/platform` (allow-list `PLATFORM_ADMIN_EMAILS`): AI requests, tenants, platform keys (default key funds trials), usage
- [x] Project assistant chat, organization-wide AI Assistant, daily report summary (saved on the report), AI Command Center insights (cached, 10-minute refresh cooldown); all grounded in live data with prompt-injection guarding
- [x] Fix XSS: removed `dangerouslySetInnerHTML`; model output rendered by a safe Markdown renderer
- [x] New permissions `ai.use` (all roles except Viewer) and `ai.manage` (owners/admins); AI calls rate-limited (20/min) and logged in `ai_usage`
- [ ] Verify against real Gemini/Groq/Hugging Face keys (tested with a protocol-accurate mock; model ids change often and are editable in Settings)
- [ ] Streaming responses; per-tenant monthly caps for own-key usage

> Verified 2026-10-23: 44 backend unit tests (encryption, adapters, error mapping, insight parsing, redaction), 45 end-to-end HTTP checks against a mock Groq/Gemini server (key validation and encryption, grounding, trial → used up → top-up → decline, platform-admin gating, tenant isolation, notifications, audit) and a headless-browser run (connect a key in Settings, chat, report summary, insights, approve a trial in /platform, tenant owner blocked from /platform).

### T18. Dashboard & demo cleanup  `[x]`
- [x] Real budget trend, pending approvals, workforce today: "Planned vs paid out" spreads each project's budget over its planned months against released payments (finance access only; others see the attendance trend); "Waiting for you" counts approvals by the member's permissions with maker-checker (own requests excluded) and links to each module; workforce today and the 7-day attendance trend come from marked attendance
- [x] Remove demo AI insights / weather / hardcoded org names: insights card shows the latest AI Command Center snapshot (members with `ai.use`), weather removed, header shows the organization's name, "+1 from last month" replaced by real counts, fake "Download Report" replaced by a link to Reports, New Project only for `project.create`
- [x] Delete unused `demo-store.ts` and `data/demo.ts` (`procurement-store.ts` was already gone); `docs/DEMO_MODE.md` now explains seeded demo data
- [x] Dashboard page split into `features/dashboard` components; charts lazy-loaded; loading, error and empty states
- [ ] `docs/PRODUCTION_INTEGRATION.md` is still out of date beyond the demo-mode step (repositories, bearer tokens)

> Verified 2026-10-24: 2 new unit tests (planned monthly burn, payments bucketed by paid month), 20 HTTP checks across owner / project manager / site engineer / finance (spend trend gated by finance access and matching released payments, queues per permission, own requests excluded, unattributed requests still counted, totals), and a headless-browser run (owner with queues and spend chart, queue link opens the module, site engineer sees attendance and nothing waiting without New Project, phone layout without horizontal scroll).

### T19. Tests  `[x]`
- [x] Backend service tests for daily reports, attendance, transfers and PO approvals. Kept on the existing `node:test` runner rather than adding Jest (one runner for unit and integration tests)
- [x] `npm run test:integration` runs the real services against Postgres (`TEST_DATABASE_URL`, migrated on start, refuses any database whose name lacks "test"); every file builds its own organization, so runs need no cleanup and can repeat on the same database
- [x] Covered: state machines, maker-checker, locked records, timelines/history, archived-project rules, organization isolation, and concurrent actions (two reviewers, two sites, double receive, two transfers competing for the same stock), each race repeated to catch timing
- [x] Bug found: two reviewers acting on the same daily report at once could both succeed (approve and reject both written, both on the timeline). Report transitions and draft edits now update only if the report is still in the expected status, like purchase orders
- [x] Bug found: two sites marking the same worker at the same moment both reported success while the worker stayed at only one site. Marking now verifies every record landed on this site inside the transaction and otherwise rolls back with a 409; a clash on the first record of the day returns a 409 instead of a 500
- [x] Run the integration suite in CI (`.github/workflows/ci.yml`, `integration` job with a Postgres 16 service)
- [ ] Extend service tests to finance (bills, payments) and billing (RA bills, certification)

> Verified 2026-10-24: 36 integration tests pass twice in a row on the same database (daily reports 9, attendance 10, transfers 8, purchase orders 9); both races failed before their fixes (daily-report review on attempt 1 of 30, attendance on attempt 2 of 15); 98 unit tests unchanged; the guard refuses the dev database `sitepilot` before connecting.


---

# Roadmap - launch and competitive gaps

Added 2026-12-10. Phases 1–4 above finished the MVP. Everything below comes from comparing SitePilot with other construction platforms and from what Indian buyers will ask for at launch. Work phase by phase; inside a phase, top to bottom. Each task is shippable on its own and follows the same verification rule.

Priority: **P0** blocks launch · **P1** our selling point, build early · **P2** buyers expect it (competitors have it) · **P3** deepens the product for larger firms

## How to keep this list current

- Add a task when a competitor, a customer conversation or a demo shows a gap. Put the evidence on the `Why` line: who has it, or who asked.
- Before adding, search the codebase and the tasks above so the same thing isn't listed twice.
- New tasks continue the numbering (next free number: **T72**). Never renumber.
- When a competitor's feature is only partly relevant, write the part we need, not the whole feature.
- Re-check the competitor notes every quarter and update the date.

## Competitor notes (checked 2026-12-10)

| Platform | Market | What they lead with | What we take from it |
|---|---|---|---|
| Powerplay | India, mid-size contractors | Freemium mobile app; labour attendance + payroll, petty cash, material, tasks and timelines, issues, in-app chat; "running within 7 days" onboarding | Labour payroll, petty cash, task list, fast onboarding promise |
| Onsite (onsiteteams.com) | India, contractors and builders | GPS attendance and payroll, RFQ → PO → GRN, subcontractor work orders, equipment, project P&L, CRM, Tally / Zoho Books / SAP / WhatsApp integrations, migration help | Tally and WhatsApp integrations, GPS attendance, equipment, migration service |
| SiteBook | Australia, builders since 2012 | QR site inductions and attendance, safety paperwork (SWMS, licences, insurance), checklists, defects, Gantt scheduling, claims and variations; demo-led sales with customisation | Free logins that pull subcontractors in, compliance as the reason to use it daily, checklists, defects, variations |
| RDash | India and UAE, contractors, fit-out, EPC, developers | AI agents in the workflow, replaces WhatsApp + Excel + Drive, 7–30 day deployment, big-name customers | Lead with the stack we replace; deployment time as a promise |
| Buildertrend (US, website reference) | Home builders and remodelers | Self-serve product tour, video demo, ROI calculator, fit quiz, comparison pages | Let visitors see the product before talking to sales (T63, T64) |
| Procore (global reference) | Large GCs | Drawings with revisions, RFIs, submittals, punch lists, inspections, client and subcontractor collaboration | Drawing register, RFIs, snag list, portals, in a lighter form |

Where we are already ahead: RA bills with a measurement book, retention, material recovery, margin by contract item, BOQ and MB import from real Excel workbooks, grounded AI. The roadmap protects that lead (Phase 6) and closes the gaps buyers will raise (Phases 7–10).

---

## Phase 5 - Launch readiness (P0)

### T23. Public site follow-ups  `[ ]`
- [ ] Decide the final product name (SitePilot, Plinth, Nirmaan and SiteBook are already in use elsewhere), then update `features/marketing/site.ts`, the wordmark, metadata and emails
- [ ] Confirm the domain, contact email and company name in `features/marketing/site.ts`
- [ ] Confirm plan prices and limits in `PLANS` (placeholders today: Starter free, Growth ₹4,999/month billed yearly, Enterprise custom). Powerplay is listed at ₹71,999/year as a reference
- [x] Demo requests saved by the API (`POST /public/demo-requests`, rate-limited, captcha-free honeypot), email to the sales inbox, list in `/platform`; keep the mailto as fallback. Done 2026-12-10: `modules/demo-requests` (5 per IP per 10 minutes, `website` honeypot dropped silently), emailed to `SALES_INBOX_EMAIL` or else `PLATFORM_ADMIN_EMAILS`, "Demo requests" tab in `/platform` with New → Contacted → Closed; the form uses React Hook Form + Zod and shows the email address if sending fails
- [x] Favicon, app icons and an Open Graph image (the app has no `public/` folder; `/favicon.ico` returns 404). Done 2026-12-10: `favicon.ico`, `icon.svg` and `apple-icon.png` in `app/` all serve; the Open Graph image is `app/opengraph-image.tsx` (see T63)
- [ ] Privacy policy and terms reviewed by a lawyer (DPDP Act 2023), then remove the review notes in the page files
- [ ] Privacy-friendly analytics on public pages only (page views, demo-form starts and sends, "Start free" clicks)
- [ ] Case study page once the first pilot customer agrees (one hard number, e.g. hours to prepare an RA bill)

### T24. Self-serve signup and plans  `[ ]`
- Why: the site offers "Start free", so plan limits have to be real
- [x] Plan on the organization (`STARTER`, `GROWTH`, `ENTERPRISE`) with limits for active projects, members and warehouses; enforced in the services that create them, with a clear message and an "Upgrade" link. Done 2026-12-10: `modules/plans` (`PLAN_LIMITS` in `plan-limits.ts`, kept in step with `PLANS` on the pricing page). Checked on project create, reopen and restore (planning, active and on-hold count), invitations (pending ones count) and accepting one, and new stores. Errors carry `code: PLAN_LIMIT`; the app's toast adds "See plan". Organizations that existed before plans were moved to Growth
- [x] Usage shown in Settings → Plan (projects 1 of 1, members 4 of 5). Done: "Plan & Usage" tab, visible to every member; "Upgrade" opens an email to the sales address until payments exist
- [ ] Subscription payments through Razorpay (yearly, GST invoice, auto-renew, failed-payment grace period, downgrade rules: nothing deleted, creation blocked above the limit). Needs Razorpay keys; the downgrade rule (nothing deleted, creation blocked) is already how limits work
- [~] Platform console: change a tenant's plan, extend a trial, see MRR and renewals. Plan and trial done (Tenants tab, `PATCH /platform/tenants/:id/plan`, trial up to 90 days); MRR and renewals wait for payments
- [x] 14-day Growth trial on signup, then drop to Starter (`trialEndsAt` set at registration; Growth limits apply until it passes)

### T25. Production hardening  `[ ]`
- [x] CI workflow: typecheck, lint, build, unit tests, integration tests against a Postgres service (open item in T19). `.github/workflows/ci.yml` runs on pushes to `prod` and on pull requests; verified 2026-12-10 by running the same steps locally (130 unit, 70 integration tests pass)
- [ ] Error monitoring for API and web (Sentry or similar), with org and user id but no personal data
- [ ] Real email delivery (`RESEND_API_KEY`) verified end to end: invitations, resets, approvals, scheduled reports (open items in T15, T16)
- [ ] Object storage verified on R2 or S3: uploads, signed links, report files (open item in T1)
- [ ] Nightly database backups with a tested restore, and a written restore runbook in `docs/`
- [ ] Uptime check and a simple status page
- [ ] Move notification emails, AI insight refresh and imports onto the queue (open item in T14)
- [x] Build without network access to Google Fonts (ADR-057). Done 2026-12-10: a Dokploy build failed because `next/font/google` couldn't reach fonts.gstatic.com; Inter and IBM Plex now ship as woff2 files in `apps/frontend/public/fonts/` with the same latin / latin-ext split and size-matched fallbacks

---

## Phase 6 - Billing lead (P1)

Our selling point is "get your RA bill out in hours, not days". These tasks make that pitch stronger than any competitor's.

### T26. Variations and extra items  `[x]`
- Why: SiteBook manages claims and variations; Indian contracts constantly add extra and substituted items
- [x] Variation order on a contract: new item or quantity change, rate basis (DSR, market rate analysis, agreed), reason, attachments
  - Quantity changes are paid at the item's contract rate; excess at a new rate is raised as a new item. Attachments: photos, PDF, Excel, Word (20 MB, 10 per variation)
- [x] Workflow: raised → submitted to client → approved (with approved rate and quantity) or rejected; only approved variations can be billed
  - On a subcontract, whoever raised a variation can't approve it. A quantity can't be cut below what is already certified
- [x] Approved variations update the contract BOQ, marked as variations, with the original quantity kept
- [x] Contract page shows original value, approved variations and revised contract value

### T27. Price escalation  `[x]`
- Why: government contracts (CPWD clause 10CC and similar state clauses) pay escalation on cement, steel, labour and other materials. It is worked out by hand today, so automating it saves real time
- [x] Escalation rule per contract: components with percentage shares, base index month, index source (WPI / CPI / RBI series entered monthly)
- [x] Monthly index table per organization (entered or imported from Excel)
- [x] Escalation bill for a period from certified work done in that period, following the clause formula, with the working shown line by line
- [x] Print and Excel export in the same style as RA bills
- Note: escalation bills are not yet posted to receivables or finance (ADR-054). Clauses with a threshold or per-item escalation are not supported yet

### T28. Material reconciliation  `[x]`
- Why: clients and auditors ask for theoretical vs actual consumption of cement and steel; client-supplied (free issue) material has to be reconciled before the final bill
- [x] Consumption norms per BOQ item (e.g. cement bags per m³ for M25), from a starter library plus organization edits
- [x] Theoretical consumption from certified quantities vs actual issues from stores, with the allowed wastage and the difference by material
- [x] Client-supplied materials: received from client, issued, returned, balance; recovery at penal rate for excess wastage
- [x] Reconciliation statement export (PDF, Excel)
- Note: penal recovery is not posted to RA bills automatically (ADR-055). On a client contract, actual consumption counts every store issue to the project

### T29. Progress from BOQ  `[ ]`
- Why: `Project.progress` is a number someone types in; buyers expect progress to come from work done
- [ ] Physical progress per project = executed value of BOQ items ÷ contract value (from measurement book and certified quantities)
- [ ] Planned vs actual progress curve (S-curve) when planned monthly values exist (T33)
- [ ] Dashboard and project header use the computed value; manual override kept with a note and audited

### T30. Tally export  `[ ]`
- Why: Onsite lists a Tally integration; accounts teams in India won't leave Tally, so this removes the most common objection
- [ ] Ledger mapping in Settings → Integrations: vendors, clients, expense heads, GST and TDS ledgers
- [ ] Export vouchers as Tally XML for a date range: purchase (vendor bills), sales (certified client RA bills), payments and receipts
- [ ] Each record exported once (export batch id on the record), re-export on request
- [ ] Later: Zoho Books through its API

### T31. GST e-invoice and e-way bill details  `[ ]`
- [ ] Client tax invoice from a certified RA bill with all GST invoice fields (GSTIN, place of supply, HSN/SAC 9954, CGST/SGST or IGST split)
- [ ] Record the IRN and QR code from the e-invoice portal (manual entry first, then a GSP API later)
- [ ] E-way bill number on deliveries and stock transfers between sites

---

### T71. Spreadsheet editing for billing sheets  `[x]`
- Why: most contractors keep BOQs, measurement books and index tables in Excel today; typing them into forms row by row is the first thing they push back on
- [x] Shared `DataSheet` (ADR-056, react-datasheet-grid behind our own wrapper; ESLint stops features importing the library directly): paste blocks from Excel or Google Sheets, type to edit, fill down, right-click to insert, duplicate or delete rows, errors on the cell, theme and dark mode from our tokens. Wide screens only; phones keep the card or table views, and the sheet code is never downloaded there
- [x] RA bill measurement book: only the columns the item needs (L × B × H, or a bar schedule for steel), "1,250" and ₹ read as numbers, the measured total pinned on the right; Escape inside the sheet doesn't close the panel
- [x] Contract BOQ: Item no, Code, Description, Unit, Quantity, Rate, Extra in the usual Excel order, amount pinned; NS codes tick Extra; a line already on an RA bill can't be removed by any delete, and Duplicate row makes a new line
- [x] Price index table: months down the side, a column per series with its edit/delete menu, unsaved cells tinted until saved together, non-positive values flagged on the cell
- Note: verified 2026-12-10 in the browser (pastes, validation, locked lines, discard, phone fallback, dark mode) and with typecheck, lint and a clean build; no demo data was left changed

## Phase 7 - Site parity with Indian competitors (P2)

### T32. Labour wages and contractor labour  `[ ]`
- Why: Powerplay and Onsite both lead with labour payroll; site engineers pay labour weekly
- [ ] Wage rate per worker or trade (daily, hourly, overtime rate)
- [ ] Weekly or monthly wage sheet from attendance: days, overtime, advances, deductions, net payable; approval and paid status
- [ ] Labour advances and recovery
- [ ] Labour supplied by a labour contractor: headcount per day per contractor, bill to that contractor from attendance
- [ ] Wage register and attendance register in the formats inspectors ask for
- [ ] BOCW registration number and PF/ESI numbers per worker (stored, shown on registers; no statutory filing)

### T33. Tasks, schedule and milestones  `[ ]`
- Why: Powerplay has tasks and timelines, SiteBook has Gantt scheduling; we have none
- [ ] Activities per project with planned start and finish, dependencies, owner, optional link to BOQ items
- [ ] Gantt view with drag to reschedule, critical path highlighted; list view on phones
- [ ] Milestones (e.g. plinth complete, slab cast) linked to client payment stages
- [ ] Daily report "work done" can tick activities and record quantity done
- [ ] Import from Excel and from Microsoft Project XML
- [ ] Delayed activities flagged on the dashboard and in AI insights

### T34. Site expenses and petty cash  `[ ]`
- Why: Powerplay has petty cash with expense categories; every site runs on imprest cash
- [ ] Imprest account per site engineer: cash given, expenses with bill photo and category, balance
- [ ] Top-up request and approval; expenses post to the project budget
- [ ] Monthly petty cash statement per person

### T35. Attendance with location and photo  `[ ]`
- Why: Onsite advertises GPS attendance; owners want proof that marking happened on site
- [ ] Site boundary per project (pin and radius)
- [ ] Check-in from phone records location and an optional selfie; outside the boundary needs a reason and is flagged
- [ ] QR code per site for staff self check-in (SiteBook's model)
- [ ] Location never tracked outside check-in and check-out; say so in the UI and the privacy policy

### T36. Works on a phone without signal  `[ ]`
- Why: many sites have weak networks; "out of scope for MVP" in `docs/product.md`, but it will come up in every site demo
- [ ] Installable PWA (manifest, icons, service worker)
- [ ] Daily report, attendance and material request drafts saved on the device and sent when back online, with a clear "waiting to send" state
- [ ] Photos compressed on the device before upload
- [ ] Conflict rule: server copy wins for submitted records; the user is shown what was not applied

### T37. WhatsApp  `[ ]`
- Why: Onsite integrates WhatsApp; Indian site teams live in WhatsApp groups
- [ ] Share buttons: daily report summary, PO, RA bill PDF to WhatsApp (share links first, no API needed)
- [ ] WhatsApp Business API notifications for approvals waiting, with a link that opens the record (opt-in per member)
- [ ] Later: approve or send back from WhatsApp with a signed one-time link

### T38. Hindi interface  `[ ]`
- [ ] Translation setup for the web app (message files, locale per member)
- [ ] Hindi for site screens first: daily report, attendance, material request, issues
- [ ] AI summaries in the member's language
- [ ] Later: Marathi, Gujarati, Tamil, Telugu by demand

### T39. Issues and task follow-up  `[ ]`
- Why: Powerplay tracks issues with priority and reports; ours live only inside daily reports
- [ ] Issues as their own records: raised from a daily report or directly, priority, owner, due date, photo, status
- [ ] Reminders for overdue issues; issue list per project and across projects
- [ ] Hindrance register for delays caused by the client or others (date, reason, days affected), used later for extension-of-time claims

### T40. Onboarding help as a service  `[ ]`
- Why: Onsite offers migration from Excel and WhatsApp; Powerplay promises projects running within 7 days; SiteBook sells customisation
- [ ] "Set up my project" request from the getting-started checklist: upload BOQ, vendor list and stock sheet; platform admins see the request and import on the customer's behalf (audited as the platform)
- [ ] Onboarding status per tenant in `/platform`: first project, first daily report, first PO, first RA bill, members invited

---

## Phase 8 - Quality, safety and documents (P2)

### T41. Checklists and inspections  `[ ]`
- Why: SiteBook has checklists and pre-starts; QA/QC teams on larger projects need pour cards and inspection records
- [ ] Checklist templates per organization (yes / no / N/A, numbers, photos, signature), starter templates: pre-pour checklist, shuttering, reinforcement, brickwork, plaster
- [ ] Inspection from a template against a project, location and activity; fails create issues (T39)
- [ ] Request for inspection (RFI to the client's engineer) with approval recorded

### T42. Snag list  `[ ]`
- Why: SiteBook handles defect reports; handover and client walk-throughs need a snag list
- [ ] Snag with location (tower, floor, flat), photo, trade, responsible subcontractor, due date
- [ ] Subcontractor sees and closes their snags (T46); closure needs a photo; checker verifies
- [ ] Snag summary by location and by subcontractor for handover

### T43. Safety  `[ ]`
- Why: SiteBook's daily use comes from compulsory safety paperwork; large EPC clients require it in India too
- [ ] Site induction for new workers and subcontractor staff, recorded with date and topics; QR code for self-induction (SiteBook's model)
- [ ] Toolbox talks: topic, attendees from attendance, photo
- [ ] Permits to work (height, hot work, excavation, confined space): issue, approval, close
- [ ] Incident and near-miss reports with investigation and actions (extends the safety incidents in daily reports)
- [ ] Safety report includes inductions, toolbox talks, permits and incidents

### T44. Drawing register  `[ ]`
- Why: Procore's core; site teams in India build from WhatsApp photos of outdated drawings
- [ ] Drawings with number, discipline, revision, status (for approval, good for construction, superseded)
- [ ] Uploading a new revision supersedes the old one; site sees only the current revision by default
- [ ] Drawing transmittals to subcontractors with acknowledgement

### T45. Equipment and plant  `[ ]`
- Why: Onsite lists equipment management; daily reports already record equipment used
- [ ] Equipment register (owned and hired), hire rate per day or hour, vendor for hired equipment
- [ ] Daily log: hours or days worked, idle, breakdown, fuel issued (from stores)
- [ ] Hire bills from logs; cost posted to the project; fuel consumption per hour flagged when out of range

---

## Phase 9 - Portals that bring in more users (P2)

SiteBook's numbers show the model: a few hundred builders pay, and tens of thousands of contractors use it. Free logins for outside parties spread the product.

### T46. Subcontractor portal  `[ ]`
- [ ] Free login for a subcontractor's staff, limited to their own contracts on each organization that invites them
- [ ] See work orders, BOQ and certified quantities; submit measurements for the next RA bill; upload invoices
- [ ] See their bills' status, deductions, retention held and payments
- [ ] Close their snags (T42) and acknowledge drawings (T44)
- [ ] One person can work for several organizations from one login

### T47. Vendor portal  `[ ]`
- [ ] Vendors answer RFQs online (today recorded by the buyer), acknowledge POs, share dispatch details and upload invoices
- [ ] See payment status of their bills

### T48. Client portal  `[ ]`
- [ ] Read-only login for the client's engineer or owner: progress, photos, milestones, RA bills and their status
- [ ] Client certifies RA bills and approves variations (T26) online, with their own sign-off recorded
- [ ] Client sees only what the contractor shares, per project

---

## Phase 10 - Larger firms (P3)

### T49. Cost codes and project P&L  `[ ]`
- Why: Onsite advertises project P&L; finance heads want cost by work package
- [ ] Cost codes (WBS) per project, linked to BOQ items, budget lines and expenses
- [ ] Project P&L: certified revenue vs committed and actual cost by cost code, with forecast cost to complete

### T50. Approval rules  `[ ]`
- [ ] Approval chains set by amount and type (PO above ₹5 lakh needs the director), per organization; replaces fixed approval steps where they exist
- [ ] Delegation while someone is on leave

### T51. Custom roles  `[ ]`
- [ ] Create roles from the permission catalogue (today roles are fixed with per-org adjustments); audit changes

### T52. Mobile apps  `[ ]`
- [ ] Android first (most site staff), wrapping the PWA from T36 or a React Native app if offline needs grow; push through Firebase (open item in T15)

### T53. Pre-sales (tenders)  `[ ]`
- Why: Onsite covers pre-construction (CRM, budgeting)
- [ ] Tender register: client, due date, EMD, status (preparing, submitted, won, lost)
- [ ] Estimate from BOQ with rate analysis; a won tender becomes a project with its BOQ and contract

---

## Phase 11 - AI that competitors can't match (P1–P2)

### T54. AI on documents  `[ ]`
- [ ] Read a vendor invoice photo or PDF and prefill the vendor bill, matched to the PO and receipt
- [ ] Read a client's BOQ PDF into contract lines for review
- [ ] Read a handwritten measurement sheet photo into measurement rows for review

### T55. AI daily report from voice  `[ ]`
- [ ] Engineer records a voice note in Hindi or English; AI fills the daily report draft (labour, work done, material, issues) for review before submitting

### T56. AI checks before money moves  `[ ]`
- [ ] Flag a vendor bill whose rate or quantity differs from the PO or receipt
- [ ] Flag a measurement that exceeds BOQ, drawings or the previous bill by a set margin
- [ ] Flag material issues well above the consumption norm (T28)

### T57. AI help from the guides  `[ ]`
- [ ] "Ask SitePilot how to…" answering from the help center content (open item in T22)

### T58. Streaming and usage caps  `[ ]`
- [ ] Stream assistant answers; monthly caps for own-key usage per tenant (open items in T17)

---

## Phase 12 - Growth (P1, alongside Phases 5–6)

### T59. Free RA bill tools on the public site  `[ ]`
- Why: contractors search for RA bill and measurement book formats; a free tool brings them to the site
- [ ] Public RA bill abstract calculator: paste BOQ and quantities, get the abstract with GST, TDS, retention; download Excel
- [ ] Free measurement book template download
- [ ] Each tool ends with "Do this for every bill in SitePilot" and a signup link

### T60. Referral from subcontractors  `[ ]`
- [ ] When a subcontractor (T46) or vendor (T47) uses SitePilot through one customer, offer them a free Starter organization for their own sites
- [ ] Track which customer brought each new organization

---

## Phase 13 - Public site that a contractor understands in one visit (P0–P1)

Added 2026-12-10 from a review of the live site and of Powerplay, Onsite, RDash, Procore and Buildertrend's websites. The test for every task here: a mid-size contractor's owner or project manager, reading on a phone between site visits, can say in their own words what SitePilot does for them, and what it costs, within a minute. Marketing code lives in `apps/frontend/src/features/marketing` and `apps/frontend/src/app/{page,product,pricing,security,contact}`; keep the `.mk` tokens in `marketing.css` (the product's design system is untouched).

What competitors' sites do that ours does not:
- **Powerplay**: nav grouped by "Who we serve" (owner, PM, site engineer, contractor, subcontractor) and Resources (blog, case studies, templates, testimonials); free calculators (profit margin, ROI, labour cost); hero with "Request a demo" and app download; six module cards; customer logos, named testimonials and stats (app downloads, projects, hours saved, store rating); comparison pages against other tools; a dedicated account manager in the hero
- **Procore**: nav of Solutions, Who we serve, Why Procore, Resources, Pricing; "See it in action" next to the pricing button; role tabs that each show a screenshot, a stat and a link; ratings from review sites and app stores; security certificates; an FAQ on the home page
- **Buildertrend**: a self-serve guided product tour and a recorded video demo (both behind a short form), an ROI calculator in the menu, a "fit quiz" for visitors not ready to book a demo
- **RDash / Onsite**: lead with the stack they replace (WhatsApp for approvals, Excel for BOQs, Drive for drawings), deployment time in days, customer names, and integrations with Tally and WhatsApp; Onsite's app runs in eight languages including Hindi, Marathi, Tamil and Telugu

What ours has today: four nav links (Product, Pricing, Security, Contact), a 3D building animation as the hero, and no screenshot of the product anywhere on the site. The writing is good, but the visitor never sees the app.

### T61. Fix the header on scroll  `[x]`  P0
- Why: once the page scrolls, the header goes transparent. Over the dark procurement section the wordmark and the "Book a demo" button disappear (only the yellow slab of the logo is left). Cause: `bg-[var(--mk-paper)]/95` in `SiteHeader.tsx` is not generated by Tailwind 3.4 (an opacity modifier on a `var()` colour), so the scrolled state has no background at all; checked in `.next/static/css/app/layout.css`
- [x] Give the scrolled header a real background: an `--mk-paper-rgb` token used as `rgb(var(--mk-paper-rgb) / 0.95)`, or a `.mk-header-scrolled` class in `marketing.css` with `color-mix()`
- [x] Check every page while scrolling over `.mk-dark` sections and the CTA band, desktop and phone widths
- [x] Logo slab colour from `--mk-signal` instead of the hard-coded `#e2a31b` in `Logo.tsx`

### T62. Navigation a buyer can find their way through  `[~]`  P0
- Why: four links don't tell a contractor what the product covers or that it is meant for them. Powerplay and Procore both put "Who we serve" in the nav
- [x] **Product** dropdown (one column with a one-line description each; icons not added yet): Site and daily reports, Labour and attendance, Materials and stores, Purchase (indent to PO to GRN), RA billing and measurement book, Finance and budgets, AI assistant. Each links to `/product#…` now and its own page later (T66)
- [~] **Who it's for** dropdown: by role done, pointing into `/product` until T65; by business (Civil contractor, Builder and developer, EPC and infrastructure, Interior fit-out), linking to T65 pages
- [ ] **Pricing**, **Resources** (Guides, Templates and calculators from T59/T69, Security), **Contact**
- [x] Right side: "Sign in", "See the demo" (T64) as the secondary button, "Book a demo" as primary. Done 2026-12-10: "See the demo" (`DEMO_LINK` in `site.ts`) opens `/demo` until the T64 sandbox exists, shows only when `NEXT_PUBLIC_DEMO_PASSWORD` is set, and from 1280 px up in the header (narrower, the nav wraps); always in the phone menu
- [x] Menu items in `NAV_ITEMS` (`site.ts`) as groups, so header and footer read from one list
- [x] Keyboard and screen reader: dropdowns open on click and Enter, close on Escape and outside click, `aria-expanded`; mobile menu shows the groups as expandable sections
- [ ] Phone number and WhatsApp link in the mobile menu (T67)

### T63. Show the real product  `[~]`  P0
- Why: no competitor sells without showing screens; a contractor trusts what looks like their own work (a DPR, a stock register, an RA bill), not an illustration
- [~] (Using the existing seed from `docs/DEMO_MODE.md` for now. Done 2026-12-10: the seed creates its own demo owner and organization on an empty database, and RA bills are seeded (`prisma/seed-billing.ts`: 2 client contracts, 6 bills in draft, submitted and certified, with receipts), so the billing screen can be captured.) Seed a "Shree Ganesh Constructions" demo organization with two realistic projects (residential tower, road work), believable Indian vendors, materials, a month of daily reports, POs, GRNs and two RA bills. Reuse it for T64
- [x] `apps/frontend/scripts/capture-screens.mjs` (`pnpm --filter @sitepilot/frontend capture:screens`): logs into the demo org and saves desktop (1440) and phone (390) screenshots of: org dashboard, project overview, daily report on a phone, material request on a phone, PO with its GRNs, stock by warehouse, RA bill abstract, AI answer. Re-run before each release so screens never go stale. First full capture 2026-12-10 from the seeded demo org (all 11 screens, in `public/product/`); the RA bill lookup now calls `/ra-bills` without `limit` (the API rejects it) and picks a certified bill
- [x] `ProductShot` component: browser or phone frame, `next/image` (WebP, lazy, fixed aspect ratio so nothing jumps), phone frame when taller than wide (numbered callouts not done yet). 2026-12-11: screens are stored as WebP (a third of the PNG size) and sent as static files; resizing them on request took 6 to 9 s per image on the live server, and that cache emptied on every deploy. The capture script saves both WebP and PNG (the Open Graph image can't read WebP); `/product` files are cached for a day, `/fonts` for a year
- [x] Hero: put the dashboard screenshot (with a phone showing the daily report in front of it) as the main visual. Keep the 3D building only if it still earns its place as a smaller element; it costs load time and says nothing about the product. Decided 2026-12-10: the hero stays the animated 3D building (owner's call after seeing both); the screenshot hero (`HeroProduct`) was removed. Screens still appear in the procurement chain, the product page and the Open Graph image
- [x] Procurement chain section: each step shows the actual screen for that step beside the data rows
- [x] Product page: one screenshot per area
- [x] Open Graph image built from the dashboard shot (ties in with T23). Done 2026-12-10: `app/opengraph-image.tsx` (1200×630, wordmark, hero line and the captured dashboard; text only if no capture), prerendered at build time; `twitter:card` is `summary_large_image`; the middleware lets crawlers fetch it signed out

### T64. Try it without talking to sales  `[ ]`  P1
- Why: Buildertrend gives a self-serve guided tour and a video demo; our "Start free" asks for a signup before a visitor has seen anything. Mid-size owners often want to look first and call later
- Recommended order (cheapest first, each useful on its own):
- [ ] **90-second video** recorded on the demo org: material request on a phone, approval, PO, GRN, stock, RA bill. Hindi and English voice-over, burnt-in captions (most watch muted). Self-hosted MP4 with a poster frame; no autoplay with sound
- [ ] **Clickable tour** of 6–8 steps on the home page (screenshots from T63 with hotspots, built in-house; no third-party tour script). Steps follow one story: 40 t of TMT from site request to paid invoice, which is already the home page's story
- [ ] **Live sandbox** (a first step exists: `/demo` signs in to the shared seeded demo org by role when `NEXT_PUBLIC_DEMO_PASSWORD` is set; fine for local demos, not for public visitors, who would all share one org with full rights): "See the demo" signs the visitor into a copy of the demo org as a viewer-plus role (can create a daily report, a material request and a PO; cannot invite, export, or send email). One sandbox org per visitor session, deleted after 24 hours by a background job; AI calls capped per sandbox. A banner says "Demo company, changes are deleted tomorrow" with "Start with your own projects" and "Book a demo" buttons. See `docs/DEMO_MODE.md` (no front-end demo mode today, so this is a real tenant, not mock data)
- [ ] Ask for name and phone only after the tour or sandbox, not before (Buildertrend gates both behind a form; we use openness as the difference)
- [ ] Track tour completion and sandbox starts (T23 analytics)

### T65. "Who it's for" pages  `[ ]`  P1
- Why: Powerplay and Procore organise their sites by role; an owner and a site engineer want different answers
- [ ] One template, `/for/[slug]`, content in `site.ts` style data: the three questions that person asks every day, how SitePilot answers each (one screenshot each), what changes in their week, one CTA
- [ ] Roles: owner, project manager, site engineer, stores and purchase, accounts
- [ ] Businesses: civil contractor, builder and developer, EPC and infrastructure, interior fit-out (RDash and Onsite target fit-out firms)
- [ ] Use the words they use: DPR, hajri or attendance, indent, GRN, RA bill, MB, retention, TDS. Avoid "ERP", "record" and "desks" in headings; keep them in body text if needed

### T66. Clearer home page and product pages  `[ ]`  P1
- Why: the hero line "Run every site from one record" is elegant but abstract; a contractor scanning the page needs the module list and the outcome in the first screen
- [ ] Hero headline that names the job, for example "Site reports, material, labour and RA bills for every project, in one app", with the current line kept as the subhead or dropped
- [ ] Under the hero, a strip of the stack we replace (WhatsApp groups, Excel BOQ, store register, Tally entries) pointing into SitePilot (RDash leads with this; buyers recognise it instantly)
- [ ] Module grid of seven cards right after: icon, name, one line, "See how", each linking to its product section
- [ ] Before/after table: keep it, but stack it as cards below 768 px instead of scrolling sideways (CLAUDE.md: avoid horizontal scrolling)
- [ ] "Live in a week" section linked to T40: send us your BOQ, vendor list and stock sheet; we set up the first project. Only once T40 exists
- [ ] Home page FAQ (6–8): price, works on phone, works without signal (T36), Tally (T30), data migration, Hindi (T38), where the data is stored, cancelling
- [ ] Per-module pages (`/product/[module]`) once the product page outgrows one scroll: problem, screens, steps, FAQ, CTA. Also good for search ("RA bill software", "construction material management app")

### T67. Make it easy to get in touch  `[ ]`  P1
- Why: Indian contractors call or WhatsApp; a form alone loses them. Powerplay puts a dedicated account manager in the hero
- [ ] WhatsApp click-to-chat (prefilled "I'd like a demo of SitePilot") as a small button on public pages, and in the header on phones
- [ ] Sales phone number in the header (desktop) and on the contact page, with hours
- [ ] Demo form down to: name, phone, company, number of live sites, city. Email optional. Show "We'll call within one working day"
- [ ] Hindi version of the home page and contact page once T38 starts (`/hi`), with a language switch in the footer

### T68. Proof  `[ ]`  P1 (fill in as it becomes true; never invent)
- [ ] Customer logos and two or three named quotes with role and company, after pilot customers agree
- [ ] One measured number per case study (T23), e.g. hours to prepare an RA bill, days to close a GRN mismatch
- [ ] Security strip on the home page linking to `/security`: tenant isolation, audit log, backups, where data is hosted
- [ ] App store badges once T52 ships; until then "Works on any phone browser, install it from Chrome" (T36 PWA)
- [ ] Founder or team section on a short About page: who is building this and why; mid-size buyers want to know who they will call

### T69. Free tools that bring contractors to the site  `[ ]`  P2
- Why: Powerplay's menu has profit margin, ROI, labour burden and labour cost calculators; contractors search for these daily. Extends T59
- [ ] Steel weight (bar diameter × length), concrete quantity and cement bags, brickwork, labour cost per day from wages and attendance
- [ ] "What delay is costing you" calculator: labour on site, idle days, overheads
- [ ] Downloadable templates: DPR, material indent, GRN, labour attendance register, measurement book (each ends with the SitePilot version)
- [ ] Each tool is a `/tools/[slug]` page with its own title and description for search

### T70. Comparison pages  `[ ]`  P2
- Why: Powerplay and Buildertrend both publish "us vs them" pages; buyers search for them
- [ ] "SitePilot vs Excel and WhatsApp" first (the real competitor for most mid-size firms)
- [ ] Then vs Powerplay, vs Onsite, vs Procore: a fair table of what each does, where we are stronger (RA bills with MB, retention and recoveries, BOQ import, grounded AI), and where they are (be honest: mobile apps, languages, years in market). Re-check facts every quarter with the competitor notes
