/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Theme-aware tokens driven by CSS RGB channel variables in src/index.css
        carbon: {
          deep: "rgb(var(--rgb-carbon-deep) / <alpha-value>)",
          DEFAULT: "rgb(var(--rgb-carbon) / <alpha-value>)",
          elevated: "rgb(var(--rgb-carbon-elevated) / <alpha-value>)",
        },
        slate: {
          dark: "rgb(var(--rgb-slate-dark) / <alpha-value>)",
          panel: "rgb(var(--rgb-slate-panel) / <alpha-value>)",
          elevated: "rgb(var(--rgb-slate-elevated) / <alpha-value>)",
          muted: "rgb(var(--rgb-slate-muted) / <alpha-value>)",
          subtle: "rgb(var(--rgb-slate-subtle) / <alpha-value>)",
        },
        violet: {
          DEFAULT: "rgb(var(--rgb-violet) / <alpha-value>)",
          hover: "rgb(var(--rgb-violet-hover) / <alpha-value>)",
          active: "rgb(var(--rgb-violet-active) / <alpha-value>)",
          tint: "rgb(var(--rgb-violet) / 0.12)",
          border: "rgb(var(--rgb-violet) / 0.3)",
        },
        mint: {
          DEFAULT: "rgb(var(--rgb-mint) / <alpha-value>)",
          bright: "rgb(var(--rgb-mint-bright) / <alpha-value>)",
          tint: "rgb(var(--rgb-mint-bright) / 0.15)",
        },
        // Core System Aliases mapped to active theme tokens
        brand: {
          midnight: "rgb(var(--rgb-surface-deep) / <alpha-value>)",
          electric: "rgb(var(--rgb-violet) / <alpha-value>)",
          hover: "rgb(var(--rgb-violet-hover) / <alpha-value>)",
          cantaloupe: "rgb(var(--rgb-status-warning) / <alpha-value>)",
          violet: "rgb(var(--rgb-violet) / <alpha-value>)",
        },
        surface: {
          canvas: "rgb(var(--rgb-surface-canvas) / <alpha-value>)",
          deep: "rgb(var(--rgb-surface-deep) / <alpha-value>)",
          raised: "rgb(var(--rgb-surface-raised) / <alpha-value>)",
          panel: "rgb(var(--rgb-surface-panel) / <alpha-value>)",
          elevated: "rgb(var(--rgb-surface-elevated) / <alpha-value>)",
          input: "rgb(var(--rgb-surface-input) / <alpha-value>)",
        },
        border: {
          default: "rgb(var(--rgb-border-subtle) / <alpha-value>)",
          subtle: "rgb(var(--rgb-border-subtle) / <alpha-value>)",
          strong: "rgb(var(--rgb-border-strong) / <alpha-value>)",
          focus: "rgb(var(--rgb-border-focus) / <alpha-value>)",
        },
        text: {
          primary: "rgb(var(--rgb-text-primary) / <alpha-value>)",
          secondary: "rgb(var(--rgb-text-secondary) / <alpha-value>)",
          muted: "rgb(var(--rgb-text-muted) / <alpha-value>)",
          disabled: "rgb(var(--rgb-text-disabled) / <alpha-value>)",
        },
        status: {
          success: "rgb(var(--rgb-status-success) / <alpha-value>)",
          warning: "rgb(var(--rgb-status-warning) / <alpha-value>)",
          error: "rgb(var(--rgb-status-error) / <alpha-value>)",
          info: "rgb(var(--rgb-status-info) / <alpha-value>)",
          stale: "rgb(var(--rgb-status-stale) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["Noto Sans", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["Noto Sans Mono", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
