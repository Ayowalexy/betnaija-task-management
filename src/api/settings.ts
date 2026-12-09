import { apiClient, apiGet, apiPatch, apiPost, unwrap } from '../lib/apiClient';

export type SmtpProvider = 'office365' | 'gmail' | 'custom';
export type SmtpEncryption = 'tls' | 'ssl' | 'none';

export interface SmtpConfig {
  provider: SmtpProvider | null;
  host: string | null;
  port: number | null;
  encryption: SmtpEncryption | null;
  username: string | null;
  /** Always null from GET: the saved password is write-only. */
  password: string | null;
  /** True when a password is saved. */
  passwordSet?: boolean;
  senderName: string | null;
  senderEmail: string | null;
}

export interface OrgSettings {
  orgName: string;
  /** Everyone must use an authenticator app to sign in. */
  mfaRequired: boolean;
  orgLogoUrl: string | null;
  paystackPublicKey: string | null;
  /** Always null from GET: the saved secret key is write-only. */
  paystackSecretKey: string | null;
  paystackSecretKeySet?: boolean;
  /** Last four characters of the saved secret key, e.g. "…a1b2". */
  paystackSecretKeyHint?: string | null;
  notifChannels: {
    email: boolean;
    teams: boolean;
    sms: boolean;
    whatsapp: boolean;
  };
  smtp: SmtpConfig;
}

export interface UpdateSettingsPayload {
  orgName?: string;
  mfaRequired?: boolean;
  paystackPublicKey?: string;
  paystackSecretKey?: string;
  notifChannels?: Partial<OrgSettings['notifChannels']>;
  smtp?: Partial<SmtpConfig>;
}

export const settingsApi = {
  get: async (): Promise<OrgSettings> => {
    return apiGet<OrgSettings>('/settings');
  },

  update: async (payload: UpdateSettingsPayload): Promise<OrgSettings> => {
    return apiPatch<OrgSettings>('/settings', payload);
  },

  uploadLogo: async (file: File): Promise<{ logoUrl: string }> => {
    const form = new FormData();
    form.append('file', file);
    const res = await apiClient.post('/settings/logo', form, { headers: { 'Content-Type': undefined } });
    return unwrap<{ logoUrl: string }>(res.data);
  },

  testSmtp: async (to: string, smtp?: Partial<SmtpConfig>): Promise<{ message: string }> => {
    return apiPost<{ message: string }>('/settings/smtp/test', { to, smtp });
  },
};
