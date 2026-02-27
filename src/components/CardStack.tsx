'use client';

import { useRef, useCallback } from 'react';
import TinderCard from 'react-tinder-card';
import DraftCard from './DraftCard';
import type { Draft } from '@/types';

interface CardStackProps {
  drafts: Draft[];
  onApprove: (draft: Draft) => void;
  onReject: (draft: Draft) => void;
  onEdit: (draft: Draft) => void;
  currentIndex: number;
}

type SwipeDirection = 'left' | 'right' | 'up' | 'down';

interface TinderCardApi {
  swipe(dir?: SwipeDirection): Promise<void>;
  restoreCard(): Promise<void>;
}

export default function CardStack({
  drafts,
  onApprove,
  onReject,
  onEdit,
  currentIndex,
}: CardStackProps) {
  const cardRefs = useRef<Map<string, TinderCardApi>>(new Map());

  const handleSwipe = useCallback((direction: SwipeDirection, draft: Draft) => {
    if (direction === 'right') {
      onApprove(draft);
    } else if (direction === 'left') {
      onReject(draft);
    }
  }, [onApprove, onReject]);

  // Get visible cards (current + next 2 for stack effect)
  const visibleDrafts = drafts.slice(currentIndex, currentIndex + 3);

  if (visibleDrafts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[400px] text-gray-500">
        <svg className="w-16 h-16 mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
        </svg>
        <p className="text-lg font-medium">All caught up!</p>
        <p className="text-sm mt-1">No pending drafts to review</p>
      </div>
    );
  }

  return (
    <div className="relative h-[450px] sm:h-[500px] w-full max-w-md mx-auto">
      {/* Stack of cards (reversed so first is on top) */}
      {[...visibleDrafts].reverse().map((draft, reversedIndex) => {
        const actualIndex = visibleDrafts.length - 1 - reversedIndex;
        const isTop = actualIndex === 0;
        const scale = 1 - actualIndex * 0.03;
        const translateY = actualIndex * 8;

        return (
          <TinderCard
            key={draft.id}
            ref={(el: TinderCardApi | null) => {
              if (el) cardRefs.current.set(draft.id, el);
            }}
            onSwipe={(dir) => handleSwipe(dir, draft)}
            preventSwipe={isTop ? [] : ['up', 'down', 'left', 'right']}
            swipeRequirementType="position"
            swipeThreshold={100}
            className="absolute w-full"
          >
            <div
              style={{
                transform: `scale(${scale}) translateY(${translateY}px)`,
                transformOrigin: 'top center',
                zIndex: visibleDrafts.length - actualIndex,
              }}
              className={`transition-transform duration-200 ${!isTop ? 'pointer-events-none' : ''}`}
            >
              <DraftCard
                draft={draft}
                onApprove={() => onApprove(draft)}
                onReject={() => onReject(draft)}
                onEdit={() => onEdit(draft)}
                isActive={isTop}
              />
            </div>
          </TinderCard>
        );
      })}

      {/* Swipe indicators */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between pointer-events-none px-4">
        <div className="w-12 h-12 rounded-full bg-red-100 text-red-500 flex items-center justify-center opacity-30">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <div className="w-12 h-12 rounded-full bg-green-100 text-green-500 flex items-center justify-center opacity-30">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
      </div>

      {/* Progress indicator */}
      <div className="absolute bottom-0 left-0 right-0 flex justify-center gap-1.5 pb-2">
        {drafts.slice(0, Math.min(drafts.length, 10)).map((_, idx) => (
          <div
            key={idx}
            className={`w-2 h-2 rounded-full transition-colors ${
              idx < currentIndex
                ? 'bg-gray-300'
                : idx === currentIndex
                ? 'bg-blue-500'
                : 'bg-gray-200'
            }`}
          />
        ))}
        {drafts.length > 10 && (
          <span className="text-xs text-gray-400 ml-1">+{drafts.length - 10}</span>
        )}
      </div>
    </div>
  );
}
