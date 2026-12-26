import i18next from "i18next";
import { useTranslation } from "react-i18next";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ImportJob,
  ImportStation,
  ImportQueueState,
  cancelImportJob,
  deleteImportHistoryEntry,
  pauseImportJob,
  resumeImportJob,
} from "../../utils/api";
import { subscribeToConnectionStatus, subscribeToTopic } from "../../utils/events";
import ConfirmActionDialog from "../shared/ConfirmActionDialog";
import TaskActionIcon from "./TaskActionIcon";
import { importSkippedImages } from "./importSkippedImages";

const statusLabels = {
  queued: "jobQueued",
  waiting_for_source: "jobOffline",
  running: "jobRunning",
  paused: "jobPaused",
  cancelling: "jobStopping",
  completed: "jobDone",
  failed: "jobFailed",
  cancelled: "jobCancelled",
} as const satisfies Record<ImportJob["status"], string>;

const stageLabels = {
  scanning: "scanFolderStage",
  hashing: "checkFilesStage",
  loading_model: "loadModelStage",
  loading_index: "loadIndexStage",
  processing: "recognizeFacesStage",
  finalizing: "saveResultsStage",
  completed: "addedImagesStage",
} as const satisfies Record<NonNullable<ImportJob["stage"]>, string>;

const stationStateLabels = {
  queued: "jobQueued",
  active: "stationActive",
  done: "jobDone",
  failed: "stationError",
  cancelled: "jobCancelled",
} as const satisfies Record<ImportStation["state"], string>;

function folderName(path: string) {
  const parts = path.replace(/\\/g, "/").split("/").filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

function progressPercent(job: ImportJob) {
  if (job.stage_total === 0) return 0;
  return Math.min(100, (job.stage_current / job.stage_total) * 100);
}

function stationProgressPercent(station: ImportStation) {
  if (station.progress_total <= 0) {
    return station.state === "done" ? 100 : 0;
  }
  return Math.min(100, (station.progress_current / station.progress_total) * 100);
}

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

function formatEtaDuration(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return null;
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded < 45) return "weniger als 1 Min.";
  if (rounded < 3600)
    return i18next.t("tasks:minutesShort", { minutes: Math.max(1, Math.ceil(rounded / 60)) });
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.ceil((rounded % 3600) / 300) * 5;
  if (minutes >= 60) return i18next.t("tasks:hoursShort", { hours: hours + 1 });
  return minutes > 0
    ? i18next.t("tasks:hoursMinutes", { hours, minutes })
    : i18next.t("tasks:hoursShort", { hours: hours });
}

function currentItemName(path: string) {
  return folderName(path);
}

function stationKeyLabel(station: ImportStation) {
  return `${i18next.t(`tasks:${stationStateLabels[station.state]}`)} · ${station.label}`;
}

function stationEtaLabel(station: ImportStation) {
  if (station.eta_seconds == null) return null;
  const formatted = formatEtaDuration(station.eta_seconds);
  if (!formatted) return null;
  if (station.state === "queued") return i18next.t("tasks:startsIn", { time: formatted });
  if (station.state === "active") return i18next.t("tasks:timeLeft", { duration: formatted });
  return formatted;
}

const ImportStationRail: React.FC<{ stations: ImportStation[] }> = ({ stations }) => {
  if (stations.length === 0) return null;

  return (
    <div className="import-job__stations">
      {stations.map((station, index) => (
        <article
          key={`${station.job_id}-${station.key}`}
          className={`import-station import-station--${station.state}`}
        >
          <div className="import-station__header">
            <div className="import-station__title-wrap">
              <span className="import-station__index">0{index + 1}</span>
              <div>
                <strong>{station.label}</strong>
                <span>{stationKeyLabel(station)}</span>
              </div>
            </div>
            {stationEtaLabel(station) && <b>{stationEtaLabel(station)}</b>}
          </div>
          <div className="import-station__progress">
            <div style={{ width: `${stationProgressPercent(station)}%` }} />
          </div>
          <div className="import-station__meta">
            <span>
              {station.progress_current}
              {station.progress_total > 0 ? ` / ${station.progress_total}` : ""}
            </span>
            {station.detail && <span title={station.detail}>{station.detail}</span>}
          </div>
        </article>
      ))}
    </div>
  );
};

const ImportJobCard: React.FC<{
  job: ImportJob;
  onAction: (job: ImportJob, action: "pause" | "resume" | "cancel" | "delete") => Promise<void>;
  collapsed: boolean;
  onToggleCollapse: () => void;
}> = ({ job, onAction, collapsed, onToggleCollapse }) => {
  const { t } = useTranslation("tasks");
  const isActive =
    job.status === "running" || job.status === "paused" || job.status === "cancelling";
  const waitingForSource = job.status === "waiting_for_source";
  const isTerminal =
    job.status === "completed" || job.status === "failed" || job.status === "cancelled";
  const skipped = importSkippedImages(job);
  const stageLabel = job.stage ? t(stageLabels[job.stage]) : null;
  const eta = formatEtaDuration(job.eta_seconds);
  const elapsed = formatDuration(job.elapsed_seconds);
  const stations = job.stations ?? [];
  const activeStation = stations.find((station) => station.state === "active");
  const activeStations = stations.filter((station) => station.state === "active");
  const stationEta = activeStation ? formatEtaDuration(activeStation.eta_seconds) : null;
  const parallelTasksLabel =
    activeStations.length > 1
      ? i18next.t("tasks:parallelActive", {
          total: activeStations.map((station) => station.label).join(" + "),
        })
      : null;
  const collapsedSummary =
    activeStations.length > 0
      ? i18next.t("tasks:currentlyActive", {
          total: activeStations.map((station) => station.label).join(" + "),
        })
      : (stageLabel ?? t(statusLabels[job.status]));

  return (
    <article className={`import-job import-job--${job.status}`}>
      <div className="import-job__header">
        <strong title={job.folder_path}>{folderName(job.folder_path)}</strong>
        <div className="import-job__header-controls">
          <span>
            {t(statusLabels[job.status])}
            {job.queue_position && job.status === "queued" ? ` · #${job.queue_position}` : ""}
          </span>
          <button
            type="button"
            className="import-job__toggle"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
          >
            {collapsed ? t("expand") : t("collapse")}
          </button>
        </div>
      </div>

      {collapsed && (
        <div className="import-job__collapsed">
          <span>{collapsedSummary}</span>
          <div>
            {elapsed && (
              <span>
                {t("elapsed")} {elapsed}
              </span>
            )}
            {eta && (
              <span>
                {t("about")} {eta}
              </span>
            )}
          </div>
        </div>
      )}

      {!collapsed && (
        <>
          {job.status === "queued" && job.queue_position && (
            <>
              <div className="import-job__meta">
                {t("queuedPosition", { position: job.queue_position })}
              </div>
              {eta && (
                <div className="import-job__timing">
                  {t("estimatedToFinishIn")} {eta}
                </div>
              )}
            </>
          )}

          {waitingForSource && <p className="import-job__meta">{t("whenOnline")}</p>}
          {!waitingForSource && stations.length > 0 && <ImportStationRail stations={stations} />}

          {isActive && (
            <>
              <div className="import-job__stage">
                <span>{stageLabel ?? t("preparingImages")}</span>
                {stationEta ? <b>{stationEta}</b> : <b>{Math.round(progressPercent(job))}%</b>}
              </div>
              {parallelTasksLabel && (
                <div className="import-job__meta import-job__meta--parallel">
                  {parallelTasksLabel}
                </div>
              )}
              <div className="import-job__progress">
                <div style={{ width: `${progressPercent(job)}%` }} />
              </div>
              {job.stage === "scanning" && (
                <div className="import-job__meta">
                  {job.stage_current} {t("imagesFound")}
                </div>
              )}
              {job.stage === "hashing" && (
                <div className="import-job__meta">
                  {t("filesCheckedLabel")} {job.stage_current} / {job.stage_total}
                </div>
              )}
              {(job.stage === "processing" || job.stage === "finalizing") && (
                <div className="import-job__meta">
                  {t("images")} {job.processed_images} / {job.total_images}
                </div>
              )}
              <div className="import-job__meta">
                {t("faces")} {job.processed_faces} / {job.total_faces}
              </div>
              {job.current_file && (
                <div className="import-job__current" title={job.current_file}>
                  {t("current")} {currentItemName(job.current_file)}
                </div>
              )}
              <div className="import-job__timing">
                {elapsed && (
                  <span>
                    {t("elapsed")} {elapsed}
                  </span>
                )}
                {eta && (
                  <span>
                    {t("timeLeftAbout")} {eta}
                  </span>
                )}
              </div>
            </>
          )}

          {!isActive && elapsed && (
            <div className="import-job__timing">
              <span>
                {t("runTime")} {elapsed}
              </span>
              {eta && (
                <span>
                  {t("estimatedTimeRemaining")} {eta}
                </span>
              )}
            </div>
          )}
        </>
      )}

      {skipped && <div className="import-job__meta">{skipped}</div>}

      {job.last_error && (
        <div className="import-job__error" title={job.last_error}>
          {job.last_error}
        </div>
      )}

      <div className="import-job__actions">
        {(job.status === "paused" || waitingForSource) && (
          <button
            type="button"
            className="import-job__action task-icon-button"
            onClick={() => void onAction(job, "resume")}
            aria-label={`${folderName(job.folder_path)} ${waitingForSource ? "jetzt erneut versuchen" : "fortsetzen"}`}
            title={waitingForSource ? t("retryNow") : t("resume")}
          >
            <TaskActionIcon name="resume" />
          </button>
        )}
        {!isTerminal && job.status !== "paused" && job.status !== "cancelling" && (
          <button
            type="button"
            className="import-job__action task-icon-button"
            onClick={() => void onAction(job, "pause")}
            aria-label={i18next.t("tasks:pauseActivity", { title: folderName(job.folder_path) })}
            title={t("pause")}
          >
            <TaskActionIcon name="pause" />
          </button>
        )}
        {!isTerminal && (
          <button
            type="button"
            className="import-job__action task-icon-button task-icon-button--danger"
            disabled={job.status === "cancelling"}
            onClick={() => void onAction(job, "cancel")}
            aria-label={i18next.t("tasks:cancelActivity", { title: folderName(job.folder_path) })}
            title={t("cancel")}
          >
            <TaskActionIcon name="cancel" />
          </button>
        )}
        {isTerminal && (
          <button
            type="button"
            className="import-job__action task-icon-button task-icon-button--danger"
            onClick={() => void onAction(job, "delete")}
            aria-label={i18next.t("tasks:deleteActivity", { title: folderName(job.folder_path) })}
            title={t("deleteFromHistory")}
          >
            <TaskActionIcon name="delete" />
          </button>
        )}
      </div>
    </article>
  );
};

const ImportProgress = () => {
  const { t } = useTranslation("tasks");
  const [queue, setQueue] = useState<ImportQueueState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyEntry, setHistoryEntry] = useState<ImportJob | null>(null);
  const [historyNotice, setHistoryNotice] = useState("");
  const headingRef = useRef<HTMLSpanElement>(null);
  const [collapsedByJob, setCollapsedByJob] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const unsubscribeQueue = subscribeToTopic<ImportQueueState>("imports", (next) => {
      setQueue(next);
      setError(null);
    });
    const unsubscribeStatus = subscribeToConnectionStatus((status) => {
      setError(status === "closed" ? t("imageImportStatusUnavailable") : null);
    });
    return () => {
      unsubscribeQueue();
      unsubscribeStatus();
    };
  }, []);

  const visibleJobs = useMemo(() => {
    if (!queue) return [];
    return [...queue.jobs].sort((left, right) => {
      const priority = { running: 0, cancelling: 0, queued: 1 };
      const leftPriority = priority[left.status as keyof typeof priority] ?? 2;
      const rightPriority = priority[right.status as keyof typeof priority] ?? 2;
      if (leftPriority !== rightPriority) return leftPriority - rightPriority;
      if (left.status === "queued" && right.status === "queued") {
        return (left.queue_position ?? 0) - (right.queue_position ?? 0);
      }
      return right.created_at.localeCompare(left.created_at);
    });
  }, [queue]);

  const handleAction = async (job: ImportJob, action: "pause" | "resume" | "cancel" | "delete") => {
    if (action === "delete") {
      setHistoryEntry(job);
      setHistoryNotice("");
      return;
    }
    try {
      if (action === "pause") await pauseImportJob(job.id);
      if (action === "resume") await resumeImportJob(job.id);
      if (action === "cancel") await cancelImportJob(job.id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("couldNotChangeTheTask"));
    }
  };

  if (!error && !historyEntry && !historyNotice && visibleJobs.length === 0) return null;

  const isCollapsed = (job: ImportJob) => {
    if (job.id in collapsedByJob) return collapsedByJob[job.id];
    return !(job.status === "running" || job.status === "paused" || job.status === "cancelling");
  };

  const toggleCollapsed = (job: ImportJob) => {
    setCollapsedByJob((current) => {
      const currentValue =
        job.id in current
          ? current[job.id]
          : !(job.status === "running" || job.status === "paused" || job.status === "cancelling");
      return { ...current, [job.id]: !currentValue };
    });
  };

  const runningCount = queue?.running_count ?? queue?.active_job_ids?.length ?? 0;
  const slotCount = queue?.max_concurrent_jobs ?? runningCount;

  return (
    <section className="import-queue">
      <div className="import-queue__title">
        <span ref={headingRef} tabIndex={-1}>
          {t("addImages")}
        </span>
        <div>
          {queue?.overall_eta_seconds != null && (
            <span>
              {t("totalAbout")} {formatEtaDuration(queue.overall_eta_seconds)}
            </span>
          )}
          {queue && queue.queued_count > 0 && <b>{queue.queued_count}</b>}
        </div>
      </div>
      {queue && (
        <div className="import-queue__summary">
          <span>
            {t("active")} {runningCount}
          </span>
          <span>
            {t("canRunAtOnce")} {slotCount}
          </span>
          <span>
            {t("waiting")} {queue.queued_count}
          </span>
          {!!queue.waiting_for_source_count && (
            <span>
              {t("folderUnavailable")} {queue.waiting_for_source_count}
            </span>
          )}
          <span>
            {t("totalTasks")} {queue.jobs.length}
          </span>
        </div>
      )}
      {error && <div className="import-queue__error">{error}</div>}
      {historyNotice && <p role="status">{historyNotice}</p>}
      <div className="import-queue__jobs">
        {visibleJobs.map((job) => (
          <ImportJobCard
            key={job.id}
            job={job}
            onAction={handleAction}
            collapsed={isCollapsed(job)}
            onToggleCollapse={() => toggleCollapsed(job)}
          />
        ))}
      </div>
      {historyEntry && (
        <ConfirmActionDialog
          title={t("removeImportFromHistory")}
          confirmLabel={t("deleteEntry")}
          onClose={() => setHistoryEntry(null)}
          onConfirm={async () => {
            await deleteImportHistoryEntry(historyEntry.id);
            setHistoryNotice(t("theImportWasRemovedFromHistory"));
            requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
          }}
          returnFocusRef={headingRef}
          errorMessage={t("couldNotRemoveTheImportFromHistory")}
        >
          {t("deleteNamedHistory", { name: folderName(historyEntry.folder_path) })}
        </ConfirmActionDialog>
      )}
    </section>
  );
};

export default ImportProgress;
