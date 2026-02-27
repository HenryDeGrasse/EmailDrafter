'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Draft, ThreadMessage } from '@/types';

interface EditModalProps {
  draft: Draft;
  onSave: (newBody: string) => Promise<void>;
  onSaveAndApprove: (newBody: string) => Promise<void>;
  onClose: () => void;
}

export default function EditModal({
  draft,
  onSave,
  onSaveAndApprove,
  onClose,
}: EditModalProps) {
  const [body, setBody] = useState(draft.ai_body_text);
  const [threadMessages, setThreadMessages] = useState<ThreadMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showThread, setShowThread] = useState(false);

  // Fetch thread context
  useEffect(() => {
    if (draft.gmail_thread_id && showThread) {
      setLoading(true);
      fetch(`/api/thread/${draft.gmail_thread_id}`)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setThreadMessages(data.data);
          }
        })
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [draft.gmail_thread_id, showThread]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await onSave(body);
      onClose();
    } finally {
      setSaving(false);
    }
  }, [body, onSave, onClose]);

  const handleSaveAndApprove = useCallback(async () => {
    setSaving(true);
    try {
      await onSaveAndApprove(body);
      onClose();
    } finally {
      setSaving(false);
    }
  }, [body, onSaveAndApprove, onClose]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Edit Draft</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              To: {draft.recipient_email}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Subject */}
        <div className="px-6 py-3 bg-gray-50 border-b">
          <p className="text-sm font-medium text-gray-700">{draft.subject}</p>
        </div>

        {/* Thread context toggle */}
        {draft.gmail_thread_id && (
          <div className="px-6 py-2 border-b">
            <button
              onClick={() => setShowThread(!showThread)}
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              <svg
                className={`w-4 h-4 transition-transform ${showThread ? 'rotate-90' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              {showThread ? 'Hide' : 'Show'} thread context
            </button>

            {showThread && (
              <div className="mt-3 max-h-40 overflow-y-auto space-y-3 text-sm">
                {loading ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : threadMessages.length > 0 ? (
                  threadMessages.map((msg) => (
                    <div key={msg.id} className="p-3 bg-gray-100 rounded-lg">
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                        <span className="font-medium">{msg.from}</span>
                        <span>{msg.date}</span>
                      </div>
                      <p className="text-gray-700 line-clamp-3">{msg.snippet}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 py-2">No previous messages in thread</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Editor */}
        <div className="flex-1 p-6 overflow-hidden">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full h-full min-h-[200px] p-4 border rounded-lg resize-none
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500
              font-mono text-sm"
            placeholder="Type your email response..."
            autoFocus
          />
        </div>

        {/* Actions */}
        <div className="px-6 py-4 border-t bg-gray-50 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-gray-700 hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>

          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving || body === draft.ai_body_text}
              className="px-4 py-2 rounded-lg bg-gray-200 text-gray-700 font-medium
                hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed
                transition-colors"
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>

            <button
              onClick={handleSaveAndApprove}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-green-600 text-white font-medium
                hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed
                transition-colors flex items-center gap-2"
            >
              {saving ? 'Sending...' : (
                <>
                  Save & Approve
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
