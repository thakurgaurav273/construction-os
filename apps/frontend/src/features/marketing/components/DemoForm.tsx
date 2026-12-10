'use client';

import { forwardRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getApiErrorMessage } from '@/lib/api/errors';
import { SITE } from '../site';
import { useCreateDemoRequest } from '../hooks/use-create-demo-request';
import { PROJECT_COUNT_OPTIONS, demoRequestSchema, type DemoRequestValues } from '../validation/demo-request.schema';

const DEFAULT_VALUES: DemoRequestValues = {
  name: '', company: '', email: '', phone: '', role: '', projectCount: PROJECT_COUNT_OPTIONS[1], message: '', website: '',
};

/** Sends the demo request to the API, which saves it and emails the sales inbox. Email stays as a fallback. */
export function DemoForm() {
  const createDemoRequest = useCreateDemoRequest();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DemoRequestValues>({ resolver: zodResolver(demoRequestSchema), defaultValues: DEFAULT_VALUES });

  if (createDemoRequest.isSuccess) {
    return (
      <div role="status" className="space-y-3">
        <h2 className="text-xl font-medium">Thanks, we have your request.</h2>
        <p className="text-[0.9375rem] text-[var(--mk-ink-soft)]">
          We reply within one working day to fix a time. If it is urgent, write to{' '}
          <a className="mk-link" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
        </p>
      </div>
    );
  }

  const submitError = createDemoRequest.isError
    ? getApiErrorMessage(createDemoRequest.error, 'Your request could not be sent.')
    : null;

  return (
    <form onSubmit={handleSubmit((values) => createDemoRequest.mutate(values))} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="Your name" autoComplete="name" error={errors.name?.message} {...register('name')} />
      <Field label="Company" autoComplete="organization" error={errors.company?.message} {...register('company')} />
      <Field label="Work email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...register('email')} />
      <Field label="Phone" type="tel" autoComplete="tel" hint="Optional" error={errors.phone?.message} {...register('phone')} />
      <Field label="Your role" autoComplete="organization-title" hint="Optional" error={errors.role?.message} {...register('role')} />
      <div>
        <label htmlFor="projectCount" className="block text-[0.9375rem] font-medium">
          Projects running now
        </label>
        <select id="projectCount" className="mk-field mt-2" {...register('projectCount')}>
          {PROJECT_COUNT_OPTIONS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="message" className="block text-[0.9375rem] font-medium">
          What would you like to see?
        </label>
        <textarea
          id="message"
          rows={4}
          className="mk-field mt-2"
          placeholder="For example: RA billing for a road project, or tracking steel across three sites"
          {...register('message')}
        />
      </div>

      {/* Honeypot: off-screen and skipped by keyboard and screen readers, so only bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
      </div>

      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
        <button type="submit" className="mk-btn mk-btn-primary" disabled={createDemoRequest.isPending}>
          {createDemoRequest.isPending ? 'Sending…' : 'Request a demo'}
        </button>
        <p className="mk-small" role={submitError ? 'alert' : 'status'}>
          {submitError ? (
            <>
              {submitError} Please try again, or write to{' '}
              <a className="mk-link" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
            </>
          ) : (
            'We reply within one working day.'
          )}
        </p>
      </div>
    </form>
  );
}

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  hint?: string;
  error?: string;
}

const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, name, hint, error, type = 'text', ...inputProps }, ref) {
  const errorId = `${name}-error`;
  return (
    <div>
      <label htmlFor={name} className="flex justify-between text-[0.9375rem] font-medium">
        {label}
        {hint && <span className="font-normal text-[var(--mk-muted)]">{hint}</span>}
      </label>
      <input
        ref={ref}
        id={name}
        name={name}
        type={type}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="mk-field mt-2"
        {...inputProps}
      />
      {error && <p id={errorId} className="mk-small mt-1.5 text-red-700">{error}</p>}
    </div>
  );
});
