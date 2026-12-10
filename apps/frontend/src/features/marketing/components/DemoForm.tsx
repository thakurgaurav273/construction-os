'use client';

import { useState } from 'react';
import { SITE } from '../site';

const SIZES = ['1 project', '2 to 5 projects', '6 to 20 projects', 'More than 20 projects'];

/**
 * Collects the demo request and hands it to the visitor's email app, addressed to the sales inbox.
 * No backend is involved, so nothing is stored until the visitor sends the email.
 */
export function DemoForm() {
  const [sent, setSent] = useState(false);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const get = (k: string) => String(data.get(k) ?? '').trim();

    const body = [
      `Name: ${get('name')}`,
      `Company: ${get('company')}`,
      `Role: ${get('role')}`,
      `Phone: ${get('phone')}`,
      `Email: ${get('email')}`,
      `Projects running: ${get('size')}`,
      '',
      get('message'),
    ].join('\n');

    const subject = `Demo request: ${get('company') || get('name')}`;
    window.location.href = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form onSubmit={onSubmit} noValidate={false} className="grid gap-5 sm:grid-cols-2">
      <Field label="Your name" name="name" autoComplete="name" required />
      <Field label="Company" name="company" autoComplete="organization" required />
      <Field label="Work email" name="email" type="email" autoComplete="email" required />
      <Field label="Phone" name="phone" type="tel" autoComplete="tel" hint="Optional" />
      <Field label="Your role" name="role" autoComplete="organization-title" hint="Optional" />
      <div>
        <label htmlFor="size" className="block text-[0.9375rem] font-medium">
          Projects running now
        </label>
        <select id="size" name="size" className="mk-field mt-2" defaultValue={SIZES[1]}>
          {SIZES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="message" className="block text-[0.9375rem] font-medium">
          What would you like to see?
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          className="mk-field mt-2"
          placeholder="For example: RA billing for a road project, or tracking steel across three sites"
        />
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
        <button type="submit" className="mk-btn mk-btn-primary">
          Request a demo
        </button>
        <p className="mk-small" role="status">
          {sent
            ? `Your email app should now be open with the request filled in. If it did not open, write to ${SITE.contactEmail}.`
            : 'This opens your email app with your details filled in.'}
        </p>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type = 'text',
  required,
  autoComplete,
  hint,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="flex justify-between text-[0.9375rem] font-medium">
        {label}
        {hint && <span className="font-normal text-[var(--mk-muted)]">{hint}</span>}
      </label>
      <input id={name} name={name} type={type} required={required} autoComplete={autoComplete} className="mk-field mt-2" />
    </div>
  );
}
