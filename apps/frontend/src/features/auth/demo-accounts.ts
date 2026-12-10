import { Calculator, Crown, HardHat, KanbanSquare, ShoppingCart, type LucideIcon } from 'lucide-react';

/**
 * The demo workspace's accounts, created by the backend seed (apps/backend/prisma/seed*.ts). They share one
 * password, read from NEXT_PUBLIC_DEMO_PASSWORD; leaving it unset turns the demo sign-in off.
 */
export const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? '';

export const isDemoLoginEnabled = (): boolean => DEMO_PASSWORD.length > 0;

export interface DemoAccount {
  email: string;
  name: string;
  role: string;
  icon: LucideIcon;
  /** What this role can see and do, so people pick the view they want to explore. */
  summary: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: 'demo@shreeganesh.example', name: 'Arjun Rao', role: 'Owner', icon: Crown, summary: 'Every module and setting: projects, workforce, procurement, inventory, finance, billing, reports and AI.' },
  { email: 'ananya.k@shreeganesh.example', name: 'Ananya Krishnan', role: 'Project Manager', icon: KanbanSquare, summary: 'Runs projects: reviews daily reports, tracks progress, raises indents and approves site work.' },
  { email: 'rajan.m@shreeganesh.example', name: 'Rajan Mehta', role: 'Site Engineer', icon: HardHat, summary: 'On site: files daily reports, marks attendance and requests materials.' },
  { email: 'divya.n@shreeganesh.example', name: 'Divya Nair', role: 'Procurement', icon: ShoppingCart, summary: 'Vendors, RFQs, purchase orders and goods receipts.' },
  { email: 'suresh.b@shreeganesh.example', name: 'Suresh Babu', role: 'Finance', icon: Calculator, summary: 'Invoices, payments, budgets, cash flow and RA bill receivables.' },
];
