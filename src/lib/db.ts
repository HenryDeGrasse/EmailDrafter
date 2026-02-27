import Database from 'better-sqlite3';
import path from 'path';
import type { Draft, DraftStatus } from '@/types';

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), 'drafter.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema();
  }
  return db;
}

function initSchema(): void {
  const database = db!;

  database.exec(`
    CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      idempotency_key TEXT UNIQUE NOT NULL,
      gmail_account TEXT NOT NULL,
      gmail_message_id TEXT,
      gmail_thread_id TEXT,
      gmail_draft_id TEXT,
      recipient_email TEXT NOT NULL,
      recipient_domain TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_preview TEXT,
      ai_body_text TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      is_external_domain INTEGER DEFAULT 0,
      requires_hard_confirm INTEGER DEFAULT 0,
      hard_confirm_reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      approved_at DATETIME,
      sent_at DATETIME,
      error_reason TEXT,
      source TEXT DEFAULT 'zapier'
    );

    CREATE INDEX IF NOT EXISTS idx_status_created ON drafts(status, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_idempotency ON drafts(idempotency_key);

    CREATE TABLE IF NOT EXISTS gmail_tokens (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      email TEXT NOT NULL,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expiry_date INTEGER NOT NULL,
      token_type TEXT NOT NULL,
      scope TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS known_recipients (
      email TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      first_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_sent_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export function generateId(): string {
  return `draft_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export function insertDraft(draft: Omit<Draft, 'created_at' | 'approved_at' | 'sent_at' | 'error_reason'>): Draft | null {
  const database = getDb();

  try {
    const stmt = database.prepare(`
      INSERT INTO drafts (
        id, idempotency_key, gmail_account, gmail_message_id, gmail_thread_id,
        gmail_draft_id, recipient_email, recipient_domain, subject, body_preview,
        ai_body_text, status, is_external_domain, requires_hard_confirm,
        hard_confirm_reason, source
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )
    `);

    stmt.run(
      draft.id,
      draft.idempotency_key,
      draft.gmail_account,
      draft.gmail_message_id,
      draft.gmail_thread_id,
      draft.gmail_draft_id,
      draft.recipient_email,
      draft.recipient_domain,
      draft.subject,
      draft.body_preview,
      draft.ai_body_text,
      draft.status,
      draft.is_external_domain ? 1 : 0,
      draft.requires_hard_confirm ? 1 : 0,
      draft.hard_confirm_reason,
      draft.source
    );

    return getDraftById(draft.id);
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
      return null; // Idempotency key collision
    }
    throw error;
  }
}

export function getDraftById(id: string): Draft | null {
  const database = getDb();
  const row = database.prepare('SELECT * FROM drafts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapRowToDraft(row) : null;
}

export function getDraftsByStatus(status: DraftStatus, limit = 50): Draft[] {
  const database = getDb();
  const rows = database.prepare(
    'SELECT * FROM drafts WHERE status = ? ORDER BY created_at ASC LIMIT ?'
  ).all(status, limit) as Record<string, unknown>[];
  return rows.map(mapRowToDraft);
}

export function getPendingDrafts(limit = 50): Draft[] {
  return getDraftsByStatus('pending', limit);
}

export function updateDraftStatus(
  id: string,
  status: DraftStatus,
  additionalFields: Partial<Pick<Draft, 'gmail_draft_id' | 'approved_at' | 'sent_at' | 'error_reason'>> = {}
): Draft | null {
  const database = getDb();

  const updates: string[] = ['status = ?'];
  const values: unknown[] = [status];

  if (additionalFields.gmail_draft_id !== undefined) {
    updates.push('gmail_draft_id = ?');
    values.push(additionalFields.gmail_draft_id);
  }
  if (status === 'approved' || additionalFields.approved_at) {
    updates.push('approved_at = CURRENT_TIMESTAMP');
  }
  if (status === 'sent' || additionalFields.sent_at) {
    updates.push('sent_at = CURRENT_TIMESTAMP');
  }
  if (additionalFields.error_reason !== undefined) {
    updates.push('error_reason = ?');
    values.push(additionalFields.error_reason);
  }

  values.push(id);

  database.prepare(`UPDATE drafts SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  return getDraftById(id);
}

export function updateDraftBody(id: string, newBody: string): Draft | null {
  const database = getDb();
  const preview = newBody.substring(0, 200);
  database.prepare('UPDATE drafts SET ai_body_text = ?, body_preview = ? WHERE id = ?').run(newBody, preview, id);
  return getDraftById(id);
}

export function isKnownRecipient(email: string): boolean {
  const database = getDb();
  const row = database.prepare('SELECT 1 FROM known_recipients WHERE email = ?').get(email);
  return !!row;
}

export function addKnownRecipient(email: string, domain: string): void {
  const database = getDb();
  database.prepare(`
    INSERT OR REPLACE INTO known_recipients (email, domain, last_sent_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
  `).run(email, domain);
}

export function saveGmailTokens(email: string, tokens: {
  access_token: string;
  refresh_token: string;
  expiry_date: number;
  token_type: string;
  scope: string;
}): void {
  const database = getDb();
  database.prepare(`
    INSERT OR REPLACE INTO gmail_tokens (id, email, access_token, refresh_token, expiry_date, token_type, scope, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
  `).run(email, tokens.access_token, tokens.refresh_token, tokens.expiry_date, tokens.token_type, tokens.scope);
}

export function getGmailTokens(): { email: string; tokens: { access_token: string; refresh_token: string; expiry_date: number; token_type: string; scope: string } } | null {
  const database = getDb();
  const row = database.prepare('SELECT * FROM gmail_tokens WHERE id = 1').get() as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    email: row.email as string,
    tokens: {
      access_token: row.access_token as string,
      refresh_token: row.refresh_token as string,
      expiry_date: row.expiry_date as number,
      token_type: row.token_type as string,
      scope: row.scope as string,
    }
  };
}

export function getSetting(key: string): string | null {
  const database = getDb();
  const row = database.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  const database = getDb();
  database.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}

function mapRowToDraft(row: Record<string, unknown>): Draft {
  return {
    id: row.id as string,
    idempotency_key: row.idempotency_key as string,
    gmail_account: row.gmail_account as string,
    gmail_message_id: row.gmail_message_id as string | null,
    gmail_thread_id: row.gmail_thread_id as string | null,
    gmail_draft_id: row.gmail_draft_id as string | null,
    recipient_email: row.recipient_email as string,
    recipient_domain: row.recipient_domain as string,
    subject: row.subject as string,
    body_preview: row.body_preview as string | null,
    ai_body_text: row.ai_body_text as string,
    status: row.status as DraftStatus,
    is_external_domain: Boolean(row.is_external_domain),
    requires_hard_confirm: Boolean(row.requires_hard_confirm),
    hard_confirm_reason: row.hard_confirm_reason as string | null,
    created_at: row.created_at as string,
    approved_at: row.approved_at as string | null,
    sent_at: row.sent_at as string | null,
    error_reason: row.error_reason as string | null,
    source: row.source as string,
  };
}
