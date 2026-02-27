'use client';

import { useState, useEffect } from 'react';
import type { UndoAction } from '@/types';

interface UndoToastProps {
  action: UndoAction;
  onUndo: () => void;
  totalMs: number;
}

export default function UndoToast({
  action,
  onUndo,
  totalMs,
}: UndoToastProps) {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const startTime = action.timestamp;
    const endTime = startTime + totalMs;

    const updateProgress = () => {
      const now = Date.now();
      const remaining = Math.max(0, endTime - now);
      const newProgress = (remaining / totalMs) * 100;
      setProgress(newProgress);

      if (newProgress > 0) {
        requestAnimationFrame(updateProgress);
      }
    };

    const animationId = requestAnimationFrame(updateProgress);
    return () => cancelAnimationFrame(animationId);
  }, [action.timestamp, totalMs]);

  const actionText = action.action === 'approve' ? 'approved' : 'rejected';
  const bgColor = action.action === 'approve' ? 'bg-green-600' : 'bg-red-600';
  const progressColor = action.action === 'approve' ? 'bg-green-400' : 'bg-red-400';

  return (
    <div className={`${bgColor} text-white rounded-lg shadow-lg overflow-hidden animate-slide-up`}>
      <div className="px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {action.action === 'approve' ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
          <span className="font-medium">Draft {actionText}</span>
        </div>
        <button
          onClick={onUndo}
          className="px-3 py-1 rounded bg-white/20 hover:bg-white/30
            transition-colors font-medium text-sm"
        >
          Undo
        </button>
      </div>
      {/* Progress bar */}
      <div className="h-1 bg-black/20">
        <div
          className={`h-full ${progressColor} transition-all duration-100`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

interface UndoToastContainerProps {
  actions: UndoAction[];
  onUndo: (actionId: string) => void;
  totalMs: number;
}

export function UndoToastContainer({
  actions,
  onUndo,
  totalMs,
}: UndoToastContainerProps) {
  if (actions.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 space-y-2 max-w-sm">
      {actions.slice(-3).map((action) => (
        <UndoToast
          key={action.id}
          action={action}
          onUndo={() => onUndo(action.id)}
          totalMs={totalMs}
        />
      ))}
    </div>
  );
}
