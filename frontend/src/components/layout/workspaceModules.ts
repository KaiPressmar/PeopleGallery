import type { AppPage, ReviewView } from "../../utils/navigation";

// Both React.lazy and the browser can cache a failed module load until document reload.
export class WorkspaceLoadError extends Error {
  constructor(readonly cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
  }
}

export function workspaceLoader<T>(load: () => Promise<T>) {
  return async () => {
    try {
      return await load();
    } catch (error) {
      throw new WorkspaceLoadError(error);
    }
  };
}

// Warming a module must never mount a page, access its data or change history.
// The browser reuses the same module request for the subsequent React.lazy call.
export const workspaceModules = {
  directory: workspaceLoader(() => import("../clusters/PersonDirectory")),
  review: workspaceLoader(() => import("../clusters/ClusterPage")),
  assignments: workspaceLoader(() => import("../clusters/AssignmentReview")),
  settings: workspaceLoader(() => import("../settings/SettingsPage")),
  renaming: workspaceLoader(() => import("../renaming/ImageRenamePage")),
  map: workspaceLoader(() => import("../map/MapPage")),
};

export function preloadWorkspace(page: AppPage, view?: ReviewView) {
  if (page === "people" || page === "albums") return;
  const key =
    page !== "review" ? page : view === "assignments" || view === "directory" ? view : "review";
  // A speculative failure is handled by the route's error boundary on actual navigation.
  void workspaceModules[key]().catch(() => undefined);
}
