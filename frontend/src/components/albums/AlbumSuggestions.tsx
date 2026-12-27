import { useTranslation } from "react-i18next";
import { editReview, reviewedSelection } from "./tripReview";
import { SearchCoverage, TripEvidence, type Alternative } from "./TripEvidence";
import { mapCopy } from "../map/mapLocale";
import de from "../../i18n/map/de.json";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { useApiResource } from "../../hooks/useApiResource";
import { imageThumbnailUrl } from "../../utils/api";

import {
  albumKindLabels,
  createPhotoAlbum,
  fetchAlbumSuggestion,
  saveTripReview,
  type TripReview,
  type SuggestedPhoto,
  fetchAlbumSuggestions,
  type AlbumKind,
  type AlbumSuggestion,
  type AlbumSuggestionDetail,
  type PhotoAlbum,
} from "../../utils/photoAlbums";
import { findNearbyPlace, loadJourneyPlaces, type JourneyPlace } from "../map/journeyPlaces";
import { ActionButton } from "../shared/ActionButton";
import DialogFrame from "../shared/DialogFrame";
import SearchField from "../shared/SearchField";
import { Icon } from "../shared/Icon";
import "../shared/AlbumPickerDialog.css";
import "./albums.css";

export interface SuggestionFilters {
  kind: AlbumKind | "outing" | "recurring" | "";
  status?: "open" | "saved" | "rejected" | "";
  year?: number;
  query: string;
}

type OpenSuggestion = (id: string, label: string, imageIds: readonly number[]) => void;

interface Props {
  active: boolean;
  albums: readonly PhotoAlbum[];
  filters: SuggestionFilters;
  onFiltersChange: (filters: SuggestionFilters) => void;
  onOpenAlbum: (id: string) => void;
  onOpenSuggestion?: OpenSuggestion;
}

const normalize = (value: string) =>
  value.toLocaleLowerCase("de").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ß", "ss");

function describeDates({ from_date, to_date }: AlbumSuggestion, locale: string) {
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const first = dates.format(new Date(from_date));
  return from_date === to_date ? first : `${first} – ${dates.format(new Date(to_date))}`;
}

function suggestedTitle(suggestion: AlbumSuggestion, locale: string) {
  const local = (day: string) => day.split("-").reverse().join(".");
  const { kind, from_date: from, to_date: to, title } = suggestion;
  const legacyKind = de[kind];
  const generated =
    from === to
      ? legacyKind + " am " + local(from)
      : legacyKind + " vom " + local(from) + " bis " + local(to);
  if (title !== generated || locale.startsWith("de")) return title;
  const t = mapCopy(locale);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  return t(from === to ? "albums.singleDate" : "albums.range", {
    kind: t(kind),
    from: dates.format(new Date(from)),
    to: dates.format(new Date(to)),
  });
}

const reasonKeys = [
  "eventReason",
  "tripReason",
  "similar",
  "samePeople",
  "similarPeople",
  "createError",
  "suggestionError",
  "suggestionsError",
  "albumsError",
] as const;
export function albumMessage(message: string, locale: string) {
  const key = reasonKeys.find((key) => de.albums[key] === message);
  return key ? mapCopy(locale)(`albums.${key}`) : message;
}

/** Keep names shared between the map, suggestions and the album preview. */
export function describeSuggestion(
  suggestion: AlbumSuggestion,
  places?: JourneyPlace[],
  locale = "de-DE",
) {
  const locations = new Map<string, string>();
  for (const { latitude, longitude } of suggestion.location_hints ?? []) {
    const place = places && findNearbyPlace(places, latitude, longitude);
    // Names alone would conflate different places with the same name.
    const key = place
      ? `place:${place.latitude}:${place.longitude}`
      : `cell:${latitude.toFixed(2)}:${longitude.toFixed(2)}`;
    locations.set(key, place?.name ?? "");
  }
  const names = [...new Set([...locations.values()].filter(Boolean))];
  const title =
    names.length > 1
      ? `${names[0]} – ${names[names.length - 1]}`
      : (names[0] ?? suggestedTitle(suggestion, locale));
  return { title, names, locations };
}

export const isOuting = (s: AlbumSuggestion) => s.kind === "trip" && s.from_date === s.to_date;
export function suggestionKind(s: AlbumSuggestion, locale = "de-DE") {
  return mapCopy(locale)(
    isOuting(s) ? "outing" : s.possible_vacation ? "possibleVacation" : s.kind,
  );
}

function indexSuggestions(
  suggestions: readonly AlbumSuggestion[],
  places?: JourneyPlace[],
  locale = "de-DE",
) {
  const periods = new Map<string, { firstEnd: string; lastStart: string }>();
  const entries = suggestions.map((suggestion) => {
    const { title, names, locations } = describeSuggestion(suggestion, places, locale);
    for (const key of locations.keys()) {
      const range = periods.get(key);
      if (!range)
        periods.set(key, { firstEnd: suggestion.to_date, lastStart: suggestion.from_date });
      else {
        if (suggestion.to_date < range.firstEnd) range.firstEnd = suggestion.to_date;
        if (suggestion.from_date > range.lastStart) range.lastStart = suggestion.from_date;
      }
    }
    return {
      suggestion: { ...suggestion, title },
      locations,
      searchable: normalize(
        [
          title,
          describeDates(suggestion, locale),
          suggestion.from_date,
          suggestion.to_date,
          ...names,
        ].join(" "),
      ),
    };
  });
  return entries.map(({ suggestion, locations, searchable }) => {
    // A trip and an event within that trip are not evidence of a return visit.
    const recurring = [...locations].find(([key]) => {
      const range = periods.get(key)!;
      return range.firstEnd < suggestion.from_date || range.lastStart > suggestion.to_date;
    });
    return { suggestion, searchable, recurring: recurring?.[1] };
  });
}

export default function AlbumSuggestions({
  active,
  albums,
  filters,
  onFiltersChange,
  onOpenAlbum,
  onOpenSuggestion,
}: Props) {
  const { t, i18n } = useTranslation("map");
  const locale = i18n.language;
  const searchField = useRef<HTMLInputElement>(null);
  const [opening, setOpening] = useState<{ suggestion: AlbumSuggestion; year: number }>();
  const { data, loading, error, reload } = useApiResource(
    `album-suggestions:${filters.year ?? "latest"}`,
    (signal) => fetchAlbumSuggestions(filters.year, signal),
    {
      active,
      topics: ["clusters"],
      shouldReload: (_topic, payload: { reason?: string } | null) =>
        payload?.reason === "database_import" ? "reset" : false,
    },
  );
  const [places, setPlaces] = useState<JourneyPlace[]>();
  const hasLocationHints = data?.suggestions.some(
    (suggestion) => suggestion.location_hints?.length,
  );
  useEffect(() => {
    if (!active || !hasLocationHints || places) return;
    let cancelled = false;
    void loadJourneyPlaces()
      .then((result) => {
        if (!cancelled) setPlaces(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [active, hasLocationHints, places]);
  const years = data?.years ?? [];
  const terms = normalize(filters.query).split(/\s+/).filter(Boolean);
  const saved = new Map(
    albums.flatMap((album) => (album.suggestion_id ? [[album.suggestion_id, album] as const] : [])),
  );
  const entries = useMemo(
    () => indexSuggestions(data?.suggestions ?? [], places, locale),
    [data?.suggestions, places, locale],
  );
  const hits = entries.filter(({ suggestion, recurring, searchable }) => {
    const { kind, status } = filters;
    const album = saved.get(suggestion.id);
    const state = album ? "saved" : suggestion.rejected ? "rejected" : "open";
    if (status && status !== state) return false;
    const matchesKind =
      kind === "outing"
        ? isOuting(suggestion)
        : kind === "recurring"
          ? recurring !== undefined
          : kind === (album ? album.kind : suggestion.kind) ||
            (!album && kind === "vacation" && suggestion.possible_vacation);
    if (kind && !matchesKind) return false;
    const albumName = normalize(album?.name ?? "");
    return terms.every((term) => searchable.includes(term) || albumName.includes(term));
  });
  const openAlbum = (id: string) => {
    setOpening(undefined);
    onOpenAlbum(id);
  };
  return (
    <>
      <div className="albums-tools album-suggestion-tools">
        <SearchField
          pageSearch
          className="albums-search"
          inputRef={searchField}
          label={t("albums.search")}
          placeholder={t("albums.searchHint")}
          clearLabel={t("albums.clear")}
          value={filters.query}
          onChange={(query) => onFiltersChange({ ...filters, query })}
        />
        <select
          aria-label={t("albums.kind")}
          value={filters.kind}
          onChange={(event) =>
            onFiltersChange({ ...filters, kind: event.target.value as SuggestionFilters["kind"] })
          }
        >
          <option value="">{t("albums.all")}</option>
          <option value="event">{t("albums.events")}</option>
          <option value="outing">{t("albums.outings")}</option>
          <option value="trip">{t("albums.trips")}</option>
          <option value="vacation">{t("albums.vacations")}</option>
          <option value="recurring">{t("albums.recurring")}</option>
        </select>
        {(years.length > 0 || filters.year !== undefined) && (
          <select
            aria-label={t("albums.year")}
            value={filters.year ?? ""}
            onChange={(event) =>
              onFiltersChange({
                ...filters,
                year: event.target.value ? Number(event.target.value) : undefined,
              })
            }
          >
            <option value="">
              {t("albums.latest")}
              {data?.year ? ` (${data.year})` : ""}
            </option>
            {filters.year !== undefined && !years.includes(filters.year) && (
              <option value={filters.year}>{filters.year}</option>
            )}
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label={t("albums.status")}
          value={filters.status ?? ""}
          onChange={(event) =>
            onFiltersChange({
              ...filters,
              status: event.target.value as SuggestionFilters["status"],
            })
          }
        >
          <option value="">{t("albums.showAll")}</option>
          <option value="open">{t("albums.open")}</option>
          <option value="saved">{t("albums.saved")}</option>
          <option value="rejected">{t("albums.rejected")}</option>
        </select>
        {!loading && !error && (
          <span role="status">{t("albums.hits", { count: hits.length })}</span>
        )}
      </div>
      {loading && <p role="status">{t("albums.loading")}</p>}
      {error && (
        <p role="alert">
          {albumMessage(error, locale)}{" "}
          <ActionButton onClick={reload}>{t("albums.retry")}</ActionButton>
        </p>
      )}
      {!loading && !error && !hits.length && (
        <div className="albums-empty">
          <p>{t("albums.empty")}</p>
          {filters.kind === "recurring" && <p>{t("albums.recurringHint")}</p>}
          {(filters.kind || filters.query || filters.status || filters.year !== undefined) && (
            <ActionButton
              onClick={() => {
                onFiltersChange({ kind: "", query: "" });
                searchField.current?.focus();
              }}
            >
              {t("albums.reset")}
            </ActionButton>
          )}
        </div>
      )}
      {data?.truncated && <p className="albums-tools">{t("albums.limited")}</p>}
      {!!hits.length && (
        <ul className="albums-grid" aria-label={t("albums.suggestions")}>
          {hits.map(({ suggestion, recurring }) => {
            const album = saved.get(suggestion.id);
            return (
              <li key={suggestion.id}>
                <button
                  type="button"
                  className="albums-cover"
                  aria-description={`${describeDates(suggestion, locale)} · ${t("photoCount", { count: album?.photo_count ?? suggestion.photo_count })}`}
                  aria-label={
                    album
                      ? t("albums.openAlbum", { name: album.name })
                      : t("albums.review", { title: suggestion.title })
                  }
                  onClick={() => {
                    if (album) openAlbum(album.id);
                    else if (active && data?.year != null)
                      setOpening({ suggestion, year: data.year });
                  }}
                >
                  <span>
                    <img
                      src={imageThumbnailUrl(
                        album?.cover_image_id
                          ? {
                              id: album.cover_image_id,
                              thumbnail_version: album.cover_thumbnail_version,
                            }
                          : suggestion.cover_image_id,
                      )}
                      alt=""
                      loading="lazy"
                    />
                  </span>
                  <small className="album-suggestion-state" data-saved={!!album}>
                    <Icon name={album ? "check" : "suggestion"} size={16} />
                    {album
                      ? t("albums.saved")
                      : suggestion.rejected
                        ? t("albums.rejected")
                        : t("albums.open")}{" "}
                    · {album?.kind ? t(album.kind) : suggestionKind(suggestion, locale)}
                  </small>
                  <strong>{album?.name ?? suggestion.title}</strong>
                  <small>
                    {(album?.name ?? suggestion.title).includes(describeDates(suggestion, locale))
                      ? ""
                      : describeDates(suggestion, locale) + " · "}
                    {suggestion.kind === "event" &&
                      suggestion.start_time &&
                      t("eventTime", { time: suggestion.start_time }) + " · "}
                    {t("photoCount", { count: album?.photo_count ?? suggestion.photo_count })}
                  </small>
                </button>
                {recurring && normalize(filters.query.trim()) !== normalize(recurring) && (
                  <button
                    type="button"
                    className="albums-draft album-suggestion-visits"
                    onClick={() => {
                      onFiltersChange({ year: filters.year, kind: "recurring", query: recurring });
                      searchField.current?.focus();
                    }}
                  >
                    <Icon name="history" size={16} />
                    {t("albums.visits", { place: recurring })}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {active && opening && (
        <SuggestionDialog
          key={`${opening.year}:${opening.suggestion.id}`}
          {...opening}
          onReviewed={reload}
          onClose={() => setOpening(undefined)}
          onOpenAlbum={openAlbum}
          onOpenSuggestion={onOpenSuggestion}
        />
      )}
    </>
  );
}

interface DialogProps {
  onReviewed?: () => void;
  nested?: boolean;
  expectedLibrary?: string;
  sourceIds?: readonly number[];
  suggestion: AlbumSuggestion;
  year: number;
  onClose: () => void;
  onOpenAlbum: (id: string, album: PhotoAlbum) => void;
  onOpenSuggestion?: OpenSuggestion;
}

export function SuggestionDialog({
  suggestion,
  year,
  expectedLibrary,
  sourceIds,
  nested,
  onReviewed,
  onClose,
  onOpenAlbum,
  onOpenSuggestion,
}: DialogProps) {
  const { t, i18n } = useTranslation("map");
  const locale = i18n.language;
  const statusId = useId();
  const [alternative, setAlternative] = useState<Alternative>();
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState(false);
  const { data, loading, error, reload } = useApiResource(
    `album-suggestion:${year}:${suggestion.id}:${refresh}`,
    (signal) => fetchAlbumSuggestion(suggestion.id, year, signal),
    {
      topics: ["clusters"],
      shouldReload: (_topic, payload: { reason?: string } | null) =>
        payload?.reason === "database_import" ? "reset" : false,
    },
  );
  const title = nested && data ? suggestedTitle(data, locale) : suggestedTitle(suggestion, locale);
  return (
    <>
      <div className="photo-album-overlay" {...(alternative ? { inert: "" } : {})}>
        <DialogFrame
          title={title}
          className="photo-album-dialog album-suggestion-dialog"
          onClose={onClose}
          busy={pending}
          describedBy={statusId}
          headerActions={
            <ActionButton disabled={pending} onClick={onClose}>
              {t("albums.close")}
            </ActionButton>
          }
        >
          <p className="album-suggestion-details" id={statusId}>
            {describeDates(suggestion, locale)} ·{" "}
            {albumMessage(data?.reason ?? suggestion.reason, locale)}
          </p>
          {loading && <p role="status">{t("albums.loadingPhotos")}</p>}
          {error && (
            <p role="alert">
              {albumMessage(error, locale)}{" "}
              <ActionButton onClick={reload}>{t("albums.retry")}</ActionButton>
            </p>
          )}
          {data && expectedLibrary && data.expected_library_id !== expectedLibrary ? (
            <p role="alert">{t("albums.reviewConflict")}</p>
          ) : (
            data && (
              <SuggestionSelection
                key={data.expected_library_id}
                year={year}
                sourceIds={sourceIds}
                onReviewed={onReviewed}
                onRecheck={() => setRefresh((value) => value + 1)}
                onVisit={nested ? undefined : setAlternative}
                detail={{
                  ...data,
                  title,
                }}
                pending={pending}
                setPending={setPending}
                onSaved={onOpenAlbum}
                onOpenSuggestion={
                  onOpenSuggestion &&
                  ((id, title, imageIds) => {
                    onClose();
                    onOpenSuggestion(id, title, imageIds);
                  })
                }
              />
            )
          )}
        </DialogFrame>
      </div>
      {alternative && data && (
        <SuggestionDialog
          nested
          sourceIds={sourceIds}
          expectedLibrary={data.expected_library_id}
          suggestion={{ ...suggestion, ...alternative, title: t("albums.alternativeTrip") }}
          year={alternative.year}
          onClose={() => setAlternative(undefined)}
          onReviewed={onReviewed}
          onOpenAlbum={onOpenAlbum}
        />
      )}
    </>
  );
}

const previewSize = 96;

function SuggestionSelection({
  detail,
  sourceIds = [],
  year,
  onReviewed,
  onRecheck,
  onVisit,
  pending,
  setPending,
  onSaved,
  onOpenSuggestion,
}: {
  detail: AlbumSuggestionDetail;
  sourceIds?: readonly number[];
  year: number;
  onReviewed?: () => void;
  onRecheck: () => void;
  onVisit?: (alternative: Alternative) => void;
  pending: boolean;
  setPending: (pending: boolean) => void;
  onSaved: (id: string, album: PhotoAlbum) => void;
  onOpenSuggestion?: OpenSuggestion;
}) {
  const { t, i18n } = useTranslation("map");
  const locale = i18n.language;
  const [editedName, setName] = useState<string>();
  const defaultName = () => {
    const date =
      describeDates(detail, locale) +
      (detail.kind === "event" && detail.start_time
        ? " · " + t("eventTime", { time: detail.start_time })
        : "");
    return detail.location_hints?.length && !detail.title.includes(detail.from_date.slice(0, 4))
      ? `${detail.title.slice(0, 117 - date.length)} · ${date}`
      : detail.title.slice(0, 120);
  };
  const name = editedName ?? defaultName();
  const [kind, setKind] = useState<AlbumKind>(detail.kind);
  const [saved, setSaved] = useState<TripReview>(
    () => detail.review ?? { revision: 0, included: [], excluded: [], rejected: false },
  );
  const [draft, setDraft] = useState(saved);
  const [undo, setUndo] = useState<TripReview>();
  const [message, setMessage] = useState("");
  const [reviewPending, setReviewPending] = useState(false);
  const selected = reviewedSelection(detail.image_ids, draft);
  const dirty = draft !== saved;
  const reviewing = Boolean(detail.review && detail.kind === "trip");
  const [saveError, setSaveError] = useState("");
  const request = useRef(false);
  const coreIds = new Set(detail.image_ids);
  const optional = detail.optional_images.filter(({ id }) => !coreIds.has(id));
  // A bounded reverse lookup may find a trip without the original selection
  // appearing among its candidates. Such photos belong only to the album draft.
  const [manual, setManual] = useState<ReadonlySet<number>>(new Set());
  const candidates = [...detail.image_ids, ...optional.map(({ id }) => id)];
  const optionalIds = new Set(optional.map(({ id }) => id));
  const other = sourceIds.filter((id) => !coreIds.has(id) && !optionalIds.has(id));
  const ids = [
    ...candidates.filter((id) => selected.has(id)),
    ...other.filter((id) => manual.has(id)),
  ];
  const inferred = new Set(detail.inferred_ids);
  const core = detail.image_ids.map((id) => ({
    id,
    reason: inferred.has(id) ? t("albums.inferred") : undefined,
  }));
  const toggle = (photos: readonly { id: number }[], include: boolean) => {
    setDraft((previous) => editReview(previous, photos, include));
    setMessage("");
  };

  const persist = async (next: TripReview, restoring = false) => {
    if (request.current) return;
    request.current = true;
    setPending(true);
    setReviewPending(true);
    setSaveError("");
    setMessage("");
    try {
      const updated = await saveTripReview(detail, year, { ...next, revision: saved.revision });
      setUndo(restoring ? undefined : saved);
      setSaved(updated);
      setDraft(updated);
      setMessage(
        restoring
          ? t("albums.undone")
          : updated.rejected
            ? t("albums.rejected")
            : t("albums.remembered"),
      );
      onReviewed?.();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : t("albums.reviewError"));
    } finally {
      request.current = false;
      setPending(false);
      setReviewPending(false);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (request.current || saved.rejected || !ids.length || !name.trim()) return;
    request.current = true;
    setPending(true);
    setSaveError("");
    try {
      const album = await createPhotoAlbum(
        name.trim(),
        { image_ids: ids, expected_library_id: detail.expected_library_id },
        detail.kind === "trip"
          ? {
              detail: "trip",
              from_date: detail.from_date,
              to_date: detail.to_date,
              title: detail.title,
            }
          : undefined,
        {
          kind,
          suggestion_id: detail.id,
          review_revision: detail.review ? saved.revision : undefined,
        },
      );
      onSaved(album.id, album);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : t("albums.createError"));
    } finally {
      request.current = false;
      setPending(false);
    }
  };

  return (
    <form className="album-suggestion-form" onSubmit={(event) => void save(event)}>
      <div className="album-suggestion-photos">
        {reviewing && (
          <>
            <div className="trip-review-tools">
              {dirty ? (
                <ActionButton
                  disabled={pending || saved.rejected}
                  onClick={() => void persist(draft)}
                >
                  {t("albums.remember")}
                </ActionButton>
              ) : (
                <ActionButton
                  variant="quiet"
                  disabled={pending || dirty}
                  onClick={() => void persist({ ...saved, rejected: !saved.rejected })}
                >
                  {saved.rejected ? t("albums.reopen") : t("albums.reject")}
                </ActionButton>
              )}
              {(dirty || undo) && (
                <ActionButton
                  variant="quiet"
                  disabled={pending}
                  onClick={() => {
                    if (dirty) setDraft(saved);
                    else if (undo) void persist(undo, true);
                  }}
                >
                  {t("albums.undo")}
                </ActionButton>
              )}
              {!dirty && (
                <ActionButton
                  variant="quiet"
                  disabled={pending || !!manual.size}
                  onClick={onRecheck}
                >
                  {t("albums.recheck")}
                </ActionButton>
              )}
            </div>
            <p role="status" className="album-suggestion-details">
              {reviewPending
                ? t("albums.savingChoices")
                : message ||
                  (saved.rejected
                    ? t("albums.rejected")
                    : dirty
                      ? t("albums.scope") + " " + t("albums.unsaved")
                      : "")}
            </p>
            <SearchCoverage status={detail.search_status} />
          </>
        )}
        {!!other.length && (
          <SuggestionPhotos
            photos={other.map((id) => ({ id }))}
            title={t("albums.manual")}
            selected={manual}
            disabled={pending || saved.rejected}
            onToggle={(photos, include) =>
              setManual((previous) => {
                const next = new Set(previous);
                for (const { id } of photos) {
                  if (include) next.add(id);
                  else next.delete(id);
                }
                return next;
              })
            }
          />
        )}
        {!!optional.length && (
          <SuggestionPhotos
            extras
            photos={optional}
            review={reviewing ? draft : undefined}
            onVisit={onVisit}
            title={t("albums.extras")}
            selected={selected}
            disabled={pending || saved.rejected}
            onToggle={toggle}
          />
        )}
        <SuggestionPhotos
          photos={core}
          review={reviewing ? draft : undefined}
          title={t("albums.proposed")}
          selected={selected}
          disabled={pending || saved.rejected}
          onToggle={toggle}
        />
      </div>
      <footer>
        <div className="album-suggestion-fields">
          <label>
            {t("albums.name")}
            <input
              disabled={pending}
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            {t("albums.albumType")}
            <select
              disabled={pending}
              value={kind}
              onChange={(event) => setKind(event.target.value as AlbumKind)}
            >
              {(Object.keys(albumKindLabels) as AlbumKind[]).map((value) => (
                <option key={value} value={value}>
                  {t(value)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {saveError && <p role="alert">{albumMessage(saveError, locale)}</p>}
        <div className="album-suggestion-actions">
          {onOpenSuggestion && (
            <ActionButton
              variant="quiet"
              disabled={pending || !ids.length}
              onClick={() => onOpenSuggestion(detail.id, detail.title, ids)}
            >
              {t("albums.selection")}
            </ActionButton>
          )}
          <ActionButton
            type="submit"
            variant="primary"
            disabled={pending || saved.rejected || !name.trim() || !ids.length}
          >
            {pending && !reviewPending
              ? t("albums.saving")
              : t("albums.create", { photos: t("photoCount", { count: ids.length }) })}
          </ActionButton>
        </div>
      </footer>
    </form>
  );
}

function SuggestionPhotos({
  extras = false,
  review,
  onVisit,
  photos,
  title,
  selected,
  disabled,
  onToggle,
}: {
  extras?: boolean;
  photos: readonly SuggestedPhoto[];
  review?: TripReview;
  onVisit?: (alternative: Alternative) => void;
  title: string;
  selected: ReadonlySet<number>;
  disabled: boolean;
  onToggle: (photos: readonly { id: number }[], include: boolean) => void;
}) {
  const { t, i18n } = useTranslation("map");
  const locale = i18n.language;
  const [visible, setVisible] = useState(previewSize);
  const excluded = new Set(review?.excluded);
  const included = new Set(review?.included);
  const selectedCount = photos.reduce((sum, photo) => sum + Number(selected.has(photo.id)), 0);
  const all = selectedCount === photos.length;
  return (
    <fieldset className="album-suggestion-group" disabled={disabled}>
      <legend>{title}</legend>
      <div className="album-suggestion-group-actions">
        <span>{t("albums.selected", { selected: selectedCount, total: photos.length })}</span>
        <ActionButton variant="quiet" onClick={() => onToggle(photos, !all)}>
          {all ? t("albums.clearSelection") : t("albums.selectAll")}
        </ActionButton>
      </div>
      <ul className="album-suggestion-grid" data-extras={extras}>
        {photos.slice(0, visible).map((photo, index) => {
          const { id, reason } = photo;
          const label = t("albums.photo", { number: index + 1, title });
          const evidence = photo.evidence;
          const summary = evidence?.length
            ? t(
                `albums.evidence.${evidence.includes("conflict") ? "conflict" : evidence.includes("alternative") ? "alternative" : evidence[0]}`,
                { defaultValue: t("albums.uncertain") },
              )
            : reason && albumMessage(reason, locale);
          const state = excluded.has(id)
            ? t("albums.excluded")
            : included.has(id)
              ? t("albums.included")
              : undefined;
          return (
            <li key={id}>
              <label>
                <img src={imageThumbnailUrl(id)} alt="" loading="lazy" />
                <input
                  type="checkbox"
                  aria-label={[label, state, summary].filter(Boolean).join(" – ")}
                  checked={selected.has(id)}
                  onChange={(event) => onToggle([{ id }], event.currentTarget.checked)}
                />
                {state && <small>{state}</small>}
                {summary && <small>{summary}</small>}
              </label>
              {!!evidence?.length && <TripEvidence photo={photo} onVisit={onVisit} />}
              {extras && review && !selected.has(id) && !excluded.has(id) && (
                <ActionButton
                  variant="quiet"
                  aria-label={t("albums.excludePhoto", { photo: label })}
                  onClick={() => onToggle([photo], false)}
                >
                  {t("albums.exclude")}
                </ActionButton>
              )}
            </li>
          );
        })}
      </ul>
      {photos.length > visible && (
        <ActionButton onClick={() => setVisible((previous) => previous + previewSize)}>
          {extras ? t("albums.moreExtras") : t("albums.morePhotos")}
        </ActionButton>
      )}
    </fieldset>
  );
}
