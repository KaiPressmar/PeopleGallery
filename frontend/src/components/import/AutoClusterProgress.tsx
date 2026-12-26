import i18next from "i18next";
import { useTranslation } from "react-i18next";
import React, { useEffect, useState } from "react";
import { AutoClusterTask, AutoClusterTaskState } from "../../utils/api";
import { subscribeToConnectionStatus, subscribeToTopic } from "../../utils/events";

function formatDuration(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return null;
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded < 60) return i18next.t("tasks:secondsShort", { seconds: rounded });
  const minutes = Math.floor(rounded / 60);
  const remainingSeconds = rounded % 60;
  if (minutes < 60) {
    return remainingSeconds > 0
      ? i18next.t("tasks:minutesSeconds", { minutes, seconds: remainingSeconds })
      : i18next.t("tasks:minutesShort", { minutes: minutes });
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return i18next.t("tasks:hoursMinutes", { hours, minutes: remainingMinutes });
}

function progressPercent(task: AutoClusterTask) {
  if (task.total_faces <= 0) return task.status === "completed" ? 100 : 0;
  return Math.min(100, (task.processed_faces / task.total_faces) * 100);
}

function reasonLabel(reason: string) {
  switch (reason) {
    case "startup":
      return i18next.t("tasks:atStartup");
    case "database_import":
      return i18next.t("tasks:afterRestoringABackup");
    case "database_import_recovery":
      return i18next.t("tasks:afterDatabaseRepair");
    case "threshold_change":
      return i18next.t("tasks:afterAGroupingChange");
    default:
      return i18next.t("tasks:backgroundTask");
  }
}

function taskTitle(task: AutoClusterTask) {
  if (task.kind === "full_recluster") {
    return i18next.t("tasks:allFaceGroupsAreBeingReorganized");
  }
  if (task.kind === "unassigned_recluster") {
    return i18next.t("tasks:rebuildingOpenFaceGroups");
  }
  return i18next.t("tasks:organizingNewFaces");
}

function taskStageLabel(task: AutoClusterTask) {
  const isRecluster = task.kind === "unassigned_recluster" || task.kind === "full_recluster";
  if (task.stage === "preparing") {
    return isRecluster
      ? task.kind === "full_recluster"
        ? i18next.t("tasks:preparingToReorganizeAllFaceGroups")
        : i18next.t("tasks:preparingToRebuildOpenFaceGroups")
      : i18next.t("tasks:preparingAutomaticGrouping");
  }
  if (task.stage === "processing") {
    return isRecluster
      ? task.kind === "full_recluster"
        ? i18next.t("tasks:reorganizingProfileSubgroupsAndUnassignedFaceGroups")
        : i18next.t("tasks:rebuildingOpenFaceGroups")
      : i18next.t("tasks:sortingNewFacesIntoGroups");
  }
  if (task.stage === "failed") {
    return i18next.t("tasks:automaticGroupingFailed");
  }
  return i18next.t("tasks:automaticGroupingCompleted");
}

const AutoClusterProgress = () => {
  const { t } = useTranslation("tasks");
  const [task, setTask] = useState<AutoClusterTask | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribeTask = subscribeToTopic<AutoClusterTaskState>("autocluster", (next) => {
      setTask(next.task);
      setError(null);
    });
    const unsubscribeStatus = subscribeToConnectionStatus((status) => {
      setError(status === "closed" ? t("automaticGroupingStatusUnavailable") : null);
    });
    return () => {
      unsubscribeTask();
      unsubscribeStatus();
    };
  }, []);

  if (!task && !error) return null;

  const isActive = task?.status === "queued" || task?.status === "running";
  const elapsed = formatDuration(task?.elapsed_seconds ?? null);

  return (
    <section className="import-queue">
      <div className="import-queue__title">
        <span>{t("automaticGrouping")}</span>
        {task && <div>{reasonLabel(task.reason)}</div>}
      </div>
      {task && (
        <>
          <div className="import-queue__summary">
            <span>
              {t("statusField")}{" "}
              {isActive ? t("running") : task.status === "failed" ? t("fileError") : t("doneLabel")}
            </span>
            <span>
              {t("faces")} {task.processed_faces} / {task.total_faces}
            </span>
          </div>
          <article
            className={`import-job import-job--${task.status === "failed" ? "failed" : isActive ? "running" : "completed"}`}
          >
            <div className="import-job__header">
              <strong>{taskTitle(task)}</strong>
              <span>{reasonLabel(task.reason)}</span>
            </div>
            <div className="import-job__stage">
              <span>{taskStageLabel(task)}</span>
              <b>{Math.round(progressPercent(task))}%</b>
            </div>
            <div className="import-job__progress">
              <div style={{ width: `${progressPercent(task)}%` }} />
            </div>
            <div className="import-job__meta">
              {t("facesChecked")} {task.processed_faces} / {task.total_faces}
            </div>
            {!isActive && task.status === "completed" && (
              <div className="import-job__meta">
                {t("corrected")} {task.repaired_faces}
              </div>
            )}
            {elapsed && (
              <div className="import-job__timing">
                <span>
                  {t("runTime")} {elapsed}
                </span>
              </div>
            )}
            {task.last_error && (
              <div className="import-job__error" title={task.last_error}>
                {task.last_error}
              </div>
            )}
          </article>
        </>
      )}
      {error && <div className="import-queue__error">{error}</div>}
    </section>
  );
};

export default AutoClusterProgress;
