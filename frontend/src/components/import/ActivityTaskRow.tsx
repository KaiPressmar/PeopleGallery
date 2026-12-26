import i18next from "i18next";
import { useTranslation } from "react-i18next";
import type { FC, MouseEvent } from "react";
import type { ImportIssueKind } from "../../utils/api";
import { navigationHash } from "../../utils/navigation";
import { pathBasename } from "../../utils/pathDisplay";
import LoadingStatus from "../shared/LoadingStatus";
import { showActivity } from "./activityNavigation";
import type { BackgroundTaskView } from "./activityTaskView";
import { ActivityProgress } from "./ActivityProgress";
import TaskActionIcon from "./TaskActionIcon";

const issueLabels = {
  directory_unavailable: "issueFolder",
  image_unavailable: "issueFile",
  image_unreadable: "issueImage",
  analysis_interrupted: "issueAnalysis",
  image_changed: "issueChanged",
  image_failed: "issueFailed",
} as const satisfies Record<ImportIssueKind, string>;

export function formatFriendlyDuration(seconds: number | null): string | null {
  if (seconds == null || !Number.isFinite(seconds)) return null;
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded < 45) return i18next.t("tasks:lessThanMinute");
  if (rounded < 3600)
    return i18next.t("tasks:minutesShort", { minutes: Math.max(1, Math.ceil(rounded / 60)) });
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.ceil((rounded % 3600) / 300) * 5;
  if (minutes >= 60) return i18next.t("tasks:hoursShort", { hours: hours + 1 });
  return minutes > 0
    ? i18next.t("tasks:hoursMinutes", { hours, minutes })
    : i18next.t("tasks:hoursShort", { hours: hours });
}

function finishedLabel(timestamp: string | null): string {
  if (!timestamp) return i18next.t("tasks:recently");
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return i18next.t("tasks:recently");
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const time = date.toLocaleTimeString(i18next.language, { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return i18next.t("tasks:todayAt", { time });
  if (date.toDateString() === yesterday.toDateString())
    return i18next.t("tasks:yesterdayAt", { time });
  return date.toLocaleDateString(i18next.language, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const ActivityTaskRow: FC<{
  task: BackgroundTaskView;
  history?: boolean;
  busy?: boolean;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
  onRetry?: () => void;
  onDelete?: () => void;
  onOpenDetails?: (event: MouseEvent<HTMLAnchorElement>) => void;
}> = ({
  task,
  history = false,
  busy = false,
  onPause,
  onResume,
  onCancel,
  onRetry,
  onDelete,
  onOpenDetails,
}) => {
  const { t } = useTranslation("tasks");
  const duration = formatFriendlyDuration(history ? task.elapsedSeconds : task.etaSeconds);
  const { blockingImportActivityId } = task;
  const pause =
    !history && ["queued", "waiting_for_source", "running"].includes(task.controlState)
      ? onPause
      : undefined;
  const cancel =
    !history &&
    !task.waitingForFaceAnalysis &&
    task.controlState !== "cancelling" &&
    task.controlState !== "restarting"
      ? onCancel
      : undefined;
  const resumeLabel = task.waitingForFaceAnalysis
    ? t("analyze")
    : task.controlState === "waiting_for_source"
      ? t("retryNow")
      : t("resume");
  const pendingFaceAnalysis = task.importResults?.pendingFaceAnalysis ?? 0;
  const canReviewProcessedFaces =
    task.kind === "import" &&
    task.controlState === "running" &&
    Boolean(task.importResults && !task.importResults.ready && task.importResults.photos > 0);
  // Background upkeep is stopped, not "cancelled": only imports are the user's own work to abort.
  const systemTask = task.kind === "groups" || task.kind === "previews";
  return (
    <article
      className={`activity-task activity-task--${task.tone}`}
      tabIndex={-1}
      data-activity-task={task.id}
    >
      <div className="activity-task__topline">
        <strong>{task.title}</strong>
        {task.status && task.status !== t("inProgress") && <span>{task.status}</span>}
      </div>
      {task.summary &&
        (task.animateUnknownProgress &&
        task.controlState === "running" &&
        task.progress === null ? (
          <LoadingStatus>{task.summary}</LoadingStatus>
        ) : (
          <p>{task.summary}</p>
        ))}
      {task.progressDetail && <p>{task.progressDetail}</p>}
      {!history &&
        task.progress != null &&
        (task.controlState !== "queued" || task.progress > 0) && (
          <ActivityProgress value={task.progress} label={task.title} />
        )}
      {task.unsupportedFormatSummary && (
        <p data-import-format-summary>{task.unsupportedFormatSummary}</p>
      )}
      {task.earlierResult && <p>{task.earlierResult}</p>}
      {task.error && <p className="import-job__error">{task.error}</p>}
      {!!task.issues?.length && (
        <details className="activity-task__issues">
          <summary>{t("affected")}</summary>
          <ul>
            {task.issues.map((issue, index) => (
              <li key={`${issue.kind}:${issue.path}:${index}`}>
                <strong>{pathBasename(issue.path)}</strong>
                <span>{t(issueLabels[issue.kind])}</span>
                <small>{issue.path}</small>
              </li>
            ))}
          </ul>
          {(task.issueCount ?? 0) > task.issues.length && (
            <p>{t("affectedPathWindow", { shown: task.issues.length, total: task.issueCount })}</p>
          )}
        </details>
      )}
      <div className="activity-task__actions">
        {(history || (duration && task.controlState === "running")) && (
          <div className="activity-task__meta">
            <span>
              {history ? finishedLabel(task.finishedAt) : i18next.t("tasks:timeLeft", { duration })}
            </span>
            {history && duration && (
              <span>
                {t("duration")} {duration}
              </span>
            )}
          </div>
        )}
        {task.details && (
          <a href={task.details.href} onClick={onOpenDetails}>
            {task.details.label}
          </a>
        )}
        {blockingImportActivityId && (
          <button type="button" onClick={() => showActivity(blockingImportActivityId)}>
            {t("viewImport")}
          </button>
        )}
        {history && onRetry && (
          <button type="button" disabled={busy} onClick={onRetry}>
            {task.retryScope === "issues" ? t("rerunIssues") : t("rerunFolder")}
          </button>
        )}
        {!history &&
          (task.controlState === "paused" || task.controlState === "waiting_for_source") &&
          onResume && (
            <button
              type="button"
              className="activity-task__action activity-task__action--resume"
              disabled={busy}
              onClick={onResume}
              aria-label={t(
                task.waitingForFaceAnalysis
                  ? "analyzeName"
                  : task.controlState === "waiting_for_source"
                    ? "retryName"
                    : "resumeName",
                { name: task.title },
              )}
            >
              <TaskActionIcon name="resume" />
              {resumeLabel}
            </button>
          )}
        {(pause || cancel) && (
          <div className="activity-task__controls">
            {pause && (
              <button
                type="button"
                className="activity-task__action"
                disabled={busy}
                onClick={pause}
                aria-label={t("pauseName", { name: task.title })}
              >
                <TaskActionIcon name="pause" />
                {t("pause")}
              </button>
            )}
            {cancel && (
              <button
                type="button"
                className={`activity-task__action${systemTask ? "" : " activity-task__action--stop"}`}
                disabled={busy}
                onClick={cancel}
                aria-label={t(systemTask ? "stopName" : "cancelName", { name: task.title })}
                title={systemTask ? t("stopTip") : undefined}
              >
                <TaskActionIcon name="cancel" />
                {systemTask ? t("stop") : t("cancel")}
              </button>
            )}
          </div>
        )}
        {history && onDelete && (
          <button
            type="button"
            className="task-icon-button task-icon-button--danger"
            disabled={busy}
            onClick={onDelete}
            aria-label={t("deleteName", { name: task.title })}
            title={t("deleteFromHistory")}
          >
            <TaskActionIcon name="delete" />
          </button>
        )}
      </div>
      {canReviewProcessedFaces && !pendingFaceAnalysis ? (
        <div className="activity-task__quick-results">
          <a
            href={navigationHash({ page: "people", importJobId: task.sourceId })}
            onClick={onOpenDetails}
          >
            {t("viewPhotos")}
          </a>
          <a
            href={navigationHash({
              page: "review",
              reviewView: "open",
              importJobId: task.sourceId,
            })}
            onClick={onOpenDetails}
          >
            {t("reviewProcessed")}
          </a>
        </div>
      ) : (
        task.importResults &&
        (task.importResults.photos > 0 || task.importResults.ready || pendingFaceAnalysis > 0) && (
          <div className="activity-task__results">
            {task.importResults.photos > 0 && (
              <div>
                <span>{t("availablePhotos", { count: task.importResults.photos })}</span>
                <a
                  href={navigationHash({ page: "people", importJobId: task.sourceId })}
                  onClick={onOpenDetails}
                >
                  {t("viewPhotos")}
                </a>
              </div>
            )}
            {pendingFaceAnalysis > 0 && (
              <div>
                <span>{t("pendingPhotos", { count: pendingFaceAnalysis })}</span>
              </div>
            )}
            {(canReviewProcessedFaces ||
              !pendingFaceAnalysis ||
              (task.importResults.ready && task.importResults.faces > 0)) && (
              <div>
                <span>
                  {!task.importResults.ready
                    ? task.controlState === "running"
                      ? t("processingFaces")
                      : t("pendingAnalysis")
                    : task.importResults.faces > 0
                      ? t("facesToReview", { count: task.importResults.faces })
                      : t("noReview")}
                </span>
                {(canReviewProcessedFaces ||
                  (task.importResults.ready && task.importResults.faces > 0)) && (
                  <a
                    href={navigationHash({
                      page: "review",
                      reviewView: "open",
                      importJobId: task.sourceId,
                    })}
                    onClick={onOpenDetails}
                  >
                    {canReviewProcessedFaces ? t("reviewProcessed") : t("checkNewFaces")}
                  </a>
                )}
              </div>
            )}
          </div>
        )
      )}
    </article>
  );
};

export default ActivityTaskRow;
