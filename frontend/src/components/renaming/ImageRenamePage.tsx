import i18next from "i18next";
import { type TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { Icon } from "../shared/Icon";
import { ActionButton } from "../shared/ActionButton";
import React, {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  API_BASE,
  type ApplyImageRenamePayload,
  type ApplyImageRenameResult,
  ImageRenameCandidate,
  type ImageRenamePreview,
  applyImageRenames,
  fetchImageRenameCandidateCount,
  fetchImageRenameCandidates,
  openImageLocation,
  previewImageRenames,
  requestJson,
  fetchSettings,
  type FilenamePersonNameForm,
} from "../../utils/api";
import { pathBasename } from "../../utils/pathDisplay";
import { copyTextToClipboard } from "../../utils/clipboard";
import { beginOperationActivity } from "../import/operationActivity";
import OperationActivityLink from "../import/OperationActivityLink";
import LibraryFilterBar from "../shared/LibraryFilterBar";
import FolderFilterModal from "../shared/FolderFilterModal";
import { subscribeToTopic } from "../../utils/events";
import { useModalFocus } from "../../hooks/useModalFocus";
import { useWorkspaceNavigation } from "../../hooks/useWorkspaceNavigation";
import ActionPopover from "../shared/ActionPopover";
import "./ImageRenamePage.css";

const DEFAULT_PAGE_SIZE = 25;
const PAGE_SIZE_OPTIONS = [25, 50, 100, 200];
const SKELETON_ROW_COUNT = 6;
const LIVE_REFRESH_BATCH_MS = 2500;
const FINAL_REFRESH_DELAY_MS = 120;
const USER_IDLE_DELAY_MS = 900;
const REVIEW_PAGE_SIZE = 20;
const OUTCOME_PAGE_SIZE = 12;
type ImageGroupingMode = "date" | "folder";
type SortDirection = "desc" | "asc";
type OutcomeFilter = "all" | "errors" | "skipped" | "renamed";

interface OutcomeRow {
  path: string;
  label: ReturnType<typeof skipReasonKey> | "fileError" | "renamed";
  description?: string;
  recoveryPath?: string;
  destination?: string;
}

interface RenameReview {
  payload: ApplyImageRenamePayload;
  count: number;
}

interface RenameReport {
  result: ApplyImageRenameResult;
  unreported: number;
}

interface RenameRecoveryPaths {
  source_path: string;
  target_path: string;
  staging_path: string;
}

interface RenameRecovery {
  pending_count: number;
  pending: RenameRecoveryPaths[];
  quarantined_count?: number;
  quarantined?: RenameRecoveryPaths[];
  resolved_count?: number;
}

async function requestRenameRecovery(
  method = "GET",
  signal?: AbortSignal,
): Promise<RenameRecovery> {
  return requestJson(
    `${API_BASE}/image-renames/recovery`,
    { method, signal },
    i18next.t("tasks:couldNotCheckInterruptedRenames"),
  );
}

interface RenameWorkspace {
  folders: string[];
  persons: string[];
  sortBy: ImageGroupingMode;
  sortDirection: SortDirection;
  pageSize: number;
  offset: number;
  scrollTop: number;
}

function skipReasonKey(reason: string) {
  switch (reason) {
    case "already_matches":
      return "skip_already_matches";
    case "target_exists":
      return "skip_target_exists";
    case "batch_target_conflict":
      return "skip_batch_target_conflict";
    case "source_alias":
      return "skip_source_alias";
    case "source_changed":
      return "skip_source_changed";
    case "exclusive_rename_unavailable":
      return "skip_exclusive_rename_unavailable";
    case "preview_changed":
      return "skip_preview_changed";
    case "missing_source":
      return "skip_missing_source";
    case "invalid_filename":
      return "skip_invalid_filename";
    case "filename_too_long":
      return "skip_filename_too_long";
    default:
      return "skipped";
  }
}

function skippedReasonCounts(items: ReadonlyArray<{ reason: string | null }>) {
  const counts = new Map<ReturnType<typeof skipReasonKey>, number>();
  for (const item of items) {
    if (item.reason) {
      const label = skipReasonKey(item.reason);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  return counts;
}

function RenameOutcomeDetails({
  result,
  onCopyPath,
}: {
  result: ApplyImageRenameResult;
  onCopyPath: (path: string) => Promise<void>;
}) {
  const { t } = useTranslation("tasks");
  const [filter, setFilter] = useState<OutcomeFilter>("all");
  const [page, setPage] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const records = useMemo((): Record<Exclude<OutcomeFilter, "all">, OutcomeRow[]> => {
    const errors = result.errors ?? [];
    return {
      errors: [
        ...errors.filter((item) => item.recovery_path),
        ...errors.filter((item) => !item.recovery_path),
      ].map((item) => ({
        path: item.path,
        label: "fileError",
        description: item.reason,
        recoveryPath: item.recovery_path,
      })),
      skipped: (result.skipped ?? []).map((item) => ({
        path: item.path,
        label: skipReasonKey(item.reason),
      })),
      renamed: (result.renamed ?? []).map((item) => ({
        path: item.from_path,
        label: "renamed",
        destination: item.to_path,
      })),
    };
  }, [result]);
  const rows = useMemo(
    () =>
      filter === "all"
        ? [...records.errors, ...records.skipped, ...records.renamed]
        : records[filter],
    [filter, records],
  );
  if (!rows.length) return null;

  const start = page * OUTCOME_PAGE_SIZE;
  const end = start + OUTCOME_PAGE_SIZE;
  const total = rows.length;
  const showPage = (nextPage: number) => {
    setPage(nextPage);
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  return (
    <details className="rename-outcome__details" open={Boolean(records.errors[0]?.recoveryPath)}>
      <summary>{t("fileMessages")}</summary>
      <div className="rename-outcome__tools">
        <label className="rename-pagination__field">
          {t("fileResultFilter")}
          <select
            className="app-select"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value as OutcomeFilter);
              showPage(0);
            }}
          >
            <option value="all">{t("allFileResults")}</option>
            <option value="errors" disabled={!records.errors.length}>
              {t("fileResultErrors")}
            </option>
            <option value="skipped" disabled={!records.skipped.length}>
              {t("skipped")}
            </option>
            <option value="renamed" disabled={!records.renamed.length}>
              {t("renamed")}
            </option>
          </select>
        </label>
        <p role="status">
          {t("fileDetailsRange", { start: start + 1, end: Math.min(end, total), total })}
        </p>
      </div>
      <ul ref={listRef} tabIndex={0} aria-label={t("fileMessages")}>
        {rows.slice(start, end).map(({ path, label, description, recoveryPath, destination }) => (
          <li key={`${label}:${path}`}>
            <strong>{t(label)}</strong>
            <code>{path}</code>
            {destination && (
              <code aria-label={t("newPath", { path: destination })}>→ {destination}</code>
            )}
            {description && <span>{description}</span>}
            {recoveryPath && (
              <div className="rename-outcome__recovery">
                <strong>{t("recoveryPath")}</strong>
                <code>{recoveryPath}</code>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void onCopyPath(recoveryPath)}
                >
                  {t("copyPath")}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {total > OUTCOME_PAGE_SIZE && (
        <nav className="rename-outcome__tools" aria-label={t("fileResultPages")}>
          <button
            type="button"
            className="secondary-button"
            aria-disabled={page === 0}
            onClick={() => {
              if (page > 0) showPage(page - 1);
            }}
          >
            {t("back")}
          </button>
          <button
            type="button"
            className="secondary-button"
            aria-disabled={end >= total}
            onClick={() => {
              if (end < total) showPage(page + 1);
            }}
          >
            {t("next")}
          </button>
        </nav>
      )}
    </details>
  );
}

function previewOrder(reason: string | null) {
  if (reason === "already_matches") return 2;
  return reason ? 0 : 1;
}

function isSelectable(item: ImageRenameCandidate) {
  return (
    !item.validation_error &&
    item.current_filename !== item.proposed_filename &&
    // eslint-disable-next-line no-control-regex -- A filename cannot contain a NUL byte.
    !/[/\\\u0000]/.test(item.proposed_filename)
  );
}

function filenameWarning(item: ImageRenameCandidate, t: TFunction<"tasks">) {
  if (item.validation_error === "filename_too_long") {
    return t("filenameTooLong");
  }
  if (!isSelectable(item)) {
    return item.current_filename === item.proposed_filename
      ? t("skip_already_matches")
      : t("invalidChar");
  }
  if (item.omitted_person_count) return t("omitted", { count: item.omitted_person_count });
  return null;
}

const ImageRenamePage: React.FC<{
  active: boolean;
  onOpenFilenameSettings: () => void;
}> = ({ active, onOpenFilenameSettings }) => {
  const { t, i18n } = useTranslation("tasks");
  const number = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const [items, setItems] = useState<ImageRenameCandidate[]>([]);
  const [availablePersons, setAvailablePersons] = useState<string[]>([]);
  const [nameForm, setNameForm] = useState<FilenamePersonNameForm>("full");
  const [selectedPersons, setSelectedPersons] = useState<string[]>([]);
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);
  const [showFolderFilter, setShowFolderFilter] = useState(false);
  const [groupingMode, setGroupingMode] = useState<ImageGroupingMode>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState<number | null>(null);
  // Unfiltered candidate count, so the bar can say "162 von 3.000".
  const [libraryTotal, setLibraryTotal] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isTotalLoading, setIsTotalLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectionMode, setSelectionMode] = useState<"manual" | "all">("manual");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [excludedPaths, setExcludedPaths] = useState<Set<string>>(new Set());
  const [selectionReset, setSelectionReset] = useState(false);
  const [renameReview, setRenameReview] = useState<RenameReview | null>(null);
  const [reviewPreview, setReviewPreview] = useState<ImageRenamePreview | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const [reviewPage, setReviewPage] = useState(0);
  const [renameReport, setRenameReport] = useState<RenameReport | null>(null);
  const [renameRecovery, setRenameRecovery] = useState<RenameRecovery | null>(null);
  const [recoveryReadError, setRecoveryReadError] = useState<string | null>(null);
  const [isReadingRecovery, setIsReadingRecovery] = useState(false);
  const [isCheckingRecovery, setIsCheckingRecovery] = useState(false);
  const [recoveryRevision, setRecoveryRevision] = useState(0);
  const [message, setMessage] = useState<{
    key: "restored" | "manualReview" | "pathCopied" | "pathOpened";
    count?: number;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [renameActivityId, setRenameActivityId] = useState<string>();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mutationRefresh, setMutationRefresh] = useState(0);
  const [pageJumpInput, setPageJumpInput] = useState("1");
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [navigationRevision, setNavigationRevision] = useState(0);
  const pageRef = useRef<HTMLDivElement>(null);
  const pendingResume = useRef<{ offset: number; scrollTop: number }>();
  const activeRequestRef = useRef(0);
  const pendingOffsetRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const totalAbortRef = useRef<AbortController | null>(null);
  const libraryTotalAbortRef = useRef<AbortController | null>(null);
  const hasActivatedLiveRefreshRef = useRef(false);
  const reviewDialogRef = useRef<HTMLElement>(null);
  const reportRef = useRef<HTMLElement>(null);
  const submittingRef = useRef(false);
  const checkingRecoveryRef = useRef(false);
  const recoveryReadRef = useRef<AbortController | null>(null);
  const reviewOpenRef = useRef(false);
  useEffect(() => {
    if (!active) return;
    let current = true;
    void fetchSettings().then(
      (settings) => {
        if (current) setNameForm(settings.filename_person_name_form ?? "full");
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [active]);

  const hasFilters = selectedFolders.length > 0 || selectedPersons.length > 0;

  useWorkspaceNavigation<RenameWorkspace>("renaming", {
    capture: () => ({
      folders: selectedFolders,
      persons: selectedPersons,
      sortBy: groupingMode,
      sortDirection,
      pageSize,
      offset,
      scrollTop: pageRef.current?.closest(".page-content")?.scrollTop ?? 0,
    }),
    restore: (snapshot) => {
      pendingResume.current = {
        offset: snapshot?.offset ?? 0,
        scrollTop: snapshot?.scrollTop ?? 0,
      };
      setSelectedFolders(snapshot?.folders ?? []);
      setSelectedPersons(snapshot?.persons ?? []);
      setGroupingMode(snapshot?.sortBy ?? "date");
      setSortDirection(snapshot?.sortDirection ?? "desc");
      setPageSize(snapshot?.pageSize ?? DEFAULT_PAGE_SIZE);
      setShowFolderFilter(false);
      setRenameReview(null);
      setRenameReport(null);
      setRenameRecovery(null);
      setRecoveryReadError(null);
      handleClearSelection();
      setNavigationRevision((value) => value + 1);
    },
  });
  reviewOpenRef.current = renameReview !== null;
  useModalFocus(
    reviewDialogRef,
    () => setRenameReview(null),
    !isSubmitting,
    active && renameReview !== null,
  );

  useEffect(() => {
    if (!active) setRenameReview(null);
  }, [active]);

  const reviewPayload = renameReview?.payload;
  useEffect(() => {
    if (!active || !reviewPayload) return;
    const controller = new AbortController();
    void previewImageRenames(reviewPayload, controller.signal).then(
      (preview) => {
        if (!controller.signal.aborted) {
          setReviewPreview({
            ...preview,
            items: [...preview.items].sort(
              (a, b) => previewOrder(a.reason) - previewOrder(b.reason),
            ),
          });
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setReviewError(error instanceof Error ? error.message : t("couldNotLoadTheCheck"));
        }
      },
    );
    return () => controller.abort();
  }, [active, reviewPayload, reviewAttempt]);

  useEffect(() => {
    if (!active || checkingRecoveryRef.current) return;
    const controller = new AbortController();
    recoveryReadRef.current = controller;
    setIsReadingRecovery(true);
    void requestRenameRecovery("GET", controller.signal)
      .then(
        (report) => {
          if (controller.signal.aborted) return;
          setRenameRecovery(report);
          setRecoveryReadError(null);
        },
        (failure: unknown) => {
          if (controller.signal.aborted) return;
          setRecoveryReadError(
            failure instanceof Error ? failure.message : t("couldNotCheckInterruptedRenames"),
          );
        },
      )
      .finally(() => {
        if (!controller.signal.aborted) setIsReadingRecovery(false);
      });
    return () => {
      controller.abort();
      recoveryReadRef.current = null;
    };
  }, [active, mutationRefresh, navigationRevision, recoveryRevision]);

  useEffect(() => {
    if (active && renameReport) reportRef.current?.focus();
  }, [renameReport]);

  const loadTotalCount = async (background = false) => {
    const controller = new AbortController();
    totalAbortRef.current?.abort();
    totalAbortRef.current = controller;
    if (!background) {
      setIsTotalLoading(true);
      setTotal(null);
    }
    try {
      const nextTotal = await fetchImageRenameCandidateCount({
        folders: selectedFolders,
        persons: selectedPersons,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setTotal(nextTotal);
        if (!hasFilters) {
          libraryTotalAbortRef.current?.abort();
          setLibraryTotal(nextTotal);
        }
      }
    } catch {
      if (!controller.signal.aborted && !background) {
        setTotal(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsTotalLoading(false);
      }
    }
  };

  const loadData = async (nextOffset = 0, background = false) => {
    pendingOffsetRef.current = nextOffset;
    const requestId = activeRequestRef.current + 1;
    activeRequestRef.current = requestId;
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    if (!background) setIsLoading(true);
    if (!background) setLoadError(null);
    try {
      const renameData = await fetchImageRenameCandidates({
        folders: selectedFolders,
        persons: selectedPersons,
        sortBy: groupingMode,
        sortDirection,
        limit: pageSize,
        offset: nextOffset,
        signal: controller.signal,
      });
      if (controller.signal.aborted || activeRequestRef.current !== requestId) {
        return;
      }
      setLoadError(null);
      setItems(renameData.items);
      setAvailablePersons(renameData.available_persons);
      if (renameData.total !== null) {
        setTotal(renameData.total);
      }
      setOffset(renameData.offset);
      setHasMore(renameData.has_more);
      setHasLoadedOnce(true);
      const resume = pendingResume.current;
      if (resume && nextOffset === resume.offset) {
        pendingResume.current = undefined;
        window.requestAnimationFrame(() =>
          window.requestAnimationFrame(() => {
            if (activeRequestRef.current === requestId)
              pageRef.current?.closest(".page-content")?.scrollTo({ top: resume.scrollTop });
          }),
        );
      }
    } catch (error) {
      if (controller.signal.aborted || background) {
        return;
      }
      setLoadError(error instanceof Error ? error.message : t("couldNotLoadRenameSuggestions"));
    } finally {
      if (activeRequestRef.current === requestId) {
        activeAbortRef.current = null;
        setIsLoading(false);
      }
    }
  };

  const refreshLibraryTotal = useCallback(async () => {
    const controller = new AbortController();
    libraryTotalAbortRef.current?.abort();
    libraryTotalAbortRef.current = controller;
    try {
      const count = await fetchImageRenameCandidateCount({ signal: controller.signal });
      if (!controller.signal.aborted) setLibraryTotal(count);
    } catch {
      // Keep the previous library count until another update is available.
    }
  }, []);

  // Keep queued automatic updates attached to the workspace through filter changes.
  const liveQuery = useRef({ loadData, loadTotalCount, hasFilters });
  useLayoutEffect(() => {
    liveQuery.current = { loadData, loadTotalCount, hasFilters };
  });

  useEffect(() => {
    void loadData(pendingResume.current?.offset ?? 0);
  }, [groupingMode, pageSize, sortDirection, selectedFolders, selectedPersons, navigationRevision]);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      totalAbortRef.current?.abort();
    };
  }, []);

  // Sorting and pagination only change which rows are displayed.
  useEffect(() => {
    void loadTotalCount();
  }, [selectedFolders, selectedPersons]);

  useEffect(() => {
    if (active && hasFilters && libraryTotal === null) void refreshLibraryTotal();
  }, [active, hasFilters, libraryTotal, refreshLibraryTotal]);

  useEffect(() => {
    if (!mutationRefresh) return;
    // Refresh the filters visible when the write completes. The user may have
    // changed folders or people while the selected files were being renamed.
    void Promise.all([loadData(pendingOffsetRef.current), loadTotalCount()]);
  }, [mutationRefresh]);

  const pageOutOfRange = total !== null && offset > 0 && offset >= total;
  useEffect(() => {
    if (total === null || !pageOutOfRange || isLoading || isTotalLoading || loadError) return;
    const lastOffset = Math.floor(Math.max(0, total - 1) / pageSize) * pageSize;
    void loadData(lastOffset);
  }, [total, pageOutOfRange, isLoading, isTotalLoading, loadError, pageSize]);

  const selectedCount = useMemo(() => {
    if (selectionMode === "all") {
      return total === null ? 0 : Math.max(total - excludedPaths.size, 0);
    }
    return selectedPaths.size;
  }, [excludedPaths.size, selectedPaths.size, selectionMode, total]);
  const selectionLabel =
    selectionMode === "all" && total !== null
      ? selectedCount === total
        ? t("allMatches", { count: total })
        : t("someSelected", { count: total, selected: selectedCount })
      : selectedCount
        ? t("selectedFiles", { count: selectedCount })
        : t("noSelection");
  const unchangedFiles =
    reviewPreview?.items.filter(({ reason }) => reason === "already_matches").length ?? 0;
  const blockedFiles = Math.max(0, (reviewPreview?.skipped_count ?? 0) - unchangedFiles);

  const isSelected = (path: string) =>
    selectionMode === "all" ? !excludedPaths.has(path) : selectedPaths.has(path);
  const selectableItems = items.filter(isSelectable);
  const canReview = selectedCount > 0 && !isLoading && !loadError && !isSubmitting;

  const toggleItem = (path: string) => {
    setSelectionReset(false);
    setMessage(null);
    setActionError(null);
    if (selectionMode === "all") {
      setExcludedPaths((current) => {
        const next = new Set(current);
        if (next.has(path)) {
          next.delete(path);
        } else {
          next.add(path);
        }
        return next;
      });
      return;
    }

    setSelectedPaths((current) => {
      const next = new Set(current);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const handleSelectPage = () => {
    setSelectionReset(false);
    if (selectionMode === "all") {
      const pagePaths = new Set(selectableItems.map((item) => item.path));
      setExcludedPaths((current) => new Set([...current].filter((path) => !pagePaths.has(path))));
      return;
    }

    setSelectedPaths(
      (current) => new Set([...current, ...selectableItems.map((item) => item.path)]),
    );
  };

  const handleSelectAll = () => {
    setSelectionReset(false);
    setSelectionMode("all");
    setSelectedPaths(new Set());
    setExcludedPaths(new Set());
  };

  const handleClearSelection = () => {
    setSelectionReset(false);
    setSelectionMode("manual");
    setSelectedPaths(new Set());
    setExcludedPaths(new Set());
  };

  const changeFilters = (folders: string[], persons: string[]) => {
    const foldersChanged =
      folders.length !== selectedFolders.length ||
      folders.some((folder) => !selectedFolders.includes(folder));
    const personsChanged =
      persons.length !== selectedPersons.length ||
      persons.some((person) => !selectedPersons.includes(person));
    if (!foldersChanged && !personsChanged) return;

    pendingResume.current = undefined;
    handleClearSelection();
    setSelectionReset(selectedCount > 0);
    if (foldersChanged) setSelectedFolders(folders);
    if (personsChanged) setSelectedPersons(persons);
  };

  useEffect(() => {
    if (!active) return;
    let isMounted = true;
    let refreshInFlight = false;
    let refreshPending = false;
    let refreshTimer: number | null = null;
    let userBusyUntil = 0;

    const refreshVisibleData = async () => {
      if (document.visibilityState !== "visible") return;
      if (reviewOpenRef.current || submittingRef.current || activeAbortRef.current) {
        scheduleRefresh();
        return;
      }
      const idleIn = userBusyUntil - performance.now();
      if (idleIn > 0) {
        scheduleRefresh(idleIn + 50);
        return;
      }
      if (refreshInFlight) {
        refreshPending = true;
        return;
      }
      refreshInFlight = true;
      try {
        const query = liveQuery.current;
        await Promise.all([
          query.loadData(pendingOffsetRef.current, true),
          query.loadTotalCount(true),
          query.hasFilters ? refreshLibraryTotal() : undefined,
        ]);
      } finally {
        refreshInFlight = false;
        if (isMounted && refreshPending) {
          refreshPending = false;
          scheduleRefresh(LIVE_REFRESH_BATCH_MS);
        }
      }
    };

    const scheduleRefresh = (delay = LIVE_REFRESH_BATCH_MS, replacePending = false) => {
      if (refreshTimer !== null) {
        if (!replacePending) return;
        window.clearTimeout(refreshTimer);
      }
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        void refreshVisibleData();
      }, delay);
    };

    const noteUserActivity = () => {
      userBusyUntil = performance.now() + USER_IDLE_DELAY_MS;
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        scheduleRefresh(FINAL_REFRESH_DELAY_MS, true);
      }
    };
    const handleWindowFocus = () => scheduleRefresh(FINAL_REFRESH_DELAY_MS, true);
    const unsubscribeClusters = subscribeToTopic<{ reason?: string }>("clusters", (update) => {
      if (update?.reason === "image_rename_recovery") setRecoveryRevision((value) => value + 1);
      const isBackgroundCheckpoint = update?.reason === "background_progress";
      scheduleRefresh(
        isBackgroundCheckpoint ? LIVE_REFRESH_BATCH_MS : FINAL_REFRESH_DELAY_MS,
        !isBackgroundCheckpoint,
      );
    });
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("scroll", noteUserActivity, true);
    document.addEventListener("pointerdown", noteUserActivity, true);
    window.addEventListener("focus", handleWindowFocus);
    if (hasActivatedLiveRefreshRef.current) {
      scheduleRefresh(FINAL_REFRESH_DELAY_MS, true);
    } else {
      hasActivatedLiveRefreshRef.current = true;
    }

    return () => {
      isMounted = false;
      libraryTotalAbortRef.current?.abort();
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      unsubscribeClusters();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("scroll", noteUserActivity, true);
      document.removeEventListener("pointerdown", noteUserActivity, true);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [active, refreshLibraryTotal]);

  const openRenameReview = () => {
    if (!canReview) return;
    setActionError(null);
    setReviewPreview(null);
    setReviewError(null);
    setReviewPage(0);
    setRenameReview({
      count: selectedCount,
      payload: {
        ...(selectionMode === "all"
          ? { rename_all: true, excluded_paths: Array.from(excludedPaths) }
          : { selected_paths: Array.from(selectedPaths) }),
        folders: selectedFolders,
        persons: selectedPersons,
        sort_by: groupingMode,
        sort_direction: sortDirection,
      },
    });
  };

  const handleSubmit = async () => {
    if (!renameReview || !reviewPreview?.ready_count || submittingRef.current || !active) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setActionError(null);
    setMessage(null);
    setRenameReport(null);
    const requestedCount = reviewPreview.ready_count;
    const activity =
      requestedCount > 1
        ? beginOperationActivity({
            title: t("renameFiles"),
            summary: t("renamingCount", { count: requestedCount }),
            target: { page: "renaming" },
            linkLabel: t("openFilenames"),
          })
        : undefined;
    setRenameActivityId(activity?.id);
    try {
      const confirmedTargets = Object.fromEntries(
        reviewPreview.items.flatMap((item) =>
          item.target_path && item.source_token && !item.reason
            ? [[item.path, { target_path: item.target_path, source_token: item.source_token }]]
            : [],
        ),
      );
      const alreadySkipped = reviewPreview.items.flatMap((item) =>
        item.reason ? [{ path: item.path, reason: item.reason }] : [],
      );
      const result = await applyImageRenames({
        ...renameReview.payload,
        confirmed_targets: confirmedTargets,
        expected_library_id: reviewPreview.library_id,
      });
      const reported = result.renamed_count + result.skipped_count + result.error_count;
      const unreported = Math.max(0, requestedCount - reported);
      setRenameReport({
        result: {
          ...result,
          skipped: [...alreadySkipped, ...result.skipped],
          skipped_count: alreadySkipped.length + result.skipped_count,
        },
        unreported,
      });
      const counts = [
        t("didRename", { count: result.renamed_count }),
        result.skipped_count + alreadySkipped.length
          ? t("didSkip", { count: result.skipped_count + alreadySkipped.length })
          : "",
        result.error_count ? t("hasErrors", { count: result.error_count }) : "",
        unreported ? t("unreported", { count: unreported }) : "",
      ]
        .filter(Boolean)
        .join(" · ");
      if (result.error_count || unreported) activity?.attention(t("inspectFilenames", { counts }));
      else activity?.complete(counts);
      handleClearSelection();
    } catch (submitError) {
      const detail = submitError instanceof Error ? submitError.message : t("noResponse");
      setActionError(t("retryPreview", { detail }));
      activity?.attention(t("unconfirmed"));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
      setRenameReview(null);
      setMutationRefresh((value) => value + 1);
    }
  };

  const checkRenameRecovery = async () => {
    if (checkingRecoveryRef.current) return;
    checkingRecoveryRef.current = true;
    recoveryReadRef.current?.abort();
    setIsReadingRecovery(false);
    setIsCheckingRecovery(true);
    setActionError(null);
    setMessage(null);
    try {
      const report = await requestRenameRecovery("POST");
      setRenameRecovery(report);
      setRecoveryReadError(null);
      if (report.resolved_count) {
        setMessage({ key: "restored", count: report.resolved_count });
        setMutationRefresh((value) => value + 1);
      } else {
        setMessage({ key: "manualReview" });
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t("checkFailed"));
    } finally {
      checkingRecoveryRef.current = false;
      setIsCheckingRecovery(false);
    }
  };

  const copyCandidatePath = async (path: string) => {
    setActionError(null);
    try {
      await copyTextToClipboard(path);
      setMessage({ key: "pathCopied" });
    } catch (copyError) {
      setActionError(copyError instanceof Error ? copyError.message : t("copyFailed"));
    }
  };

  const showRecoveryPaths = (paths: RenameRecoveryPaths[], total: number) => (
    <details className="rename-outcome__details">
      <summary>{t("affectedPaths")}</summary>
      {total > paths.length && <p>{t("firstPaths", { count: paths.length })}</p>}
      <ul>
        {paths.map((item) => (
          <li key={`${item.source_path}\0${item.target_path}\0${item.staging_path}`}>
            <span>{t("sourcePath")}</span>
            <code>{item.source_path}</code>
            <span>{t("targetPath")}</span>
            <code>{item.target_path}</code>
            <span>{t("stagingPath")}</span>
            <code>{item.staging_path}</code>
            <button
              type="button"
              className="secondary-button"
              onClick={() => void copyCandidatePath(item.staging_path)}
            >
              {t("copyStaging")}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );

  const revealCandidate = async (item: ImageRenameCandidate) => {
    setActionError(null);
    try {
      await openImageLocation(item.image_id, item.path);
      setMessage({ key: "pathOpened" });
    } catch (openError) {
      setActionError(openError instanceof Error ? openError.message : t("openFailed"));
    }
  };

  const handlePageChange = (nextOffset: number) => {
    void loadData(nextOffset);
  };

  const pageStart = items.length === 0 ? 0 : offset + 1;
  const pageEnd = total === null ? offset + items.length : Math.min(offset + items.length, total);
  const currentPage = offset === 0 ? 1 : Math.floor(offset / pageSize) + 1;
  const pageCount = total === null ? null : Math.max(1, Math.ceil(total / pageSize));
  const showSkeletonRows = isLoading && !hasLoadedOnce;
  const showLoadingOverlay = isLoading && hasLoadedOnce;

  useEffect(() => {
    setPageJumpInput(String(currentPage));
  }, [currentPage]);

  const handleJumpToPage = () => {
    if (pageCount === null) {
      return;
    }
    const parsed = Number.parseInt(pageJumpInput, 10);
    if (Number.isNaN(parsed)) {
      setPageJumpInput(String(currentPage));
      return;
    }
    const nextPage = Math.min(Math.max(parsed, 1), pageCount);
    void loadData((nextPage - 1) * pageSize);
  };

  const renderPaginationControls = (position: "top" | "bottom") => (
    <nav
      className={`rename-pagination rename-pagination--${position}${pageCount === 1 ? " rename-pagination--single" : ""}`}
      aria-label={position === "top" ? t("topPages") : t("bottomPages")}
    >
      <div className="rename-pagination__summary">
        <span className="rename-pagination__range">
          {t("pageRange", {
            start: pageStart,
            end: pageEnd,
            total: total === null ? "…" : number.format(total),
          })}
        </span>
        <span>
          {pageCount === null
            ? t("page", { page: currentPage })
            : t("pageOf", { page: currentPage, total: pageCount })}
        </span>
      </div>

      <div className="rename-pagination__controls">
        <label className="rename-pagination__field">
          <span>{t("perPage")}</span>
          <select
            value={pageSize}
            onChange={(event) => setPageSize(Number(event.target.value))}
            disabled={isLoading}
          >
            {PAGE_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <div className="rename-pagination__buttons">
          <button
            className="neon-card"
            onClick={() => handlePageChange(0)}
            disabled={isLoading || currentPage <= 1}
          >
            {t("first")}
          </button>
          <button
            className="neon-card"
            title={t("back")}
            aria-label={t("back")}
            onClick={() => handlePageChange(Math.max(offset - pageSize, 0))}
            disabled={isLoading || currentPage <= 1}
          >
            <Icon name="back" />
            <span>{t("back")}</span>
          </button>
          <button
            className="neon-card"
            title={t("next")}
            aria-label={t("next")}
            onClick={() => handlePageChange(offset + pageSize)}
            disabled={isLoading || (pageCount === null ? !hasMore : currentPage >= pageCount)}
          >
            <Icon name="forward" />
            <span>{t("next")}</span>
          </button>
          <button
            className="neon-card"
            onClick={() => handlePageChange(((pageCount || 1) - 1) * pageSize)}
            disabled={isLoading || pageCount === null || currentPage >= pageCount}
          >
            {t("last")}
          </button>
        </div>

        <div className="rename-pagination__field rename-pagination__field--jump">
          <label htmlFor={`rename-page-${position}`}>{t("goPage")}</label>
          <div className="rename-pagination__jump">
            <input
              type="number"
              id={`rename-page-${position}`}
              min="1"
              max={pageCount ?? undefined}
              value={pageJumpInput}
              onChange={(event) => setPageJumpInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleJumpToPage();
                } else if (event.key === "Escape") {
                  setPageJumpInput(String(currentPage));
                }
              }}
              disabled={isLoading || pageCount === null}
            />
            <button
              className="neon-card"
              onClick={handleJumpToPage}
              disabled={isLoading || pageCount === null}
            >
              {t("jump")}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );

  const renderSkeletonRows = () => (
    <div className="rename-list rename-list--loading" aria-hidden="true">
      {Array.from({ length: SKELETON_ROW_COUNT }).map((_, index) => (
        <div className="rename-row rename-row--skeleton" key={index}>
          <div className="rename-row__checkbox-skeleton loading-placeholder" />
          <div className="rename-row__content">
            <div className="rename-row__path-skeleton loading-placeholder" />
            <div className="rename-row__meta-skeleton">
              <div className="loading-placeholder" />
              <div className="loading-placeholder" />
            </div>
            <div className="rename-row__people-skeleton loading-placeholder" />
          </div>
        </div>
      ))}
    </div>
  );

  const renderRenameReport = () => {
    if (!renameReport) return null;
    const { result, unreported } = renameReport;
    const skipped = result.skipped ?? [];
    const errors = result.errors ?? [];
    const renamed = result.renamed ?? [];
    const skippedByReason = skippedReasonCounts(skipped);
    if (result.skipped_count > skipped.length) {
      const label = "skipped";
      skippedByReason.set(
        label,
        (skippedByReason.get(label) ?? 0) + result.skipped_count - skipped.length,
      );
    }
    const unavailableDetails =
      Math.max(0, result.error_count - errors.length) +
      Math.max(0, result.skipped_count - skipped.length) +
      Math.max(0, result.renamed_count - renamed.length);

    return (
      <section
        ref={reportRef}
        className="settings-card rename-outcome"
        tabIndex={-1}
        aria-labelledby="rename-outcome-title"
      >
        <div className="rename-outcome__header">
          <h2 id="rename-outcome-title">{t("outcome")}</h2>
          <OperationActivityLink activityId={renameActivityId} />
          <button className="neon-card" type="button" onClick={() => setRenameReport(null)}>
            {t("close")}
          </button>
        </div>
        <ul className="rename-outcome__counts" role="status">
          <li>{t("didRename", { count: result.renamed_count })}</li>
          {Array.from(skippedByReason, ([label, count]) => (
            <li key={label}>
              <strong>{count}</strong> {t(label)}
            </li>
          ))}
          {result.error_count > 0 && <li>{t("hasErrors", { count: result.error_count })}</li>}
          {unreported > 0 && <li>{t("unreported", { count: unreported })}</li>}
        </ul>
        {unavailableDetails > 0 && (
          <p>{t("fileDetailsUnavailable", { count: unavailableDetails })}</p>
        )}
        <RenameOutcomeDetails result={result} onCopyPath={copyCandidatePath} />
      </section>
    );
  };

  return (
    <div className="settings-page rename-page" ref={pageRef}>
      <div className="settings-page__header rename-page-header">
        <div>
          <h1 className="settings-page__title">{t("filenames")}</h1>
          <p className="settings-page__copy rename-name-form">
            {t("nameFormat")} <strong>{t(`nameForm_${nameForm}`)}</strong>
          </p>
        </div>
        <ActionButton
          icon="settings"
          variant="quiet"
          className="rename-settings-link"
          aria-label={t("changeSchema")}
          title={t("changeSchema")}
          data-help-anchor="rename-schema"
          type="button"
          onClick={onOpenFilenameSettings}
        >
          {t("changeSchema")}
        </ActionButton>
      </div>

      <a
        className="rename-skip-link"
        href="#rename-file-list"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("rename-file-list")?.focus();
        }}
      >
        {t("toList")}
      </a>

      <LibraryFilterBar
        panelContext={active ? 1 : 0}
        persons={availablePersons}
        selectedPersons={selectedPersons}
        onPersonsChange={(persons) => changeFilters(selectedFolders, persons)}
        sortBy={groupingMode}
        sortDirection={sortDirection}
        onSortChange={(nextSortBy, nextDirection) => {
          setGroupingMode(nextSortBy);
          setSortDirection(nextDirection);
        }}
        selectedFolders={selectedFolders}
        onRemoveFolder={(folder) =>
          changeFilters(
            selectedFolders.filter((entry) => entry !== folder),
            selectedPersons,
          )
        }
        onOpenFolderFilter={() => setShowFolderFilter(true)}
        resultCount={total}
        totalCount={libraryTotal}
        resultNoun={t("files")}
        resultSingular={t("file")}
        resultsUnavailable={Boolean(loadError)}
        onResetFilters={hasFilters ? () => changeFilters([], []) : undefined}
      />

      {loadError && (
        <div className="rename-empty-state" role="alert">
          {loadError}{" "}
          <button type="button" onClick={() => void loadData(pendingOffsetRef.current)}>
            {t("tryAgain")}
          </button>
        </div>
      )}

      {recoveryReadError && (
        <div className="rename-empty-state" role="alert">
          {recoveryReadError}{" "}
          <button
            type="button"
            disabled={isReadingRecovery || isCheckingRecovery}
            onClick={() => setRecoveryRevision((value) => value + 1)}
          >
            {t("refreshStatus")}
          </button>
        </div>
      )}

      {Boolean(renameRecovery?.pending_count) && renameRecovery && (
        <section className="settings-card rename-recovery" aria-labelledby="rename-recovery-title">
          <h2 id="rename-recovery-title">{t("interrupted")}</h2>
          <p>{t("checkRecovery", { count: renameRecovery.pending_count })}</p>
          <button
            type="button"
            className="secondary-button"
            disabled={isCheckingRecovery}
            onClick={() => void checkRenameRecovery()}
          >
            {isCheckingRecovery ? t("checkingPaths") : t("checkPaths")}
          </button>
          {showRecoveryPaths(renameRecovery.pending, renameRecovery.pending_count)}
        </section>
      )}

      {!!renameRecovery?.quarantined_count && (
        <section className="settings-card rename-recovery" aria-labelledby="rename-restored-title">
          <h2 id="rename-restored-title">{t("fromBackup")}</h2>
          <p>{t("checkBackup", { count: renameRecovery.quarantined_count })}</p>
          {showRecoveryPaths(renameRecovery.quarantined ?? [], renameRecovery.quarantined_count)}
        </section>
      )}

      <section className="settings-card rename-toolbar" aria-label={t("fileSelection")}>
        <span className="rename-toolbar__heading" role="status">
          {selectionLabel}
        </span>
        <div className="rename-toolbar__controls">
          <ActionPopover label={t("selection")}>
            <button
              type="button"
              className="secondary-button"
              onClick={handleSelectPage}
              disabled={selectableItems.length === 0 || isLoading || isSubmitting}
            >
              {t("selectPage", { count: selectableItems.length })}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={handleSelectAll}
              disabled={
                total === null || total === 0 || isTotalLoading || isLoading || isSubmitting
              }
            >
              {t("selectAll", { total: total === null ? "…" : number.format(total) })}
            </button>
            {selectedCount > 0 && (
              <button
                type="button"
                className="secondary-button"
                onClick={handleClearSelection}
                disabled={isSubmitting}
              >
                {t("clearSelection")}
              </button>
            )}
          </ActionPopover>
          <button
            type="button"
            className="neon-button rename-toolbar__apply"
            data-help-anchor="rename-review"
            onClick={openRenameReview}
            disabled={!canReview}
          >
            {isSubmitting ? t("renaming") : t("reviewRename")}
          </button>
        </div>
      </section>
      {selectionReset && (
        <p className="rename-selection-notice" role="status">
          {t("resetNotice")}
        </p>
      )}

      {renderRenameReport()}
      {(message || actionError) && (
        <div
          role={actionError ? "alert" : "status"}
          className={
            actionError ? "settings-feedback settings-feedback--error" : "settings-feedback"
          }
        >
          {actionError || (message && t(message.key, { count: message.count }))}
        </div>
      )}

      <section
        id="rename-file-list"
        tabIndex={-1}
        aria-label={t("fileList")}
        className={`settings-card rename-list-card${!isLoading && items.length === 0 ? " rename-list-card--empty" : ""}`}
      >
        {showSkeletonRows && !loadError && (
          <div className="rename-list-status__loading" role="status">
            <span className="rename-spinner" aria-hidden="true" />
            {t("loadingFiles")}
          </div>
        )}
        {showLoadingOverlay && (
          <div className="rename-list-status__loading" role="status">
            <span className="rename-spinner" aria-hidden="true" />
            {t("listRefresh")}
          </div>
        )}

        {total !== 0 && renderPaginationControls("top")}

        {showSkeletonRows ? (
          renderSkeletonRows()
        ) : items.length === 0 ? (
          !loadError &&
          !pageOutOfRange && (
            <div className="rename-empty-state">
              {hasFilters ? (
                <>
                  <p>{t("filteredEmpty")}</p>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => changeFilters([], [])}
                  >
                    {t("showAllFiles")}
                  </button>
                </>
              ) : (
                t("renameEmpty")
              )}
            </div>
          )
        ) : (
          <div className="rename-list-shell">
            {showLoadingOverlay && <div className="rename-list-overlay" aria-hidden="true" />}
            <div className="rename-list">
              <div className="rename-list__head" aria-hidden="true">
                <div className="rename-list__columns rename-file-names">
                  <span>{t("currentName")}</span>
                  <span>{t("proposedName")}</span>
                </div>
                <span>{t("fileActions")}</span>
              </div>
              {items.map((item) => {
                const selectable = isSelectable(item);
                const warning = filenameWarning(item, t);
                const unchanged = item.current_filename === item.proposed_filename;
                return (
                  <div
                    className="rename-row"
                    key={item.path}
                    data-selected={selectable && isSelected(item.path)}
                  >
                    <label className="rename-row__select">
                      <input
                        type="checkbox"
                        checked={selectable && isSelected(item.path)}
                        onChange={() => toggleItem(item.path)}
                        disabled={!selectable || isLoading || isSubmitting}
                        aria-label={t("selectFile", { name: item.current_filename })}
                      />
                      <span className="rename-row__content">
                        <span
                          className="rename-row__meta rename-file-names"
                          data-unchanged={unchanged || undefined}
                        >
                          <span>
                            <small>{t("currentName")}</small>
                            <code>{item.current_filename}</code>
                          </span>
                          {!unchanged && (
                            <>
                              <span className="rename-file-names__arrow" aria-hidden="true">
                                →
                              </span>
                              <span>
                                <small>{t("proposedName")}</small>
                                <strong>{item.proposed_filename}</strong>
                              </span>
                            </>
                          )}
                        </span>
                        <span className="rename-row__details">
                          <span className="rename-row__path" title={item.directory ?? item.path}>
                            {item.directory ?? item.path}
                          </span>
                          <span className="rename-row__people">
                            {item.detected_person_names.map((written, index) => {
                              const full = item.detected_person_full_names?.[index];
                              return (
                                <Fragment key={`${index}:${written}`}>
                                  {index > 0 && ", "}
                                  <span title={full && full !== written ? full : undefined}>
                                    {written}
                                  </span>
                                </Fragment>
                              );
                            })}
                          </span>
                        </span>
                        {warning && <span className="rename-row__unavailable">{warning}</span>}
                      </span>
                    </label>
                    <div className="rename-row__file-actions">
                      <ActionPopover
                        label={t("fileActionsFor", { name: item.current_filename })}
                        triggerText="…"
                      >
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => void copyCandidatePath(item.path)}
                        >
                          {t("copyPath")}
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => void revealCandidate(item)}
                        >
                          {t("openLocation")}
                        </button>
                      </ActionPopover>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {pageCount !== 1 && total !== 0 && renderPaginationControls("bottom")}
      </section>

      {renameReview && active && (
        <div className="modal-backdrop">
          <section
            ref={reviewDialogRef}
            className="cluster-action-modal rename-review"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-review-title"
            aria-describedby="rename-review-scope"
            aria-busy={isSubmitting || (!reviewPreview && !reviewError)}
          >
            <header className="cluster-action-modal__header">
              <h2 id="rename-review-title">{t("reviewNames")}</h2>
            </header>
            <div className="cluster-action-modal__confirmation">
              <p id="rename-review-scope">
                {t("selectedFiles", { count: renameReview.count })}
                {renameReview.payload.rename_all && ` · ${t("otherPages")}`}. {t("notMoved")}
              </p>
              {!reviewPreview && !reviewError && <p role="status">{t("checkingNames")}</p>}
              {reviewError && (
                <div className="rename-review__error">
                  <p role="alert">{reviewError}</p>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      reviewDialogRef.current
                        ?.querySelector<HTMLElement>("[data-initial-focus]")
                        ?.focus();
                      setReviewError(null);
                      setReviewAttempt((attempt) => attempt + 1);
                    }}
                  >
                    {t("retryCheck")}
                  </button>
                </div>
              )}
              {reviewPreview && (
                <>
                  <p role="status">
                    {t("readyCount", { count: reviewPreview.ready_count })}
                    {blockedFiles > 0 && ` · ${t("blockers", { count: blockedFiles })}`}
                    {unchangedFiles > 0 && ` · ${t("alreadyCount", { count: unchangedFiles })}`}
                  </p>
                  <ul
                    key={reviewPage}
                    className="rename-review__targets"
                    aria-label={t("reviewedNames")}
                    tabIndex={0}
                  >
                    {reviewPreview.items
                      .slice(reviewPage * REVIEW_PAGE_SIZE, (reviewPage + 1) * REVIEW_PAGE_SIZE)
                      .map((item) => {
                        const filename = pathBasename(item.path);
                        const folder = item.path.slice(0, -filename.length);
                        return (
                          <li key={item.path}>
                            {item.reason && (
                              <p
                                className="rename-review__reason"
                                data-blocked={item.reason !== "already_matches" || undefined}
                              >
                                {t(skipReasonKey(item.reason))}
                              </p>
                            )}
                            <div
                              className="rename-file-names"
                              data-unchanged={item.reason === "already_matches" || undefined}
                            >
                              <div>
                                <small>{t("currentName")}</small>
                                <strong>{filename}</strong>
                              </div>
                              {item.reason !== "already_matches" && (
                                <>
                                  <span className="rename-file-names__arrow" aria-hidden="true">
                                    →
                                  </span>
                                  <div>
                                    <small>{item.reason ? t("proposedName") : t("newName")}</small>
                                    <strong>
                                      {item.target_path
                                        ? pathBasename(item.target_path)
                                        : t("noSuggestion")}
                                    </strong>
                                  </div>
                                </>
                              )}
                            </div>
                            {folder && (
                              <small className="rename-review__path" title={item.path}>
                                {folder}
                              </small>
                            )}
                          </li>
                        );
                      })}
                  </ul>
                  {reviewPreview.items.length > REVIEW_PAGE_SIZE && (
                    <nav className="rename-review__pages" aria-label={t("previewPages")}>
                      <button
                        className="neon-card"
                        type="button"
                        onClick={() => setReviewPage(reviewPage - 1)}
                        disabled={isSubmitting || reviewPage === 0}
                      >
                        {t("back")}
                      </button>
                      <span aria-live="polite">
                        {t("pageOf", {
                          page: reviewPage + 1,
                          total: Math.ceil(reviewPreview.items.length / REVIEW_PAGE_SIZE),
                        })}
                      </span>
                      <button
                        className="neon-card"
                        type="button"
                        onClick={() => setReviewPage(reviewPage + 1)}
                        disabled={
                          isSubmitting ||
                          (reviewPage + 1) * REVIEW_PAGE_SIZE >= reviewPreview.items.length
                        }
                      >
                        {t("next")}
                      </button>
                    </nav>
                  )}
                </>
              )}
            </div>
            <footer className="cluster-action-modal__footer">
              <button
                className="neon-card"
                type="button"
                data-initial-focus
                onClick={() => setRenameReview(null)}
                disabled={isSubmitting}
              >
                {reviewPreview?.ready_count === 0 ? t("close") : t("cancel")}
              </button>
              {Boolean(reviewPreview?.ready_count) && reviewPreview && (
                <button
                  className="neon-button"
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? t("renamingShort")
                    : t("apply", { count: reviewPreview.ready_count })}
                </button>
              )}
            </footer>
          </section>
        </div>
      )}

      {showFolderFilter && (
        <FolderFilterModal
          selected={selectedFolders}
          onClose={() => setShowFolderFilter(false)}
          onApply={(folders) => {
            changeFilters(folders, selectedPersons);
            setShowFolderFilter(false);
          }}
        />
      )}
    </div>
  );
};

export default ImageRenamePage;
