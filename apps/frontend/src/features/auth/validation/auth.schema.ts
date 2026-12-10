import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from './password.schema';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export type LoginValues = z.infer<typeof loginSchema>;

export interface PasswordRule {
  label: string;
  test: (password: string) => boolean;
}

/** Shown as a live checklist under the password field, and enforced by the schema below. */
export const NEW_PASSWORD_RULES: PasswordRule[] = [
  { label: `At least ${MIN_PASSWORD_LENGTH} characters`, test: (password) => password.length >= MIN_PASSWORD_LENGTH },
  { label: 'One capital letter', test: (password) => /[A-Z]/.test(password) },
  { label: 'One number', test: (password) => /[0-9]/.test(password) },
];

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(100),
  organizationName: z.string().trim().min(2, 'Enter your company name').max(150),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .max(128)
    .refine((password) => NEW_PASSWORD_RULES.every((rule) => rule.test(password)), 'Choose a password that meets every rule below'),
});

export type RegisterValues = z.infer<typeof registerSchema>;
