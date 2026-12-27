import locale from "i18next";
import { API_BASE, readApiError } from "../../utils/api";

export const MAX_VISUAL_EXAMPLE_BYTES = 16 * 1024 * 1024;
/** Ranked matches a search response carries at most; mirrors the backend limit. */
export const MAX_SEARCH_MATCHES = 200;

export interface VisualSearchStatus {
  model_kind?: "siglip";
  migration_required?: boolean;
  migration_active?: boolean;
  cleanup_available?: boolean;
  legacy_bytes?: number;
  model_installed?: boolean;
  shared_index?: boolean;
  enabled: boolean;
  paused: boolean;
  state: "disabled" | "pending" | "paused" | "indexing" | "ready" | "partial" | "unavailable";
  indexed: number;
  total: number;
  unavailable: number;
  storage_limited?: boolean;
  phase?: string;
  blocked_reason?: string | null;
  waiting_seconds?: number | null;
  last_commit_at?: number | null;
  limit: number;
  encoder_version: string | null;
}

export const visualSearchStateLabels: Record<VisualSearchStatus["state"], string> = {
  get disabled() {
    return locale.t("workspace:visualSearchIsOff");
  },
  get pending() {
    return locale.t("workspace:preparationStartsWhenTheLibraryFinishesOther");
  },
  get paused() {
    return locale.t("workspace:preparationPausedYouCanStillSearchPhotos");
  },
  get indexing() {
    return locale.t("workspace:preparingPhotosForSearchInTheBackground");
  },
  get ready() {
    return locale.t("workspace:preparationComplete");
  },
  get partial() {
    return locale.t("workspace:youCanSearchThePhotosPreparedSo");
  },
  get unavailable() {
    return locale.t("workspace:modelUnavailableCheckTheStatusAgain");
  },
};

const indexPhases: Readonly<Record<string, string>> = {
  get waiting() {
    return locale.t("workspace:waiting");
  },
  get reconciling() {
    return locale.t("workspace:syncingLibrary");
  },
  get preparing() {
    return locale.t("workspace:loadingSearchModel");
  },
  get indexing() {
    return locale.t("workspace:preparingPhotosLabel");
  },
  get fingerprints() {
    return locale.t("workspace:checkingForImageVariants");
  },
  get ready() {
    return locale.t("workspace:preparationCompleteLabel");
  },
};

const indexBlockers: Readonly<Record<string, string>> = {
  get storage() {
    return locale.t("workspace:waitingForDiskSpace");
  },
  get memory() {
    return locale.t("workspace:waitingForMemory");
  },
  get model_memory() {
    return locale.t("workspace:waitingForMemoryForTheSearchModel");
  },
  get model() {
    return locale.t("workspace:theSearchModelIsntReadyYet");
  },
  get waiting_for_capacity() {
    return locale.t("workspace:waitingForProcessingCapacity");
  },
  get waiting_for_library() {
    return locale.t("workspace:waitingForTheLibrary");
  },
  get sources() {
    return locale.t("workspace:waitingForPhotoFoldersToReconnect");
  },
  get library_restore() {
    return locale.t("workspace:restoringTheLibrary");
  },
  get library_recovery() {
    return locale.t("workspace:checkingTheLibrary");
  },
  get import_finalizing() {
    return locale.t("workspace:finishingAnImport");
  },
  get application_stopping() {
    return locale.t("workspace:faceManagerIsClosing");
  },
  get update_install() {
    return locale.t("workspace:installingAnUpdate");
  },
  get foreground_write() {
    return locale.t("workspace:aLibraryChangeTakesPriority");
  },
  get interactive_read() {
    return locale.t("workspace:requestedPhotosAndViewsTakePriority");
  },
  get concurrent_import() {
    return locale.t("workspace:anImportTakesPriority");
  },
};

export function photoIndexBlockedReasonLabel(reason?: string | null) {
  return reason && Object.prototype.hasOwnProperty.call(indexBlockers, reason)
    ? indexBlockers[reason]
    : undefined;
}

export function photoIndexPhaseLabel(status: VisualSearchStatus) {
  if (status.paused) return locale.t("workspace:paused");
  const phase = status.phase;
  return phase && Object.prototype.hasOwnProperty.call(indexPhases, phase)
    ? indexPhases[phase]
    : undefined;
}

export function visualSearchStatusLabel(status: VisualSearchStatus) {
  if (status.storage_limited) {
    return locale.t("workspace:waitingForDiskSpaceYouCanStill");
  }
  if (status.enabled && !status.paused) {
    const blocker = photoIndexBlockedReasonLabel(status.blocked_reason);
    if (blocker) return blocker;
    if (status.phase === "reconciling")
      return locale.t("workspace:matchingExistingSearchDataToTheLibrary");
    if (status.phase === "preparing") return locale.t("workspace:loadingTheSearchModel");
    if (status.phase === "fingerprints")
      return locale.t("workspace:checkingForVariantsOfPhotosAlreadyIndexed");
  }
  return visualSearchStateLabels[status.state];
}

export interface VisualSearchMatch {
  id: number;
  filename: string;
  score: number;
  is_variant?: boolean;
  is_favorite?: boolean;
  /** Version for a browser-cacheable thumbnail URL; absent without a content hash. */
  thumbnail_version?: string | null;
}

export interface VisualSearchResult {
  items: VisualSearchMatch[];
  status: VisualSearchStatus;
  /** More than MAX_SEARCH_MATCHES candidates existed; only the best are listed. */
  truncated?: boolean;
  candidates?: number;
}

type SettingsChange = { enabled: boolean } | { paused: boolean };
type SearchSource = { imageId: number } | { file: File };
export type VisualSearchFilter = {
  albumId?: string;
  personId?: number;
  personNames?: readonly string[];
  fromDate?: string;
  toDate?: string;
  favoritesOnly?: true;
};

export class VisualReferencePendingError extends Error {}

// Visual search has recoverable conflicts of its own. Keep their feedback
// inside this workflow rather than opening a global background-task notice.
async function visualRequest<T>(path: string, fallback: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}/visual-search${path}`, init);
  if (!response.ok) {
    const message = await readApiError(response, fallback);
    if (
      response.status === 409 &&
      response.headers.get("X-Face-Manager-Reference-Pending") === "1"
    ) {
      throw new VisualReferencePendingError(message);
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export const fetchVisualSearchStatus = (signal?: AbortSignal) =>
  visualRequest<VisualSearchStatus>(
    "/status",
    locale.t("workspace:couldntLoadVisualSearchStatus"),
    { signal },
  );

export const updateVisualSearchSettings = (change: SettingsChange, signal?: AbortSignal) =>
  visualRequest<VisualSearchStatus>("/status", locale.t("workspace:couldntSaveThisSetting"), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change),
    signal,
  });

export const clearVisualSearchIndex = (signal?: AbortSignal) =>
  visualRequest<VisualSearchStatus>("/index", locale.t("workspace:couldntDeleteTheSearchIndex"), {
    method: "DELETE",
    signal,
  });

export function searchSimilarPhotos(
  source: SearchSource,
  scope?: VisualSearchFilter,
  signal?: AbortSignal,
) {
  const fallback = locale.t("workspace:couldntSearchForSimilarPhotos");
  const albumId = scope?.albumId;
  const personId = scope?.personId;
  const personNames = scope?.personNames;
  const fromDate = scope?.fromDate;
  const toDate = scope?.toDate;
  const favoritesOnly = scope?.favoritesOnly ? true : undefined;
  if ("file" in source) {
    const params = new URLSearchParams();
    if (albumId) params.set("album_id", albumId);
    if (personId !== undefined) params.set("person_id", String(personId));
    for (const person of personNames ?? []) params.append("person_names", person);
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    if (favoritesOnly) params.set("favorites_only", "true");
    const query = params.size ? `?${params}` : "";
    return visualRequest<VisualSearchResult>(`/example${query}`, fallback, {
      method: "POST",
      headers: { "Content-Type": source.file.type || "application/octet-stream" },
      body: source.file,
      signal,
    });
  }
  return visualRequest<VisualSearchResult>("/query", fallback, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image_id: source.imageId,
      album_id: albumId,
      person_id: personId,
      person_names: personNames,
      from_date: fromDate,
      to_date: toDate,
      favorites_only: favoritesOnly,
    }),
    signal,
  });
}
