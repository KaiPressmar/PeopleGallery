import locale from "i18next";
import { useTranslation } from "react-i18next";
import LoadingStatus from "../shared/LoadingStatus";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import { imageThumbnailUrl } from "../../utils/api";
import { subscribeToTopic } from "../../utils/events";
import { countWithLabel } from "../../utils/germanFormatting";
import FavoriteToggle from "../shared/FavoriteToggle";
import {
  VisualSearchNavigationContext,
  type VisualSearchOpenOptions,
} from "./VisualSearchNavigation";
import {
  clearVisualSearchIndex,
  MAX_SEARCH_MATCHES,
  MAX_VISUAL_EXAMPLE_BYTES,
  searchSimilarPhotos,
  updateVisualSearchSettings,
  VisualReferencePendingError,
  visualSearchStatusLabel,
  type VisualSearchMatch,
  type VisualSearchResult,
  type VisualSearchFilter,
} from "./visualSearchApi";
import SearchScopeField, { type SearchScopeChoice } from "./SearchScopeField";
import { useVisualIndexStatus } from "./VisualIndexStatus";
import SemanticSearchControls from "./SemanticSearchControls";
import { useSemanticSearchStatus } from "./useSemanticSearchStatus";
import { focusRevealedMatch, revealedCountLabel, useRevealedMatches } from "./useRevealedMatches";
import "./visual-search.css";

type LibraryPhoto = { id: number; filename: string; thumbnail_version?: string | null };
export type VisualSearchScope = VisualSearchFilter & {
  label?: string;
  omitted?: readonly string[];
};
type Reference = { photo: LibraryPhoto } | { file: File };
type SettingsAction = "enable" | "disable" | "pause" | "resume" | "clear";
const MIN_VISIBLE_SIMILARITY = 0.55;

interface VisualSearchDialogProps {
  initialPhoto?: LibraryPhoto;
  scope?: VisualSearchScope;
  onClose: () => void;
  onOpenPhotos?: (imageIds: number[], options?: VisualSearchOpenOptions) => void;
}

function Thumbnail({ url }: { url: string }) {
  const { t: copy } = useTranslation("workspace");

  const [unavailable, setUnavailable] = useState(false);
  return unavailable ? (
    <span className="visual-search-thumbnail__fallback">{copy("noPreview")}</span>
  ) : (
    <img alt="" src={url} loading="lazy" decoding="async" onError={() => setUnavailable(true)} />
  );
}

const reportError = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default function VisualSearchDialog({
  initialPhoto,
  scope,
  onClose,
  onOpenPhotos,
}: VisualSearchDialogProps) {
  const { t: copy } = useTranslation("workspace");

  const navigateToPhotos = useContext(VisualSearchNavigationContext);
  const dialog = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const comparisonHeading = useRef<HTMLHeadingElement>(null);
  const comparisonOpener = useRef<HTMLButtonElement>();
  const matchesHeading = useRef<HTMLHeadingElement>(null);
  const settingsRequest = useRef<AbortController>();
  const headingId = useId();
  const [reference, setReference] = useState<Reference | undefined>(
    initialPhoto ? { photo: initialPhoto } : undefined,
  );
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  const [scopeChoice, setScopeChoice] = useState<SearchScopeChoice>(
    scope?.omitted?.length ? "" : scope?.label ? "scope" : "library",
  );
  const {
    status,
    error: statusError,
    busy: indexChangePending,
    change: changeIndex,
    refresh: refreshStatus,
  } = useVisualIndexStatus();
  const semantic = useSemanticSearchStatus();
  const installed = status?.model_installed || semantic.status?.model_installed;
  const [settingsError, setSettingsError] = useState("");
  const [settingsAction, setSettingsAction] = useState<SettingsAction>();
  const [confirmClear, setConfirmClear] = useState(false);
  const [searchRevision, setSearchRevision] = useState(0);
  const [searchError, setSearchError] = useState("");
  const [result, setResult] = useState<VisualSearchResult>();
  const [comparedPhotoId, setComparedPhotoId] = useState<number>();
  const [showOtherResults, setShowOtherResults] = useState(false);
  const [fileError, setFileError] = useState("");
  const [searchStage, setSearchStage] = useState<"searching" | "priority" | "idle">("idle");
  useModalFocus(dialog, onClose);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const unsubscribe = subscribeToTopic<{ reason?: string }>("clusters", (event) => {
      if (event?.reason === "database_import") closeRef.current();
    });
    return () => {
      unsubscribe();
      settingsRequest.current?.abort();
      settingsRequest.current = undefined;
    };
  }, []);

  const example = reference && "file" in reference ? reference.file : undefined;
  useEffect(() => {
    if (!example) return;
    const url = URL.createObjectURL(example);
    setPreview({ file: example, url });
    return () => URL.revokeObjectURL(url);
  }, [example]);

  const changeSettings = async (action: SettingsAction) => {
    if (settingsRequest.current || indexChangePending) return;
    const request = new AbortController();
    settingsRequest.current = request;
    setSettingsAction(action);
    setSettingsError("");
    try {
      const updated = await changeIndex(() =>
        action === "clear"
          ? clearVisualSearchIndex(request.signal)
          : updateVisualSearchSettings(
              action === "enable" || action === "disable"
                ? { enabled: action === "enable" }
                : { paused: action === "pause" },
              request.signal,
            ),
      );
      if (!updated || request.signal.aborted) return;
      setConfirmClear(false);
      if (action === "disable" || action === "clear") clearResults();
    } catch (error) {
      if (!request.signal.aborted)
        setSettingsError(reportError(error, copy("couldntSaveThisSetting")));
    } finally {
      if (settingsRequest.current === request) {
        settingsRequest.current = undefined;
        setSettingsAction(undefined);
      }
    }
  };

  const clearResults = () => {
    setResult(undefined);
    setComparedPhotoId(undefined);
    setShowOtherResults(false);
    setSearchError("");
    comparisonOpener.current = undefined;
  };
  const changeReference = (next: Reference) => {
    clearResults();
    setReference(next);
  };
  const retrySearch = () => {
    clearResults();
    setSearchRevision((value) => value + 1);
  };
  const chooseExample = (file?: File) => {
    if (!file) return;
    if (!file.size || file.size > MAX_VISUAL_EXAMPLE_BYTES) {
      setFileError(file.size ? copy("chooseASampleImageUpTo16") : copy("theSelectedFileIsEmpty"));
      return;
    }
    setFileError("");
    changeReference({ file });
  };

  const canSearch = Boolean(status?.enabled && status.indexed > 0);
  // A registered reference can be queued before the first normal index entry.
  // An older backend has no phase information and keeps its existing behavior.
  const canQueueReference = Boolean(
    reference &&
    "photo" in reference &&
    status?.enabled &&
    !status.paused &&
    typeof status.phase === "string" &&
    status.state !== "unavailable",
  );
  const canQuery = Boolean(scopeChoice) && (canSearch || canQueueReference);
  const selected = scopeChoice === "scope" ? scope : undefined;
  const { albumId, personId, personNames, fromDate, toDate, favoritesOnly } = selected ?? {};
  const openPhotos =
    onOpenPhotos || navigateToPhotos
      ? (imageIds: number[]) => {
          const options = favoritesOnly ? { favoritesOnly } : undefined;
          if (onOpenPhotos) onOpenPhotos(imageIds, options);
          else navigateToPhotos?.(imageIds, undefined, options);
        }
      : undefined;
  useEffect(() => {
    if (!reference || !canQuery) {
      setSearchStage("idle");
      return;
    }
    const request = new AbortController();
    const source =
      "photo" in reference ? { imageId: reference.photo.id } : { file: reference.file };
    const selectedScope = { albumId, personId, personNames, fromDate, toDate, favoritesOnly };
    let retryTimer: number | undefined;
    setSearchError("");
    async function run(allowRetry: boolean) {
      setSearchStage("searching");
      try {
        const next = await searchSimilarPhotos(source, selectedScope, request.signal);
        if (!request.signal.aborted) setResult(next);
      } catch (error) {
        if (request.signal.aborted) return;
        if (allowRetry && "imageId" in source && error instanceof VisualReferencePendingError) {
          setSearchStage("priority");
          retryTimer = window.setTimeout(() => {
            retryTimer = undefined;
            void run(false);
          }, 1800);
          return;
        }
        setSearchError(reportError(error, copy("couldntSearchForSimilarPhotos")));
      } finally {
        if (!request.signal.aborted && retryTimer === undefined) setSearchStage("idle");
      }
    }
    void run(true);
    return () => {
      request.abort();
      window.clearTimeout(retryTimer);
    };
  }, [
    albumId,
    canQuery,
    favoritesOnly,
    fromDate,
    personId,
    personNames,
    reference,
    searchRevision,
    toDate,
  ]);

  const sourcePhoto = reference && "photo" in reference ? reference.photo : undefined;
  const sourceName = example?.name || sourcePhoto?.filename || copy("sourcePhoto");
  const sourceUrl = sourcePhoto
    ? imageThumbnailUrl(sourcePhoto)
    : preview?.file === example
      ? preview?.url
      : undefined;
  const allItems = canQuery ? result?.items : undefined;
  const isStrongMatch = (item: VisualSearchMatch) =>
    item.is_variant || item.score >= MIN_VISIBLE_SIMILARITY;
  const strongItems = allItems?.filter(isStrongMatch);
  // Weaker matches follow the strong ones, so revealing them never reshuffles what is already shown.
  const items =
    showOtherResults && allItems && strongItems
      ? [...strongItems, ...allItems.filter((item) => !isStrongMatch(item))]
      : strongItems;
  const hasOtherResults = Boolean(
    !showOtherResults && allItems && strongItems && allItems.length > strongItems.length,
  );
  const comparison = items?.find((item) => item.id === comparedPhotoId) ?? items?.[0];
  const partialResult = result && result.status.indexed < result.status.total;
  // The reveal state follows the server result, never the re-filtered list above.
  const { visible, hasMore, showMore, firstNewId } = useRevealedMatches(items, result);
  const lastMatch = allItems?.[allItems.length - 1];
  const showCapHint = Boolean(
    result?.truncated &&
    items &&
    !hasMore &&
    lastMatch &&
    (showOtherResults || isStrongMatch(lastMatch)),
  );
  useEffect(() => {
    if (firstNewId !== undefined)
      focusRevealedMatch(dialog.current, firstNewId, matchesHeading.current);
  }, [firstNewId]);
  const photoName = (item: VisualSearchMatch) =>
    item.filename || copy("photoValue", { value: item.id });

  return (
    <div className="visual-search-overlay">
      <section
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="visual-search-dialog"
      >
        <header className="visual-search-dialog__header">
          <div>
            <h2 id={headingId}>{copy("findSimilarPhotos")}</h2>
            <p>{copy("compareAPictureWithPhotosInYour")}</p>
          </div>
          <button type="button" className="secondary-button" data-initial-focus onClick={onClose}>
            {copy("close")}
          </button>
        </header>

        {!status && !statusError && <LoadingStatus>{copy("loadingVisualSearch")}</LoadingStatus>}
        {statusError && (
          <p className="visual-search-dialog__error" role="alert">
            {statusError}{" "}
            <button type="button" className="secondary-button" onClick={refreshStatus}>
              {copy("reloadStatus")}
            </button>
          </p>
        )}
        {settingsError && (
          <p className="visual-search-dialog__error" role="alert">
            {settingsError}
          </p>
        )}
        {status && !installed && (
          <section className="visual-search-dialog__setup">
            <h3>{copy("setUpSharedSearchModel")}</h3>
            <SemanticSearchControls state={semantic} onLeave={onClose} />
          </section>
        )}
        {status && !status.enabled && (
          <section className="visual-search-dialog__setup">
            <h3>{copy("enableVisualSearch")}</h3>
            <button
              type="button"
              className="neon-button"
              disabled={!installed || indexChangePending || Boolean(settingsAction)}
              onClick={() => void changeSettings("enable")}
            >
              {settingsAction === "enable" ? copy("enabling") : copy("enableVisualSearch")}
            </button>
          </section>
        )}

        {status?.enabled && (
          <>
            <section className="visual-search-dialog__status" aria-label={copy("preparingPhotos")}>
              <div>
                <p role="status">{visualSearchStatusLabel(status)}</p>
                {status.total > 0 ? (
                  <>
                    <p>
                      {status.indexed.toLocaleString(locale.language)} {copy("of")}{" "}
                      {countWithLabel(status.total, copy("photo"), copy("photos"))} {copy("ready")}
                    </p>
                    <progress
                      max={status.total}
                      value={status.indexed}
                      aria-label={copy("photosReady")}
                    />
                  </>
                ) : (
                  status.state === "ready" && <p>{copy("noPhotosAreReadyForVisualSearch")}</p>
                )}
              </div>
              <button
                type="button"
                className="secondary-button"
                disabled={indexChangePending || Boolean(settingsAction)}
                onClick={() => void changeSettings(status.paused ? "resume" : "pause")}
              >
                {status.paused ? copy("resumePreparation") : copy("pausePreparation")}
              </button>
              {status.state === "unavailable" && (
                <button type="button" className="secondary-button" onClick={refreshStatus}>
                  {copy("checkStatus")}
                </button>
              )}
            </section>

            <div className="visual-search-dialog__tools">
              <button
                type="button"
                className={reference ? "secondary-button" : "primary-button"}
                onClick={() => fileInput.current?.click()}
              >
                {example ? copy("chooseAnotherSampleImage") : copy("chooseSampleImage")}
              </button>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                ref={fileInput}
                hidden
                aria-label={copy("sampleImage")}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  chooseExample(file);
                }}
              />
              {initialPhoto && example && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setFileError("");
                    changeReference({ photo: initialPhoto });
                  }}
                >
                  {copy("useSourcePhoto")}
                </button>
              )}
              <SearchScopeField
                label={scope?.label}
                omitted={scope?.omitted}
                value={scopeChoice}
                onChange={(choice) => {
                  clearResults();
                  setScopeChoice(choice);
                }}
              />
            </div>
            {fileError && (
              <p className="visual-search-dialog__error" role="alert">
                {fileError}
              </p>
            )}
            {!reference && <p>{copy("chooseAJPEGPNGOrWebPImage")}</p>}
            {reference &&
              scopeChoice &&
              !canQuery &&
              (status.state === "pending" || status.state === "indexing") && (
                <p>{copy("searchStartsAsSoonAsTheFirst")}</p>
              )}
            {reference && scopeChoice && !canQuery && status.paused && (
              <p>{copy("resumePreparationToSearchForThisImage")}</p>
            )}
            {searchStage === "searching" && (
              <LoadingStatus>{copy("lookingForSimilarPhotos")}</LoadingStatus>
            )}
            {searchStage === "priority" && (
              <p role="status">{copy("theSourcePhotoIsBeingPreparedFirst")}</p>
            )}
            {searchError && canQuery && (
              <p className="visual-search-dialog__error" role="alert">
                {searchError}{" "}
                <button type="button" className="secondary-button" onClick={retrySearch}>
                  {copy("retrySearch")}
                </button>
              </p>
            )}

            {reference && (
              <section
                className="visual-search-dialog__comparison"
                aria-labelledby={`${headingId}-comparison`}
              >
                <h3 ref={comparisonHeading} id={`${headingId}-comparison`} tabIndex={-1}>
                  {comparison ? copy("compareImages") : copy("searchImage")}
                </h3>
                <div className="visual-search-dialog__pair">
                  <figure>
                    {sourceUrl && <Thumbnail key={sourceUrl} url={sourceUrl} />}
                    <figcaption>{sourceName}</figcaption>
                  </figure>
                  {comparison && (
                    <figure>
                      <Thumbnail key={comparison.id} url={imageThumbnailUrl(comparison)} />
                      <figcaption>{photoName(comparison)}</figcaption>
                    </figure>
                  )}
                </div>
                {comparedPhotoId !== undefined && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => comparisonOpener.current?.focus()}
                  >
                    {copy("backToResults")}
                  </button>
                )}
              </section>
            )}

            {items && (
              <section
                aria-labelledby={`${headingId}-matches`}
                className="visual-search-dialog__matches"
              >
                <h3 ref={matchesHeading} id={`${headingId}-matches`} tabIndex={-1}>
                  {copy("similarPhotos")}
                </h3>
                <p role="status">
                  {hasMore
                    ? revealedCountLabel(visible.length, items.length)
                    : items.length
                      ? countWithLabel(items.length, copy("results"), copy("results"))
                      : copy("noCloseMatchesFound")}
                </p>
                {(partialResult || showCapHint) && (
                  <p>
                    {partialResult && copy("onlyPhotosPreparedSoFarWereSearched")}
                    {partialResult && showCapHint && " "}
                    {showCapHint &&
                      copy("showingTheValueMostSimilarPhotos", { value: MAX_SEARCH_MATCHES })}
                  </p>
                )}
                {!!items.length && (
                  <ol className="visual-search-dialog__matches-grid">
                    {visible.map((item) => (
                      <li key={item.id} className="visual-search-dialog__match-item">
                        <button
                          type="button"
                          aria-pressed={comparison?.id === item.id}
                          className="visual-search-dialog__match"
                          data-match-id={item.id}
                          onClick={(event) => {
                            comparisonOpener.current = event.currentTarget;
                            setComparedPhotoId(item.id);
                            comparisonHeading.current?.focus();
                          }}
                        >
                          <Thumbnail url={imageThumbnailUrl(item)} />
                          <span>{photoName(item)}</span>
                          <span className="visual-search-dialog__match-action">
                            {copy("compare")}
                          </span>
                        </button>
                        <span className="visual-search-dialog__match-favorite">
                          <FavoriteToggle
                            imageId={item.id}
                            loaded={item.is_favorite}
                            filename={photoName(item)}
                            variant="badge"
                          />
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {hasMore && (
                  <button type="button" className="secondary-button" onClick={() => showMore()}>
                    {copy("showMoreResults")}
                  </button>
                )}
                <div className="visual-search-dialog__tools">
                  {openPhotos && items.length > 0 && (
                    <button
                      type="button"
                      className="neon-button"
                      onClick={() => {
                        onClose();
                        openPhotos(items.map((item) => item.id));
                      }}
                    >
                      {items.length === 1
                        ? copy("open1ResultInPhotos")
                        : copy("openAllValueInPhotos", {
                            value: countWithLabel(
                              items.length,
                              locale.t("workspace:results"),
                              locale.t("workspace:results"),
                            ),
                          })}
                    </button>
                  )}
                  {result && status.indexed > result.status.indexed && (
                    <button type="button" className="secondary-button" onClick={retrySearch}>
                      {copy("findNewResults")}
                    </button>
                  )}
                  {hasOtherResults && !hasMore && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        // Keep the revealed count; the weaker matches continue the same list.
                        setShowOtherResults(true);
                        showMore(allItems?.length);
                      }}
                    >
                      {copy("includeWeakerMatches")}
                    </button>
                  )}
                </div>
              </section>
            )}

            <details className="visual-search-dialog__settings">
              <summary>{copy("manageVisualSearch")}</summary>
              {status.shared_index && <p>{copy("pausingAffectsBothSearchModes")}</p>}
              <div className="visual-search-dialog__tools">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={indexChangePending || Boolean(settingsAction)}
                  onClick={() => void changeSettings("disable")}
                >
                  {copy("disableVisualSearch")}
                </button>
                {status.shared_index && semantic.status?.enabled ? (
                  <p>{copy("disableContentSearchFirstToDeleteThe")}</p>
                ) : (
                  !confirmClear && (
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={
                        indexChangePending || Boolean(settingsAction) || status.indexed === 0
                      }
                      onClick={() => setConfirmClear(true)}
                    >
                      {copy("deleteSearchIndex")}
                    </button>
                  )
                )}
              </div>
              {confirmClear && (
                <div>
                  <p>{copy("existingSearchDataWillBeDeletedYou")}</p>
                  <div className="visual-search-dialog__tools">
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={indexChangePending || Boolean(settingsAction)}
                      onClick={() => setConfirmClear(false)}
                    >
                      {copy("cancel")}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={indexChangePending || Boolean(settingsAction)}
                      onClick={() => void changeSettings("clear")}
                    >
                      {copy("deleteSearchIndexNow")}
                    </button>
                  </div>
                </div>
              )}
            </details>
          </>
        )}
      </section>
    </div>
  );
}
