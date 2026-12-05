import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  DEFAULT_THEME,
  THEME_PALETTES,
  THEME_STORAGE_KEY,
  initializeTheme,
  useThemeStore,
} from "@/stores/themeStore";
import { ThemeToggle, ThemeSelectorCards } from "@/components/ui/ThemeToggle";
import { NetScapeLogo } from "@/components/ui/NetScapeLogo";

describe("Theme System & Light/Dark Theme Switcher", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "";
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "#EDFBF3");
    initializeTheme();
  });

  it("defaults to mint-light (Soft Mint & Pine Green) on startup when storage is empty", () => {
    expect(DEFAULT_THEME).toBe("mint-light");
    const resolved = initializeTheme();
    expect(resolved).toBe("mint-light");
    expect(useThemeStore.getState().theme).toBe("mint-light");
    expect(document.documentElement.dataset.theme).toBe("mint-light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
      THEME_PALETTES["mint-light"].canvasHex
    );
  });

  it("persists theme switching to localStorage and restores carbon-dark on re-initialization", () => {
    useThemeStore.getState().setTheme("carbon-dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("carbon-dark");
    expect(document.documentElement.dataset.theme).toBe("carbon-dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
      THEME_PALETTES["carbon-dark"].canvasHex
    );

    const restored = initializeTheme();
    expect(restored).toBe("carbon-dark");
    expect(useThemeStore.getState().theme).toBe("carbon-dark");
  });

  it("falls back to mint-light when localStorage contains an unrecognized theme key", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "invalid-theme-value");
    const restored = initializeTheme();
    expect(restored).toBe("mint-light");
    expect(document.documentElement.dataset.theme).toBe("mint-light");
  });

  it("toggles cleanly via ThemeToggle button and updates NetScapeLogo SVG palette", () => {
    const { container } = render(
      <div>
        <NetScapeLogo />
        <ThemeToggle />
      </div>
    );

    const button = screen.getByTestId("theme-toggle-button");
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector("rect")?.getAttribute("fill")).toBe("#0B4F36");

    fireEvent.click(button);
    expect(useThemeStore.getState().theme).toBe("carbon-dark");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector("rect")?.getAttribute("fill")).toBe("#0B0B10");

    fireEvent.click(button);
    expect(useThemeStore.getState().theme).toBe("mint-light");
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector("rect")?.getAttribute("fill")).toBe("#0B4F36");
  });

  it("renders both Mint Light and Carbon Dark option cards in ThemeSelectorCards", () => {
    render(<ThemeSelectorCards />);

    const mintCard = screen.getByTestId("theme-option-mint-light");
    const carbonCard = screen.getByTestId("theme-option-carbon-dark");
    expect(mintCard).toHaveAttribute("aria-pressed", "true");
    expect(carbonCard).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(carbonCard);
    expect(useThemeStore.getState().theme).toBe("carbon-dark");
    expect(carbonCard).toHaveAttribute("aria-pressed", "true");
    expect(mintCard).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(mintCard);
    expect(useThemeStore.getState().theme).toBe("mint-light");
    expect(mintCard).toHaveAttribute("aria-pressed", "true");
  });
});
