import { useTranslation } from "react-i18next";
import SearchField from "../shared/SearchField";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { findNearbyPlace, loadJourneyPlaces, type JourneyPlace } from "./journeyPlaces";
import {
  kilometers,
  selectedTripDays,
  suggestTrips,
  type TravelHome,
  type TripSelection,
} from "./journeyTrips";
import type { Journey } from "./mapData";
import { navigationHash } from "../../utils/navigation";

const TRIP_PAGE_SIZE = 24;
const searchKey = (value: string) =>
  value
    .toLocaleLowerCase("de")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

interface Props {
  journey?: Journey | null;
  home?: TravelHome;
  onClearHome: () => void;
  selection?: TripSelection;
  canSave: boolean;
  onChange: (selection?: TripSelection) => void;
  onSave: (opener: HTMLElement) => void;
}

function tripTitle(trip: TripSelection["trip"], places: JourneyPlace[]) {
  const first = trip.core[0];
  const last = trip.core[trip.core.length - 1];
  const start = findNearbyPlace(places, first.latitude, first.longitude)?.name;
  const end = findNearbyPlace(places, last.latitude, last.longitude)?.name;
  if (!start || !end) return start || end;
  if (start !== end) return `${start} – ${end}`;

  const destinations = new Map<string, { distance: number; days: Set<string> }>();
  for (const stop of trip.core) {
    if (stop.uncertain) continue;
    const place = findNearbyPlace(places, stop.latitude, stop.longitude);
    if (!place || place.name === start) continue;
    const destination = destinations.get(place.name) ?? { distance: 0, days: new Set<string>() };
    destination.distance = Math.max(destination.distance, kilometers(first, stop));
    destination.days.add(stop.start.slice(0, 10));
    destination.days.add(stop.end.slice(0, 10));
    destinations.set(place.name, destination);
  }
  const distanceThreshold = Math.max(
    35,
    Math.max(0, ...[...destinations.values()].map((place) => place.distance)) * 0.6,
  );
  const [representative] = [...destinations]
    .filter(([, place]) => place.distance >= distanceThreshold)
    .sort(([, a], [, b]) => b.days.size - a.days.size || b.distance - a.distance);
  return representative ? `${start} – ${representative[0]} – ${end}` : start;
}

export default function MapTrips({
  journey,
  home,
  onClearHome,
  selection,
  canSave,
  onChange,
  onSave,
  initiallyOpen,
  initialSearch,
  helpOpenRequest,
  focusHelpSelection,
}: Props & {
  initiallyOpen?: boolean;
  initialSearch?: string;
  helpOpenRequest?: number;
  focusHelpSelection?: boolean;
}) {
  const { t, i18n } = useTranslation("map");
  const labelDay = useMemo(() => {
    const dates = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeZone: "UTC" });
    return (value: string) => dates.format(new Date(value));
  }, [i18n.language]);
  const [open, setOpen] = useState(Boolean(selection || initiallyOpen));
  const summary = useRef<HTMLElement>(null);
  const firstSuggestion = useRef<HTMLButtonElement>(null);
  const addedSuggestion = useRef<HTMLButtonElement>(null);
  const nextFocusTripId = useRef<string>();
  const focusedHelpRequest = useRef<number>();
  const [places, setPlaces] = useState<JourneyPlace[]>([]);
  const [search, setSearch] = useState(initialSearch ?? "");
  const [year, setYear] = useState("");
  const [oldestFirst, setOldestFirst] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(TRIP_PAGE_SIZE);
  const candidates = useMemo(
    () => (open && !selection && journey ? suggestTrips(journey, home) : []),
    [journey, home, open, selection],
  );
  const indexed = useMemo(
    () =>
      candidates.map((trip) => {
        const title = tripTitle(trip, places);
        const names = trip.core.map(
          (stop) => findNearbyPlace(places, stop.latitude, stop.longitude)?.name,
        );
        const years = [...new Set(trip.days.map((day) => day.slice(0, 4)))];
        return {
          trip,
          title,
          years,
          search: searchKey([title, ...trip.days, ...trip.days.map(labelDay), ...names].join(" ")),
        };
      }),
    [candidates, places, labelDay],
  );
  const availableYears = useMemo(
    () =>
      [...new Set([...indexed.flatMap((entry) => entry.years), ...(year ? [year] : [])])]
        .sort()
        .reverse(),
    [indexed, year],
  );
  const matching = useMemo(() => {
    const words = searchKey(search.trim()).split(/\s+/).filter(Boolean);
    const matches = indexed.filter(
      (entry) =>
        (!year || entry.years.includes(year)) && words.every((word) => entry.search.includes(word)),
    );
    return oldestFirst ? matches.reverse() : matches;
  }, [indexed, oldestFirst, search, year]);
  const hasSuggestions = matching.length > 0;
  const visibleTrips = matching.slice(0, visibleLimit);
  const nextTrip = matching[visibleLimit];
  const suggestionCount =
    matching.length === candidates.length
      ? t("tripSuggestionCount", { count: matching.length })
      : t("matchingTrips", { matches: matching.length, total: candidates.length });
  const days = selection ? selectedTripDays(selection) : [];
  const selectedTripId = selection?.trip.id;
  useLayoutEffect(() => {
    if (nextFocusTripId.current === undefined) return;
    nextFocusTripId.current = undefined;
    addedSuggestion.current?.focus();
  }, [visibleLimit]);
  useEffect(() => {
    if (helpOpenRequest) setOpen(true);
  }, [helpOpenRequest, selectedTripId]);
  useEffect(() => {
    if (!helpOpenRequest || !focusHelpSelection || !open) return;
    const frame = requestAnimationFrame(() => {
      if (focusedHelpRequest.current !== helpOpenRequest) {
        focusedHelpRequest.current = helpOpenRequest;
        (firstSuggestion.current ?? summary.current)?.focus();
      } else if (document.activeElement === summary.current) {
        firstSuggestion.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [focusHelpSelection, hasSuggestions, helpOpenRequest, open]);
  useEffect(() => {
    if (!open || places.length) return;
    let mounted = true;
    void loadJourneyPlaces()
      .then((data) => {
        if (mounted) setPlaces(data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [open, places.length]);
  return (
    <details
      className="gps-map-discovery gps-map-trips"
      name="map-discovery"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.stopPropagation();
        setOpen(false);
        summary.current?.focus({ preventScroll: true });
      }}
    >
      <summary ref={summary} data-help-anchor="map-trips">
        <strong>{selection ? t("tripOptions") : t("discoverTrips")}</strong>
      </summary>
      <div className="gps-map-discovery__content">
        {home ? (
          <div className="gps-map-discovery__actions">
            <span>{t("currentHome", { place: home.name })}</span>
            <button type="button" onClick={onClearHome}>
              {t("clearHome")}
            </button>
          </div>
        ) : (
          <p>{t("homeHint")}</p>
        )}
        {selection ? (
          <>
            <div className="gps-map-discovery__actions">
              <label>
                {t("tripDay")}
                <select
                  aria-label={t("tripDay")}
                  value={selection.day}
                  onChange={(event) => onChange({ ...selection, day: event.target.value })}
                >
                  <option value="">{t("allTripDays")}</option>
                  {days.map((date) => (
                    <option key={date} value={date}>
                      {labelDay(date)}
                    </option>
                  ))}
                </select>
              </label>
              {selection.trip.arrival && (
                <label>
                  <input
                    type="checkbox"
                    checked={selection.includeArrival}
                    onChange={(event) =>
                      onChange({ ...selection, includeArrival: event.target.checked })
                    }
                  />
                  {t("includeArrival")}
                </label>
              )}
              {selection.trip.departure && (
                <label>
                  <input
                    type="checkbox"
                    checked={selection.includeDeparture}
                    onChange={(event) =>
                      onChange({ ...selection, includeDeparture: event.target.checked })
                    }
                  />
                  {t("includeDeparture")}
                </label>
              )}
            </div>
            <div className="gps-map-discovery__actions">
              <button
                type="button"
                data-help-anchor="map-save-trip"
                disabled={!canSave}
                onClick={(event) => onSave(event.currentTarget)}
              >
                {t("createTripAlbum")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(undefined);
                  summary.current?.focus();
                }}
              >
                {t("clearTrip")}
              </button>
            </div>
          </>
        ) : (
          <>
            {!journey ? (
              <p role="status">{t("loadingTrip")}</p>
            ) : (
              candidates.length === 0 && <p>{t("noTripDays")}</p>
            )}
            {(candidates.length > 1 || search || year || oldestFirst) && (
              <div
                className="gps-map-discovery__actions"
                role="group"
                aria-label={t("filterTripSuggestions")}
              >
                {(candidates.length > 1 || search) && (
                  <SearchField
                    className="map-search-field"
                    label={t("searchTrips")}
                    clearLabel={t("clearTripSearch")}
                    placeholder={t("placeOrDate")}
                    value={search}
                    onChange={(value) => {
                      setSearch(value);
                      setVisibleLimit(TRIP_PAGE_SIZE);
                    }}
                  />
                )}
                {(availableYears.length > 1 || year) && (
                  <label>
                    {t("tripYear")}
                    <select
                      aria-label={t("tripYear")}
                      value={year}
                      onChange={(event) => {
                        setYear(event.target.value);
                        setVisibleLimit(TRIP_PAGE_SIZE);
                      }}
                    >
                      <option value="">{t("allYears")}</option>
                      {availableYears.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {(candidates.length > 1 || oldestFirst) && (
                  <label>
                    {t("order")}
                    <select
                      aria-label={t("order")}
                      value={oldestFirst ? "oldest" : "newest"}
                      onChange={(event) => {
                        setOldestFirst(event.target.value === "oldest");
                        setVisibleLimit(TRIP_PAGE_SIZE);
                      }}
                    >
                      <option value="newest">{t("newestFirst")}</option>
                      <option value="oldest">{t("oldestFirst")}</option>
                    </select>
                  </label>
                )}
              </div>
            )}
            {candidates.length > 0 && (
              <p role="status">
                {hasSuggestions
                  ? nextTrip
                    ? t("shownTrips", { summary: suggestionCount, shown: visibleTrips.length })
                    : suggestionCount
                  : t("noTrips")}
              </p>
            )}
            {hasSuggestions && (
              <div
                className="gps-map-discovery__places"
                role="group"
                aria-label={t("tripSuggestions")}
              >
                {visibleTrips.map(({ trip, title }, index) => {
                  const startDay = trip.days[0];
                  const endDay = trip.days[trip.days.length - 1];
                  return (
                    <button
                      type="button"
                      key={trip.id}
                      ref={
                        index === 0
                          ? firstSuggestion
                          : trip.id === nextFocusTripId.current
                            ? addedSuggestion
                            : undefined
                      }
                      onClick={() => {
                        onChange({
                          trip,
                          title,
                          includeArrival: false,
                          includeDeparture: false,
                          day: "",
                        });
                        if (!focusHelpSelection) setOpen(false);
                        summary.current?.focus();
                      }}
                    >
                      {title || t("tripSuggestion")}{" "}
                      <small>
                        <time dateTime={startDay}>{labelDay(startDay)}</time>
                        {startDay !== endDay && (
                          <>
                            {" "}
                            – <time dateTime={endDay}>{labelDay(endDay)}</time>
                          </>
                        )}
                        {" · "}
                        {t("stopCount", { count: trip.core.length })}
                      </small>
                    </button>
                  );
                })}
              </div>
            )}
            {nextTrip && (
              <div className="gps-map-discovery__actions">
                <button
                  type="button"
                  onClick={() => {
                    nextFocusTripId.current = nextTrip.trip.id;
                    setVisibleLimit((current) => current + TRIP_PAGE_SIZE);
                  }}
                >
                  {t("moreTrips")}
                </button>
              </div>
            )}
            <a
              className="gps-map-trips__albums-link"
              href={navigationHash({ page: "albums", albumSuggestions: true })}
            >
              {t("allSuggestions")}
            </a>
          </>
        )}
      </div>
    </details>
  );
}
