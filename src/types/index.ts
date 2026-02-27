export interface Draft {
  id: string;
  idempotency_key: string;
  gmail_account: string;
  gmail_message_id: string | null;
  gmail_thread_id: string | null;
  gmail_draft_id: string | null;
  recipient_email: string;
  recipient_domain: string;
  subject: string;
  body_preview: string | null;
  ai_body_text: string;
  status: DraftStatus;
  is_external_domain: boolean;
  requires_hard_confirm: boolean;
  hard_confirm_reason: string | null;
  created_at: string;
  approved_at: string | null;
  sent_at: string | null;
  error_reason: string | null;
  source: string;
}

export type DraftStatus = 'pending' | 'approved' | 'rejected' | 'sent' | 'error';

export interface WebhookPayload {
  idempotency_key: string;
  gmail_message_id?: string;
  gmail_thread_id?: string;
  recipient_email: string;
  subject: string;
  ai_body_text: string;
}

export interface ThreadMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  snippet: string;
  body: string;
  date: string;
}

export interface GmailTokens {
  access_token: string;
  refresh_token: string;
  expiry_date: number;
  token_type: string;
  scope: string;
}

export interface SafetyCheckResult {
  requires_hard_confirm: boolean;
  reasons: string[];
}

export interface UndoAction {
  id: string;
  draftId: string;
  action: 'approve' | 'reject';
  timestamp: number;
  timeoutId?: ReturnType<typeof setTimeout>;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
