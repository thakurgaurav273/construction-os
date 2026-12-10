import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/features/marketing/components/LegalPage';
import { SITE } from '@/features/marketing/site';

export const metadata: Metadata = {
  title: 'Terms of service',
  alternates: { canonical: '/terms' },
};

// Review with a lawyer before launch.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="10 December 2026">
      <p>
        These terms apply when your organisation uses SitePilot, a service provided by {SITE.company}. By creating an
        account you agree to them on behalf of your organisation.
      </p>

      <h2>Your account</h2>
      <p>
        The person who creates the organisation is its owner and decides who is invited and what roles they have.
        Keep sign-in details private. You are responsible for what happens under your organisation’s accounts.
      </p>

      <h2>Your data</h2>
      <p>
        Everything your organisation enters stays yours. You give us permission to store and process it only to run
        the service for you. You can export your reports and records at any time. How we handle personal data is
        covered in the <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>Do not try to access another organisation’s data or get around permissions.</li>
        <li>Do not upload unlawful content or material you have no right to share.</li>
        <li>Do not overload, probe or reverse engineer the service.</li>
      </ul>

      <h2>Plans and payment</h2>
      <p>
        Paid plans are billed in advance in Indian rupees, with GST added. If a payment fails we will tell you and give
        you time to fix it before limiting the account. Prices for the current term do not change during that term.
      </p>

      <h2>AI features</h2>
      <p>
        AI answers and summaries are produced from your data but can still be wrong. Check them before using them for
        payments, contractual or safety decisions.
      </p>

      <h2>Availability</h2>
      <p>
        We work to keep SitePilot available and to protect your data, and we tell you in advance about planned
        maintenance. The service is provided as is, without guarantees beyond those in a signed agreement.
      </p>

      <h2>Liability</h2>
      <p>
        To the extent the law allows, our total liability for any claim is limited to the fees your organisation paid
        us in the 12 months before the claim.
      </p>

      <h2>Ending the service</h2>
      <p>
        You can close your organisation’s account at any time. We may suspend an account that breaks these terms,
        after notice where possible. After closure you have 30 days to export your data before it is deleted.
      </p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India. Courts in Mumbai have jurisdiction.</p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
      </p>
    </LegalPage>
  );
}
