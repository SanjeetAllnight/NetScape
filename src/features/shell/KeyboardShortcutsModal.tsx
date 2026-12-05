import { X, Keyboard } from "lucide-react";

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ["Ctrl / ⌘", "K"], description: "Open Command Palette" },
  { keys: ["?"], description: "Open Keyboard Shortcuts Reference" },
  { keys: ["Esc"], description: "Close active modal / Cancel drawing tool" },
  { keys: ["Enter"], description: "Finish polygon boundary or obstacle while drawing" },
  { keys: ["↑ / ↓"], description: "Navigate items inside Command Palette" },
];

export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts Reference"
    >
      <div
        className="w-full max-w-md rounded-xl bg-surface-raised border border-border-strong shadow-2xl overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-border-subtle flex items-center justify-between bg-surface-panel/70">
          <div className="flex items-center gap-2 font-semibold text-text-primary">
            <Keyboard className="w-4 h-4 text-violet" />
            <span>Keyboard Shortcuts</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-elevated"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-2.5">
          {SHORTCUTS.map((s) => (
            <div
              key={s.description}
              className="flex items-center justify-between py-1.5 border-b border-border-subtle/50 last:border-0"
            >
              <span className="text-text-secondary">{s.description}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded border border-border-strong bg-surface-panel font-mono text-[10px] text-violet font-semibold"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
