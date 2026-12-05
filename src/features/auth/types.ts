export interface LoginFormValues {
  email: string;
  password: string;
}

export type PasswordStrength = 'weak' | 'fair' | 'strong' | 'very_strong';
