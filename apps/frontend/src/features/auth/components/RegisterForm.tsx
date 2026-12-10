'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Check } from 'lucide-react';

import { Button, Input, cn } from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useAuthStore } from '@/store/auth.store';
import { getApiErrorMessage } from '@/lib/api/errors';
import { authApi } from '../api/auth.api';
import { NEW_PASSWORD_RULES, registerSchema, type RegisterValues } from '../validation/auth.schema';
import { PasswordInput } from './PasswordInput';

function PasswordChecklist({ password }: { password: string }): React.ReactElement {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Password rules">
      {NEW_PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.label} className={cn('flex items-center gap-1.5', met ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')}>
            <Check className={cn('h-3.5 w-3.5', !met && 'opacity-30')} aria-hidden="true" />
            {rule.label}
            <span className="sr-only">{met ? ', done' : ', not yet'}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function RegisterForm(): React.ReactElement {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', organizationName: '', email: '', password: '' },
  });

  async function onSubmit(values: RegisterValues): Promise<void> {
    try {
      const data = await authApi.register(values);
      setAuth(data.user, data.organization);
      toast.success('Account created. Let’s set up your first project.');
      router.push('/onboarding');
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't create your account. Try again."));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Your name" htmlFor="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" placeholder="Rajan Mehta" autoFocus className="h-11" aria-invalid={!!errors.name} {...register('name')} />
        </FormField>
        <FormField label="Company" htmlFor="organizationName" error={errors.organizationName?.message}>
          <Input
            id="organizationName"
            autoComplete="organization"
            placeholder="Mehta Constructions"
            className="h-11"
            aria-invalid={!!errors.organizationName}
            {...register('organizationName')}
          />
        </FormField>
      </div>

      <FormField label="Work email" htmlFor="email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="name@company.com"
          className="h-11"
          aria-invalid={!!errors.email}
          {...register('email')}
        />
      </FormField>

      <div>
        <FormField label="Password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="new-password" className="h-11" aria-invalid={!!errors.password} {...register('password')} />
        </FormField>
        <PasswordChecklist password={watch('password')} />
      </div>

      <Button type="submit" className="h-11 w-full text-[0.9375rem]" loading={isSubmitting}>
        {isSubmitting ? 'Creating your account…' : 'Create account'}
      </Button>

      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        By creating an account you agree to the{' '}
        <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">terms</Link> and{' '}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">privacy policy</Link>.
      </p>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </form>
  );
}
