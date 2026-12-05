import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pick a colour'),
  // Used for SMS and WhatsApp alerts. Blank clears it.
  phoneNumber: z
    .string()
    .trim()
    .regex(/^(\+?[0-9][0-9\s-]{6,18}[0-9])?$/, 'Enter a valid phone number, e.g. +234 801 234 5678'),
});

export type ProfileFormData = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ChangePasswordFormData = z.infer<typeof changePasswordSchema>;
