import { X, Keyboard } from "lucide-react";
import { WORKSTATION_SHORTCUTS } from "./shortcuts";

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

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
            type="button"
            onClick={onClose}
            aria-label="Close Keyboard Shortcuts"
            className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-elevated"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-2.5">
          {WORKSTATION_SHORTCUTS.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle/50 last:border-0"
            >
              <div className="min-w-0">
                <span className="text-text-secondary block">{s.description}</span>
                <span className="text-[10px] font-mono text-text-muted">{s.scope}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded border border-border-strong bg-surface-panel font-mono text-[10px] text-violet font-semibold whitespace-nowrap"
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
