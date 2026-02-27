'use client';

import { useState, useEffect, useCallback } from 'react';
import CardStack from '@/components/CardStack';
import EditModal from '@/components/EditModal';
import HardConfirmDialog from '@/components/HardConfirmDialog';
import { UndoToastContainer } from '@/components/UndoToast';
import KeyboardHints from '@/components/KeyboardHints';
import { useKeyboardShortcuts, useUndo } from '@/lib/hooks';
import type { Draft } from '@/types';

export default function Home() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<Draft | null>(null);
  const [confirmingDraft, setConfirmingDraft] = useState<Draft | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const { pendingActions, scheduleAction, cancelAction, undoLast, UNDO_WINDOW_MS } = useUndo();

  // Check auth status
  useEffect(() => {
    fetch('/api/auth/status')
      .then(res => res.json())
      .then(data => {
        setIsAuthenticated(data.data?.authenticated ?? false);
      })
      .catch(() => setIsAuthenticated(false));
  }, []);

  // Fetch drafts
  const fetchDrafts = useCallback(async () => {
    try {
      const res = await fetch('/api/drafts');
      const data = await res.json();
      if (data.success) {
        setDrafts(data.data);
        setError(null);
      } else {
        setError(data.error || 'Failed to fetch drafts');
      }
    } catch {
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchDrafts();
      // Poll for new drafts every 30 seconds
      const interval = setInterval(fetchDrafts, 30000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, fetchDrafts]);

  const currentDraft = drafts[currentIndex];

  // Handle approve
  const handleApprove = useCallback(async (draft: Draft) => {
    // Check if hard confirm is required
    if (draft.requires_hard_confirm) {
      setConfirmingDraft(draft);
      return;
    }

    // Mark as approved
    await fetch('/api/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: draft.id }),
    });

    // Schedule actual send with undo window
    scheduleAction(draft.id, 'approve', async () => {
      await fetch('/api/approve', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: draft.id }),
      });
    });

    // Move to next
    setDrafts(prev => prev.filter(d => d.id !== draft.id));
  }, [scheduleAction]);

  // Handle hard confirm
  const handleHardConfirm = useCallback(async () => {
    if (!confirmingDraft) return;

    // Send immediately (skip undo window for hard confirmed)
    await fetch('/api/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: confirmingDraft.id, skipUndoWindow: true }),
    });

    setDrafts(prev => prev.filter(d => d.id !== confirmingDraft.id));
    setConfirmingDraft(null);
  }, [confirmingDraft]);

  // Handle reject
  const handleReject = useCallback(async (draft: Draft) => {
    await fetch('/api/drafts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: draft.id, action: 'reject' }),
    });

    scheduleAction(draft.id, 'reject', () => {
      // Rejection is already persisted, this is just for undo UI
    });

    setDrafts(prev => prev.filter(d => d.id !== draft.id));
  }, [scheduleAction]);

  // Handle undo
  const handleUndo = useCallback((actionId: string) => {
    const action = pendingActions.find(a => a.id === actionId);
    if (action && cancelAction(actionId)) {
      // Re-fetch drafts to restore the undone item
      fetchDrafts();
    }
  }, [pendingActions, cancelAction, fetchDrafts]);

  // Handle undo last
  const handleUndoLast = useCallback(() => {
    const action = undoLast();
    if (action) {
      fetchDrafts();
    }
  }, [undoLast, fetchDrafts]);

  // Handle edit
  const handleEdit = useCallback((draft: Draft) => {
    setEditingDraft(draft);
  }, []);

  // Handle save draft body
  const handleSaveDraft = useCallback(async (newBody: string) => {
    if (!editingDraft) return;

    await fetch('/api/drafts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editingDraft.id, newBody }),
    });

    setDrafts(prev =>
      prev.map(d =>
        d.id === editingDraft.id
          ? { ...d, ai_body_text: newBody, body_preview: newBody.substring(0, 200) }
          : d
      )
    );
  }, [editingDraft]);

  // Handle save and approve
  const handleSaveAndApprove = useCallback(async (newBody: string) => {
    if (!editingDraft) return;

    await handleSaveDraft(newBody);
    await handleApprove({ ...editingDraft, ai_body_text: newBody });
    setEditingDraft(null);
  }, [editingDraft, handleSaveDraft, handleApprove]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onNext: () => setCurrentIndex(i => Math.min(i + 1, drafts.length - 1)),
    onPrevious: () => setCurrentIndex(i => Math.max(i - 1, 0)),
    onApprove: () => currentDraft && handleApprove(currentDraft),
    onReject: () => currentDraft && handleReject(currentDraft),
    onEdit: () => currentDraft && handleEdit(currentDraft),
    onUndo: handleUndoLast,
    onEscape: () => {
      setEditingDraft(null);
      setConfirmingDraft(null);
    },
  }, !editingDraft && !confirmingDraft);

  // Not authenticated
  if (isAuthenticated === false) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md text-center">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">EmailDrafter</h1>
          <p className="text-gray-600 mb-6">
            Connect your Gmail account to start reviewing AI-generated email drafts.
          </p>
          <a
            href="/setup"
            className="inline-block px-6 py-3 bg-blue-600 text-white font-medium rounded-lg
              hover:bg-blue-700 transition-colors"
          >
            Get Started
          </a>
        </div>
      </div>
    );
  }

  // Loading
  if (loading || isAuthenticated === null) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500">Loading drafts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 px-4">
      {/* Header */}
      <header className="max-w-md mx-auto mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">EmailDrafter</h1>
            <p className="text-sm text-gray-500">
              {drafts.length} draft{drafts.length !== 1 ? 's' : ''} pending
            </p>
          </div>
          <a
            href="/setup"
            className="p-2 rounded-lg hover:bg-gray-200 text-gray-500 transition-colors"
            title="Settings"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </a>
        </div>
      </header>

      {/* Error message */}
      {error && (
        <div className="max-w-md mx-auto mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Card stack */}
      <CardStack
        drafts={drafts}
        currentIndex={currentIndex}
        onApprove={handleApprove}
        onReject={handleReject}
        onEdit={handleEdit}
      />

      {/* Edit modal */}
      {editingDraft && (
        <EditModal
          draft={editingDraft}
          onSave={handleSaveDraft}
          onSaveAndApprove={handleSaveAndApprove}
          onClose={() => setEditingDraft(null)}
        />
      )}

      {/* Hard confirm dialog */}
      {confirmingDraft && (
        <HardConfirmDialog
          draft={confirmingDraft}
          onConfirm={handleHardConfirm}
          onCancel={() => setConfirmingDraft(null)}
        />
      )}

      {/* Undo toasts */}
      <UndoToastContainer
        actions={pendingActions}
        onUndo={handleUndo}
        totalMs={UNDO_WINDOW_MS}
      />

      {/* Keyboard hints */}
      <KeyboardHints />
    </div>
  );
}
