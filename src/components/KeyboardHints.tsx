'use client';

interface KeyboardHintsProps {
  visible?: boolean;
}

const shortcuts = [
  { keys: ['j', '↓'], action: 'Next draft' },
  { keys: ['k', '↑'], action: 'Previous draft' },
  { keys: ['Enter', '→'], action: 'Approve & send' },
  { keys: ['x', '←'], action: 'Reject' },
  { keys: ['e'], action: 'Edit draft' },
  { keys: ['z'], action: 'Undo last action' },
  { keys: ['Space'], action: 'Preview thread' },
  { keys: ['Esc'], action: 'Close modal' },
];

export default function KeyboardHints({ visible = true }: KeyboardHintsProps) {
  if (!visible) return null;

  return (
    <div className="hidden sm:block fixed bottom-4 left-4 z-30">
      <details className="group">
        <summary className="cursor-pointer text-sm text-gray-400 hover:text-gray-600
          flex items-center gap-1 list-none">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          Keyboard shortcuts
        </summary>

        <div className="absolute bottom-full left-0 mb-2 bg-white rounded-lg shadow-xl
          border p-3 min-w-[200px] animate-fade-in">
          <ul className="space-y-2">
            {shortcuts.map((shortcut, idx) => (
              <li key={idx} className="flex items-center justify-between gap-4 text-sm">
                <span className="text-gray-600">{shortcut.action}</span>
                <div className="flex gap-1">
                  {shortcut.keys.map((key, keyIdx) => (
                    <span key={keyIdx}>
                      {keyIdx > 0 && <span className="text-gray-400 mx-0.5">/</span>}
                      <kbd className="px-1.5 py-0.5 bg-gray-100 rounded border
                        border-gray-300 text-xs font-mono">
                        {key}
                      </kbd>
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}
