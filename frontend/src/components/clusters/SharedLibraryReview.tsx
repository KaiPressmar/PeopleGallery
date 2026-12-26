import i18next from "i18next";
import { useTranslation } from "react-i18next";
import React, { useEffect, useRef, useState } from "react";
import { personLabel, usePersonStore } from "../../utils/personNames";
import type { SharedLibraryController } from "../../hooks/useSharedLibrary";
import {
  fetchSharedConflictEvidence,
  resolveSharedLibrary,
  sharedLibraryConflictFolder,
  type SharedLibraryConflict,
  type SharedLibraryDecision,
} from "../../utils/api";
import { navigationHash } from "../../utils/navigation";
import { pathBasename } from "../../utils/pathDisplay";
import DialogFrame from "../shared/DialogFrame";
import "../settings/shared-library.css";
import "./shared-library-review.css";

const CONFLICT_REASON = {
  concurrent_choices: "deviceDisagreement",
  different_person: "personDisagreement",
  unmatched: "noClearAssignment",
  ambiguous_geometry: "multipleCrops",
  missing_source: "sourcePhotoUnavailable",
  photo_match_limit: "tooManyPossibleMatches",
} as const satisfies Record<string, string>;
const DECISION_SIDES = ["local", "shared"] as const;

/** The shared side keeps the remote name; a local decision shows the local display name. */
function decisionLabel(decision: SharedLibraryDecision, local = false) {
  switch (decision.kind) {
    case "person":
      return decision.person_name
        ? local
          ? personLabel(decision.person_name)
          : decision.person_name
        : i18next.t("review:assignedToAPerson");
    case "unknown_person":
      return i18next.t("review:markedAsAnUnknownPerson");
    case "not_face":
      return i18next.t("review:markedAsNotAFace");
    case "unassigned":
      return i18next.t("review:section_open");
    case "detected":
      return i18next.t("review:detectedNotReviewedYet");
    case "missing":
      return i18next.t("review:noFaceDetected");
  }
}

function DecisionPreview({
  label,
  local,
  decision,
  image,
  loading,
  onDecoded,
  children,
}: {
  label: string;
  local?: boolean;
  decision: SharedLibraryDecision;
  image?: string;
  loading: boolean;
  onDecoded: (valid: boolean) => void;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation("review");
  usePersonStore();
  const [imageError, setImageError] = useState(false);
  const canShow = image?.startsWith("data:image/jpeg;base64,") && !imageError;
  return (
    <article className="shared-library__decision">
      <header>
        <h4>{label}</h4>
        <p>{decision.device}</p>
      </header>
      <div className="shared-library__crop">
        {canShow ? (
          <img
            src={image}
            alt={i18next.t("review:cropDescription", { name: label })}
            onLoad={(event) => {
              const element = event.currentTarget;
              void element.decode().then(
                () => {
                  if (element.isConnected)
                    onDecoded(element.naturalWidth > 0 && element.getClientRects().length > 0);
                },
                () => {
                  if (element.isConnected) onDecoded(false);
                },
              );
            }}
            onError={() => {
              setImageError(true);
              onDecoded(false);
            }}
          />
        ) : (
          <p>{loading ? t("loadingCrop") : t("cropUnavailable")}</p>
        )}
      </div>
      <strong>{decisionLabel(decision, local)}</strong>
      {children}
    </article>
  );
}

export default function SharedLibraryReview({
  controller,
  folderId,
}: {
  controller: SharedLibraryController;
  folderId?: string;
}) {
  const { t } = useTranslation("review");
  usePersonStore();
  const { resource, folders, readError, working, configured, refresh, mutate } = controller;
  const [selectedCase, setSelectedCase] = useState<SharedLibraryConflict | null>(null);
  const [needsReload, setNeedsReload] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    key: string;
    images?: Awaited<ReturnType<typeof fetchSharedConflictEvidence>>;
    local?: boolean;
    shared?: boolean;
  } | null>(null);
  const [previewRetry, setPreviewRetry] = useState(0);
  const [showPhoto, setShowPhoto] = useState(false);
  const caseHeading = useRef<HTMLHeadingElement>(null);
  const caseHeader = useRef<HTMLElement>(null);
  const conflictsHeading = useRef<HTMLHeadingElement>(null);
  const caseList = useRef<HTMLUListElement>(null);
  const caseOpener = useRef<HTMLButtonElement | null>(null);
  const openedCase = useRef<string | null>(null);
  const allConflicts = resource?.conflicts ?? [];
  const requestedFolder =
    folderId && !readError ? folders.find((item) => item.folder_id === folderId) : undefined;
  const folderConflicts = requestedFolder
    ? allConflicts.filter((item) => item.folder_id === folderId)
    : [];
  const scopedFolder = folderConflicts.length ? requestedFolder : undefined;
  const conflicts = scopedFolder ? folderConflicts : allConflicts;
  const scope = scopedFolder ?? resource;
  const count = scope?.conflict_count ?? conflicts.length;
  const resolutionPending = scopedFolder
    ? scopedFolder.resolution_pending
    : folders.some((item) => item.resolution_pending);
  const current = selectedCase && conflicts.find(({ id }) => id === selectedCase.id);
  const folder = selectedCase && sharedLibraryConflictFolder(resource, selectedCase);
  const concurrent = selectedCase?.reason === "concurrent_choices";
  const stale = Boolean(
    selectedCase && (needsReload || current?.revision !== selectedCase.revision),
  );
  const choices = DECISION_SIDES.filter((choice) => {
    if (
      !current?.can_resolve ||
      !selectedCase?.can_resolve ||
      !folder ||
      folder.preview ||
      folder.resolution_pending
    )
      return false;
    const key = choice === "local" ? "can_keep_local" : "can_use_shared";
    return current[key] !== false && selectedCase[key] !== false;
  });
  const editable =
    folder?.status === "online" &&
    folder.available !== false &&
    !folder.paused &&
    !readError &&
    !stale;
  const previewKey = selectedCase && `${selectedCase.id}/${selectedCase.revision}/${previewRetry}`;
  const currentPreview = preview?.key === previewKey ? preview : null;
  const images = currentPreview?.images;
  const previewLoading = Boolean(selectedCase?.evidence_available && !currentPreview);
  const cropsDecoded = currentPreview?.local === true && currentPreview.shared === true;
  const previewFailed = Boolean(
    currentPreview &&
    (!images ||
      currentPreview.local === false ||
      currentPreview.shared === false ||
      (choices.length > 0 &&
        (!images.local?.startsWith("data:image/jpeg;base64,") ||
          !images.shared?.startsWith("data:image/jpeg;base64,")))),
  );
  const fullPhoto = images?.photo?.startsWith("data:image/jpeg;base64,") ? images.photo : undefined;

  const markCrop = (side: "local" | "shared", valid: boolean) => {
    setPreview((previous) =>
      previous && previous.key === previewKey ? { ...previous, [side]: valid } : previous,
    );
  };

  useEffect(() => {
    conflictsHeading.current?.focus();
  }, []);

  useEffect(() => {
    setShowPhoto(false);
    if (!selectedCase?.evidence_available || !previewKey || stale) return;
    const abort = new AbortController();
    void fetchSharedConflictEvidence(selectedCase, abort.signal).then(
      (images) => {
        if (!abort.signal.aborted) setPreview({ key: previewKey, images });
      },
      () => {
        if (!abort.signal.aborted) setPreview({ key: previewKey });
      },
    );
    return () => abort.abort();
  }, [selectedCase, previewKey, stale]);

  const focusCase = () => {
    window.requestAnimationFrame(() => {
      caseHeader.current?.scrollIntoView({ block: "start" });
      caseHeading.current?.focus({ preventScroll: true });
    });
  };

  const closeCase = () => {
    openedCase.current = null;
    setSelectedCase(null);
    setPreview(null);
    setNeedsReload(false);
    setActionError(null);
    window.requestAnimationFrame(() => {
      const opener = caseOpener.current?.isConnected
        ? caseOpener.current
        : caseList.current?.querySelector("button");
      (opener ?? conflictsHeading.current)?.focus();
    });
  };

  const openCase = (item: SharedLibraryConflict, opener: HTMLButtonElement) => {
    openedCase.current = item.id;
    caseOpener.current = opener;
    setPreview(null);
    setPreviewRetry((previous) => previous + 1);
    setSelectedCase(item);
    setNeedsReload(false);
    setActionError(null);
    focusCase();
  };

  const reloadCase = async () => {
    if (!selectedCase) return;
    const next = await refresh(true);
    if (!next || openedCase.current !== selectedCase.id) return;
    const updated = next.conflicts?.find(({ id }) => id === selectedCase.id);
    if (!updated) {
      closeCase();
      return;
    }
    setPreview(null);
    setPreviewRetry((previous) => previous + 1);
    setSelectedCase(updated);
    setNeedsReload(false);
    focusCase();
  };

  const resolve = async (choice: "local" | "shared") => {
    if (!selectedCase || !choices.includes(choice) || !editable || !cropsDecoded) return;
    setNotice(null);
    setActionError(null);
    try {
      const next = await mutate(() => resolveSharedLibrary(selectedCase, choice));
      if (next) {
        closeCase();
        if (!sharedLibraryConflictFolder(next, selectedCase)?.resolution_pending) {
          setNotice(t("theSelectionWasSentForReview"));
        }
      }
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 409) setNeedsReload(true);
      else setActionError(error instanceof Error ? error.message : t("couldNotSaveTheDecision"));
    }
  };

  const reviewMessage = (() => {
    if (folder?.resolution_pending) return t("aDecisionIsQueuedForReview");
    if (folder?.status === "read_only") return t("viewOnlyThisShareIsReadOnly");
    if (folder?.preview) return t("viewOnlyDecisionsCannotBeAppliedInPreview");
    if (folder?.paused || folder?.status === "paused")
      return t("viewOnlyResumeSyncToApplyADecision");
    if (!editable) return t("viewOnlyConnectAWritableShareToApplyA");
    if (choices.length === 0) return t("theCaseStaysOpenUntilTheAssignmentCanBe");
    if (previewFailed) return null;
    if (!selectedCase?.evidence_available)
      return t("reviewedCropsAreMissingTheDecisionCannotBeApplied");
    if (!cropsDecoded) return t("bothCropsMustBeLoadedBeforeApplyingADecision");
    return null;
  })();

  return (
    <section
      className="settings-card shared-library shared-library--review"
      aria-labelledby="shared-library-conflicts"
    >
      <h2
        id="shared-library-conflicts"
        className={selectedCase ? "shared-library__sr-only" : undefined}
        tabIndex={-1}
        ref={conflictsHeading}
      >
        {scopedFolder?.source_path
          ? i18next.t("review:reviewSyncFolder", { folder: pathBasename(scopedFolder.source_path) })
          : t("section_shared")}
      </h2>
      {readError && (
        <div className="settings-feedback settings-feedback--error">
          <p role="alert">{readError}</p>
          <button
            className="secondary-button"
            type="button"
            disabled={working}
            onClick={() => void refresh(true)}
          >
            {t("reviewAgain")}
          </button>
        </div>
      )}
      {!resource && !readError && <p role="status">{t("loadingSharedStatus")}</p>}
      {!selectedCase && folderId && resource && !scopedFolder && (
        <p role="status">{t("theCaseListForThisFolderIsUnavailableShowing")}</p>
      )}
      {!selectedCase && scopedFolder && (
        <a href={navigationHash({ page: "review", reviewView: "shared" })}>{t("viewAllFolders")}</a>
      )}
      {resource?.available === false && <p>{t("sharedReviewIsUnavailableOnThisDevice")}</p>}
      {resource && resource.available !== false && !configured && (
        <p>{t("openCasesForAConfiguredSharedFolderAppearHere")}</p>
      )}
      {configured && (
        <>
          {!selectedCase && (
            <p role="status">
              {scope?.status === "checking"
                ? t("checkingShare")
                : count === 0
                  ? scope?.status === "online"
                    ? t("thereAreNoOpenCasesRightNow")
                    : t("noOpenCasesInTheLastAvailableStatus")
                  : count === 1
                    ? t("text1CaseToReview")
                    : i18next.t("review:reviewCaseCount", { total: count })}
            </p>
          )}
          {scope?.error && <p role="alert">{scope.error}</p>}
          {!selectedCase && resolutionPending && (
            <p role="status">{t("theDecisionIsQueuedForReview")}</p>
          )}
          {scope?.concurrent_choices &&
            !conflicts.some(({ reason }) => reason === "concurrent_choices") && (
              <p role="status">{t("thereAreConflictingDecisionsForAFaceYouCan")}</p>
            )}
          {scope?.choice_error && (
            <p className="settings-feedback" role="alert">
              {scope.choice_error}
            </p>
          )}
          {!conflicts.length && count > 0 && <p>{t("casesAreNotAvailableYetReloadTheStatus")}</p>}
          {!conflicts.length && count > 0 && (
            <button className="secondary-button" type="button" onClick={() => void refresh(true)}>
              {t("reloadStatus")}
            </button>
          )}
          <div className="shared-library__conflicts">
            {selectedCase && (
              <section aria-labelledby="shared-library-case" className="shared-library__case">
                <header
                  className="shared-library__case-header shared-library__case-header--compact"
                  ref={caseHeader}
                >
                  <button
                    type="button"
                    className="secondary-button shared-library__case-back"
                    disabled={working}
                    aria-label={t("backToCaseList")}
                    title={t("backToCaseList")}
                    onClick={closeCase}
                  >
                    <span aria-hidden="true">←</span>
                    <span className="shared-library__case-back-label">{t("backToCaseList")}</span>
                  </button>
                  <div>
                    <h3 id="shared-library-case" tabIndex={-1} ref={caseHeading}>
                      {t("whichAssignmentShouldBeUsed")}
                    </h3>
                    <p>{pathBasename(selectedCase.relative_path)}</p>
                  </div>
                </header>
                {stale ? (
                  <div className="settings-feedback settings-feedback--error">
                    <p role="alert">{t("theCaseHasChanged")}</p>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={working}
                      onClick={() => void reloadCase()}
                    >
                      {t("loadCurrentCase")}
                    </button>
                  </div>
                ) : (
                  <>
                    {selectedCase.reason !== "different_decision" && (
                      <p>
                        {Object.prototype.hasOwnProperty.call(CONFLICT_REASON, selectedCase.reason)
                          ? t(CONFLICT_REASON[selectedCase.reason as keyof typeof CONFLICT_REASON])
                          : t("thisCaseNeedsReview")}
                      </p>
                    )}
                    <div className="shared-library__decisions">
                      {DECISION_SIDES.map((side) => {
                        const decision = selectedCase[side];
                        const label = concurrent
                          ? side === "local"
                            ? t("firstDecision")
                            : t("secondDecision")
                          : side === "local"
                            ? t("onThisDevice")
                            : t("onTheShare");
                        const actionLabel = concurrent
                          ? i18next.t("review:adoptChoice", { choice: label })
                          : side === "local"
                            ? t("useThisDeviceSDecision")
                            : t("useTheDecisionFromTheShare");
                        return (
                          <DecisionPreview
                            key={`${side}-${previewKey}`}
                            label={label}
                            local={side === "local"}
                            decision={decision}
                            image={images?.[side]}
                            loading={previewLoading}
                            onDecoded={(valid) => markCrop(side, valid)}
                          >
                            {editable && choices.includes(side) && (
                              <button
                                type="button"
                                className="secondary-button"
                                disabled={working || !cropsDecoded}
                                aria-label={`${actionLabel} · ${decisionLabel(decision, side === "local")}`}
                                onClick={() => void resolve(side)}
                              >
                                {t("apply")}
                              </button>
                            )}
                          </DecisionPreview>
                        );
                      })}
                    </div>
                    {reviewMessage && (
                      <p className="shared-library__review-status" role="status">
                        {reviewMessage}
                      </p>
                    )}
                    {previewFailed && (
                      <div className="settings-feedback settings-feedback--error">
                        <p role="alert">{t("couldNotLoadTheReviewedPreview")}</p>
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={working}
                          onClick={() => setPreviewRetry((previous) => previous + 1)}
                        >
                          {t("reloadPreview")}
                        </button>
                      </div>
                    )}
                    {fullPhoto && (
                      <>
                        <button
                          className="secondary-button"
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => setShowPhoto(true)}
                        >
                          {t("viewFullPhoto")}
                        </button>
                        {showPhoto && (
                          <div className="modal-backdrop">
                            <DialogFrame
                              className="shared-library__original"
                              title={t("reviewedPhoto")}
                              onClose={() => setShowPhoto(false)}
                              headerActions={
                                <button
                                  type="button"
                                  className="secondary-button"
                                  onClick={() => setShowPhoto(false)}
                                >
                                  {t("close")}
                                </button>
                              }
                            >
                              <img src={fullPhoto} alt={pathBasename(selectedCase.relative_path)} />
                            </DialogFrame>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
                {(selectedCase.relative_path !== pathBasename(selectedCase.relative_path) ||
                  selectedCase.source_path) && (
                  <details className="shared-library__case-location">
                    <summary>{t("photoLocation")}</summary>
                    {selectedCase.relative_path !== pathBasename(selectedCase.relative_path) && (
                      <p>{selectedCase.relative_path}</p>
                    )}
                    {selectedCase.source_path && (
                      <p>
                        {t("sharedFolder")} {selectedCase.source_path}
                      </p>
                    )}
                  </details>
                )}
              </section>
            )}
            <ul className="shared-library__case-list" hidden={Boolean(selectedCase)} ref={caseList}>
              {conflicts.map((item, index) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.relative_path}</strong>
                    <p>
                      {decisionLabel(item.local, true)} · {decisionLabel(item.shared)}
                    </p>
                    {item.source_path && <p>{item.source_path}</p>}
                  </div>
                  <button
                    type="button"
                    className="secondary-button"
                    aria-label={i18next.t("review:reviewCasePosition", {
                      folder: item.relative_path,
                      suffix: item.source_path ? ` · ${item.source_path}` : "",
                      position: index + 1,
                      total: conflicts.length,
                    })}
                    onClick={(event) => openCase(item, event.currentTarget)}
                  >
                    {t("reviewCase")}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {working && <p role="status">{t("savingChange")}</p>}
      {notice && !resolutionPending && (
        <p className="settings-feedback" role="status">
          {notice}
        </p>
      )}
      {actionError && (
        <p className="settings-feedback settings-feedback--error" role="alert">
          {actionError}
        </p>
      )}
      {!selectedCase && resource?.available !== false && (
        <a href={navigationHash({ page: "settings", settingsSection: "daten" })}>
          {t("sharedFoldersInSettings")}
        </a>
      )}
    </section>
  );
}
