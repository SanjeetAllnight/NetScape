import { Moon, Sun, Check } from "lucide-react";
import { THEME_PALETTES, useThemeStore, type ThemeId } from "@/stores/themeStore";

interface ThemeToggleProps {
  /** Compact icon-only styling when header horizontal space is tight */
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const isDark = theme === "carbon-dark";
  const nextPalette = isDark ? THEME_PALETTES["mint-light"] : THEME_PALETTES["carbon-dark"];
  const currentPalette = THEME_PALETTES[theme];

  return (
    <button
      type="button"
      onClick={toggleTheme}
      data-testid="theme-toggle-button"
      aria-label={`Switch theme to ${nextPalette.label}`}
      aria-pressed={isDark}
      title={`Current theme: ${currentPalette.label}. Click to switch to ${nextPalette.label}.`}
      className={`inline-flex items-center gap-1.5 rounded border border-border-subtle bg-surface-panel hover:bg-surface-elevated hover:border-border-strong text-text-secondary hover:text-text-primary transition-colors whitespace-nowrap shrink-0 ${
        compact ? "p-1.5" : "px-2 py-1 text-[11px] font-medium"
      }`}
    >
      {isDark ? (
        <Sun className="w-3.5 h-3.5 text-violet shrink-0" />
      ) : (
        <Moon className="w-3.5 h-3.5 text-violet shrink-0" />
      )}
      {!compact && (
        <span className="hidden lg:inline">{currentPalette.shortLabel}</span>
      )}
    </button>
  );
}

const THEME_ORDER: ThemeId[] = ["mint-light", "carbon-dark"];

export function ThemeSelectorCards() {
  const activeTheme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {THEME_ORDER.map((id) => {
        const palette = THEME_PALETTES[id];
        const isSelected = activeTheme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            data-testid={`theme-option-${id}`}
            aria-pressed={isSelected}
            className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-3 ${
              isSelected
                ? "border-violet bg-violet/10 ring-1 ring-violet/40"
                : "border-border-subtle bg-surface-panel hover:border-border-strong hover:bg-surface-elevated"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs text-text-primary">
                    {palette.label}
                  </span>
                  {id === "mint-light" && (
                    <span className="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded bg-mint/15 text-mint border border-mint/30">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-text-muted mt-0.5 leading-snug">
                  {palette.description}
                </p>
              </div>
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                  isSelected
                    ? "bg-violet border-violet text-carbon-deep"
                    : "border-border-strong bg-surface-raised"
                }`}
              >
                {isSelected && <Check className="w-3 h-3" />}
              </span>
            </div>

            {/* Palette Swatches */}
            <div className="flex items-center gap-2">
              <span
                className="w-6 h-4 rounded border border-black/15"
                style={{ backgroundColor: palette.canvasHex }}
                title={`Canvas ${palette.canvasHex}`}
              />
              <span
                className="w-6 h-4 rounded border border-black/15"
                style={{ backgroundColor: palette.surfaceHex }}
                title={`Surface ${palette.surfaceHex}`}
              />
              <span
                className="w-6 h-4 rounded border border-black/15"
                style={{ backgroundColor: palette.accentHex }}
                title={`Primary ${palette.accentHex}`}
              />
              <span
                className="w-6 h-4 rounded border border-black/15"
                style={{ backgroundColor: palette.mintBrightHex }}
                title={`Highlight ${palette.mintBrightHex}`}
              />
              <span className="ml-auto font-mono text-[10px] text-text-muted">
                {palette.accentHex}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
