/**
 * Shared Keyboard Shortcut Metadata & Editable-Field Guard.
 * Ensures shortcuts never hijack keystrokes inside text inputs, textareas,
 * selects, or contentEditable regions unless explicitly safe.
 */

export interface ShortcutDefinition {
  id: string;
  keys: string[];
  description: string;
  scope: string;
}

export const WORKSTATION_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: "command-palette",
    keys: ["Ctrl / Cmd", "K"],
    description: "Open or toggle the global Command Palette",
    scope: "Global",
  },
  {
    id: "shortcuts-help",
    keys: ["?"],
    description: "Show or hide Keyboard Shortcuts Reference",
    scope: "Global (outside inputs)",
  },
  {
    id: "escape-dismiss",
    keys: ["Esc"],
    description: "Dismiss active palette, modal, or drawing tool",
    scope: "Global",
  },
  {
    id: "palette-nav",
    keys: ["↑", "↓", "Enter"],
    description: "Move through Command Palette results and execute",
    scope: "Command Palette",
  },
  {
    id: "polygon-finish",
    keys: ["Enter"],
    description: "Finish drawing active boundary or obstacle polygon",
    scope: "Map Workspace",
  },
];

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as HTMLElement;
  const tagName = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") {
    return true;
  }
  if (el.isContentEditable) {
    return true;
  }
  if (typeof el.closest === "function" && el.closest('[contenteditable="true"]')) {
    return true;
  }
  return false;
}
