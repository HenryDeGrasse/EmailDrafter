import { NextRequest, NextResponse } from 'next/server';
import { getDraftById, updateDraftStatus, addKnownRecipient } from '@/lib/db';
import { sendDraft, createDraft } from '@/lib/gmail';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, skipUndoWindow } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Draft ID is required' },
        { status: 400 }
      );
    }

    const draft = getDraftById(id);
    if (!draft) {
      return NextResponse.json(
        { success: false, error: 'Draft not found' },
        { status: 404 }
      );
    }

    if (draft.status !== 'pending') {
      return NextResponse.json(
        { success: false, error: `Draft is already ${draft.status}` },
        { status: 400 }
      );
    }

    // Mark as approved first
    updateDraftStatus(id, 'approved');

    // If undo window is not skipped, return immediately
    // The actual send will happen after the undo window on the client
    if (!skipUndoWindow) {
      return NextResponse.json({
        success: true,
        data: {
          id,
          status: 'approved',
          message: 'Draft approved. Will be sent after undo window.',
        },
      });
    }

    // Send immediately if undo window is skipped
    try {
      let gmailDraftId = draft.gmail_draft_id;

      // Create Gmail draft if it doesn't exist
      if (!gmailDraftId) {
        const created = await createDraft({
          to: draft.recipient_email,
          subject: draft.subject,
          body: draft.ai_body_text,
          threadId: draft.gmail_thread_id || undefined,
          messageId: draft.gmail_message_id || undefined,
        });
        gmailDraftId = created.draftId;
        updateDraftStatus(id, 'approved', { gmail_draft_id: gmailDraftId });
      }

      // Send the draft
      const result = await sendDraft(gmailDraftId);

      // Update status to sent
      updateDraftStatus(id, 'sent');

      // Add to known recipients
      addKnownRecipient(draft.recipient_email, draft.recipient_domain);

      return NextResponse.json({
        success: true,
        data: {
          id,
          status: 'sent',
          messageId: result.messageId,
          threadId: result.threadId,
        },
      });
    } catch (error) {
      console.error('Failed to send draft:', error);
      updateDraftStatus(id, 'error', {
        error_reason: error instanceof Error ? error.message : 'Failed to send',
      });
      return NextResponse.json(
        { success: false, error: 'Failed to send email' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Approve error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Endpoint to actually send after undo window
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Draft ID is required' },
        { status: 400 }
      );
    }

    const draft = getDraftById(id);
    if (!draft) {
      return NextResponse.json(
        { success: false, error: 'Draft not found' },
        { status: 404 }
      );
    }

    if (draft.status !== 'approved') {
      return NextResponse.json(
        { success: false, error: `Cannot send draft with status: ${draft.status}` },
        { status: 400 }
      );
    }

    try {
      let gmailDraftId = draft.gmail_draft_id;

      // Create Gmail draft if it doesn't exist
      if (!gmailDraftId) {
        const created = await createDraft({
          to: draft.recipient_email,
          subject: draft.subject,
          body: draft.ai_body_text,
          threadId: draft.gmail_thread_id || undefined,
          messageId: draft.gmail_message_id || undefined,
        });
        gmailDraftId = created.draftId;
      }

      // Send the draft
      const result = await sendDraft(gmailDraftId);

      // Update status to sent
      updateDraftStatus(id, 'sent');

      // Add to known recipients
      addKnownRecipient(draft.recipient_email, draft.recipient_domain);

      return NextResponse.json({
        success: true,
        data: {
          id,
          status: 'sent',
          messageId: result.messageId,
          threadId: result.threadId,
        },
      });
    } catch (error) {
      console.error('Failed to send draft:', error);
      updateDraftStatus(id, 'error', {
        error_reason: error instanceof Error ? error.message : 'Failed to send',
      });
      return NextResponse.json(
        { success: false, error: 'Failed to send email' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Send error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
