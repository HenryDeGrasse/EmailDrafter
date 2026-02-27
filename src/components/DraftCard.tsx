'use client';

import type { Draft } from '@/types';

interface DraftCardProps {
  draft: Draft;
  onApprove: () => void;
  onReject: () => void;
  onEdit: () => void;
  isActive?: boolean;
}

export default function DraftCard({
  draft,
  onApprove,
  onReject,
  onEdit,
  isActive = true,
}: DraftCardProps) {
  const isExternal = draft.is_external_domain;

  return (
    <div
      className={`
        bg-white rounded-xl shadow-lg border-2
        ${isActive ? 'border-gray-200' : 'border-gray-100 opacity-75'}
        ${isExternal ? 'border-l-4 border-l-warning' : ''}
        overflow-hidden transition-all duration-200
      `}
    >
      {/* Header with recipient warning */}
      <div className={`px-4 py-3 ${isExternal ? 'bg-amber-50' : 'bg-gray-50'} border-b`}>
        {isExternal && (
          <div className="flex items-center gap-2 text-amber-700 text-sm font-medium mb-1">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            EXTERNAL
          </div>
        )}
        <div className="font-medium text-gray-900 truncate">
          {draft.recipient_email}
        </div>
        <div className="text-sm text-gray-600 truncate mt-1">
          {draft.subject}
        </div>
      </div>

      {/* Body preview */}
      <div className="px-4 py-4 min-h-[120px] max-h-[200px] overflow-y-auto">
        <p className="text-gray-700 whitespace-pre-wrap text-sm leading-relaxed">
          {draft.body_preview || draft.ai_body_text.substring(0, 300)}
          {draft.ai_body_text.length > 300 && '...'}
        </p>
      </div>

      {/* Safety warning if any */}
      {draft.requires_hard_confirm && draft.hard_confirm_reason && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-100">
          <div className="flex items-start gap-2 text-red-700 text-xs">
            <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span>{draft.hard_confirm_reason}</span>
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="px-4 py-3 bg-gray-50 border-t flex items-center justify-between gap-3">
        <button
          onClick={onReject}
          className="flex-1 py-2.5 px-4 rounded-lg bg-red-100 text-red-700 font-medium
            hover:bg-red-200 active:bg-red-300 transition-colors
            flex items-center justify-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
          <span className="hidden sm:inline">Reject</span>
        </button>

        <button
          onClick={onEdit}
          className="py-2.5 px-4 rounded-lg bg-gray-200 text-gray-700 font-medium
            hover:bg-gray-300 active:bg-gray-400 transition-colors"
        >
          Edit
        </button>

        <button
          onClick={onApprove}
          className="flex-1 py-2.5 px-4 rounded-lg bg-green-100 text-green-700 font-medium
            hover:bg-green-200 active:bg-green-300 transition-colors
            flex items-center justify-center gap-2"
        >
          <span className="hidden sm:inline">Approve</span>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
