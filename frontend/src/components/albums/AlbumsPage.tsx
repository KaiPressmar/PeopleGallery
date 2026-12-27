import { useTranslation } from "react-i18next";
import { filterAlbums } from "../../utils/albumSearch";
import SearchField from "../shared/SearchField";
import { useEffect, useRef, useState } from "react";
import { useWorkspaceNavigation } from "../../hooks/useWorkspaceNavigation";
import { albumKindLabels, usePhotoAlbums, type AlbumKind } from "../../utils/photoAlbums";
import { countWithLabel } from "../../utils/germanFormatting";
import { imageThumbnailUrl } from "../../utils/api";
import { ActionButton } from "../shared/ActionButton";
import { Icon } from "../shared/Icon";
import { SectionNavigation } from "../shared/SectionNavigation";
import AlbumPickerDialog, { AlbumLibraryDialog } from "../shared/AlbumPickerDialog";
import AlbumSuggestions, { albumMessage, type SuggestionFilters } from "./AlbumSuggestions";
import "./albums.css";

type View = "all" | "trips" | "drafts" | "suggestions";
type Filters = { view: View; query: string; kind: AlbumKind | ""; suggestions: SuggestionFilters };
const initial: Filters = { view: "all", query: "", kind: "", suggestions: { kind: "", query: "" } };

interface Props {
  active: boolean;
  showSuggestions?: boolean;
  onOpen: (id: string) => void;
  onMap: (id: string) => void;
  onDraft: (id: string) => void;
  onOpenSuggestion?: (id: string, label: string, imageIds: readonly number[]) => void;
}

/** Browsing an album starts with its full contents. The picker in Bilder combines filters. */
export default function AlbumsPage({
  active,
  showSuggestions,
  onOpen,
  onMap,
  onDraft,
  onOpenSuggestion,
}: Props) {
  const { t, i18n } = useTranslation("media");
  const { t: mapText } = useTranslation("map");

  const { albums, loading, error, reload } = usePhotoAlbums(active);
  const [filters, setFilters] = useState<Filters>(() =>
    showSuggestions ? { ...initial, view: "suggestions" } : initial,
  );
  useEffect(() => {
    if (active && showSuggestions) setFilters((state) => ({ ...state, view: "suggestions" }));
  }, [active, showSuggestions]);
  const { view, query, kind, suggestions } = filters;
  const [dialog, setDialog] = useState<"new" | "manage" | "nested">();
  const close = () => setDialog(undefined);
  useWorkspaceNavigation<Filters>("albums", {
    capture: () => filters,
    restore: (state) => {
      setFilters(state ?? initial);
      close();
    },
  });
  const search = useRef<HTMLInputElement>(null);
  const typeFilter = useRef<HTMLSelectElement>(null);
  const term = query.trim();
  const matches = filterAlbums(albums, query).filter((album) => {
    const albumKind = album.kind === undefined && album.journey ? "trip" : album.kind;
    if (view === "trips") return albumKind === "trip";
    return (view !== "drafts" || album.layout_draft) && (!kind || albumKind === kind);
  });
  return (
    <section className="albums-page" aria-labelledby="albums-title">
      <header>
        <h1 id="albums-title">{t("albums")}</h1>
        <div>
          {(albums.length > 0 || loading) && (
            <ActionButton
              disabled={!albums.length}
              variant="quiet"
              icon="rename"
              onClick={() => setDialog("manage")}
            >
              {t("manageAlbums")}
            </ActionButton>
          )}
          <ActionButton variant="primary" icon="plus" onClick={() => setDialog("new")}>
            {t("newAlbum")}
          </ActionButton>
        </div>
      </header>
      <SectionNavigation<View>
        label={t("collections")}
        switchLabel={t("changeCollection")}
        threshold={590}
        current={view}
        options={[
          { value: "all", icon: "album", label: t("allAlbums") },
          { value: "trips", icon: "map", label: t("tripAlbums") },
          { value: "drafts", icon: "rename", label: t("photoBookDrafts"), anchor: "album-types" },
          {
            value: "suggestions",
            icon: "suggestion",
            label: t("suggestions"),
            anchor: "album-suggestions",
          },
        ]}
        onChange={(next) => setFilters({ ...filters, view: next })}
      />
      {view === "suggestions" ? (
        <AlbumSuggestions
          active={active}
          albums={albums}
          filters={suggestions}
          onFiltersChange={(next) => setFilters({ ...filters, suggestions: next })}
          onOpenAlbum={onOpen}
          onOpenSuggestion={onOpenSuggestion}
        />
      ) : (
        <>
          <div className="albums-tools">
            <SearchField
              pageSearch
              className="albums-search"
              label={t("searchAlbums")}
              placeholder={t("albumTripOrYear")}
              clearLabel={t("clearAlbumSearch")}
              anchor="album-search"
              inputRef={search}
              value={query}
              onChange={(query) => setFilters({ ...filters, query })}
            />
            {view !== "trips" && (
              <select
                ref={typeFilter}
                aria-label={t("albumType")}
                value={kind}
                onChange={(event) =>
                  setFilters({ ...filters, kind: event.target.value as AlbumKind | "" })
                }
              >
                <option value="">{t("allAlbumTypes")}</option>
                {(Object.keys(albumKindLabels) as AlbumKind[]).map((value) => (
                  <option key={value} value={value}>
                    {mapText(value)}
                  </option>
                ))}
              </select>
            )}
            {!loading && !error && matches.length > 0 && (
              <span role="status">
                {countWithLabel(matches.length, t("album"), t("albums"), i18n.language)}
              </span>
            )}
          </div>
          {error && (
            <p role="alert">
              {albumMessage(error, i18n.language)}{" "}
              <ActionButton onClick={reload}>{t("tryAgain")}</ActionButton>
            </p>
          )}
          {loading && !albums.length && (
            <div role="status" aria-label={t("loadingAlbums")}>
              <div className="albums-grid albums-loading" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i}>
                    <div className="loading-placeholder" />
                    <div className="loading-placeholder" />
                    <div className="loading-placeholder" />
                  </div>
                ))}
              </div>
            </div>
          )}
          {!loading && !error && !matches.length && (
            <div className="albums-empty" role="status">
              <Icon name="album" size={40} />
              {term || (kind && view !== "trips") ? (
                <>
                  <p>{t("noMatchingAlbum")}</p>
                  {term && (
                    <ActionButton
                      onClick={() => {
                        setFilters({ ...filters, query: "" });
                        search.current?.focus();
                      }}
                    >
                      {t("clearSearch")}
                    </ActionButton>
                  )}
                  {kind && view !== "trips" && (
                    <ActionButton
                      onClick={() => {
                        setFilters({ ...filters, kind: "" });
                        typeFilter.current?.focus();
                      }}
                    >
                      {t("showAllAlbumTypes")}
                    </ActionButton>
                  )}
                </>
              ) : view === "trips" ? (
                <p>{t("onTheMapSaveATrip")}</p>
              ) : view === "drafts" ? (
                <p>{t("openAnAlbumOnTheMap")}</p>
              ) : (
                <p>{mapText("albums.firstAlbum")}</p>
              )}
            </div>
          )}
          {matches.length > 0 && (
            <ul className="albums-grid" aria-label={t("yourAlbums")}>
              {matches.map((album) => (
                <li key={album.id}>
                  <button
                    type="button"
                    className="albums-cover"
                    onClick={() => onOpen(album.id)}
                    aria-label={mapText("albums.showAlbum", { name: album.name })}
                    aria-describedby={`album-details-${album.id}`}
                  >
                    <span>
                      {album.cover_image_id ? (
                        <img
                          alt=""
                          loading="lazy"
                          src={imageThumbnailUrl({
                            id: album.cover_image_id,
                            thumbnail_version: album.cover_thumbnail_version,
                          })}
                        />
                      ) : (
                        <Icon name="album" size={32} />
                      )}
                    </span>
                    <strong>{album.name}</strong>
                    <small id={`album-details-${album.id}`}>
                      {album.kind
                        ? `${mapText(album.kind)} · `
                        : album.kind === undefined && album.journey && t("tripAlbum")}
                      {countWithLabel(
                        album.photo_count,
                        t("photo"),
                        t("photosLabel"),
                        i18n.language,
                      )}
                    </small>
                  </button>
                  {album.journey && album.photo_count > 0 && (
                    <button
                      type="button"
                      className="albums-draft"
                      onClick={() => onMap(album.id)}
                      aria-label={mapText("albums.showTrip", { name: album.name })}
                    >
                      <Icon name="map" size={16} /> {t("tripOnMap")}
                    </button>
                  )}
                  {album.layout_draft && (
                    <button
                      type="button"
                      className="albums-draft"
                      onClick={() => onDraft(album.id)}
                      aria-label={mapText("albums.openDraft", { name: album.name })}
                    >
                      <Icon name="rename" size={16} />
                      {t("openDraft")}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {active && (dialog === "manage" || dialog === "nested") && (
        <AlbumLibraryDialog
          manage
          {...{ albums, loading, error, reload }}
          suspended={dialog === "nested"}
          onClose={close}
          onCreate={() => setDialog("nested")}
          onDeleted={reload}
        />
      )}
      {active && (dialog === "new" || dialog === "nested") && (
        <AlbumPickerDialog
          imageIds={[]}
          onClose={() => setDialog(dialog === "nested" ? "manage" : undefined)}
          onSaved={(album) => {
            close();
            onOpen(album.id);
          }}
        />
      )}
    </section>
  );
}
