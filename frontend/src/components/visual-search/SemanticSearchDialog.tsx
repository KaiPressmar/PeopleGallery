import locale from "i18next";
import { useTranslation } from "react-i18next";
import SearchField from "../shared/SearchField";
import LoadingStatus from "../shared/LoadingStatus";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import { imageThumbnailUrl } from "../../utils/api";
import { countWithLabel } from "../../utils/germanFormatting";
import { subscribeToTopic } from "../../utils/events";
import FavoriteToggle from "../shared/FavoriteToggle";
import { VisualSearchNavigationContext } from "./VisualSearchNavigation";
import SemanticSearchControls from "./SemanticSearchControls";
import SearchScopeField, { type SearchScopeChoice } from "./SearchScopeField";
import {
  searchPhotoContent,
  warmSemanticSearch,
  type SemanticSearchResult,
  type SemanticSearchScope,
} from "./semanticSearchApi";
import { useSemanticSearchStatus } from "./useSemanticSearchStatus";
import { MAX_SEARCH_MATCHES, photoIndexBlockedReasonLabel } from "./visualSearchApi";
import { focusRevealedMatch, revealedCountLabel, useRevealedMatches } from "./useRevealedMatches";
import "./visual-search.css";

export default function SemanticSearchDialog({
  scope,
  scopeLabel,
  omitted,
  onClose,
}: {
  scope?: SemanticSearchScope;
  scopeLabel?: string;
  omitted?: readonly string[];
  onClose: () => void;
}) {
  const { t: copy } = useTranslation("workspace");

  const navigation = useContext(VisualSearchNavigationContext);
  const control = useSemanticSearchStatus();
  const dialog = useRef<HTMLElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const matchesHeading = useRef<HTMLHeadingElement>(null);
  const appliedSearchFocus = useRef(false);
  const request = useRef<AbortController>();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const title = useId();
  const [text, setText] = useState("");
  const [scopeChoice, setScopeChoice] = useState<SearchScopeChoice>(
    omitted?.length ? "" : scope ? "scope" : "library",
  );
  const [result, setResult] = useState<SemanticSearchResult>();
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const favoritesOnly = Boolean(scope?.favorites_only || scope?.favoritesOnly);
  const openOptions =
    scopeChoice === "scope" && favoritesOnly ? { favoritesOnly: true as const } : undefined;
  const canSearch = Boolean(control.status?.enabled && control.status.indexed > 0);
  const preparationHint = photoIndexBlockedReasonLabel(control.status?.blocked_reason);
  const partialResult =
    result &&
    (result.coverage?.indexed !== undefined
      ? result.coverage.indexed < result.coverage.total
      : result.status.indexed < result.status.total);
  const { visible, hasMore, showMore, firstNewId } = useRevealedMatches(result?.items, result);
  useModalFocus(dialog, onClose);
  // Load the search model and photo vectors while the user types, so the first search is quick.
  useEffect(() => {
    void warmSemanticSearch();
  }, []);
  useEffect(() => {
    if (firstNewId !== undefined)
      focusRevealedMatch(dialog.current, firstNewId, matchesHeading.current);
  }, [firstNewId]);
  useEffect(() => {
    if (!canSearch || appliedSearchFocus.current) return;
    appliedSearchFocus.current = true;
    if (document.activeElement === closeButton.current) searchField.current?.focus();
  }, [canSearch]);
  useEffect(() => {
    const unsubscribe = subscribeToTopic<{ reason?: string }>("clusters", (event) => {
      if (event.reason === "database_import") closeRef.current();
    });
    return () => {
      request.current?.abort();
      unsubscribe();
    };
  }, []);

  const run = async () => {
    if (!text.trim() || !canSearch || !scopeChoice || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setSearching(true);
    setResult(undefined);
    setError("");
    try {
      const next = await searchPhotoContent(
        text.trim(),
        scopeChoice === "scope" ? (scope ?? {}) : {},
        controller.signal,
      );
      if (!controller.signal.aborted) setResult(next);
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(failure instanceof Error ? failure.message : copy("searchFailed"));
    } finally {
      if (request.current === controller) {
        request.current = undefined;
        if (!controller.signal.aborted) setSearching(false);
      }
    }
  };

  return (
    <div className="visual-search-overlay">
      <section
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        className="visual-search-dialog"
      >
        <header className="visual-search-dialog__header">
          <h2 id={title}>{copy("searchPhotosByContent")}</h2>
          <button
            ref={closeButton}
            type="button"
            className="secondary-button"
            data-initial-focus={!canSearch || undefined}
            onClick={onClose}
          >
            {copy("close")}
          </button>
        </header>
        {!control.status?.enabled && <SemanticSearchControls state={control} onLeave={onClose} />}
        {control.status?.enabled && (
          <form
            className="semantic-search-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run();
            }}
          >
            <div className="semantic-search-form__description">
              <span>{copy("describeThePhoto")}</span>
              <SearchField
                inputRef={searchField}
                label={copy("describeThePhoto")}
                maxLength={240}
                value={text}
                placeholder={copy("dogOnABeach")}
                initialFocus={canSearch}
                disabled={searching}
                onChange={(value) => {
                  setText(value);
                  setResult(undefined);
                  setError("");
                }}
              />
            </div>
            <SearchScopeField
              label={scopeLabel}
              omitted={omitted}
              value={scopeChoice}
              disabled={searching}
              onChange={(choice) => {
                setScopeChoice(choice);
                setResult(undefined);
                setError("");
              }}
            />
            <button
              type="submit"
              className="primary-button"
              disabled={!canSearch || !scopeChoice || searching || !text.trim()}
            >
              {copy("searchByContent")}
            </button>
            {!canSearch && (
              <p role="status">{preparationHint ?? copy("startSearchingAsSoonAsTheFirst")}</p>
            )}
          </form>
        )}
        {searching && <LoadingStatus>{copy("searchingPhotos")}</LoadingStatus>}
        {error && <p role="alert">{error}</p>}
        {canSearch && result && (
          <section className="visual-search-dialog__matches">
            <h3 ref={matchesHeading} tabIndex={-1}>
              {copy("results")}
            </h3>
            <p role="status">
              {hasMore
                ? revealedCountLabel(visible.length, result.items.length)
                : result.items.length
                  ? countWithLabel(result.items.length, copy("results"), copy("results"))
                  : copy("noMatchesInThisScope")}
            </p>
            {(partialResult || (result.truncated && !hasMore)) && (
              <p>
                {partialResult && copy("onlyPhotosPreparedSoFarWereSearched")}
                {partialResult && result.truncated && !hasMore && " "}
                {result.truncated &&
                  !hasMore &&
                  copy("showingTheTopValuePhotosRefineYour", { value: MAX_SEARCH_MATCHES })}
              </p>
            )}
            <ol className="visual-search-dialog__matches-grid">
              {visible.map((item) => (
                <li key={item.id} className="visual-search-dialog__match-item">
                  <button
                    type="button"
                    className="visual-search-dialog__match"
                    data-match-id={item.id}
                    disabled={!navigation}
                    onClick={() => {
                      onClose();
                      navigation?.([item.id], "semantic", openOptions);
                    }}
                  >
                    <img src={imageThumbnailUrl(item)} alt="" loading="lazy" decoding="async" />
                    <span>{item.filename || copy("photoValue", { value: item.id })}</span>
                  </button>
                  <span className="visual-search-dialog__match-favorite">
                    <FavoriteToggle
                      imageId={item.id}
                      loaded={item.is_favorite}
                      filename={item.filename || copy("photoValue", { value: item.id })}
                      variant="badge"
                    />
                  </span>
                </li>
              ))}
            </ol>
            {hasMore && (
              <button type="button" className="secondary-button" onClick={() => showMore()}>
                {copy("showMoreResults")}
              </button>
            )}
            {navigation && result.items.length > 0 && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  onClose();
                  navigation(
                    result.items.map((item) => item.id),
                    "semantic",
                    openOptions,
                  );
                }}
              >
                {result.items.length === 1
                  ? copy("open1ResultInPhotos")
                  : copy("openAllValueInPhotos", {
                      value: countWithLabel(
                        result.items.length,
                        locale.t("workspace:results"),
                        locale.t("workspace:results"),
                      ),
                    })}
              </button>
            )}
          </section>
        )}
        {control.status?.enabled && (
          <details className="visual-search-dialog__settings">
            <summary>{copy("manageContentSearch")}</summary>
            <SemanticSearchControls state={control} onLeave={onClose} />
          </details>
        )}
      </section>
    </div>
  );
}
