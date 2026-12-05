import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import "fake-indexeddb/auto";
import { NetScapeDatabase } from "@/storage/database";
import { DexieRepositories } from "@/storage/repositories/dexieRepositories";
import { seedBuiltinCatalog } from "@/storage/seed";
import { DefaultProjectService } from "@/application/services/ProjectService";
import { DefaultDesignSession } from "@/application/session/DesignSession";
import { DefaultAnalysisCoordinator } from "@/application/analysisCoordinator";
import { DefaultAddressingService } from "@/application/services/AddressingService";
import { DefaultReportService } from "@/application/services/ReportService";
import { attachActivityTracker } from "@/application/activityTracker";
import { setApplicationContainer, type ApplicationContainer } from "@/application/container";
import { openOrCreateDemoProject } from "@/demo/demoProject";
import { useDesignStore } from "@/stores/designStore";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useEditorStore } from "@/stores/editorStore";
import { useActivityStore } from "@/stores/activityStore";
import { AppShell } from "@/app/AppShell";
import { CommandPalette } from "@/features/shell/CommandPalette";
import { ActivityCentreModal } from "@/features/shell/ActivityCentreModal";
import { GuidedDemoTour } from "@/features/demo/GuidedDemoTour";
import { SettingsPlaceholder } from "@/features/settings/SettingsPlaceholder";
import { makeGeoPoint } from "@/domain/geo/localFrame";

describe("Stage 4 — Productivity Capabilities (Command Palette, Shortcuts, Demo, Activity, Diagnostics)", () => {
  let db: NetScapeDatabase;
  let repos: DexieRepositories;
  let projectService: DefaultProjectService;
  let session: DefaultDesignSession;
  let coordinator: DefaultAnalysisCoordinator;
  let container: ApplicationContainer;
  let detachTracker: () => void;

  const ROUTER_CAT_ID = "cat_550e8400-e29b-41d4-a716-446655440001" as never;

  beforeEach(async () => {
    db = new NetScapeDatabase(`test-stage4-${Date.now()}-${Math.random()}`);
    repos = new DexieRepositories(db);
    await seedBuiltinCatalog(db);

    projectService = new DefaultProjectService(repos);
    session = new DefaultDesignSession(repos);

    const hashService = {
      hashCanonical: async (value: unknown) => {
        const text = JSON.stringify(value);
        let h = 0;
        for (let i = 0; i < text.length; i++) {
          h = (h << 5) - h + text.charCodeAt(i);
          h |= 0;
        }
        return `hash_${Math.abs(h).toString(16).padStart(16, "0")}` as never;
      },
    };

    const dummyWorkerClient = {
      run: () => ({ requestId: "dummy", result: Promise.resolve({} as never) }),
      cancel: async () => {},
      dispose: () => {},
    };

    coordinator = new DefaultAnalysisCoordinator(repos, dummyWorkerClient as never, hashService);
    detachTracker = attachActivityTracker(session);

    container = {
      db,
      repos,
      workerClient: dummyWorkerClient as never,
      hashService,
      sessionManager: {} as never,
      designSession: session,
      projectService,
      addressingService: new DefaultAddressingService(repos, session),
      reportService: new DefaultReportService(repos, coordinator),
      geocodingService: {} as never,
      tileSourceConfig: {} as never,
      analysisCoordinator: coordinator,
      dispose: () => {
        detachTracker();
        db.close();
      },
    };

    setApplicationContainer(container);
    useDesignStore.getState().reset();
    useAnalysisStore.getState().resetAnalyses();
    useEditorStore.getState().resetEditor();
    useActivityStore.getState().clearSessionActivity();
  });

  afterEach(() => {
    detachTracker();
    setApplicationContainer(null);
    db.close();
    vi.restoreAllMocks();
  });

  it("1. Command Palette filters commands, navigates with ArrowDown/Enter, executes actions, and explains disabled actions", async () => {
    const onClose = vi.fn();
    const onOpenShortcuts = vi.fn();

    // Outside any design context -> workspace commands & actions show explicit disabled explanation
    render(
      <MemoryRouter initialEntries={["/"]}>
        <CommandPalette isOpen={true} onClose={onClose} onOpenShortcuts={onOpenShortcuts} />
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText("Search commands");
    expect(screen.getAllByText(/Unavailable: Open a project design workspace first/i).length).toBeGreaterThanOrEqual(1);

    // Disabled navigation command does not execute when clicked
    const mapOption = screen.getByRole("option", { name: /Geographic Map Workspace/i });
    expect(mapOption).toBeDisabled();
    fireEvent.click(mapOption);
    expect(onClose).not.toHaveBeenCalled();

    // Filter for Coverage -> ArrowDown/ArrowUp moves aria-selected between options
    fireEvent.change(searchInput, { target: { value: "Coverage" } });
    const covOpts = screen.getAllByRole("option");
    expect(covOpts.length).toBeGreaterThanOrEqual(2);
    expect(covOpts[0]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(searchInput, { key: "ArrowDown" });
    expect(covOpts[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(searchInput, { key: "ArrowUp" });
    expect(covOpts[0]).toHaveAttribute("aria-selected", "true");

    // Filter for shortcuts action -> enabled even outside a design -> execute via Enter
    fireEvent.change(searchInput, { target: { value: "Shortcuts" } });
    const shortcutOpt = screen.getByRole("option", { name: /Show Keyboard Shortcuts/i });
    expect(shortcutOpt).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(searchInput, { key: "Enter" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenShortcuts).toHaveBeenCalledTimes(1);

    // Filter to non-existent command -> shows helpful empty state
    fireEvent.change(searchInput, { target: { value: "xyznonexistent" } });
    expect(screen.getByText(/No commands matching/i)).toBeInTheDocument();

    // Escape dismisses palette
    fireEvent.keyDown(searchInput, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("2. Keyboard shortcuts respect editable fields (? blocked in inputs/textareas/contentEditable) and open modals outside inputs", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route
              index
              element={
                <div>
                  <input aria-label="Test text input" />
                  <textarea aria-label="Test textarea" />
                  <div aria-label="Test rich text" contentEditable suppressContentEditableWarning />
                </div>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const inputEl = screen.getByLabelText("Test text input");
    const textareaEl = screen.getByLabelText("Test textarea");
    const editableEl = screen.getByLabelText("Test rich text");

    // '?' inside editable fields must NOT trigger shortcuts modal
    fireEvent.keyDown(inputEl, { key: "?" });
    fireEvent.keyDown(textareaEl, { key: "?" });
    fireEvent.keyDown(editableEl, { key: "?" });
    expect(screen.queryByRole("dialog", { name: "Keyboard Shortcuts Reference" })).not.toBeInTheDocument();

    // '?' on document body opens Shortcuts modal
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByRole("dialog", { name: "Keyboard Shortcuts Reference" })).toBeInTheDocument();

    // Escape dismisses Shortcuts modal
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Keyboard Shortcuts Reference" })).not.toBeInTheDocument();

    // Ctrl+K opens Command Palette
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command Palette" })).toBeInTheDocument();
  });

  it("3. Guided Demo Mode isolates demo fixture from existing user projects and walks through steps honestly", async () => {
    // Create a user project first to verify it is never overwritten or modified
    const origin = makeGeoPoint(77.5946, 12.9716);
    const userCreated = await projectService.createProject({
      name: "User Production Campus",
      initialRegion: { label: "HQ", center: origin, bbox: null },
    });

    const firstDemo = await openOrCreateDemoProject(projectService, repos);
    expect(firstDemo.reusedExisting).toBe(false);
    expect(firstDemo.projectId).not.toBe(userCreated.projectId);

    // Calling again reuses the isolated DEMO project cleanly instead of modifying user projects
    const secondDemo = await openOrCreateDemoProject(projectService, repos);
    expect(secondDemo.reusedExisting).toBe(true);
    expect(secondDemo.projectId).toBe(firstDemo.projectId);

    const userProjectAfter = await repos.projects.get(userCreated.projectId);
    expect(userProjectAfter?.name).toBe("User Production Campus");

    // Open demo design into store and exercise GuidedDemoTour controls
    await session.open(firstDemo.baselineDesignId);
    useEditorStore.getState().setGuidedDemoStep(0);

    render(
      <MemoryRouter initialEntries={[`/projects/${firstDemo.projectId}/designs/${firstDemo.baselineDesignId}/map`]}>
        <Routes>
          <Route path="/projects/:projectId/designs/:designId/:tab" element={<GuidedDemoTour />} />
          <Route path="/projects/:projectId/compare" element={<GuidedDemoTour />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("region", { name: "Guided Demo Tour" })).toBeInTheDocument();
    expect(screen.getByText("1. Isolated Demo Project")).toBeInTheDocument();
    expect(screen.getByText(/Verified: DEMO: Engineering Campus Workstation/i)).toBeInTheDocument();

    // Advance Next -> Restart -> Advance to Step 9 (Compare) where only 1 design exists -> must honestly report not ready
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(screen.getByText("2. Geographical Map & Site Boundary")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Restart/i }));
    expect(screen.getByText("1. Isolated Demo Project")).toBeInTheDocument();

    for (let i = 0; i < 8; i++) {
      fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    }
    expect(screen.getByText("9. Design Comparison & Trade-Offs")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Only 1 design present/i)).toBeInTheDocument();
    });

    // Skip/Exit closes tour without touching persisted data
    fireEvent.click(screen.getByRole("button", { name: /Skip/i }));
    expect(useEditorStore.getState().guidedDemoStep).toBeNull();
    expect(await repos.projects.get(userCreated.projectId)).not.toBeNull();
  });

  it("4. Engineering Activity Centre distinguishes persisted timestamps from verified session events and handles empty state", async () => {
    const { rerender } = render(<ActivityCentreModal isOpen={true} onClose={() => {}} />);
    expect(screen.getByText(/No engineering actions recorded yet in this session/i)).toBeInTheDocument();
    expect(screen.getByText(/No project design is currently open/i)).toBeInTheDocument();

    const origin = makeGeoPoint(77.5946, 12.9716);
    const { baselineDesignId } = await projectService.createProject({
      name: "Activity Verification Project",
      initialRegion: { label: "Site A", center: origin, bbox: null },
    });
    await session.open(baselineDesignId);
    await session.dispatch({
      type: "device/add",
      catalogItemId: ROUTER_CAT_ID,
      position: origin,
    });
    await coordinator.run("cost", baselineDesignId);

    rerender(<ActivityCentreModal isOpen={true} onClose={() => {}} />);

    expect(screen.getByText("PERSISTED")).toBeInTheDocument();
    expect(screen.getByText("SESSION ONLY")).toBeInTheDocument();
    expect(screen.getByText(/Opened design session/i)).toBeInTheDocument();
    expect(screen.getByText(/Updated device inventory/i)).toBeInTheDocument();
    expect(screen.getByText(/Cost & TCO analysis completed/i)).toBeInTheDocument();
  });

  it("5. Read-Only Diagnostics accurately surfaces Available, Unsupported, Unavailable, and Error states", async () => {
    // Case A: Available IndexedDB + Unsupported storage.estimate + Available cache storage
    const originalStorage = navigator.storage;
    Object.defineProperty(navigator, "storage", { value: undefined, configurable: true });

    const { unmount } = render(<SettingsPlaceholder />);

    await waitFor(() => {
      expect(screen.getByText(/Readable \(0 projects in store\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/navigator\.storage\.estimate\(\) unsupported/i)).toBeInTheDocument();
    expect(screen.getAllByText("Unsupported").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Available").length).toBeGreaterThanOrEqual(1);
    unmount();

    // Restore navigator.storage and simulate IndexedDB error + empty cache unavailable state
    Object.defineProperty(navigator, "storage", { value: originalStorage, configurable: true });
    vi.spyOn(projectService, "listProjects").mockRejectedValueOnce(new Error("IndexedDB quota locked"));

    render(<SettingsPlaceholder />);
    await waitFor(() => {
      expect(screen.getByText("IndexedDB quota locked")).toBeInTheDocument();
    });
    expect(screen.getAllByText("Error").length).toBeGreaterThanOrEqual(1);
  });
});
