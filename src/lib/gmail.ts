import { google, gmail_v1 } from 'googleapis';
import { getGmailTokens, saveGmailTokens } from './db';
import type { ThreadMessage } from '@/types';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.readonly',
];

function getOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/auth/callback';

  if (!clientId || !clientSecret) {
    throw new Error('Missing Google OAuth credentials in environment variables');
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getAuthUrl(): string {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
}

export async function handleAuthCallback(code: string): Promise<{ email: string }> {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);

  if (!tokens.access_token || !tokens.refresh_token) {
    throw new Error('Failed to get tokens from Google');
  }

  oauth2Client.setCredentials(tokens);

  // Get user email
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  const profile = await gmail.users.getProfile({ userId: 'me' });
  const email = profile.data.emailAddress!;

  saveGmailTokens(email, {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date || Date.now() + 3600000,
    token_type: tokens.token_type || 'Bearer',
    scope: tokens.scope || SCOPES.join(' '),
  });

  return { email };
}

async function getAuthenticatedClient(): Promise<{ client: ReturnType<typeof getOAuth2Client>; email: string }> {
  const stored = getGmailTokens();
  if (!stored) {
    throw new Error('Gmail not authenticated. Please complete OAuth setup at /setup');
  }

  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(stored.tokens);

  // Refresh token if expired
  if (stored.tokens.expiry_date < Date.now()) {
    const { credentials } = await oauth2Client.refreshAccessToken();
    saveGmailTokens(stored.email, {
      access_token: credentials.access_token!,
      refresh_token: credentials.refresh_token || stored.tokens.refresh_token,
      expiry_date: credentials.expiry_date || Date.now() + 3600000,
      token_type: credentials.token_type || 'Bearer',
      scope: credentials.scope || stored.tokens.scope,
    });
    oauth2Client.setCredentials(credentials);
  }

  return { client: oauth2Client, email: stored.email };
}

export async function getGmailClient(): Promise<{ gmail: gmail_v1.Gmail; email: string }> {
  const { client, email } = await getAuthenticatedClient();
  return { gmail: google.gmail({ version: 'v1', auth: client }), email };
}

export async function createDraft(params: {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  messageId?: string;
}): Promise<{ draftId: string; messageId: string }> {
  const { gmail } = await getGmailClient();

  // Build email headers
  const headers: string[] = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'Content-Type: text/plain; charset=utf-8',
  ];

  // Add threading headers if replying
  if (params.messageId) {
    headers.push(`In-Reply-To: ${params.messageId}`);
    headers.push(`References: ${params.messageId}`);
  }

  const email = [...headers, '', params.body].join('\r\n');
  const encodedMessage = Buffer.from(email).toString('base64url');

  const draft = await gmail.users.drafts.create({
    userId: 'me',
    requestBody: {
      message: {
        raw: encodedMessage,
        threadId: params.threadId,
      },
    },
  });

  return {
    draftId: draft.data.id!,
    messageId: draft.data.message?.id || '',
  };
}

export async function updateDraft(draftId: string, params: {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  messageId?: string;
}): Promise<void> {
  const { gmail } = await getGmailClient();

  const headers: string[] = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'Content-Type: text/plain; charset=utf-8',
  ];

  if (params.messageId) {
    headers.push(`In-Reply-To: ${params.messageId}`);
    headers.push(`References: ${params.messageId}`);
  }

  const email = [...headers, '', params.body].join('\r\n');
  const encodedMessage = Buffer.from(email).toString('base64url');

  await gmail.users.drafts.update({
    userId: 'me',
    id: draftId,
    requestBody: {
      message: {
        raw: encodedMessage,
        threadId: params.threadId,
      },
    },
  });
}

export async function sendDraft(draftId: string): Promise<{ messageId: string; threadId: string }> {
  const { gmail } = await getGmailClient();

  const result = await gmail.users.drafts.send({
    userId: 'me',
    requestBody: {
      id: draftId,
    },
  });

  return {
    messageId: result.data.id!,
    threadId: result.data.threadId!,
  };
}

export async function deleteDraft(draftId: string): Promise<void> {
  const { gmail } = await getGmailClient();
  await gmail.users.drafts.delete({
    userId: 'me',
    id: draftId,
  });
}

export async function getThread(threadId: string): Promise<ThreadMessage[]> {
  const { gmail } = await getGmailClient();

  const thread = await gmail.users.threads.get({
    userId: 'me',
    id: threadId,
    format: 'full',
  });

  const messages: ThreadMessage[] = [];

  for (const msg of thread.data.messages || []) {
    const headers = msg.payload?.headers || [];
    const getHeader = (name: string) => headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

    let body = '';
    if (msg.payload?.body?.data) {
      body = Buffer.from(msg.payload.body.data, 'base64url').toString('utf-8');
    } else if (msg.payload?.parts) {
      const textPart = msg.payload.parts.find(p => p.mimeType === 'text/plain');
      if (textPart?.body?.data) {
        body = Buffer.from(textPart.body.data, 'base64url').toString('utf-8');
      }
    }

    messages.push({
      id: msg.id!,
      from: getHeader('From'),
      to: getHeader('To'),
      subject: getHeader('Subject'),
      snippet: msg.snippet || '',
      body,
      date: getHeader('Date'),
    });
  }

  return messages;
}

export async function getMessage(messageId: string): Promise<ThreadMessage | null> {
  const { gmail } = await getGmailClient();

  try {
    const msg = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full',
    });

    const headers = msg.data.payload?.headers || [];
    const getHeader = (name: string) => headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

    let body = '';
    if (msg.data.payload?.body?.data) {
      body = Buffer.from(msg.data.payload.body.data, 'base64url').toString('utf-8');
    } else if (msg.data.payload?.parts) {
      const textPart = msg.data.payload.parts.find(p => p.mimeType === 'text/plain');
      if (textPart?.body?.data) {
        body = Buffer.from(textPart.body.data, 'base64url').toString('utf-8');
      }
    }

    return {
      id: msg.data.id!,
      from: getHeader('From'),
      to: getHeader('To'),
      subject: getHeader('Subject'),
      snippet: msg.data.snippet || '',
      body,
      date: getHeader('Date'),
    };
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  const stored = getGmailTokens();
  return !!stored;
}

export function getAuthenticatedEmail(): string | null {
  const stored = getGmailTokens();
  return stored?.email || null;
}
