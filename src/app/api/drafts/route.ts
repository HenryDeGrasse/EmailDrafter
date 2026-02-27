import { NextRequest, NextResponse } from 'next/server';
import { getPendingDrafts, getDraftById, updateDraftStatus, updateDraftBody } from '@/lib/db';
import { updateDraft as updateGmailDraft, deleteDraft as deleteGmailDraft } from '@/lib/gmail';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const drafts = getPendingDrafts(50);
    return NextResponse.json({ success: true, data: drafts });
  } catch (error) {
    console.error('Failed to fetch drafts:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch drafts' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, action, newBody } = body;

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

    // Handle reject action
    if (action === 'reject') {
      // Delete Gmail draft if exists
      if (draft.gmail_draft_id) {
        try {
          await deleteGmailDraft(draft.gmail_draft_id);
        } catch (error) {
          console.error('Failed to delete Gmail draft:', error);
        }
      }

      const updated = updateDraftStatus(id, 'rejected');
      return NextResponse.json({ success: true, data: updated });
    }

    // Handle body update
    if (newBody !== undefined) {
      const updated = updateDraftBody(id, newBody);

      // Update Gmail draft if exists
      if (draft.gmail_draft_id) {
        try {
          await updateGmailDraft(draft.gmail_draft_id, {
            to: draft.recipient_email,
            subject: draft.subject,
            body: newBody,
            threadId: draft.gmail_thread_id || undefined,
            messageId: draft.gmail_message_id || undefined,
          });
        } catch (error) {
          console.error('Failed to update Gmail draft:', error);
        }
      }

      return NextResponse.json({ success: true, data: updated });
    }

    return NextResponse.json(
      { success: false, error: 'No valid action specified' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Failed to update draft:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update draft' },
      { status: 500 }
    );
  }
}
