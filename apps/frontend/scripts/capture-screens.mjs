#!/usr/bin/env node
/**
 * Captures the app screens shown on the public site (T63). Signs into a demo organization, opens each
 * screen at desktop or phone size, saves it to `public/product/<name>.webp` (shown on the site) and
 * `<name>.png` (read by the Open Graph image, which can't use WebP), and rewrites
 * `src/features/marketing/product-shots.json`. Screens whose record doesn't exist yet (no RA bill, no
 * daily report) are skipped and simply not shown on the site.
 *
 *   CAPTURE_EMAIL=… CAPTURE_PASSWORD=… pnpm --filter @sitepilot/frontend capture:screens
 *
 * Use the seeded demo organization (docs/DEMO_MODE.md), never a customer's. Re-run before each release so
 * the site matches the product. Optional: BASE_URL (default http://localhost:5173), API_URL (default
 * http://localhost:5174/api), CHROME_PATH, ONLY (comma-separated screen names).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const BASE_URL = (process.env.BASE_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const API_URL = (process.env.API_URL ?? 'http://localhost:5174/api').replace(/\/$/, '');
const EMAIL = process.env.CAPTURE_EMAIL;
const PASSWORD = process.env.CAPTURE_PASSWORD;
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((name) => name.trim())) : null;

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = join(APP_ROOT, 'public', 'product');
const MANIFEST_PATH = join(APP_ROOT, 'src', 'features', 'marketing', 'product-shots.json');

const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 2, isMobile: false };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true };
const TOURS = ['welcome', 'projects', 'daily-reports', 'procurement', 'materials', 'inventory', 'workforce', 'finance', 'billing', 'reports'];

/** Each screen: where it lives, at which size, and an optional step before the picture (a tab to open). */
const SCREENS = [
  { name: 'dashboard', device: DESKTOP, path: () => '/dashboard' },
  { name: 'project', device: DESKTOP, path: ({ projectId }) => projectId && `/dashboard/projects/${projectId}` },
  {
    name: 'daily-report-phone',
    device: PHONE,
    path: ({ projectId, reportId }) => projectId && reportId && `/dashboard/projects/${projectId}/daily-reports/${reportId}`,
  },
  { name: 'materials-phone', device: PHONE, path: () => '/dashboard/materials' },
  { name: 'purchase-orders', device: DESKTOP, path: () => '/dashboard/procurement' },
  { name: 'deliveries', device: DESKTOP, path: () => '/dashboard/procurement', tab: 'Deliveries' },
  { name: 'inventory', device: DESKTOP, path: () => '/dashboard/inventory' },
  { name: 'workforce', device: DESKTOP, path: () => '/dashboard/workforce' },
  { name: 'finance', device: DESKTOP, path: () => '/dashboard/finance' },
  { name: 'ra-bill', device: DESKTOP, path: ({ raBillId }) => raBillId && `/dashboard/billing/ra-bills/${raBillId}` },
  { name: 'reports', device: DESKTOP, path: () => '/dashboard/reports' },
];

/** Hides development-only overlays and blinking carets so pictures are clean and repeatable. */
const CLEAN_PAGE_CSS = `
  nextjs-portal, [data-nextjs-toast], [data-nextjs-dev-tools-button] { display: none !important; }
  *, *::before, *::after { caret-color: transparent !important; animation: none !important; transition: none !important; }
`;

if (!EMAIL || !PASSWORD) {
  console.error('Set CAPTURE_EMAIL and CAPTURE_PASSWORD to a member of the demo organization.');
  process.exit(2);
}

function firstItem(body) {
  const data = body?.data;
  const items = Array.isArray(data) ? data : (data?.items ?? []);
  return items[0];
}

async function findRecordIds(request) {
  const getFirst = async (path) => {
    const response = await request.get(`${API_URL}${path}`);
    return response.ok() ? firstItem(await response.json()) : undefined;
  };
  const project = await getFirst('/projects?limit=1');
  const report = project ? await getFirst(`/projects/${project.id}/daily-reports?limit=1`) : undefined;
  // The list takes no limit; a certified bill shows the abstract with certified quantities filled in.
  const billsResponse = await request.get(`${API_URL}/ra-bills`);
  const bills = billsResponse.ok() ? ((await billsResponse.json())?.data ?? []) : [];
  const raBill = bills.find((bill) => bill.status === 'CERTIFIED') ?? bills[0];
  return { projectId: project?.id, reportId: report?.id, raBillId: raBill?.id };
}

async function signIn(browser) {
  const context = await browser.newContext({ viewport: { width: DESKTOP.width, height: DESKTOP.height } });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/login`);
  await page.fill('#email', EMAIL);
  await page.fill('#password', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
  await Promise.all(TOURS.map((key) => context.request.put(`${API_URL}/help/tours/${key}`, { data: { status: 'SKIPPED' } })));
  const ids = await findRecordIds(context.request);
  const storageState = await context.storageState();
  await context.close();
  return { storageState, ids };
}

async function captureScreen(browser, storageState, screen, path) {
  const { width, height, deviceScaleFactor, isMobile } = screen.device;
  const context = await browser.newContext({ storageState, viewport: { width, height }, deviceScaleFactor, isMobile, hasTouch: isMobile });
  try {
    const page = await context.newPage();
    await page.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: CLEAN_PAGE_CSS });
    if (screen.tab) {
      await page.getByRole('tab', { name: screen.tab }).click();
      await page.waitForLoadState('networkidle');
    }
    // Skeletons give way to data; wait until none are left, then a moment for charts to draw.
    await page.waitForFunction(() => !document.querySelector('[class*="animate-pulse"]'), null, { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(OUTPUT_DIR, `${screen.name}.png`) });
    // Chrome encodes WebP itself, so the site gets a file a third of the PNG's size with no extra tool.
    const cdp = await context.newCDPSession(page);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 82 });
    await writeFile(join(OUTPUT_DIR, `${screen.name}.webp`), Buffer.from(data, 'base64'));
    return { src: `/product/${screen.name}.webp`, png: `/product/${screen.name}.png`, width, height };
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const manifest = {};
try {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const { storageState, ids } = await signIn(browser);
  for (const screen of SCREENS) {
    if (ONLY && !ONLY.has(screen.name)) continue;
    const path = screen.path(ids);
    if (!path) {
      console.log(`skip ${screen.name}: no record to show yet`);
      continue;
    }
    manifest[screen.name] = await captureScreen(browser, storageState, screen, path);
    console.log(`ok   ${screen.name}  ${path}`);
  }
} finally {
  await browser.close();
}

if (ONLY) {
  const { default: previous } = await import(MANIFEST_PATH, { with: { type: 'json' } });
  Object.assign(previous, manifest);
  await writeFile(MANIFEST_PATH, `${JSON.stringify(previous, null, 2)}\n`);
} else {
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
}
console.log(`\nSaved ${Object.keys(manifest).length} screen(s) to public/product and updated product-shots.json.`);
