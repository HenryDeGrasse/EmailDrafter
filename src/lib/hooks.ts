'use client';

import { useEffect, useCallback, useRef, useState } from 'react';
import type { UndoAction } from '@/types';

const UNDO_WINDOW_MS = 5000;

export function useKeyboardShortcuts(handlers: {
  onNext?: () => void;
  onPrevious?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onEdit?: () => void;
  onUndo?: () => void;
  onPreview?: () => void;
  onEscape?: () => void;
}, enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore when typing in input/textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape' && handlers.onEscape) {
          handlers.onEscape();
        }
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'j':
        case 'arrowdown':
          e.preventDefault();
          handlers.onNext?.();
          break;
        case 'k':
        case 'arrowup':
          e.preventDefault();
          handlers.onPrevious?.();
          break;
        case 'enter':
        case 'arrowright':
          e.preventDefault();
          handlers.onApprove?.();
          break;
        case 'x':
        case 'arrowleft':
          e.preventDefault();
          handlers.onReject?.();
          break;
        case 'e':
          e.preventDefault();
          handlers.onEdit?.();
          break;
        case 'z':
          e.preventDefault();
          handlers.onUndo?.();
          break;
        case ' ':
          e.preventDefault();
          handlers.onPreview?.();
          break;
        case 'escape':
          handlers.onEscape?.();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers, enabled]);
}

export function useUndo() {
  const [pendingActions, setPendingActions] = useState<UndoAction[]>([]);
  const timeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const scheduleAction = useCallback((
    draftId: string,
    action: 'approve' | 'reject',
    onExecute: () => void
  ): string => {
    const id = `${draftId}_${Date.now()}`;

    const timeoutId = setTimeout(() => {
      onExecute();
      setPendingActions(prev => prev.filter(a => a.id !== id));
      timeoutsRef.current.delete(id);
    }, UNDO_WINDOW_MS);

    timeoutsRef.current.set(id, timeoutId);

    const undoAction: UndoAction = {
      id,
      draftId,
      action,
      timestamp: Date.now(),
    };

    setPendingActions(prev => [...prev, undoAction]);
    return id;
  }, []);

  const cancelAction = useCallback((actionId: string): boolean => {
    const timeoutId = timeoutsRef.current.get(actionId);
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutsRef.current.delete(actionId);
      setPendingActions(prev => prev.filter(a => a.id !== actionId));
      return true;
    }
    return false;
  }, []);

  const undoLast = useCallback((): UndoAction | null => {
    const lastAction = pendingActions[pendingActions.length - 1];
    if (lastAction) {
      cancelAction(lastAction.id);
      return lastAction;
    }
    return null;
  }, [pendingActions, cancelAction]);

  const getTimeRemaining = useCallback((actionId: string): number => {
    const action = pendingActions.find(a => a.id === actionId);
    if (!action) return 0;
    const elapsed = Date.now() - action.timestamp;
    return Math.max(0, UNDO_WINDOW_MS - elapsed);
  }, [pendingActions]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach(clearTimeout);
    };
  }, []);

  return {
    pendingActions,
    scheduleAction,
    cancelAction,
    undoLast,
    getTimeRemaining,
    UNDO_WINDOW_MS,
  };
}

export function useSwipeHandlers(onSwipeLeft: () => void, onSwipeRight: () => void) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) return;

    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y;

    // Only register swipe if horizontal movement is greater than vertical
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 50) {
      if (deltaX > 0) {
        onSwipeRight();
      } else {
        onSwipeLeft();
      }
    }

    touchStartRef.current = null;
  }, [onSwipeLeft, onSwipeRight]);

  return { handleTouchStart, handleTouchEnd };
}
