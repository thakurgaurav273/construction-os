import { z } from 'zod';

export const PROJECT_COUNT_OPTIONS = ['1 project', '2 to 5 projects', '6 to 20 projects', 'More than 20 projects'] as const;

/** Mirrors CreateDemoRequestDto on the API. `website` is the hidden honeypot field. */
export const demoRequestSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  company: z.string().trim().min(1, 'Enter your company').max(150),
  email: z.string().trim().email('Enter a valid email address').max(254),
  phone: z.string().trim().max(30),
  role: z.string().trim().max(100),
  projectCount: z.enum(PROJECT_COUNT_OPTIONS),
  message: z.string().trim().max(2000),
  website: z.string(),
});

export type DemoRequestValues = z.infer<typeof demoRequestSchema>;
