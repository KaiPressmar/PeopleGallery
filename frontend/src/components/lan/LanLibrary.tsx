import { useTranslation } from "react-i18next";
import { Icon } from "../shared/Icon";
import LoadingStatus from "../shared/LoadingStatus";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import WorldMap, {
  boundsForView,
  type MapBounds,
  type MapGrid,
  type MapView,
} from "../map/WorldMap";
import type { MapPoint } from "../../utils/api";
import { FavoriteHeartIcon } from "../shared/FavoriteToggle";
import {
  LanRequestError,
  sessionEnded,
  type LanClient,
  type LanPage,
  type LanPermissions,
  type LanPerson,
  type LanPhoto,
} from "./lanApi";
import {
  allowedRoute,
  map,
  parseRoute,
  people,
  pictures,
  profilePath,
  workspacePath,
} from "./lanRoutes";
import "../map/map.css";
import "../map/cartography.css";

const PAGE_SIZE = 24;
const world: MapView = { zoom: 1, longitude: 0, latitude: 0 };

interface LibraryContext {
  client: LanClient;
  permissions: LanPermissions;
  refresh: number;
  onChange: () => void;
  onSessionEnded: () => void;
}

function useResource<T>(
  path: string | null,
  { client, refresh, onSessionEnded }: LibraryContext,
): { data?: T; error?: number } {
  const [result, setResult] = useState<{ path: string; data?: T; error?: number }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    void client
      .request<T>(`library/${path}`, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (sessionEnded(error)) onSessionEnded();
        else setResult({ path, error: error instanceof LanRequestError ? error.status : 0 });
      });
    return () => controller.abort();
  }, [client, path, refresh, onSessionEnded]);
  return result?.path === path ? result : {};
}

function LoadFailure({ message, retry }: { message: string; retry: () => void }) {
  const { t } = useTranslation("lan");
  return (
    <p className="lan-error" role="alert">
      {message}{" "}
      <button type="button" className="secondary-button" onClick={retry}>
        {t("retry")}
      </button>
    </p>
  );
}

function Preview({
  id,
  size,
  context: { client, onSessionEnded },
}: {
  id: number;
  size?: "screen";
  context: LibraryContext;
}) {
  const { t } = useTranslation("lan");

  const [result, setResult] = useState<{ id: number; url?: string }>();
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let url: string | undefined;
    let observer: IntersectionObserver | undefined;
    const load = () => {
      void client
        .preview(id, size ?? "grid", signal)
        .then((blob) => {
          if (signal.aborted) return;
          url = URL.createObjectURL(blob);
          setResult({ id, url });
        })
        .catch((error) => {
          if (signal.aborted) return;
          if (sessionEnded(error)) onSessionEnded();
          else setResult({ id });
        });
    };
    if (size === "screen" || !anchor.current || typeof IntersectionObserver !== "function") load();
    else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            load();
          }
        },
        { rootMargin: "160px" },
      );
      observer.observe(anchor.current);
    }
    return () => {
      observer?.disconnect();
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [client, id, size, onSessionEnded]);

  if (result?.id !== id)
    return <span className="lan-preview-pending" ref={anchor} aria-hidden="true" />;
  if (!result.url) return <span className="lan-preview-fallback">{t("previewFailed")}</span>;
  return <img alt={size ? t("preview") : ""} src={result.url} onError={() => setResult({ id })} />;
}

function Favorite({
  photo,
  context,
  disabled,
}: {
  photo: LanPhoto;
  context: LibraryContext;
  disabled?: boolean;
}) {
  const { t } = useTranslation("lan");

  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const active = photo.is_favorite;

  if (!context.permissions.favorites)
    return active ? (
      <span
        className="lan-favorite"
        role="img"
        aria-label={t("favorite", { name: photo.filename })}
      >
        <FavoriteHeartIcon filled />
      </span>
    ) : null;

  async function toggle() {
    if (pending) return;
    setPending(true);
    setError(false);
    try {
      await context.client.request(`library/photos/${photo.id}/favorite`, {
        method: active ? "DELETE" : "PUT",
      });
    } catch (failure) {
      if (sessionEnded(failure)) context.onSessionEnded();
      else setError(true);
    } finally {
      context.onChange();
      setPending(false);
    }
  }

  return (
    <div className="lan-favorite">
      <button
        className={`favorite-toggle ${active ? "favorite-toggle--active" : ""}`}
        type="button"
        aria-pressed={active}
        aria-busy={pending || undefined}
        aria-label={t("favorite", { name: photo.filename })}
        disabled={disabled || pending}
        onClick={() => void toggle()}
      >
        <FavoriteHeartIcon filled={active} />
      </button>
      {error && (
        <span className="lan-error" role="alert">
          {t("favoriteFailed")}
        </span>
      )}
    </div>
  );
}

function Pagination({
  offset,
  more,
  onChange,
}: {
  offset: number;
  more: boolean;
  onChange: (offset: number) => void;
}) {
  const { t } = useTranslation("lan");

  if (!offset && !more) return null;
  return (
    <nav className="lan-actions" aria-label={t("pages")}>
      <button
        className="secondary-button"
        type="button"
        disabled={!offset}
        onClick={() => onChange(offset - PAGE_SIZE)}
      >
        {t("previous")}
      </button>
      <button
        className="secondary-button"
        type="button"
        disabled={!more}
        onClick={() => onChange(offset + PAGE_SIZE)}
      >
        {t("next")}
      </button>
    </nav>
  );
}

type OpenPhoto = (id: number, siblings: number[], opener: HTMLButtonElement) => void;

function PhotoList({
  filters,
  context,
  open,
}: {
  filters: string;
  context: LibraryContext;
  open: OpenPhoto;
}) {
  const { t } = useTranslation("lan");

  const [offset, setOffset] = useState(0);
  const query = `photos?limit=${PAGE_SIZE}&offset=${offset}&${filters}`;
  const { data, error } = useResource<LanPage<LanPhoto>>(query, context);
  if (error !== undefined) return <LoadFailure message={t("failed")} retry={context.onChange} />;
  if (!data) return <LoadingStatus>{t("loading")}</LoadingStatus>;
  if (!data.items.length && !offset) return <p>{t("empty")}</p>;
  const siblings = data.items.map((photo) => photo.id);
  return (
    <>
      <ul className="lan-photo-grid">
        {data.items.map((photo) => (
          <li key={photo.id}>
            <button
              className="lan-photo-link"
              type="button"
              onClick={(event) => open(photo.id, siblings, event.currentTarget)}
            >
              <span className="lan-photo-preview">
                <Preview id={photo.id} context={context} />
              </span>
              <span className="lan-photo-name">{photo.filename}</span>
            </button>
            <Favorite photo={photo} context={context} />
          </li>
        ))}
      </ul>
      <Pagination offset={offset} more={data.has_more} onChange={setOffset} />
    </>
  );
}

function Pictures({ context, open }: { context: LibraryContext; open: OpenPhoto }) {
  const { t } = useTranslation("lan");

  const [year, setYear] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [favorites, setFavorites] = useState(false);
  const filters = new URLSearchParams();
  if (selectedYear) filters.set("year", selectedYear);
  if (favorites) filters.set("favorites_only", "true");
  return (
    <>
      <h1>{t("photos")}</h1>
      <form
        className="lan-actions"
        onSubmit={(event) => {
          event.preventDefault();
          setSelectedYear(year);
        }}
      >
        <label>
          {t("year")}{" "}
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="9999"
            value={year}
            onChange={(event) => setYear(event.target.value)}
            placeholder={t("years")}
          />
        </label>
        <button className="secondary-button" type="submit">
          {t("apply")}
        </button>
        <button
          className="secondary-button"
          type="button"
          aria-pressed={favorites}
          onClick={() => setFavorites((value) => !value)}
        >
          <FavoriteHeartIcon filled={favorites} /> {t("favorites")}
        </button>
      </form>
      <PhotoList
        key={filters.toString()}
        filters={filters.toString()}
        context={context}
        open={open}
      />
    </>
  );
}

function People({
  person,
  context,
  open,
}: {
  person?: number;
  context: LibraryContext;
  open: OpenPhoto;
}) {
  const { t } = useTranslation("lan");

  const [offset, setOffset] = useState(0);
  const directory = useResource<LanPage<LanPerson>>(
    person ? null : `people?limit=${PAGE_SIZE}&offset=${offset}`,
    context,
  );
  const profile = useResource<LanPerson>(person ? `people/${person}` : null, context);
  if (person)
    return (
      <>
        <a className="lan-back" href={people}>
          {t("allPeople")}
        </a>
        <h1>{profile.data?.name ?? t("profile")}</h1>
        {profile.error !== undefined ? (
          <LoadFailure message={t("profileFailed")} retry={context.onChange} />
        ) : profile.data ? (
          <PhotoList key={person} filters={`person_id=${person}`} context={context} open={open} />
        ) : (
          <LoadingStatus>{t("profileLoading")}</LoadingStatus>
        )}
      </>
    );
  return (
    <>
      <h1>{t("people")}</h1>
      {directory.error !== undefined ? (
        <LoadFailure message={t("peopleFailed")} retry={context.onChange} />
      ) : !directory.data ? (
        <LoadingStatus>{t("peopleLoading")}</LoadingStatus>
      ) : (
        <>
          {!directory.data.items.length && <p>{t("noPeople")}</p>}
          <ul className="lan-person-list">
            {directory.data.items.map((item) => (
              <li key={item.id}>
                <a href={profilePath(item.id)}>
                  {item.photo_id != null && (
                    <span className="lan-person-preview">
                      <Preview id={item.photo_id} context={context} />
                    </span>
                  )}
                  <span>
                    <strong>{item.name}</strong>
                    <small>{t("count", { count: item.photo_count })}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <Pagination offset={offset} more={directory.data.has_more} onChange={setOffset} />
        </>
      )}
    </>
  );
}

function boundsQuery(bounds: MapBounds): string {
  return new URLSearchParams(
    Object.entries(bounds).map(([key, value]) => [key, String(value)]),
  ).toString();
}

function Map({ context, open }: { context: LibraryContext; open: OpenPhoto }) {
  const { t } = useTranslation("lan");

  const [view, setView] = useState(world);
  const [grid, setGrid] = useState<MapGrid | null>(null);
  const [selection, setSelection] = useState<MapBounds | null>(null);
  const desired = useMemo(() => {
    const columns = grid?.columns ?? 8;
    const rows = grid?.rows ?? 4;
    return `map?${boundsQuery(boundsForView(view))}&zoom=${view.zoom}&columns=${columns}&rows=${rows}`;
  }, [view, grid]);
  const [query, setQuery] = useState(desired);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(desired), 180);
    return () => clearTimeout(timer);
  }, [desired]);
  const { data, error } = useResource<{ items: MapPoint[]; grid: MapGrid }>(query, context);
  return (
    <>
      <h1>{t("world")}</h1>
      <div className="gps-page" data-small>
        <WorldMap
          view={view}
          onViewChange={setView}
          grid={data?.grid ?? grid}
          onGridChange={setGrid}
          points={data?.items ?? []}
          selection={selection}
          onSelectionChange={setSelection}
          onMarkerClick={(point) =>
            setSelection({
              west: point.west,
              east: point.east,
              south: point.south,
              north: point.north,
            })
          }
          selectionMode={false}
          onCancelSelection={() => setSelection(null)}
          compactControls
        />
      </div>
      {error !== undefined ? (
        <LoadFailure message={t("placesFailed")} retry={context.onChange} />
      ) : !data ? (
        <LoadingStatus>{t("placesLoading")}</LoadingStatus>
      ) : (
        !selection && <p>{data.items.length ? t("choose") : t("noPlaces")}</p>
      )}
      {selection ? (
        <>
          <h2>{t("area")}</h2>
          <PhotoList
            key={boundsQuery(selection)}
            filters={boundsQuery(selection)}
            context={context}
            open={open}
          />
        </>
      ) : null}
    </>
  );
}

function PhotoViewer({
  id,
  context,
  siblings,
  back,
  fromProfile,
  backLink,
}: {
  id: number;
  context: LibraryContext;
  siblings: number[];
  back: string;
  fromProfile: boolean;
  backLink: React.RefObject<HTMLAnchorElement>;
}) {
  const { t } = useTranslation("lan");

  const { data, error } = useResource<LanPhoto>(`photos/${id}`, context);
  const index = siblings.indexOf(id);
  const captured = data?.captured_at ? new Date(data.captured_at) : undefined;
  return (
    <>
      <nav className="lan-actions" aria-label={t("gallery")}>
        <a className="lan-back" href={back} ref={backLink}>
          {t(fromProfile ? "backToProfile" : "overview")}
        </a>
        {index > 0 && (
          <a className="lan-back" href={`${back}/foto/${siblings[index - 1]}`}>
            {t("previousPhoto")}
          </a>
        )}
        {index >= 0 && index < siblings.length - 1 && (
          <a className="lan-back" href={`${back}/foto/${siblings[index + 1]}`}>
            {t("nextPhoto")}
          </a>
        )}
      </nav>
      <h1>{data?.filename ?? t("photo")}</h1>
      {error !== undefined ? (
        <LoadFailure message={t("photoFailed")} retry={context.onChange} />
      ) : !data ? (
        <LoadingStatus>{t("photoLoading")}</LoadingStatus>
      ) : (
        <>
          <div className="lan-screen-preview">
            <Preview key={id} id={id} size="screen" context={context} />
          </div>
          <Favorite key={id} photo={data} context={context} />
          {captured && Number.isFinite(captured.getTime()) && (
            <p>
              {t("taken")}{" "}
              {new Intl.DateTimeFormat(document.documentElement.lang, {
                dateStyle: "medium",
              }).format(captured)}
            </p>
          )}
          {context.permissions.people && data.people.length > 0 && (
            <div className="lan-actions">
              {t("people")}{" "}
              {data.people.map((person) => (
                <a className="lan-back" key={person.id} href={profilePath(person.id)}>
                  {person.name}
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function LanLibrary({
  client,
  permissions,
  onSessionEnded: endSession,
}: {
  client: LanClient;
  permissions: LanPermissions;
  onSessionEnded: (client: LanClient) => void;
}) {
  const { t } = useTranslation("lan");

  const [requestedRoute, setRoute] = useState(() => parseRoute(location.hash));
  const route = allowedRoute(requestedRoute, permissions);
  const [refresh, setRefresh] = useState(0);
  const neighbors = useRef<{ ids: number[]; back: string }>();
  const opener = useRef<HTMLButtonElement>();
  const backLink = useRef<HTMLAnchorElement>(null);
  const library = useRef<HTMLElement>(null);
  const viewingPhoto = route.photo !== undefined;
  const previouslyViewingPhoto = useRef(false);
  const onSessionEnded = useCallback(() => endSession(client), [client, endSession]);

  useEffect(() => {
    const sync = () => setRoute(parseRoute(location.hash));
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (route.area !== requestedRoute.area) history.replaceState(null, "", pictures);
  }, [requestedRoute, route.area]);

  useEffect(() => {
    if (viewingPhoto) backLink.current?.focus();
    else if (previouslyViewingPhoto.current) {
      if (opener.current?.isConnected) opener.current.focus();
      else library.current?.focus();
      opener.current = undefined;
    }
    previouslyViewingPhoto.current = viewingPhoto;
  }, [viewingPhoto]);

  useEffect(() => {
    let revision: number | undefined;
    let request: AbortController | undefined;
    async function check() {
      if (document.visibilityState !== "visible" || request) return;
      request = new AbortController();
      const { signal } = request;
      try {
        const current = await client.request<{ revision: number }>("library/revision", { signal });
        if (!signal.aborted && current.revision !== revision) setRefresh((value) => value + 1);
        revision = current.revision;
      } catch (error) {
        if (!signal.aborted && sessionEnded(error)) onSessionEnded();
      } finally {
        request = undefined;
      }
    }
    void check();
    const timer = setInterval(check, 4_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      request?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [client, onSessionEnded]);

  const context = {
    client,
    permissions,
    refresh,
    onSessionEnded,
    onChange: () => setRefresh((value) => value + 1),
  };
  const back = workspacePath(route);
  const openPhoto: OpenPhoto = (id, ids, button) => {
    opener.current = button;
    neighbors.current = { ids, back };
    location.hash = `${back}/foto/${id}`;
  };
  const matchingNeighbors =
    route.photo !== undefined &&
    neighbors.current?.back === back &&
    neighbors.current.ids.includes(route.photo)
      ? neighbors.current
      : undefined;

  return (
    <>
      {(permissions.people || permissions.locations) && (
        <nav className="lan-navigation" aria-label={t("sections")}>
          <a href={pictures} aria-current={route.area === "photos" ? "page" : undefined}>
            <Icon name="photos" />
            {t("photos")}
          </a>
          {permissions.people && (
            <a href={people} aria-current={route.area === "people" ? "page" : undefined}>
              <Icon name="people" />
              {t("people")}
            </a>
          )}
          {permissions.locations && (
            <a href={map} aria-current={route.area === "map" ? "page" : undefined}>
              <Icon name="map" />
              {t("world")}
            </a>
          )}
        </nav>
      )}
      <main className="lan-library" ref={library} tabIndex={-1}>
        {permissions.restricted && (
          <p className="lan-scope">{t("sharedSelection", { count: permissions.count })}</p>
        )}
        <div hidden={route.photo !== undefined}>
          {route.area === "map" ? (
            <Map context={context} open={openPhoto} />
          ) : route.area === "people" ? (
            <People person={route.person} context={context} open={openPhoto} />
          ) : (
            <Pictures context={context} open={openPhoto} />
          )}
        </div>
        {route.photo !== undefined && (
          <PhotoViewer
            id={route.photo}
            context={context}
            siblings={matchingNeighbors?.ids ?? []}
            back={back}
            fromProfile={route.person !== undefined}
            backLink={backLink}
          />
        )}
      </main>
    </>
  );
}
