'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { PlayCircle } from 'lucide-react';

import { Button, Input } from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useAuthStore } from '@/store/auth.store';
import { getApiErrorMessage } from '@/lib/api/errors';
import { authApi } from '../api/auth.api';
import { loginSchema, type LoginValues } from '../validation/auth.schema';
import { PasswordInput } from './PasswordInput';
import { isDemoLoginEnabled } from '../demo-accounts';

/** Only same-site paths, so a crafted login link can't send people to another site after signing in. */
function safeRedirect(target: string | null): string {
  return target && target.startsWith('/') && !target.startsWith('//') ? target : '/dashboard';
}

export function LoginForm(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((state) => state.setAuth);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginValues): Promise<void> {
    try {
      const data = await authApi.login(values);
      setAuth(data.user, data.organization);
      router.push(safeRedirect(searchParams.get('redirect')));
      router.refresh();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't sign in. Try again."));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <FormField label="Work email" htmlFor="email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="name@company.com"
          autoFocus
          className="h-11"
          aria-invalid={!!errors.email}
          {...register('email')}
        />
      </FormField>

      <div className="space-y-1.5">
        <FormField label="Password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            className="h-11"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </FormField>
        <div className="text-right">
          <Link href="/forgot-password" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Forgot password?
          </Link>
        </div>
      </div>

      <Button type="submit" className="h-11 w-full text-[0.9375rem]" loading={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>

      {isDemoLoginEnabled() && (
        <Button asChild variant="outline" className="h-11 w-full text-[0.9375rem]">
          <Link href="/demo">
            <PlayCircle aria-hidden="true" />
            Explore the demo workspace
          </Link>
        </Button>
      )}

      <p className="pt-2 text-center text-sm text-muted-foreground">
        New to SitePilot?{' '}
        <Link href="/register" className="font-medium text-foreground underline underline-offset-4">
          Create a free account
        </Link>
      </p>
    </form>
  );
}
