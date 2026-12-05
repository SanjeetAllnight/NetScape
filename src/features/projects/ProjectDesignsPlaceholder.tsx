import { Link, useParams } from "react-router-dom";
import { Layers, GitCompare, ArrowLeft } from "lucide-react";

export function ProjectDesignsPlaceholder() {
  const { projectId } = useParams<{ projectId: string }>();

  return (
    <div className="flex-1 p-6 md:p-8 max-w-4xl mx-auto w-full space-y-4">
      <div className="flex items-center justify-between border-b border-border-subtle pb-4">
        <div className="flex items-center gap-2.5">
          <Layers className="w-5 h-5 text-violet" />
          <div>
            <h1 className="text-lg font-bold text-text-primary">Project Designs</h1>
            <p className="text-xs text-text-secondary">Project ID: {projectId}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/projects/${projectId}`}
            className="px-3 py-1.5 rounded bg-violet text-carbon-deep text-xs font-semibold hover:bg-violet-hover"
          >
            Open Active Design
          </Link>
          <Link
            to={`/projects/${projectId}/compare`}
            className="px-3 py-1.5 rounded border border-border-strong text-text-primary hover:bg-surface-elevated text-xs font-medium flex items-center gap-1.5"
          >
            <GitCompare className="w-3.5 h-3.5 text-violet" />
            Compare Designs
          </Link>
        </div>
      </div>

      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Projects
      </Link>
    </div>
  );
}
