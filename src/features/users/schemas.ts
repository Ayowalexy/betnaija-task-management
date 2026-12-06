import { z } from 'zod';

export const createUserSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Enter a valid email address'),
    role: z.enum(['root_admin', 'dept_head', 'team_member', 'analyst'], { error: 'Role is required' }),
    // Optional: the select is disabled (and so unset) for organisation-wide roles.
    departmentId: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role !== 'root_admin' && data.role !== 'analyst' && !data.departmentId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Department is required for this role',
        path: ['departmentId'],
      });
    }
  });

export type CreateUserFormData = z.infer<typeof createUserSchema>;
