# NetScape

<p align="center">
  <img src="public/icons/icon-192.svg" alt="NetScape Logo" width="64" height="64" />
</p>

<p align="center">
  <strong>Smart Map-Based Network Infrastructure Planning Workstation</strong>
</p>

<p align="center">
  Local-first, offline-capable network design, IPv4 VLSM allocation, CAPEX/OPEX/TCO estimation, 2D RF wireless coverage, Dijkstra path simulation, design comparison, and A4 PDF engineering reporting directly in your browser.
</p>

<p align="center">
  <img alt="React 18" src="https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img alt="TypeScript Strict" src="https://img.shields.io/badge/TypeScript-5.7_Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="IndexedDB Dexie" src="https://img.shields.io/badge/Storage-IndexedDB_(Dexie)-A78BFA?style=flat-square" />
  <img alt="Offline PWA" src="https://img.shields.io/badge/PWA-Offline_Capable-10B981?style=flat-square" />
</p>

<p align="center">
  <a href="#overview">Overview</a> •
  <a href="#key-features">Key Features</a> •
  <a href="#application-screenshots">Screenshots</a> •
  <a href="#architecture-overview">Architecture</a> •
  <a href="#installation-and-setup">Setup</a> •
  <a href="#demo-instructions">Demo</a> •
  <a href="#local-first-and-offline-design">Offline Design</a>
</p>

![NetScape Geographical Map Workspace](docs/assets/readme/02-map-workspace.webp)

---

## Overview

Network planning in academic and enterprise projects is often fragmented across disconnected tools: site CAD maps, separate logical topology diagrams, manual CIDR spreadsheets, standalone RF calculators, and static billing sheets. Keeping hardware positions, cable distances, IP plans, and BOM costs synchronized across design iterations is error-prone.

**NetScape** unifies these disciplines into a single, **desktop-first, local-first engineering workstation** running entirely client-side with zero backend servers:

- **Single Domain Authority:** Geographical map coordinates (`Leaflet`) and logical hierarchy diagrams (`@xyflow/react`) project from the same saved entities without overwriting each other.
- **Deterministic Engineering Calculations:** IPv4 VLSM allocation, Cost/TCO projections, 2D Log-Distance RF path loss, and Dijkstra graph routing produce reproducible results keyed by canonical SHA-256 input hashes.
- **Zero-Server Privacy & Offline Continuity:** Authored projects reside in browser IndexedDB (`Dexie.js`), heavy matrix/graph engines execute inside native Web Workers, and A4 engineering PDFs render locally via `jsPDF`.

---

## Key Features

- **Projects Dashboard & Lifecycle:** Create, open, duplicate, filter, sort (`Recent` / `Name A–Z`), and delete infrastructure projects with live design/device/link counts, plus one-click deterministic Demo Project loading and Guided Walkthroughs.
- **Geographical Map Workspace:** Project-local Azimuthal Equidistant (`AEQD`) metric frame powered by `proj4`, site boundary & material-attenuated obstacle polygons via `Leaflet-Geoman`, device placement/dragging, wired/wireless cable authoring, Map + Topology split view, and straight-line geometric distance measurement.
- **Logical Topology Editor:** Interactive node-link view built on React Flow (`@xyflow/react`) supporting independent logical arrangement, connection filtering (`All`, `Connections`, `Sim Path`, `Failures`), and synchronized element inspection.
- **IPv4 Addressing & VLSM Engine:** Validated RFC 1878 largest-first power-of-two allocation deriving network address, broadcast address, subnet mask, usable IP range, wasted hosts, and unallocated free blocks with capacity exhaustion reporting.
- **Bill of Materials & Cost Estimation:** Itemized CAPEX (hardware, slack-adjusted cabling, terminations, trenching/aerial civil work, installation labour, contingency), annual OPEX (continuous nameplate power at configurable INR/kWh tariff, maintenance rate, support, replacement reserves), and multi-year TCO with strict `partial` tracking whenever unit rates are omitted (`null`).
- **Wireless RF Coverage Analysis:** Background Web Worker evaluating 2D log-distance path loss with obstacle wall-crossing penalties across planning masks (`254` outside-mask and `255` unserved sentinel isolation), 5-tier RSSI classification, and 8-neighbour dead-zone localization.
- **Network Simulation & Failure Scenarios:** Background Web Worker executing Dijkstra shortest-path routing with deterministic lexicographic tie-breaking, equal-share bottleneck throughput allocation, propagation/transmission/processing delay breakdown, and interactive device/link failure injection.
- **Side-by-Side Design Comparison:** Read-only evaluation comparing structural diffs and directional metric deltas (CAPEX, OPEX, TCO, coverage %, dead zones, reachable flows, delivered Mbps, mean latency) with explicit per-discipline stale indicators.
- **Engineering Report Preview & Offline PDF Export:** Formatted 9-section preview and downloadable A4 vector PDF featuring cover/executive summary, itemized tables, synthetic Canvas geographical/topology/RF schematics (independent of external tiles), explicit freshness badges (`Current`, `Out of Date`, `Not Calculated`), and model disclaimers.
- **Productivity & Operational Diagnostics:** Global Command Palette (`Ctrl/Cmd+K`), Keyboard Shortcuts Modal (`?`), non-destructive 10-step Guided Demo Tour, Engineering Activity Centre (`SESSION` events + `PERSISTED` snapshots), and Read-Only Runtime Diagnostics (`Available` / `Unavailable` / `Unsupported` / `Error`).

---

## Application Screenshots

All captures below are direct `1440×900` screenshots of the running NetScape 1.1 workstation using the reference campus dataset (`IISc Science Quad`).

| 1. Projects Dashboard | 2. Geographical Map Workspace |
| :---: | :---: |
| <img src="docs/assets/readme/01-projects-dashboard.png" alt="Projects Dashboard" width="100%" /><br/>*Hybrid project launcher showing local workspace totals, search/sort controls, Guided Tour, and per-project counts.* | <img src="docs/assets/readme/02-map-workspace.webp" alt="Geographical Map Workspace" width="100%" /><br/>*Site planning boundary, physical attenuation polygons, 6 placed devices, fiber/copper links, and left authoring rail.* |

| 3. Logical Topology Editor | 4. IPv4 Addressing & VLSM |
| :---: | :---: |
| <img src="docs/assets/readme/03-logical-topology.png" alt="Logical Topology Workspace" width="100%" /><br/>*Hierarchical React Flow schematic synchronized with the active design's devices and links without mutating GPS geometry.* | <img src="docs/assets/readme/04-ipv4-vlsm-addressing.png" alt="IPv4 VLSM Addressing" width="100%" /><br/>*Descending block-size VLSM allocation showing allocated CIDR blocks, usable IP ranges, masks, broadcasts, and free blocks.* |

| 5. Bill of Materials & Cost Estimation | 6. Wireless RF Coverage Analysis |
| :---: | :---: |
| <img src="docs/assets/readme/05-cost-estimation.png" alt="Cost Estimation Workspace" width="100%" /><br/>*CAPEX, annual OPEX, 5-year TCO summary cards, category distribution charts, and itemized INR BOM breakdown.* | <img src="docs/assets/readme/06-wireless-coverage.webp" alt="Wireless RF Coverage Dock" width="100%" /><br/>*Worker-computed 2D path-loss heatmap overlay, opacity controls, 5-class RSSI breakdown, and dead-zone navigator.* |

| 7. Network Simulation & Routing | 8. Design Comparison Matrix |
| :---: | :---: |
| <img src="docs/assets/readme/07-network-simulation.png" alt="Network Simulation Workspace" width="100%" /><br/>*Dijkstra SPF flow outcomes, bottleneck capacities, latency decomposition (propagation, transmission, processing), and failure scenarios.* | <img src="docs/assets/readme/08-design-comparison.png" alt="Design Comparison View" width="100%" /><br/>*Side-by-side comparison between Baseline (`6` devices) and Alternative Design (`8` devices, `+2 APs`) showing CAPEX/OPEX/TCO deltas.* |

| 9. Engineering Report Preview | 10. Runtime Diagnostics |
| :---: | :---: |
| <img src="docs/assets/readme/09-report-preview.png" alt="Engineering Report Preview" width="100%" /><br/>*9-section print-structured technical preview with Executive Summary, freshness badges, synthetic schematics, and offline A4 PDF export.* | <img src="docs/assets/readme/10-diagnostics.png" alt="Application Settings and Diagnostics" width="100%" /><br/>*Read-only runtime diagnostics verifying IndexedDB health, storage quota usage, Web Workers, and Service Worker cache status.* |

---

## Technology Stack

Verified directly against [`package.json`](package.json):

| Category | Technology & Version | Role in NetScape |
|---|---|---|
| **UI Framework** | `react` (`18.3.1`), `react-dom` (`18.3.1`), `react-router-dom` (`6.28.0`) | Component tree and hash-based client routing (`createHashRouter`) |
| **Language & Build** | `typescript` (`~5.7.2`), `vite` (`6.0.7`) | Strict TypeScript (`strict`, `noUncheckedIndexedAccess`), ES module workers, optimized bundle |
| **Styling & Icons** | `tailwindcss` (`3.4.17`), `clsx`, `tailwind-merge`, `lucide-react` (`0.474.0`) | Carbon & Electric Violet UI design system and engineering iconography |
| **State Management** | `zustand` (`5.0.3`) | Non-persisted runtime projections (`designStore`, `analysisStore`, `editorStore`, `activityStore`, `prefsStore`) |
| **Local Persistence** | `dexie` (`4.4.7`) | Transactional IndexedDB persistence (`projects`, `designs`, `devices`, `links`, `subnets`, `obstacles`, `analysisCache`, `analysisBlobs`) |
| **Geospatial & Topology** | `leaflet` (`1.9.4`), `@geoman-io/leaflet-geoman-free` (`2.20.5`), `proj4` (`2.22.0`), `@turf/boolean-point-in-polygon` & `@turf/helpers` (`7.4.0`), `@xyflow/react` (`12.12.1`) | Map rendering, polygon editing, WGS84 <-> AEQD local metre projection, and interactive logical graphs |
| **PDF & Reporting** | `jspdf` (`4.2.1`), `jspdf-autotable` (`5.0.9`) | Local client-side multi-page A4 report assembly and vector schematic embedding |
| **Offline & PWA** | `vite-plugin-pwa` (`0.21.1`), `workbox-window` (`7.3.0`) | App shell precaching and non-blocking prompt update flow |
| **Quality & Testing** | `vitest` (`2.1.8`), `@testing-library/react` (`16.1.0`), `fake-indexeddb` (`6.0.0`), `eslint` (`9.18.0`), `dependency-cruiser` (`16.9.0`) | Unit/integration/component testing, static lint, and architectural layer enforcement |

---

## Architecture Overview

NetScape strictly enforces one-way dependency flow checked mechanically on every build via [`.dependency-cruiser.cjs`](.dependency-cruiser.cjs):

1. **Contracts & Kernel (`contracts/`, `kernel/`)**: Pure branded types (`DeviceId`, `IPv4Cidr`, `Vec2`), canonical schemas, error codes, binary heap, deterministic rounding, and JSON helpers.
2. **Pure Core (`domain/`, `engines/`)**: Zero DOM/React/Dexie dependencies. Contains `applyCommand`, `resolveDevice`, `compareDesigns`, conformal AEQD frame projection (`localFrame.ts`), engine input builders, and the 4 pure engines (**IPv4/VLSM**, **Cost/TCO**, **Coverage**, **Simulation**).
3. **Adapters (`storage/`, `workers/`, `services/`)**: Dexie IndexedDB repositories with optimistic concurrency revision checks and evictable derived blob caches; Web Worker hosts (`coverage.worker.ts`, `simulation.worker.ts`) with cooperative cancellation; external adapters for OSM tiles and Nominatim geocoding.
4. **Application Layer (`application/`)**: Orchestrates **commit-then-project** mutations via `DesignSession`, input-hash staleness inspection via `AnalysisCoordinator`, SHA-256 hashing (`WebCryptoHashService`), `AddressingService`, `ProjectService`, and `ReportService`.
5. **UI & Stores (`app/`, `features/`, `stores/`)**: Views read disposable Zustand projections and dispatch commands strictly through application services.

```mermaid
flowchart TB
  subgraph UI["UI Layer (React + Tailwind)"]
    V["app/ & features/ Views<br/>(Map · Topology · Addressing · Cost · Sim · Compare · Report)"]
    Z["stores/ (Zustand Ephemeral Projections)"]
    V --> Z
  end

  APP["application/ Orchestration<br/>(DesignSession · ProjectService · AddressingService · ReportService · AnalysisCoordinator)"]
  UI --> APP

  subgraph ADAPTERS["Infrastructure Adapters"]
    DB["storage/ Dexie IndexedDB Repositories<br/>(Authored Entities + Analysis Blobs)"]
    WK["workers/ Web Workers<br/>(coverage.worker · simulation.worker)"]
    EXT["services/ External Adapters<br/>(OSM Tile Config · Nominatim Geocoding)"]
  end

  APP --> DB
  APP --> WK
  APP --> EXT

  subgraph CORE["Pure Core (Zero DOM / Storage / Framework Imports)"]
    DOM["domain/<br/>(applyCommand · AEQD localFrame · inputBuilders · compareDesigns)"]
    ENG["engines/<br/>(ipEngine · costEngine · coverageEngine · simulationEngine)"]
  end

  APP --> DOM
  APP --> ENG
  WK --> ENG
  CONT["contracts/ & kernel/"]
  CORE --> CONT
  ADAPTERS --> CONT
  APP --> CONT
```

---

## Engineering Workflow

1. **Create a Project:** Click **Create Project** on the Projects Dashboard, search or set coordinates, and initialize a site origin frame.
2. **Design on Geographical Map:** Draw the site planning boundary polygon, add brick/concrete/glass/drywall obstacles, place routers/switches/APs/servers from the left rail, and connect them with copper, fiber, or wireless links.
3. **Inspect Logical Topology:** Open **Topology** (or **Split View** on Map) to arrange nodes cleanly and filter active connections, simulation paths, or failure indicators without altering GPS coordinates.
4. **Allocate IPv4 Subnets:** Open **Addressing**, enter a canonical parent CIDR block (e.g., `192.168.0.0/16` or `10.10.0.0/16`), add host requirements with serving switches/routers, and execute VLSM allocation.
5. **Estimate CAPEX, OPEX & TCO:** Open **Cost**, review equipment/cable/civil/labour/electricity assumptions in INR, and calculate multi-year TCO.
6. **Analyze Wireless Coverage:** Open **Coverage** from the header (opens inspector panel on Map), run background 2D RF path-loss calculation, inspect RSSI heatmap classes, and focus on dead zones.
7. **Simulate Flows & Failures:** Open **Simulation**, run Shortest-Path routing on Baseline Normal and custom Device/Link Failure scenarios to inspect delivered throughput, congestion, and hop-by-hop latency.
8. **Compare Alternative Designs:** Duplicate the baseline into an alternative variation, adjust AP placement or links, recalculate analyses, and open **Compare** for side-by-side deltas.
9. **Export Engineering Report:** Open **Report** to inspect the 9-section preview (with explicit freshness notices) and click **Download PDF** for an offline A4 document.

---

## Installation and Setup

### Prerequisites

- **Node.js:** `v24.x` LTS (configured via [`.node-version`](.node-version) / [`.nvmrc`](.nvmrc))
- **Package Manager:** `npm`
- **Browser:** Modern Chromium-based browser (Chrome/Edge 115+), Firefox (115+), or Safari (16.4+) with IndexedDB and Web Workers enabled

### Commands

```bash
# 1. Clone the repository
git clone <repository-url>
cd NetScape

# 2. Install exact dependencies from package-lock.json
npm ci

# 3. Start local development server
npm run dev

# 4. Run full verification suite (typecheck, lint, unit/integration tests, dependency boundaries, production build)
npm run check:full

# 5. Build and preview the production PWA build locally (required to test Service Worker offline mode)
npm run build
npm run preview
```

> **Verification Scripts (from [`package.json`](package.json)):**
> `npm run typecheck` · `npm run lint` · `npm test` · `npm run deps:check` · `npm run check` · `npm run check:full`

---

## Demo Instructions

To explore NetScape immediately without building a site from scratch:

1. Start the app (`npm run dev` or `npm run preview`) and open it in your browser.
2. On the **Projects Dashboard**, choose either:
   - **Load Demo Project**: Creates and opens the deterministic `DEMO: Engineering Campus Workstation` (IISc Science Quad, 6 devices, 5 links, 2 attenuation obstacles, 3 VLSM subnets) directly in an isolated IndexedDB record (never modifying existing user projects).
   - **Guided Tour**: Opens the demo workstation accompanied by an interactive **10-step walkthrough** covering Map, Topology, Addressing, Cost, Coverage, Simulation, Comparison, and Reporting.
3. Press **`Ctrl+K`** (or **`Cmd+K`** on macOS) anywhere to open the **Command Palette**, press **`?`** outside text inputs for the **Keyboard Shortcuts** sheet, or open the **History** icon in the top bar for the **Engineering Activity Centre**.

---

## Local-First and Offline Design

NetScape stores all project entities (`projects`, `mapRegions`, `designs`, `devices`, `links`, `subnets`, `obstacles`, `deviceCatalog`) and derived caches (`analysisCache`, `analysisBlobs`) in browser IndexedDB (`netscape` DB via Dexie). Quota-recovery cleanup (`clearDerivedCache`) purges only reproducible analysis blobs/caches while preserving user-authored network geometry.

| Capability | Offline Behavior (After 1st Load & SW Precache) | Online Dependency |
|---|---|---|
| **App Shell, UI & Workers** | **Fully Available Offline** — Served from Workbox precache (19 entries including JS/CSS/workers/icons) | Initial download & explicit user-confirmed update check |
| **Project Load, Edit, Save & Undo-Safe Commit** | **Fully Available Offline** — Transactional IndexedDB storage & reload persistence | None |
| **IPv4/VLSM, Cost/TCO, RF Coverage, Dijkstra Simulation, Comparison & A4 PDF Export** | **Fully Available Offline** — Pure TypeScript engines, Web Workers, synthetic Canvas schematics, and `jsPDF` | None |
| **Geographical Basemap Street Tiles & Address Search** | **Best-Effort Fallback** — Map seamlessly renders an engineered dark grid canvas when external tile servers are offline | OpenStreetMap tile endpoints & Nominatim geocoding (intentionally excluded from bulk offline caching per tile usage terms) |

---

## Project Structure

```text
NetScape/
├── .github/workflows/ci.yml        # Automated typecheck, lint, vitest, depcruise, and build workflow
├── public/                         # Favicon and PWA Vector SVG icons (#121218 / #A78BFA)
├── docs/                           # Architecture baselines, implementation plans, completion reports & README/QA assets
├── src/
│   ├── app/                        # AppShell, HashRouter, ErrorBoundary, NotFound
│   ├── application/                # DesignSession, ProjectService, AddressingService, ReportService, AnalysisCoordinator
│   ├── components/ui/              # Shared Carbon/Violet UI primitives & NetScapeLogo
│   ├── contracts/                  # Frozen TypeScript entity shapes, commands, engine contracts & defaults
│   ├── demo/                       # Isolated deterministic DEMO Engineering Campus fixture
│   ├── domain/                     # Pure applyCommand, resolveDevice, AEQD projection, structural comparison, input builders
│   ├── engines/                    # Pure IPv4/VLSM, Cost/TCO, 2D RF Coverage, and Dijkstra Simulation engines
│   ├── features/                   # 8 engineering workspaces + Projects Dashboard, Catalog, Diagnostics, Shell & Guided Demo
│   ├── kernel/                     # BinaryHeap, identifiers, canonical JSON & deterministic rounding helpers
│   ├── pwa/                        # Service Worker prompt registration
│   ├── services/                   # Nominatim geocoder & OSM tile source config
│   ├── storage/                    # Dexie schema v1, repositories, recovery pruning & built-in catalog seeding
│   ├── stores/                     # Non-persisted Zustand state stores
│   └── workers/                    # Web Worker entrypoints & WorkerClient request lifecycle
└── tests/
    ├── integration/                # End-to-end persistence, Phase 3 analysis & Stage 6 acceptance suites
    ├── unit/                       # Domain, contract, storage, worker, engine benchmark & UI feature tests
    └── vectors/                    # Normative mathematical verification test vectors
```

---

## Limitations and Future Scope

To ensure deterministic client-side execution without unverified approximations, the current NetScape 1.1 release defines clear engineering boundaries:

| Area | Current Model / Scope | Intentionally Deferred (Future Scope) |
|---|---|---|
| **RF Propagation** | 2D log-distance path loss with per-wall polygon crossing penalties | 3D ray-tracing, terrain elevation DEMs, multipath reflections, SINR/co-channel planning, automatic AP placement optimization |
| **Network Simulation** | Static graph Dijkstra shortest path, equal-share bottleneck capacity, deterministic latency sum | Packet-level discrete simulation (ns-3), M/M/1 queueing delays, dynamic OSPF/BGP/RIP convergence |
| **Addressing & Cost** | IPv4 CIDR / RFC 1878 VLSM; editable illustrative INR sample equipment & labour tariff rates | IPv6 dual-stack planning, live distributor API pricing feeds, automated tax localization |
| **Collaboration & Basemaps** | Local-first browser IndexedDB workstation; online OSM tiles + offline engineering canvas fallback | Backend multi-user sync, user authentication, PostgreSQL/PostGIS storage, licensed offline regional vector tile packages |

---

## Development Conventions

- **Architecture & Layer Boundaries:** Modules strictly obey one-way imports verified by [`dependency-cruiser`](.dependency-cruiser.cjs) (`domain/` and `engines/` stay pure; `features/` interact strictly through `application/` services and `stores/`).
- **Pre-Integration Gate:** Changes must pass `npm run check:full` (`tsc --noEmit`, `eslint .`, `vitest run`, `depcruise src`, and `tsc -b && vite build`).
