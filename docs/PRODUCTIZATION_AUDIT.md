# NetScape 1.1 — Productization & Architecture Audit

**Branch:** `integration` (`212c2cc`; release `v1.0.0` at `main` `d3cab75`)  
**Scope:** Pre-implementation audit for NetScape 1.1 Productization & Experience Upgrade  

---

## 1. Current Application Structure

- **Shell & Routing (`src/app/`)**: React Router hash router (`AppShell.tsx`, `router.tsx`) separating top-level launcher routes (`/`, `/catalog`, `/settings`, `/projects/:projectId`, `/projects/:projectId/designs`) from full-viewport workbench routes (`/projects/:projectId/designs/:designId/{map,topology,addressing,cost,simulation,report}` and `/projects/:projectId/compare`).
- **Contracts & Kernel (`src/contracts/`, `src/kernel/`)**: Strictly typed domain, command, comparison, worker, storage, and report contracts plus deterministic math/ID/rounding utilities (`BinaryHeap`, `roundToDecimals`, canonical JSON).
- **Domain (`src/domain/`)**: Pure domain command reducer (`applyCommand.ts`), AEQD local metric frame (`localFrame.ts`), catalog resolver (`resolveDevice.ts`), input builders (`buildCostEngineInput`, `buildCoverageEngineInput`, `buildSimulationEngineInput`, `buildVlsmEngineInput`), and structural design comparison (`compareDesigns.ts`).
- **Engineering Engines & Workers (`src/engines/`, `src/workers/`)**: Pure deterministic engines (`ipEngine`, `costEngine`, `coverageEngine`, `simulationEngine`), `coverage.worker.ts`, `simulation.worker.ts`, and `WorkerClient.ts` with request cancellation/stamping.
- **Persistence & Application (`src/storage/`, `src/application/`, `src/services/`)**: Dexie IndexedDB (`NetScapeDatabase`, `DexieRepositories`, `seedBuiltinCatalog`), `DefaultDesignSession`, `DefaultProjectService`, `DefaultAnalysisCoordinator`, `DefaultAddressingService`, `DefaultReportService`, Nominatim geocoding, and OSM tile config.
- **Feature Views & UI (`src/features/`, `src/components/ui/`, `src/stores/`)**: Zustand stores (`projectStore`, `designStore`, `analysisStore`, `editorStore`, `prefsStore`) driving `ProjectsView`, `MapWorkspaceView`, `TopologyView`, `AddressingView`, `CostView`, `SimulationView`, `ComparisonView`, `ReportView`, plus `WorkbenchHeader`, `WorkbenchInspector`, `AnalysisStatusStrip`, and `CommandPalette`.

---

## 2. Existing Features & Reusable Components

- **Shared Shell & Chrome:** `WorkbenchHeader`, `AnalysisStatusStrip`, `CommandPalette`, `UpdatePrompt`, `ProjectSettingsModal`.
- **Shared Primitives:** `Button`, `Badge`, `Card`, `Input` (`src/components/ui/`), plus Tailwind tokens in `tailwind.config.js` implementing **Carbon & Electric Violet** (`#0B0B10`, `#121218`, `#1A1A24`, `#242430`, `#30303D`, `#A78BFA`, `#B9A4FF`, `#EAEAF2`, `#858596`).
- **Interactive Modules:**
  - `MapCanvas` + `DevicePalette` + `WorkbenchInspector`: Leaflet + Geoman boundary/obstacle polygon drawing, 4 device types, link drafting, selection, RF coverage overlay toggle/opacity.
  - `TopologyCanvas` + `DeviceTopologyNode`: React Flow logical graph synced from `aggregate.design.logicalLayout`.
  - `AddressingView`, `CostView`, `SimulationView`, `ComparisonView`, `ReportView`: All functional local-first analysis modules and client-side PDF synthesis (`pdfGenerator.ts` + `schematicRenderer.ts`).

---

## 3. Visual Inconsistencies & Development-Era Remnants

1. **`AppShell.tsx` Phase 0 Banner:** Lines 151–165 still display an amber `Phase 0` warning badge with `"Engineering Foundation Active — Pure local-first client architecture with Dexie IndexedDB persistence."` and `"HashRouter • Web Workers • Zero Cloud Dependencies"`.
2. **Legacy Brand Palette in Icons & Meta (`public/` & `index.html` & `pdfGenerator.ts`):**
   - `public/favicon.svg`, `public/icons/icon-192.svg`, `public/icons/icon-512.svg` still use legacy colors (`#02070A` Midnight Black, `#0297DE` Electric Blue, `#FC734D` Cantaloupe).
   - `index.html` `<meta name="theme-color" content="#02070A" />` uses legacy `#02070A` instead of Carbon `#121218`.
   - `src/features/reports/pdfGenerator.ts` uses `#02070A` and `#0297DE` banner/rule colors.
3. **Header / Shell Inconsistency on `/compare`:** `ComparisonView.tsx` omits `WorkbenchHeader` and `AnalysisStatusStrip`, rendering a standalone header bar without workspace navigation tabs or `Ctrl+K` command palette trigger.
4. **Placeholder Component Naming & Unused Files:** `CatalogPlaceholder`, `SettingsPlaceholder`, `ProjectRedirectPlaceholder`, `ProjectDesignsPlaceholder` still carry `*Placeholder` component names, and dead Phase 0 placeholder files (`ProjectsPlaceholder.tsx`, `MapWorkspacePlaceholder.tsx`, etc.) remain in `src/features/`.
5. **Version Discrepancy (`integration` vs `main`):** `package.json` on `integration` is `"0.1.0"` while `main` (`d3cab75`) was bumped to `"1.0.0"` in `6968dd6`.

---

## 4. Usability & Productization Deficiencies

1. **Projects Launcher (`ProjectsView.tsx`):** Shows `"IndexedDB: Active • Zero Sync Required"` developer text, lacks multi-project summary overview cards (total projects, total designs, total devices, most recent update) computed from Dexie, and does not show design/device/link counts per project card.
2. **Settings / Diagnostics (`SettingsPlaceholder.tsx`):** Displays hardcoded `"HEALTHY"` and `"Active (Coverage & Sim)"` strings rather than real browser runtime checks (`indexedDB`, `navigator.storage.estimate()`, `Worker`, `navigator.serviceWorker`, `navigator.onLine`), and lacks an **About NetScape** section.
3. **Contextual Guidance:** Several workspaces disable actions or show terse messages without guiding the user to the prerequisite step (e.g., Simulation with missing flows or unassigned serving devices, Cost with missing unit prices, Report with uncomputed sections).
4. **Map & Topology Productivity:**
   - Map lacks a geometric straight-line / multi-segment distance measurement tool (clearly labeled geometric only).
   - Topology does not highlight calculated simulation paths, failed devices/links, or connected neighbors from existing simulation/design data.
5. **Command Palette (`CommandPalette.tsx`) & Shortcuts:** Missing project/engineering actions (Run Coverage, Run Simulation, Recalculate Cost, Open Compare, Export PDF) with clear disabled explanations when not inside a design context, plus a keyboard shortcut reference modal.
6. **Guided Demo Mode & Activity Centre:** No interactive guided walkthrough over the existing `loadDemoProject` fixture, and no unified Activity / Diagnostics surface showing real `analysisStore` states and `designStore` save/error status.
7. **PDF Report Formatting (`pdfGenerator.ts`):** Section header status badges overlap section titles (`setFontSize(9)` called prior to `getTextWidth(title)`), and wrapped disclaimers use a fixed `4` mm Y-increment instead of line-count height calculation.

---

## 5. Engineering Risks & Architectural Boundaries

- **Immutable Boundaries (Zero Unapproved Changes):** Dexie schema (`NetScapeDatabase`), domain data contracts, domain command semantics, IP/Cost/Coverage/Simulation algorithms, Worker contracts, and `HashRouter` route paths must remain intact.
- **No Synthetic Telemetry / Fake Freshness:** Project cards, diagnostics, Activity Centre, Comparison, and PDF reports must reflect true indexedDB/store state and hashes without fabricating metrics.
- **OSM / Nominatim Policy:** No bulk tile caching or autocomplete geocoding changes.

---

## 6. Recommended Implementation Order

1. **Stage 1 — Product Identity & Cleanup:** Remove Phase 0 banner, update `favicon.svg` / `icon-192.svg` / `icon-512.svg` / `theme-color`, add branded loading experience & **About NetScape** in Settings, unify `ComparisonView` with `WorkbenchHeader` + `AnalysisStatusStrip`.
2. **Stage 2 — Projects Dashboard:** Upgrade `ProjectsView.tsx` to "Your Network Workspace" with compact real aggregate counts (projects, designs, devices, links per card), recent modified ordering, and rich onboarding empty state.
3. **Stage 3 — Engineering Workbench Refinement:** Add contextual next-action guidance banners, geometric distance measurement tool in `MapCanvas` / `DevicePalette` (transient UI state only, clearly labeled geometric), topology path/failure visualization overlay using existing `simulationRecord` + selected scenario, and check `ComparisonView` stale cost visibility + `demoProject` consistency.
4. **Stage 4 — Productivity & Experience:** Upgrade `CommandPalette`, add keyboard shortcuts + shortcut reference dialog, interactive Guided Demo Mode tour, transient Engineering Activity panel, and real runtime Diagnostics in Settings.
5. **Stage 5 — Report & PDF Refinement:** Fix `pdfGenerator.ts` badge X-offset measurement, dynamic wrapped disclaimer spacing, cover/brand Carbon & Electric Violet styling, and explicit stale/partial warnings without altering numeric calculations.
6. **Stage 6 — Final QA & Regression:** Verify `npm run check:full`, 1366×768 and 1920×1080 responsive browser QA, offline reload & PDF generation, and publish `NETSCAPE_1_1_COMPLETION_REPORT.md` + updated `NETSCAPE_1_1_DEFECT_REGISTER.md`.
