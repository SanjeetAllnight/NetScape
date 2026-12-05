import { create } from "zustand";

export type ThemeId = "mint-light" | "carbon-dark";

export const DEFAULT_THEME: ThemeId = "mint-light";
export const THEME_STORAGE_KEY = "netscape.theme";

export interface ThemePalette {
  id: ThemeId;
  label: string;
  shortLabel: string;
  description: string;
  isDark: boolean;
  canvasHex: string;
  surfaceHex: string;
  surfacePanelHex: string;
  surfaceElevatedHex: string;
  borderSubtleHex: string;
  borderStrongHex: string;
  accentHex: string;
  accentHoverHex: string;
  accentActiveHex: string;
  accentFgHex: string;
  mintHex: string;
  mintBrightHex: string;
  textPrimaryHex: string;
  textSecondaryHex: string;
  textMutedHex: string;
  statusSuccessHex: string;
  statusWarningHex: string;
  statusErrorHex: string;
  statusInfoHex: string;
  statusFiberHex: string;
  terminationChartHex: string;
}

export const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  "mint-light": {
    id: "mint-light",
    label: "Soft Mint & Pine Green",
    shortLabel: "Mint Light",
    description: "Bright soft-mint workstation canvas with deep pine green accents",
    isDark: false,
    canvasHex: "#EDFBF3",
    surfaceHex: "#FFFFFF",
    surfacePanelHex: "#F4FCF7",
    surfaceElevatedHex: "#DDF5E8",
    borderSubtleHex: "#B5E2CA",
    borderStrongHex: "#7EC5A0",
    accentHex: "#0B4F36",
    accentHoverHex: "#0E6344",
    accentActiveHex: "#083D2A",
    accentFgHex: "#FFFFFF",
    mintHex: "#059669",
    mintBrightHex: "#2EE59D",
    textPrimaryHex: "#073021",
    textSecondaryHex: "#2F5E49",
    textMutedHex: "#47735F",
    statusSuccessHex: "#059669",
    statusWarningHex: "#B45309",
    statusErrorHex: "#DC2626",
    statusInfoHex: "#0284C7",
    statusFiberHex: "#D97706",
    terminationChartHex: "#0F766E",
  },
  "carbon-dark": {
    id: "carbon-dark",
    label: "Carbon & Electric Violet",
    shortLabel: "Carbon Dark",
    description: "High-contrast dark engineering canvas with electric violet accents",
    isDark: true,
    canvasHex: "#121218",
    surfaceHex: "#242430",
    surfacePanelHex: "#242430",
    surfaceElevatedHex: "#30303D",
    borderSubtleHex: "#2A2A38",
    borderStrongHex: "#3E3E50",
    accentHex: "#A78BFA",
    accentHoverHex: "#B9A4FF",
    accentActiveHex: "#9065F7",
    accentFgHex: "#0B0B10",
    mintHex: "#10B981",
    mintBrightHex: "#34D399",
    textPrimaryHex: "#EAEAF2",
    textSecondaryHex: "#858596",
    textMutedHex: "#6B6B7E",
    statusSuccessHex: "#10B981",
    statusWarningHex: "#F59E0B",
    statusErrorHex: "#EF4444",
    statusInfoHex: "#38BDF8",
    statusFiberHex: "#F59E0B",
    terminationChartHex: "#818CF8",
  },
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return value === "mint-light" || value === "carbon-dark";
}

export function readStoredTheme(): ThemeId {
  if (typeof window === "undefined") {
    return DEFAULT_THEME;
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(raw) ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function writeStoredTheme(theme: ThemeId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export function applyThemeToDom(theme: ThemeId): void {
  if (typeof document === "undefined") return;
  const palette = THEME_PALETTES[theme];
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle("dark", palette.isDark);
  root.style.colorScheme = palette.isDark ? "dark" : "light";

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", palette.canvasHex);
  }
}

export interface ThemeStoreState {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  toggleTheme: () => void;
}

const initialTheme = readStoredTheme();

export const useThemeStore = create<ThemeStoreState>((set, get) => ({
  theme: initialTheme,
  setTheme: (theme: ThemeId) => {
    writeStoredTheme(theme);
    applyThemeToDom(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next: ThemeId = get().theme === "mint-light" ? "carbon-dark" : "mint-light";
    get().setTheme(next);
  },
}));

/**
 * Synchronizes the DOM root and Zustand theme store with localStorage (defaulting to mint-light).
 * Safe to invoke multiple times and in test setup.
 */
export function initializeTheme(): ThemeId {
  const resolved = readStoredTheme();
  applyThemeToDom(resolved);
  useThemeStore.setState({ theme: resolved });
  return resolved;
}
