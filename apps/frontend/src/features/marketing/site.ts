/**
 * Everything on the public site that a launch might change in one place: company details,
 * contact address, navigation and plan prices. Pages read from here instead of hard-coding.
 */
export const SITE = {
  name: 'SitePilot',
  company: 'Robin Labs',
  url: 'https://sitepilot.rentrik.in',
  contactEmail: 'hr.rentrik@gmail.com',
  city: 'Mumbai, India',
  description:
    'Construction ERP for contractors, EPC firms and developers. Projects, daily reports, procurement, stores, labour and RA bills in one record, with AI that answers from your own numbers.',
} as const;

export interface NavLink {
  href: string;
  label: string;
  /** One short line shown under the label in a dropdown. */
  description?: string;
}

export interface NavGroup {
  label: string;
  links: NavLink[];
}

export type NavItem = NavLink | NavGroup;

export function isNavGroup(item: NavItem): item is NavGroup {
  return 'links' in item;
}

/** The modules, in the order a material moves through a company. Header and footer both read this list. */
export const PRODUCT_LINKS: NavLink[] = [
  { href: '/product#projects', label: 'Projects', description: 'Budget, team, documents and progress per site' },
  { href: '/product#site', label: 'Daily reports and site', description: 'DPR, labour, photos and material requests from a phone' },
  { href: '/product#procurement', label: 'Purchase and stores', description: 'Indent, PO, GRN and stock in every store' },
  { href: '/product#billing', label: 'RA bills and finance', description: 'Measurement, retention, recoveries and budgets' },
  { href: '/product#people', label: 'Labour and staff', description: 'Attendance and who works on which site' },
  { href: '/product#ai', label: 'AI assistant', description: 'Answers about a project, with the figures in it' },
  { href: '/product#reports', label: 'Reports and audit', description: 'Scheduled PDF and Excel, and every change logged' },
];

/**
 * Where each role's daily work is described. Points into the product page until the
 * "Who it's for" pages (T65) exist; then only the hrefs change.
 */
export const ROLE_LINKS: NavLink[] = [
  { href: '/product#reports', label: 'Owners and directors', description: 'Every project’s position without a meeting' },
  { href: '/product#projects', label: 'Project managers', description: 'Progress, approvals and cost on one screen' },
  { href: '/product#site', label: 'Site engineers', description: 'Report the day and ask for material in minutes' },
  { href: '/product#procurement', label: 'Stores and purchase', description: 'From indent to goods receipt without phone calls' },
  { href: '/product#billing', label: 'Accounts', description: 'Bill the client and pay vendors from the same numbers' },
];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Product', links: PRODUCT_LINKS },
  { label: 'Who it’s for', links: ROLE_LINKS },
  { href: '/pricing', label: 'Pricing' },
  { href: '/security', label: 'Security' },
  { href: '/contact', label: 'Contact' },
];

/**
 * The header's secondary action. Signs in to the seeded demo workspace for now; the live sandbox (T64)
 * replaces the href. Shown only where the demo sign-in is switched on.
 */
export const DEMO_LINK: NavLink = { href: '/demo', label: 'See the demo' };

export interface Plan {
  name: string;
  price: string;
  cadence: string;
  summary: string;
  limits: string[];
  includes: string[];
  cta: { label: string; href: string };
  recommended?: boolean;
}

export const PLANS: Plan[] = [
  {
    name: 'Starter',
    price: 'Free',
    cadence: 'for one live project',
    summary: 'For a small contractor running a single site who wants to stop tracking it on spreadsheets.',
    limits: ['1 active project', 'Up to 5 team members', '1 warehouse'],
    includes: [
      'Projects, daily reports and photos',
      'Materials, stock and material requests',
      'Vendors and purchase orders',
      'Workforce and attendance',
      'Import from Excel',
    ],
    cta: { label: 'Start free', href: '/register' },
  },
  {
    name: 'Growth',
    price: '₹4,999',
    cadence: 'per month, billed yearly',
    summary: 'For firms running several sites at once, with stores, accounts and approvals in the loop.',
    limits: ['Up to 10 active projects', 'Up to 50 team members', 'Unlimited warehouses'],
    includes: [
      'Everything in Starter',
      'Contracts, RA bills, retention and recoveries',
      'Budgets, expenses and receivables',
      'Roles and permissions for every team',
      'AI assistant and AI insights',
      'Scheduled reports, PDF and Excel export',
    ],
    cta: { label: 'Book a demo', href: '/contact' },
    recommended: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    cadence: 'annual agreement',
    summary: 'For EPC and infrastructure companies with many projects, regions and approval levels.',
    limits: ['Unlimited projects and members', 'Your logo and colours throughout', 'Dedicated onboarding'],
    includes: [
      'Everything in Growth',
      'Data migration from your current system',
      'Choice of AI provider and your own API keys',
      'Priority support with a named contact',
      'Help setting up roles and permissions across sites',
    ],
    cta: { label: 'Talk to us', href: '/contact' },
  },
];
