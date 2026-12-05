# NetScape 1.1 — Staged Implementation Plan

**Target Branch:** `integration` (without merging to `main`, pushing, or tagging)  
**Architecture Authority:** `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATA_MODEL_AND_CONTRACTS.md`, `docs/PRODUCTIZATION_AUDIT.md`

---

## Stage 1 — Product Identity & Development UI Cleanup
- **Goals:** Remove all dev-era banners (`Phase 0`, `Engineering Foundation Active`), update `index.html` theme-color and `public/` SVG icons/favicon to Carbon & Electric Violet (`#121218` / `#A78BFA`), add **About NetScape** section in Settings, unify `ComparisonView` under `WorkbenchHeader` + `AnalysisStatusStrip`, and update `router.test.tsx`.
- **Gate 1:** `npm run check` passes; zero "Phase 0" remnants on `/` or workspaces.

## Stage 2 — Projects Dashboard (`ProjectsView.tsx`)
- **Goals:** Upgrade header to `"Your Network Workspace"` / `"Plan, design and evaluate network infrastructure projects"`, load real per-project summary stats (total projects, designs, devices, links, last modified date) cleanly via `projectService` / `repos`, add compact overview strip and recent project timestamps, keep Create/Duplicate/Delete + Demo Launcher and rich empty state.
- **Gate 2:** Projects persist cleanly across reloads; stats match Dexie truth; `npm run check` passes.

## Stage 3 — Engineering Workbench Refinement
- **Goals:**
  - Contextual prerequisite guidance banners across Map/Coverage, Simulation, Cost, Comparison, and Report.
  - Compact transient geometric measurement tool in `MapCanvas` + `DevicePalette` (multi-segment straight-line metric measurement using L.LatLng `distanceTo`, labeled *"Geometric measurement — not cable route"*).
  - Topology visualization highlights in `TopologyCanvas` / `TopologyView`: highlight selected device neighbors, highlight active simulation flow path, highlight failed nodes/links from selected simulation scenario, and reset mode — strictly reading existing store/simulation state.
  - Surface stale analysis badges & quick re-run buttons in `ComparisonView` (fixing DEF-01 without breaking read-only comparison semantics).
- **Gate 3:** Measurement, topology highlights, contextual guidance, and Comparison stale/re-run behavior verified in unit tests and browser.

## Stage 4 — Productivity & Application Experience
- **Goals:**
  - Upgrade `CommandPalette.tsx`: Navigation, Project actions, and context-aware Engineering actions (with clear disabled reasons when outside a design).
  - Safe global keyboard shortcuts + Keyboard Shortcuts modal (`?` or palette trigger) without overriding standard browser shortcuts.
  - Skippable **Guided Demo Mode** walkthrough docked/floating card stepping users through Demo Campus -> Map -> Topology -> Addressing -> Cost -> Coverage -> Simulation -> Compare -> Report using real workspace routes.
  - Transient **Engineering Activity** drawer/panel showing live `analysisStore` statuses, recent runs, errors, and `designStore` save states.
  - Real read-only **Diagnostics** panel in Settings checking actual `indexedDB`, `navigator.storage.estimate()`, `Worker`, `navigator.serviceWorker`, `navigator.onLine`, and viewport specs.
- **Gate 4:** All palette commands, shortcuts, demo walkthrough, activity status, and diagnostics reflect real browser/store state cleanly.

## Stage 5 — Professional Report & PDF Refinement
- **Goals:** Fix overlapping status badges (`doc.setFontSize(14)` before `getTextWidth(title)` or right-aligned pill), fix dynamic multi-line disclaimer vertical spacing (`doc.splitTextToSize`), apply clean Carbon & Electric Violet report styling, add concise Executive Summary metrics card using actual `ReportModel` values, preserve all stale/partial/incomplete warnings.
- **Gate 5:** Report unit tests (`tests/unit/features/reports.test.tsx`) pass; generated PDF has zero clipped or overlapping text when inspected via `pdftotext` / browser.

## Stage 6 — Final Application Polish, Verification & QA
- **Goals:** Run `npm run check:full`, test responsive behavior (`1366x768`, `1920x1080`), offline reload + editing + PDF synthesis in headless Chrome, capture verification evidence, and author `docs/NETSCAPE_1_1_COMPLETION_REPORT.md` + finalize `docs/NETSCAPE_1_1_DEFECT_REGISTER.md`.
