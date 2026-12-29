import { useTranslation } from "react-i18next";
import SearchField from "../shared/SearchField";
import { useEffect, useMemo, useState } from "react";
import type { Journey, JourneyStop } from "./mapData";
import { describeJourneyPlaces, loadJourneyPlaces, type JourneyPlace } from "./journeyPlaces";
import { kilometers } from "./journeyTrips";
import { suggestJourneyTransport } from "./journeyTransport";
import { JourneyTransportIcon } from "./JourneyTransportIcon";
import "./MapJourney.css";

export function journeyTime(value: string, locale = "de-DE") {
  const date = new Date(value.slice(0, 19) + "Z");
  return Number.isFinite(date.getTime())
    ? date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })
    : value;
}

export function journeyStopLabel(stop: JourneyStop, locale = "de-DE") {
  if (stop.start_utc && stop.end_utc) {
    const startOffset = Date.parse(stop.start + "Z") - Date.parse(stop.start_utc);
    const endOffset = Date.parse(stop.end + "Z") - Date.parse(stop.end_utc);
    if (stop.end < stop.start || Math.abs(startOffset - endOffset) >= 60000) {
      return `${journeyTime(stop.start_utc, locale)} – ${journeyTime(stop.end_utc, locale)} (UTC)`;
    }
  }
  const start = journeyTime(stop.start, locale);
  return stop.start === stop.end ? start : `${start} – ${journeyTime(stop.end, locale)}`;
}

interface Props {
  journey: Journey;
  onSelect: (id: string, opener: HTMLButtonElement) => void;
  stopGroup?: readonly string[];
  onClearGroup: () => void;
  areaFiltered: boolean;
  onClearArea: () => void;
  onClearDates?: () => void;
  showLegDistances?: boolean;
}

const searchable = (text: string) =>
  text
    .toLocaleLowerCase("de")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

export default function MapJourney({
  journey,
  onSelect,
  stopGroup,
  onClearGroup,
  areaFiltered,
  onClearArea,
  onClearDates,
  showLegDistances,
}: Props) {
  const { t, i18n } = useTranslation("map");
  const locale = i18n.language;
  const fullDate = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }),
    [locale],
  );
  const [places, setPlaces] = useState<readonly JourneyPlace[] | null>(null);
  const [search, setSearch] = useState("");
  const hasStops = journey.stops.length > 0;
  useEffect(() => {
    if (!hasStops) return;
    let active = true;
    void loadJourneyPlaces()
      .then((data) => {
        if (active) setPlaces(data);
      })
      .catch(() => {
        // Coordinates remain available if the optional place index cannot load.
      });
    return () => {
      active = false;
    };
  }, [hasStops]);
  const locations = useMemo(
    () => describeJourneyPlaces(journey.stops, places ?? undefined, locale),
    [journey.stops, places, locale],
  );
  const legs = useMemo(
    () =>
      new Map(
        journey.connections.map((leg) => [
          leg.to_stop_id,
          { fromId: leg.from_stop_id, km: kilometers(leg.from, leg.to) },
        ]),
      ),
    [journey.connections],
  );
  const words = searchable(search.trim()).split(/\s+/).filter(Boolean);
  const inGroup = useMemo(() => (stopGroup ? new Set(stopGroup) : undefined), [stopGroup]);
  const stopList = inGroup ? journey.stops.filter((stop) => inGroup.has(stop.id)) : journey.stops;
  const visibleStops = words.length
    ? stopList.filter((stop) => {
        const location = locations.get(stop.id);
        const days = [stop.start.slice(0, 10), stop.end.slice(0, 10)];
        const writtenDays = days
          .map((day) => new Date(day))
          .filter((day) => Number.isFinite(day.getTime()))
          .map((day) => fullDate.format(day));
        const text = searchable(
          [
            t("stopNumber", { number: stop.number }),
            location?.nearby?.name,
            location?.coordinates,
            journeyStopLabel(stop, locale),
            ...days,
            ...writtenDays,
          ]
            .filter(Boolean)
            .join(" "),
        );
        return words.every((word) => text.includes(word));
      })
    : stopList;
  const showLocationNote = !areaFiltered && journey.missing_location_count > 0;

  return (
    <div className="gps-journey">
      {journey.indexing && (
        <p className="gps-page__results-hint" role="status">
          {t("checkingTimes")}
        </p>
      )}
      {!hasStops && (
        <div className="gps-page__empty">
          <strong>{areaFiltered ? t("noStopsHere") : t("noTimedLocations")}</strong>
          <div className="gps-results-actions">
            {areaFiltered && (
              <button type="button" onClick={onClearArea}>
                {t("clearArea")}
              </button>
            )}
            {onClearDates && (
              <button type="button" onClick={onClearDates}>
                {t("showAllDates")}
              </button>
            )}
          </div>
        </div>
      )}
      {inGroup && (
        <div className="gps-journey__group">
          <p role="status">{t("atStops", { stops: t("stopCount", { count: stopList.length }) })}</p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              onClearGroup();
            }}
          >
            {t("allStops")}
          </button>
        </div>
      )}
      {(stopList.length >= 8 || Boolean(search)) && (
        <SearchField
          className="map-search-field"
          label={t("searchStops")}
          clearLabel={t("clearStopSearch")}
          placeholder={t("stopPlaceholder")}
          value={search}
          onChange={setSearch}
        />
      )}
      {words.length > 0 && (
        <p role="status" className="gps-page__results-hint">
          {t("matchingStops", { visible: visibleStops.length, total: stopList.length })}
        </p>
      )}
      <ol aria-label={t("chronologicalStops")} className="gps-journey__stops">
        {visibleStops.map((stop, index) => {
          const location = locations.get(stop.id);
          const match = location?.nearby;
          const inferredCount = stop.inferred_image_ids?.length ?? 0;
          const leg = showLegDistances && legs.get(stop.id);
          const previous = visibleStops[index - 1];
          const hint =
            leg && previous && leg.fromId === previous.id
              ? suggestJourneyTransport(previous, stop)
              : undefined;
          return (
            <li key={stop.id}>
              {index > 0 && stop.section !== visibleStops[index - 1].section && (
                <p className="gps-journey__gap">
                  {areaFiltered ? t("nextSectionArea") : t("nextSectionTrip")}
                </p>
              )}
              {leg && leg.fromId === visibleStops[index - 1]?.id && (
                <p className="gps-journey__gap gps-journey__leg">
                  {hint && hint !== "road-or-rail" ? (
                    <span title={t("transportEstimate")}>
                      <JourneyTransportIcon mode={hint} /> {t("estimatedTravel", { mode: t(hint) })}{" "}
                      ·{" "}
                    </span>
                  ) : (
                    <span aria-hidden="true">↓ </span>
                  )}
                  {leg.km < 1 ? t("underKm") : t("directKm", { km: Math.round(leg.km) })}
                </p>
              )}
              <button type="button" onClick={(event) => onSelect(stop.id, event.currentTarget)}>
                <span className="gps-journey__stop-number">
                  <span className="gps-journey__number-label">{t("stopLabel")} </span>
                  {stop.number}
                </span>
                <span>
                  {match && <strong>{t("nearPlace", { place: match.name })}</strong>}
                  {match ? (
                    <small>{journeyStopLabel(stop, locale)}</small>
                  ) : (
                    <strong>{journeyStopLabel(stop, locale)}</strong>
                  )}
                  <small>
                    {match
                      ? match.distanceKm < 1
                        ? t("nearby")
                        : t("distanceKm", { km: Math.round(match.distanceKm) })
                      : location?.coordinates}
                    {location?.sharedName && ` · ${location.coordinates}`}
                    {" · "}
                    {t("photoCount", { count: stop.image_ids.length })}
                  </small>
                  {stop.uncertain && <small>{t("uncertainOrder")}</small>}
                  {inferredCount > 0 && (
                    <small>{t("inferredCount", { count: inferredCount })}</small>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {(showLocationNote || journey.missing_time_count > 0 || journey.uncertain_count > 0) && (
        <ul className="gps-journey__notes">
          {showLocationNote && (
            <li>
              {t("inPeriodUnlocated", {
                photos: t("photoCount", { count: journey.missing_location_count }),
              })}
            </li>
          )}
          {journey.missing_time_count > 0 && (
            <li>
              {t(areaFiltered ? "untimedArea" : "untimedLibrary", {
                photos: t("photoCount", { count: journey.missing_time_count }),
              })}
            </li>
          )}
          {journey.uncertain_count > 0 && (
            <li>
              {t("uncertainTime", { photos: t("photoCount", { count: journey.uncertain_count }) })}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
