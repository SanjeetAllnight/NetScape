import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  FolderPlus,
  Network,
  Copy,
  Trash2,
  Calendar,
  MapPin,
  Loader2,
  ArrowRight,
  Sparkles,
  Layers,
  Search,
  RefreshCw,
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getApplicationContainer } from "@/application/container";
import { CreateProjectModal } from "./CreateProjectModal";
import { loadDemoProject, openOrCreateDemoProject } from "@/demo/demoProject";
import { useEditorStore } from "@/stores/editorStore";
import { useActivityStore } from "@/stores/activityStore";
import type { Project } from "@/contracts/domain";

interface ProjectSummaryStats {
  designCount: number;
  deviceCount: number;
  linkCount: number;
  baselineName: string;
}

export function ProjectsView() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [statsByProject, setStatsByProject] = useState<Record<string, ProjectSummaryStats>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "name">("recent");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const container = getApplicationContainer();
      const list = await container.projectService.listProjects();
      // Sort by lastOpenedAt / updatedAt descending
      list.sort((a, b) => (b.lastOpenedAt ?? b.updatedAt ?? 0) - (a.lastOpenedAt ?? a.updatedAt ?? 0));
      setProjects(list);

      const statsEntries = await Promise.all(
        list.map(async (proj) => {
          try {
            const designs = await container.projectService.listDesigns(proj.id);
            const primary = designs.find((d) => d.isBaseline) ?? designs[0];
            const agg = primary ? await container.repos.designs.loadAggregate(primary.id) : null;
            return [
              proj.id,
              {
                designCount: designs.length,
                deviceCount: agg ? Object.keys(agg.devicesById).length : 0,
                linkCount: agg ? Object.keys(agg.linksById).length : 0,
                baselineName: primary?.name ?? "Baseline Design",
              },
            ] as const;
          } catch {
            return [
              proj.id,
              { designCount: 0, deviceCount: 0, linkCount: 0, baselineName: "Baseline Design" },
            ] as const;
          }
        })
      );
      setStatsByProject(Object.fromEntries(statsEntries));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load projects");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleCreated = (projectId: string, baselineDesignId: string) => {
    useActivityStore.getState().recordEvent({
      category: "project",
      title: "Created project",
      detail: `Created new project ${projectId}`,
    });
    navigate(`/projects/${projectId}/designs/${baselineDesignId}/map`);
  };

  const handleLoadDemo = async (startTour = false) => {
    setIsLoadingDemo(true);
    setError(null);
    try {
      const container = getApplicationContainer();
      const result = startTour
        ? await openOrCreateDemoProject(container.projectService, container.repos)
        : {
            ...(await loadDemoProject(container.projectService, container.repos)),
            reusedExisting: false,
          };
      await loadProjects();
      useActivityStore.getState().recordEvent({
        category: "project",
        title: startTour ? "Started Guided Demo Walkthrough" : "Loaded DEMO project fixture",
        detail: result.reusedExisting
          ? "Opened existing isolated DEMO Campus project"
          : "Created isolated DEMO: Engineering Campus Workstation",
      });
      if (startTour) {
        useEditorStore.getState().setGuidedDemoStep(0);
      }
      navigate(`/projects/${result.projectId}/designs/${result.baselineDesignId}/map`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load demo project");
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleDuplicate = async (project: Project) => {
    const copyName = `${project.name} (Copy)`;
    try {
      const container = getApplicationContainer();
      await container.projectService.duplicateProject({
        sourceProjectId: project.id,
        name: copyName,
      });
      useActivityStore.getState().recordEvent({
        category: "project",
        title: "Duplicated project",
        detail: `${project.name} -> ${copyName}`,
      });
      await loadProjects();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to duplicate project");
    }
  };

  const handleDelete = async (projectId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete project "${name}"? This cannot be undone.`)) {
      return;
    }
    setDeletingId(projectId);
    try {
      const container = getApplicationContainer();
      await container.projectService.deleteProject(projectId as never);
      await loadProjects();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete project");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredProjects = projects
    .filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return p.name.toLowerCase().includes(q) || (p.description && p.description.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      return (b.lastOpenedAt ?? b.updatedAt ?? 0) - (a.lastOpenedAt ?? a.updatedAt ?? 0);
    });

  const totalDesigns = Object.values(statsByProject).reduce((sum, s) => sum + s.designCount, 0);
  const totalDevices = Object.values(statsByProject).reduce((sum, s) => sum + s.deviceCount, 0);
  const totalLinks = Object.values(statsByProject).reduce((sum, s) => sum + s.linkCount, 0);

  return (
    <div className="flex-1 p-6 md:p-8 max-w-6xl mx-auto w-full select-none">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Your Network Workspace</h1>
          <p className="text-xs text-text-secondary mt-1">
            Plan, design and evaluate network infrastructure projects.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            onClick={() => handleLoadDemo(true)}
            disabled={isLoadingDemo}
            variant="secondary"
            size="sm"
            className="gap-1.5 border-border-strong text-text-secondary hover:text-text-primary"
          >
            <span>Guided Tour</span>
          </Button>
          <Button
            onClick={() => handleLoadDemo(false)}
            disabled={isLoadingDemo}
            variant="secondary"
            size="sm"
            className="gap-2 border-violet/30 text-violet hover:bg-violet/10 hover:border-violet/50 transition-colors"
          >
            {isLoadingDemo ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-violet" />
            )}
            <span>Load Demo Project</span>
          </Button>

          <Button
            onClick={() => setIsModalOpen(true)}
            variant="primary"
            size="sm"
            className="gap-2 shadow-lg shadow-violet/10 font-semibold"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Create Project</span>
          </Button>
        </div>
      </div>

      {/* Compact Overview + Filter Bar */}
      {projects.length > 0 && (
        <div className="space-y-3 mb-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="px-3.5 py-2.5 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-[10px] uppercase tracking-wider text-text-muted block">Projects</span>
              <span className="font-mono text-base font-bold text-text-primary">{projects.length}</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-[10px] uppercase tracking-wider text-text-muted block">Designs</span>
              <span className="font-mono text-base font-bold text-text-primary">{totalDesigns}</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-[10px] uppercase tracking-wider text-text-muted block">Devices</span>
              <span className="font-mono text-base font-bold text-violet">{totalDevices}</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-lg bg-surface-panel border border-border-subtle">
              <span className="text-[10px] uppercase tracking-wider text-text-muted block">Network Links</span>
              <span className="font-mono text-base font-bold text-text-primary">{totalLinks}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-panel p-2.5 rounded-lg border border-border-subtle">
            <div className="flex items-center gap-2 flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter projects by title or scope..."
                aria-label="Filter projects"
                className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] text-text-muted">
                <ArrowUpDown className="w-3 h-3" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "recent" | "name")}
                  aria-label="Sort projects"
                  className="bg-surface-elevated border border-border-subtle rounded px-2 py-1 text-[11px] text-text-primary focus:outline-none focus:border-violet"
                >
                  <option value="recent">Recently Modified</option>
                  <option value="name">Project Name (A–Z)</option>
                </select>
              </label>

              <span className="hidden sm:inline text-[11px] font-mono text-text-muted">
                {filteredProjects.length} of {projects.length}
              </span>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-status-error/10 border border-status-error/30 text-status-error text-xs flex items-center justify-between gap-3">
          <span>{error}</span>
          <Button
            onClick={loadProjects}
            variant="secondary"
            size="xs"
            className="gap-1.5 shrink-0 border-status-error/30 text-status-error hover:bg-status-error/15"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Loading projects">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-52 rounded-xl border border-border-subtle bg-surface-raised/60 p-5 animate-pulse flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="h-5 w-2/3 bg-surface-elevated rounded" />
                <div className="h-3 w-full bg-surface-elevated/70 rounded" />
              </div>
              <div className="h-8 w-full bg-surface-elevated/60 rounded" />
            </div>
          ))}
        </div>
      ) : error && projects.length === 0 ? null : projects.length === 0 ? (
        <div className="py-16 px-4 rounded-xl border border-dashed border-border-strong bg-surface-raised/40 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-xl bg-surface-elevated border border-border-subtle flex items-center justify-center text-violet mb-4">
            <Layers className="w-6 h-6" />
          </div>
          <h2 className="text-sm font-semibold text-text-primary">No Projects In Local Storage</h2>
          <p className="text-xs text-text-muted max-w-sm mt-1 mb-6">
            Get started by loading the pre-configured Engineering Campus demo workstation or create your first planning project.
          </p>
          <div className="flex items-center gap-3">
            <Button
              onClick={() => handleLoadDemo(false)}
              disabled={isLoadingDemo}
              variant="secondary"
              size="sm"
              className="gap-1.5 border-violet/30 text-violet hover:bg-violet/10"
            >
              {isLoadingDemo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-violet" />
              )}
              Load Demo Project
            </Button>
            <Button
              onClick={() => setIsModalOpen(true)}
              variant="primary"
              size="sm"
              className="gap-2 font-semibold"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Create First Project
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="group flex flex-col justify-between p-5 rounded-xl border border-border-subtle bg-surface-raised hover:border-violet/50 transition-all hover:shadow-xl hover:shadow-black/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-surface-elevated border border-border-subtle text-violet group-hover:border-violet/40 transition-colors">
                      <Network className="w-4 h-4" />
                    </div>
                    <h3 className="font-semibold text-sm text-text-primary line-clamp-1">{project.name}</h3>
                  </div>
                </div>

                {project.description ? (
                  <p className="text-xs text-text-muted mt-2.5 line-clamp-2">{project.description}</p>
                ) : (
                  <p className="text-xs text-text-disabled italic mt-2.5">No scope description provided.</p>
                )}

                <div className="mt-4 pt-3 border-t border-border-subtle/70 space-y-1.5 text-[11px] text-text-muted">
                  <div className="flex items-center justify-between font-mono text-text-secondary pb-1">
                    <span>{statsByProject[project.id]?.designCount ?? 1} design{(statsByProject[project.id]?.designCount ?? 1) === 1 ? "" : "s"}</span>
                    <span>•</span>
                    <span>{statsByProject[project.id]?.deviceCount ?? 0} devices</span>
                    <span>•</span>
                    <span>{statsByProject[project.id]?.linkCount ?? 0} links</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Active Baseline</span>
                    <span className="font-medium text-text-primary truncate max-w-[140px]">
                      {statsByProject[project.id]?.baselineName ?? "Baseline Design"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Modified</span>
                    </span>
                    <span className="font-mono text-text-secondary">
                      {project.updatedAt
                        ? new Date(project.updatedAt).toLocaleDateString()
                        : project.lastOpenedAt
                        ? new Date(project.lastOpenedAt).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Origin</span>
                    </span>
                    <span className="font-mono text-text-secondary">
                      {project.frame.origin.coordinates[1].toFixed(4)}°,{" "}
                      {project.frame.origin.coordinates[0].toFixed(4)}°
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-border-subtle flex items-center justify-between gap-2">
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => handleDuplicate(project)}
                    title="Duplicate project"
                    className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-elevated transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(project.id, project.name)}
                    disabled={deletingId === project.id}
                    title="Delete project"
                    className="p-1.5 rounded-md text-text-muted hover:text-status-error hover:bg-status-error/10 transition-colors"
                  >
                    {deletingId === project.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <Button
                  onClick={() => navigate(`/projects/${project.id}`)}
                  variant="secondary"
                  size="xs"
                  className="gap-1.5 text-xs text-violet group-hover:bg-violet group-hover:text-carbon-deep font-semibold transition-colors border border-violet/30"
                >
                  <span>Open Workstation</span>
                  <ArrowRight className="w-3 h-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <CreateProjectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}
