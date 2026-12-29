import TripFinder, { type FoundTrip } from "../albums/TripFinder";
import { SuggestionDialog } from "../albums/AlbumSuggestions";
import { ActionButton } from "./ActionButton";
import locale from "i18next";
import { useTranslation } from "react-i18next";
import SearchField from "./SearchField";
import { filterAlbums } from "../../utils/albumSearch";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import DialogFrame from "./DialogFrame";
import { imageThumbnailUrl } from "../../utils/api";
import type { GeoPhotoSelection } from "../../utils/geoPhotoSelection";
import {
  addPhotoAlbumImages,
  albumKindLabels,
  createPhotoAlbum,
  deletePhotoAlbum,
  snapshotAlbumPhotos,
  updatePhotoAlbum,
  usePhotoAlbums,
  type AlbumJourney,
  type AlbumKind,
  type AlbumPhotos,
  type PhotoAlbum,
} from "../../utils/photoAlbums";
import "./AlbumPickerDialog.css";

const albumNameLimit = 120;

const photoCountLabel = (count: number) =>
  `${count.toLocaleString(locale.language)} ${count === 1 ? locale.t("workspace:photo") : locale.t("workspace:photos")}`;

function journeyPeriod(journey: AlbumJourney) {
  const dates = [journey.from_date, journey.to_date].flatMap((value) => {
    if (!value) return [];
    const date = new Date(value);
    return Number.isFinite(date.getTime())
      ? [date.toLocaleDateString(locale.language, { dateStyle: "medium", timeZone: "UTC" })]
      : [];
  });
  return [...new Set(dates)].join(" – ");
}

function AlbumDialog({
  title,
  onClose,
  pending,
  suspended = false,
  focusClose = true,
  children,
}: {
  title: string;
  onClose: () => void;
  pending: boolean;
  suspended?: boolean;
  focusClose?: boolean;
  children: ReactNode;
}) {
  const { t: copy } = useTranslation("workspace");

  return (
    <div className="photo-album-overlay" {...(suspended ? { inert: "" } : {})}>
      <DialogFrame
        title={title}
        className="photo-album-dialog"
        onClose={onClose}
        busy={pending}
        headerActions={
          <button
            type="button"
            data-initial-focus={focusClose ? true : undefined}
            disabled={pending}
            onClick={onClose}
          >
            {copy("close")}
          </button>
        }
      >
        {children}
      </DialogFrame>
    </div>
  );
}

interface AlbumPickerProps {
  initialFind?: boolean;
  imageIds?: readonly number[];
  selection?: GeoPhotoSelection;
  scopeLabel?: string;
  initialAlbumId?: string;
  initialName?: string;
  journey?: AlbumJourney;
  onClose: () => void;
  /** `created` tells a new album from photos added to an existing one. */
  onSaved?: (album: PhotoAlbum, info: { created: boolean }) => void;
}

export default function AlbumPickerDialog({
  initialFind = false,
  imageIds,
  selection,
  scopeLabel,
  initialAlbumId,
  initialName,
  journey,
  onClose,
  onSaved,
}: AlbumPickerProps) {
  const { t: copy } = useTranslation("workspace");

  const { t } = useTranslation("map");
  const [find, setFind] = useState(initialFind);
  const [trip, setTrip] = useState<FoundTrip>();
  const [snapshot, setSnapshot] = useState<{
    selection: GeoPhotoSelection;
    photos: Required<AlbumPhotos>;
  }>();
  const [selectionError, setSelectionError] = useState("");
  const [retrySelection, setRetrySelection] = useState(0);
  useEffect(() => {
    if (!selection) return;
    const controller = new AbortController();
    void snapshotAlbumPhotos(selection, controller.signal)
      .then((photos) => {
        if (!controller.signal.aborted) setSnapshot({ selection, photos });
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setSelectionError(error.message);
      });
    return () => controller.abort();
  }, [selection, retrySelection]);

  const photos: AlbumPhotos | undefined = selection
    ? snapshot?.selection === selection
      ? snapshot.photos
      : undefined
    : imageIds?.length
      ? { image_ids: imageIds }
      : undefined;
  const count = photos?.image_ids.length;
  const existingAlbumPicker = Boolean((selection || photos) && !journey);
  const { albums, loading, error, reload } = usePhotoAlbums(existingAlbumPicker);
  const [choice, setChoice] = useState<string | undefined>(
    initialAlbumId ?? (journey ? "" : undefined),
  );
  const [name, setName] = useState(initialName?.slice(0, albumNameLimit) ?? "");
  const [kind, setKind] = useState<AlbumKind | "">("");
  const [pending, setPending] = useState(false);
  const [saveError, setSaveError] = useState("");
  const request = useRef(false);
  const destination = existingAlbumPicker
    ? (choice ?? (!loading && !error && !albums.length ? "" : undefined))
    : "";
  const creating = destination === "";
  const validDestination = creating
    ? Boolean(name.trim())
    : albums.some((album) => album.id === destination);
  const canSave = !pending && validDestination && (selection ? Boolean(count) : count !== 0);
  const createLabel = journey ? copy("createTripAlbum") : copy("createAlbum");
  const title = existingAlbumPicker ? copy("addToAlbum") : createLabel;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (request.current || !canSave) return;
    request.current = true;
    setPending(true);
    setSaveError("");
    try {
      const created = !(photos && destination);
      const album = created
        ? await createPhotoAlbum(name.trim(), photos, journey, kind ? { kind } : undefined)
        : await addPhotoAlbumImages(destination, photos!);
      onSaved?.(album, { created });
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : copy("couldntSaveAlbum"));
    } finally {
      request.current = false;
      setPending(false);
    }
  };

  return (
    <>
      <AlbumDialog
        title={title}
        onClose={onClose}
        pending={pending}
        focusClose={false}
        suspended={!!trip}
      >
        <form className="photo-album-form" onSubmit={(event) => void save(event)}>
          {scopeLabel && <p>{scopeLabel}</p>}
          {count !== undefined && (
            <p>{count === 0 ? copy("noPhotosInThisArea") : photoCountLabel(count)}</p>
          )}
          {selection && !photos && !selectionError && (
            <p role="status">{copy("loadingPhotoSelection")}</p>
          )}
          {selectionError && (
            <p role="alert">
              {selectionError}{" "}
              <button
                type="button"
                onClick={() => {
                  setSelectionError("");
                  setRetrySelection((attempt) => attempt + 1);
                }}
              >
                {copy("tryAgain")}
              </button>
            </p>
          )}
          {existingAlbumPicker && !albums.length && loading && (
            <p role="status">{copy("loadingAlbums")}</p>
          )}
          {existingAlbumPicker && error && (
            <p role="alert">
              {error}{" "}
              <button type="button" onClick={reload}>
                {copy("tryAgain")}
              </button>
            </p>
          )}
          {existingAlbumPicker && (
            <label>
              <span id="photo-album-destination">{copy("destinationAlbum")}</span>
              <select
                aria-labelledby="photo-album-destination"
                data-initial-focus
                disabled={pending}
                value={destination ?? "choose"}
                onChange={(event) => setChoice(event.target.value)}
              >
                <option value="choose" disabled>
                  {copy("chooseAlbum")}
                </option>
                <option value="">{copy("newAlbum")}</option>
                {albums.map((album) => (
                  <option key={album.id} value={album.id}>
                    {album.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {existingAlbumPicker && photos && !!count && count <= 48 && (
            <>
              <ActionButton
                variant="quiet"
                disabled={pending}
                aria-expanded={find}
                onClick={() => setFind(!find)}
              >
                {t("albums.find")}
              </ActionButton>
              {find && (
                <TripFinder
                  key={JSON.stringify([photos.expected_library_id, photos.image_ids])}
                  photos={photos}
                  albums={albums}
                  onReview={setTrip}
                  onChoose={(id) => {
                    setChoice(id);
                    setFind(false);
                  }}
                  disabled={pending}
                />
              )}
            </>
          )}
          {creating && (
            <label>
              {copy("albumName")}
              <input
                data-initial-focus={existingAlbumPicker ? undefined : true}
                disabled={pending}
                required
                maxLength={albumNameLimit}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          {creating && !journey && (
            <AlbumKindField disabled={pending} value={kind} onChange={setKind} />
          )}
          {saveError && <p role="alert">{saveError}</p>}
          <footer>
            <button type="submit" className="neon-button" disabled={!canSave}>
              {pending ? copy("saving") : creating ? createLabel : copy("addPhotos")}
            </button>
          </footer>
        </form>
      </AlbumDialog>
      {trip && (
        <SuggestionDialog
          {...trip}
          onClose={() => setTrip(undefined)}
          onOpenAlbum={(_id, album) => {
            onSaved?.(album, { created: true });
            onClose();
          }}
        />
      )}
    </>
  );
}

function AlbumKindField({
  disabled,
  value,
  onChange,
}: {
  disabled: boolean;
  value: AlbumKind | "";
  onChange: (value: AlbumKind | "") => void;
}) {
  const { t: copy } = useTranslation("workspace");

  return (
    <label>
      {copy("albumType")}
      <select
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value as AlbumKind | "")}
      >
        <option value="">{copy("general")}</option>
        {Object.entries(albumKindLabels).map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

function categoryOf(album: PhotoAlbum) {
  return album.kind === undefined && album.journey ? "trip" : (album.kind ?? "");
}

type AlbumLibraryProps = {
  albums: readonly PhotoAlbum[];
  loading: boolean;
  error: string;
  reload: () => void;
  suspended?: boolean;
  onClose: () => void;
  onCreate: () => void;
} & (
  | { manage: true; onDeleted: (id: string) => void; activeAlbumId?: never; onSelect?: never }
  | {
      manage?: false;
      activeAlbumId?: string;
      onSelect: (album?: PhotoAlbum) => void;
      onDeleted?: never;
    }
);

export function AlbumLibraryDialog({
  manage,
  albums,
  loading,
  error,
  reload,
  activeAlbumId,
  suspended,
  onClose,
  onSelect,
  onCreate,
  onDeleted,
}: AlbumLibraryProps) {
  const { t: copy } = useTranslation("workspace");

  const [query, setQuery] = useState("");
  const matches = filterAlbums(albums, query);
  const [editing, setEditing] = useState<string>();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AlbumKind | "">("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, setPending] = useState(false);
  const [saveError, setSaveError] = useState("");
  const request = useRef(false);

  const save = async (submit: () => Promise<unknown>, after?: () => void) => {
    if (request.current) return;
    request.current = true;
    setPending(true);
    setSaveError("");
    try {
      await submit();
      setEditing(undefined);
      setConfirmDelete(false);
      after?.();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : copy("couldntSaveAlbum"));
    } finally {
      request.current = false;
      setPending(false);
    }
  };

  return (
    <AlbumDialog
      title={manage ? copy("manageAlbums") : copy("photoAlbums")}
      focusClose={!albums.length}
      onClose={onClose}
      pending={pending}
      suspended={suspended}
    >
      <div className="photo-album-library">
        <div className="photo-album-library__toolbar">
          {albums.length > 0 && (
            <SearchField
              label={copy("searchAlbums")}
              placeholder={copy("albumTripOrYearOfTravel")}
              value={query}
              onChange={setQuery}
              initialFocus
              disabled={pending || Boolean(editing)}
            />
          )}
          {activeAlbumId && (
            <button type="button" disabled={pending} onClick={() => onSelect()}>
              {copy("clearAlbumFilter")}
            </button>
          )}
          {(manage || (!loading && !error && !albums.length)) && (
            <button type="button" className="neon-button" disabled={pending} onClick={onCreate}>
              {copy("newAlbum")}
            </button>
          )}
        </div>
        {loading && albums.length === 0 && <p role="status">{copy("loadingAlbums")}</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button type="button" onClick={reload}>
              {copy("tryAgain")}
            </button>
          </p>
        )}
        {!loading && !error && !albums.length && <p>{copy("noAlbumsYetSelectPhotosOrCreate")}</p>}
        {query.trim() && !matches.length && <p role="status">{copy("noMatchingAlbum")}</p>}
        <ul aria-label={copy("yourAlbums")}>
          {matches.map((album) => {
            const albumKind = categoryOf(album);
            const kindChanged = kind !== albumKind;
            return (
              <li key={album.id}>
                <div className="photo-album-library__item">
                  {album.cover_image_id && (
                    <img
                      src={imageThumbnailUrl({
                        id: album.cover_image_id,
                        thumbnail_version: album.cover_thumbnail_version,
                      })}
                      alt=""
                      loading="lazy"
                    />
                  )}
                  <div className="photo-album-library__metadata">
                    <strong>{album.name}</strong>
                    <small>
                      {[
                        albumKind && albumKindLabels[albumKind],
                        photoCountLabel(album.photo_count),
                        album.journey && journeyPeriod(album.journey),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  {!manage ? (
                    <button
                      type="button"
                      aria-pressed={activeAlbumId === album.id}
                      onClick={() => onSelect(album)}
                      disabled={pending}
                      aria-label={copy("showAlbumValue", { value: album.name })}
                    >
                      {activeAlbumId === album.id ? copy("selected") : copy("show")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={pending}
                      aria-expanded={editing === album.id}
                      aria-label={
                        editing === album.id
                          ? copy("cancelEditing")
                          : copy("editAlbumValue", { value: album.name })
                      }
                      onClick={() => {
                        setEditing(editing === album.id ? undefined : album.id);
                        setName(album.name);
                        setKind(albumKind);
                        setConfirmDelete(false);
                        setSaveError("");
                      }}
                    >
                      {editing === album.id ? copy("cancel") : copy("edit")}
                    </button>
                  )}
                </div>
                {manage && editing === album.id && (
                  <div className="photo-album-library__editing">
                    {confirmDelete ? (
                      <>
                        <p>{copy("removeAlbum", { name: album.name })}</p>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => setConfirmDelete(false)}
                        >
                          {copy("back")}
                        </button>
                        <button
                          type="button"
                          className="photo-album-delete"
                          disabled={pending}
                          onClick={() =>
                            void save(
                              () => deletePhotoAlbum(album.id),
                              () => onDeleted(album.id),
                            )
                          }
                        >
                          {copy("permanentlyDeleteAlbum")}
                        </button>
                      </>
                    ) : (
                      <form
                        className="photo-album-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (name.trim() && (name.trim() !== album.name || kindChanged))
                            void save(() =>
                              updatePhotoAlbum(album.id, {
                                name: name.trim(),
                                ...(kindChanged && { kind: kind || null }),
                              }),
                            );
                        }}
                      >
                        <label>
                          {copy("albumName")}{" "}
                          <input
                            disabled={pending}
                            required
                            maxLength={albumNameLimit}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                          />
                        </label>
                        <AlbumKindField disabled={pending} value={kind} onChange={setKind} />
                        <footer>
                          <button
                            type="button"
                            className="photo-album-delete"
                            disabled={pending}
                            onClick={() => setConfirmDelete(true)}
                          >
                            {copy("deleteAlbum")}
                          </button>
                          <button
                            type="submit"
                            className="neon-button"
                            disabled={
                              pending ||
                              !name.trim() ||
                              (name.trim() === album.name && !kindChanged)
                            }
                          >
                            {kindChanged ? copy("saveChangesLabel") : copy("saveName")}
                          </button>
                        </footer>
                      </form>
                    )}
                    {saveError && <p role="alert">{saveError}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </AlbumDialog>
  );
}
