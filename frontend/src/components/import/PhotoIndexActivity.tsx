import i18next from "i18next";
import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { useSemanticSearchStatus } from "../visual-search/useSemanticSearchStatus";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import {
  fetchPhotoWorkStatus,
  setPhotoWorkBoost,
  type PhotoWorkStatus,
} from "../visual-search/semanticSearchApi";
import {
  photoIndexBlockedReasonLabel,
  photoIndexPhaseLabel,
  type VisualSearchStatus,
} from "../visual-search/visualSearchApi";

import { useVisualIndexStatus } from "../visual-search/VisualIndexStatus";
import { ActivityProgress } from "./ActivityProgress";
import ActionPopover from "../shared/ActionPopover";

const formatNumber = (value: number) => value.toLocaleString(i18next.language);
const activePhases = new Set(["reconciling", "preparing", "indexing", "fingerprints"]);

type IndexActivityState = "running" | "waiting" | "paused";

function indexBlocker(index: VisualSearchStatus) {
  if (index.paused || index.state === "paused") return undefined;
  return photoIndexBlockedReasonLabel(index.storage_limited ? "storage" : index.blocked_reason);
}

function indexActivityState(index: VisualSearchStatus | undefined): IndexActivityState | undefined {
  if (!index?.enabled || index.state === "disabled" || index.state === "unavailable")
    return undefined;
  if (index.paused || index.state === "paused") return "paused";
  if (index.phase === "ready") return undefined;
  if (index.phase === "waiting" || indexBlocker(index)) return "waiting";
  if (activePhases.has(index.phase ?? "") || index.state === "indexing") return "running";
  return index.state === "pending" ? "waiting" : undefined;
}

interface PhotoIndexEntry {
  label: string;
  index: VisualSearchStatus;
  state?: IndexActivityState;
  stale: boolean;
}

export function usePhotoIndexActivities(open: boolean) {
  const { t } = useTranslation("tasks");
  const { status: similar, error: similarError } = useVisualIndexStatus(open);
  const { status: semantic, error: semanticError } = useSemanticSearchStatus(open);
  const indexes: PhotoIndexEntry[] = [];
  const shared =
    similar?.enabled && semantic?.enabled && similar.shared_index && semantic.shared_index;
  if (similar?.enabled && !shared)
    indexes.push({
      label: t("imageSimilarity"),
      index: similar,
      state: indexActivityState(similar),
      stale: Boolean(similarError),
    });
  if (semantic?.enabled)
    indexes.push({
      label: shared ? t("imageSimilarityAndContentSearch") : t("contentSearch"),
      index: semantic,
      state: semantic.model_operation ? undefined : indexActivityState(semantic),
      stale: Boolean(semanticError),
    });
  return indexes;
}

function waitingDuration(seconds: number | null | undefined) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 1) return undefined;
  const whole = Math.floor(seconds);
  if (whole < 60) return i18next.t("tasks:secondsShort", { seconds: formatNumber(whole) });
  if (whole < 3600)
    return i18next.t("tasks:minutesShort", { minutes: formatNumber(Math.floor(whole / 60)) });
  return i18next.t("tasks:hoursMinutes", {
    hours: formatNumber(Math.floor(whole / 3600)),
    minutes: formatNumber(Math.floor(whole / 60) % 60),
  });
}

function IndexProgress({ label, index, state, stale }: PhotoIndexEntry) {
  const { t } = useTranslation("tasks");
  const phase =
    (state === "waiting"
      ? t("queued")
      : state === "paused"
        ? t("paused")
        : photoIndexPhaseLabel(index)) ?? (state === "running" ? t("preparingPhotos") : undefined);
  const blocker = indexBlocker(index);
  const waited = !stale && state === "waiting" ? waitingDuration(index.waiting_seconds) : undefined;
  const committed =
    typeof index.last_commit_at === "number" ? new Date(index.last_commit_at * 1000) : undefined;
  const commitTime = committed && Number.isFinite(committed.getTime()) ? committed : undefined;
  return (
    <li
      className={`photo-index-activity__item${state === "waiting" || state === "paused" ? " photo-index-activity__item--waiting" : ""}`}
    >
      <p>
        <strong>{label}</strong> ·{" "}
        {t("indexCountProgress", { indexed: index.indexed, total: index.total })}
        {phase && ` · ${phase}`}
      </p>
      {!stale && state && index.total > 0 && (
        <ActivityProgress value={(index.indexed / index.total) * 100} label={label} />
      )}
      {blocker && <p>{blocker}</p>}
      {stale && <p>{t("lastKnownStatusLabel")}</p>}
      {(waited || commitTime || index.unavailable > 0) && (
        <dl className="photo-index-activity__details">
          {waited && (
            <>
              <dt>{t("waitTime")}</dt>
              <dd>{waited}</dd>
            </>
          )}
          {commitTime && (
            <>
              <dt>{t("lastProgress")}</dt>
              <dd>
                <time dateTime={commitTime.toISOString()}>
                  {commitTime.toLocaleString(i18next.language, {
                    dateStyle: "short",
                    timeStyle: "medium",
                  })}
                </time>
              </dd>
            </>
          )}
          {index.unavailable > 0 && (
            <>
              <dt>{t("unavailable")}</dt>
              <dd>{formatNumber(index.unavailable)}</dd>
            </>
          )}
        </dl>
      )}
    </li>
  );
}

export default function PhotoIndexActivity({ indexes }: { indexes: PhotoIndexEntry[] }) {
  const { t } = useTranslation("tasks");
  const [work, setWork] = useState<PhotoWorkStatus>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const { values, loading, setPreference } = useUiPreferences();

  useEffect(() => {
    if (busy) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let reading = false;
    async function read() {
      window.clearTimeout(timer);
      if (document.hidden || reading) return;
      reading = true;
      try {
        const activity = await fetchPhotoWorkStatus(controller.signal);
        if (!controller.signal.aborted) setWork(activity);
      } catch {
        /* Retain the last known acceleration settings. */
      } finally {
        reading = false;
        if (!controller.signal.aborted && !document.hidden)
          timer = window.setTimeout(() => void read(), 4000);
      }
    }
    document.addEventListener("visibilitychange", read);
    void read();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", read);
    };
  }, [busy]);

  const activeIndexes = indexes.filter(({ state, stale }) => state || stale);
  const idleIndexes = indexes.filter(({ state, stale }) => !state && !stale);
  const showIndexes = activeIndexes.length > 0 || work?.boosted;
  if (!work && !showIndexes) return null;
  const pending = indexes.some(
    ({ index, state, stale }) =>
      !stale &&
      state !== "paused" &&
      (index.state === "pending" || index.state === "indexing" || index.phase === "fingerprints"),
  );
  const title = showIndexes ? t("photoIndexes") : t("backgroundWork");
  const sharedBlocker = photoIndexBlockedReasonLabel(work?.index_blocked_reason);
  const modeHints = {
    import: t("duringImportsPhotoIndexesUseOnlySomeOfThe"),
    foreground: t("requestedPhotosAndPreviewsTakePriority"),
    idle: undefined,
  };
  const sharedHint = sharedBlocker ?? modeHints[work?.index_mode ?? "idle"];
  const showSharedHint =
    sharedHint && !indexes.some(({ index }) => indexBlocker(index) === sharedHint);
  const laneLimit =
    work?.index_lane_limit === undefined
      ? work?.effective_workers
      : Math.min(work.index_lane_limit, work.effective_workers ?? work.index_lane_limit);
  const activeWorkers = work?.active_workers;
  const toggleBoost = async () => {
    if (!work || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      setWork(await setPhotoWorkBoost(!work.boosted));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("couldNotChangeAcceleration"));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  return (
    <section className="activity-center__section photo-index-activity" aria-label={title}>
      <header className="photo-index-activity__heading">
        {showIndexes && <h3 className="activity-center__section-title">{title}</h3>}
        <ActionPopover label={t("backgroundOptions")} closeOnAction={false}>
          <div className="photo-index-activity__options">
            <label>
              <input
                type="checkbox"
                checked={values.photo_work_idle_acceleration}
                disabled={loading}
                onChange={(event) =>
                  setPreference("photo_work_idle_acceleration", event.currentTarget.checked)
                }
              />
              {t("automaticallySpeedUpWhenIdle")}
            </label>
            {pending && activeWorkers !== undefined && laneLimit !== undefined && (
              <p>{t("indexLanes", { active: activeWorkers, limit: laneLimit })}</p>
            )}
            {idleIndexes.length > 0 && (
              <ul className="photo-index-activity__list">
                {idleIndexes.map((entry) => (
                  <IndexProgress key={entry.label} {...entry} />
                ))}
              </ul>
            )}
            {work && (pending || work.boosted) && (
              <button
                type="button"
                className="secondary-button"
                aria-disabled={busy}
                aria-busy={busy}
                onClick={() => void toggleBoost()}
              >
                {work.boosted ? t("stopAcceleration") : t("temporarilySpeedUpPhotoIndexing")}
              </button>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </ActionPopover>
      </header>
      {activeIndexes.length > 0 && (
        <ul className="photo-index-activity__list">
          {activeIndexes.map((entry) => (
            <IndexProgress key={entry.label} {...entry} />
          ))}
        </ul>
      )}
      {pending && showSharedHint && <p>{sharedHint}</p>}
      {work?.automatic_boost && values.photo_work_idle_acceleration && pending && (
        <p role="status">
          {work.effective_workers === 0
            ? t("automaticAccelerationIsWaitingForFreeMemory")
            : t("photoIndexingSpeedsUpAutomaticallyWhenTheAppIs")}
        </p>
      )}
      {work?.boosted && (
        <p role="status">
          {work.admission_paused
            ? t("accelerationIsWaitingForOtherActivities")
            : work.effective_workers === 0
              ? t("accelerationIsWaitingForFreeMemory")
              : t("accelerationIsOn")}
        </p>
      )}
    </section>
  );
}
