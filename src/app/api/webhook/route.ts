import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhookSignature } from '@/lib/webhook-auth';
import { generateId, insertDraft, getGmailTokens } from '@/lib/db';
import { createDraft } from '@/lib/gmail';
import { extractDomain, performSafetyCheck, formatSafetyWarnings } from '@/lib/safety';
import type { WebhookPayload } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    // Read raw body for signature verification
    const rawBody = await request.text();
    const signature = request.headers.get('x-webhook-signature');

    // Verify HMAC signature
    if (!verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { success: false, error: 'Invalid signature' },
        { status: 401 }
      );
    }

    // Parse payload
    let payload: WebhookPayload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON payload' },
        { status: 400 }
      );
    }

    // Validate required fields
    if (!payload.idempotency_key || !payload.recipient_email || !payload.subject || !payload.ai_body_text) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: idempotency_key, recipient_email, subject, ai_body_text' },
        { status: 400 }
      );
    }

    // Check Gmail authentication
    const gmailAuth = getGmailTokens();
    if (!gmailAuth) {
      return NextResponse.json(
        { success: false, error: 'Gmail not authenticated. Please complete setup.' },
        { status: 503 }
      );
    }

    // Extract domain and perform safety checks
    const recipientDomain = extractDomain(payload.recipient_email);
    const safetyCheck = performSafetyCheck({
      recipientEmail: payload.recipient_email,
      recipientDomain,
      subject: payload.subject,
      body: payload.ai_body_text,
    });

    // Create draft record
    const draftId = generateId();
    const draft = insertDraft({
      id: draftId,
      idempotency_key: payload.idempotency_key,
      gmail_account: gmailAuth.email,
      gmail_message_id: payload.gmail_message_id || null,
      gmail_thread_id: payload.gmail_thread_id || null,
      gmail_draft_id: null,
      recipient_email: payload.recipient_email,
      recipient_domain: recipientDomain,
      subject: payload.subject,
      body_preview: payload.ai_body_text.substring(0, 200),
      ai_body_text: payload.ai_body_text,
      status: 'pending',
      is_external_domain: recipientDomain !== '' && recipientDomain !== extractDomain(gmailAuth.email),
      requires_hard_confirm: safetyCheck.requires_hard_confirm,
      hard_confirm_reason: safetyCheck.reasons.length > 0 ? formatSafetyWarnings(safetyCheck.reasons) : null,
      source: 'zapier',
    });

    // Handle idempotency collision
    if (!draft) {
      return NextResponse.json(
        { success: true, message: 'Draft already exists (idempotency key collision)' },
        { status: 200 }
      );
    }

    // Create Gmail draft asynchronously (non-blocking)
    createGmailDraftAsync(draft.id, {
      to: payload.recipient_email,
      subject: payload.subject,
      body: payload.ai_body_text,
      threadId: payload.gmail_thread_id,
      messageId: payload.gmail_message_id,
    });

    return NextResponse.json({
      success: true,
      data: {
        id: draft.id,
        status: draft.status,
        requires_hard_confirm: draft.requires_hard_confirm,
      },
    });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Fire-and-forget Gmail draft creation
async function createGmailDraftAsync(
  draftId: string,
  params: { to: string; subject: string; body: string; threadId?: string; messageId?: string }
) {
  const { updateDraftStatus } = await import('@/lib/db');

  try {
    const result = await createDraft(params);
    updateDraftStatus(draftId, 'pending', { gmail_draft_id: result.draftId });
  } catch (error) {
    console.error('Failed to create Gmail draft:', error);
    updateDraftStatus(draftId, 'error', {
      error_reason: error instanceof Error ? error.message : 'Failed to create Gmail draft',
    });
  }
}
