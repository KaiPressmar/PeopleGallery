import i18next from "i18next";
import { navigationHash } from "../../utils/navigation";
import type { useSemanticModelActivity } from "../visual-search/useSemanticSearchStatus";
import { semanticModelProgress } from "../visual-search/semanticModelProgress";
import type { BackgroundTaskView } from "./activityTaskView";

export function semanticModelTask(
  activity: ReturnType<typeof useSemanticModelActivity>,
): BackgroundTaskView | null {
  if (!activity) return null;
  const running = activity.state === "running";
  const progress = running ? semanticModelProgress(activity) : undefined;
  const failed = activity.state === "failed";
  return {
    id: "library:semantic-model",
    sourceId: "semantic-model",
    kind: "library",
    controlState: running ? "running" : "terminal",
    title: i18next.t("tasks:searchModelForImageSimilarityAndContentSearch"),
    status: running
      ? i18next.t("tasks:inProgress")
      : failed
        ? i18next.t("tasks:notDone")
        : i18next.t("tasks:installed"),
    animateUnknownProgress: true,
    summary:
      progress?.text ??
      (failed
        ? i18next.t("tasks:youCanRestartInstallationInSettings")
        : i18next.t("tasks:theSearchModelIsInstalled")),
    error: failed ? activity.error : undefined,
    tone: running ? "active" : failed ? "failed" : "completed",
    progress: progress?.percent ?? null,
    etaSeconds: null,
    elapsedSeconds: null,
    finishedAt: null,
    details: {
      href: navigationHash({ page: "settings", settingsSection: "modelle" }),
      label: i18next.t("tasks:openModelsAndSearch"),
    },
  };
}
