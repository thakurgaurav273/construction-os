import type { Metadata } from 'next';
import { LegalPage } from '@/features/marketing/components/LegalPage';
import { SITE } from '@/features/marketing/site';

export const metadata: Metadata = {
  title: 'Privacy policy',
  alternates: { canonical: '/privacy' },
};

// Review with a lawyer before launch, in particular against the Digital Personal Data Protection Act, 2023.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="10 December 2026">
      <p>
        This policy explains what personal data {SITE.company} collects when you use SitePilot and this website, why,
        and what you can ask us to do with it.
      </p>

      <h2>Who we are</h2>
      <p>
        SitePilot is operated by {SITE.company}, {SITE.city}. For any question about your data, write to{' '}
        <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Account details: name, work email, phone number, role and the organisation you belong to.</li>
        <li>
          Records your organisation enters: projects, workforce, vendors, materials, purchase orders, bills, reports,
          documents and photos.
        </li>
        <li>Usage data: sign-ins, the pages you open and the actions you take, kept in logs and the audit trail.</li>
        <li>Demo requests: the details you choose to send us by email from the contact page.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To provide the service, sign you in and keep your organisation’s data separate from others.</li>
        <li>To send emails you need, such as invitations, password resets, approvals and scheduled reports.</li>
        <li>To support you, fix problems and keep the service secure.</li>
        <li>To bill your organisation if it is on a paid plan.</li>
      </ul>
      <p>We do not sell personal data and we do not use your organisation’s records to advertise to you.</p>

      <h2>AI features</h2>
      <p>
        When someone in your organisation uses an AI feature, the data of the project in question is sent to the AI
        provider your organisation uses to produce the answer. We use providers that do not train their models on
        this data.
      </p>

      <h2>Who else processes it</h2>
      <p>
        We use hosting, file storage, email delivery and AI providers to run SitePilot. They process data only on our
        instructions and for the purposes above.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your organisation’s data while its account is active. After an account is closed we keep it for 30
        days so it can be exported, then delete it, except where the law requires us to keep records for longer.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask to see, correct or delete your personal data, or withdraw consent, by writing to{' '}
        <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>. Some records belong to your organisation, so
        we may need its administrator to approve a change.
      </p>

      <h2>Cookies</h2>
      <p>
        We use cookies only to keep you signed in and to remember settings on your device. We do not use advertising
        cookies.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy in a way that matters, we will tell organisation owners by email before it applies.</p>
    </LegalPage>
  );
}
