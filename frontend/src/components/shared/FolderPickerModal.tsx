import { useTranslation } from "react-i18next";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import { fetchRuntimeInfo, processFolder, selectImportFolder } from "../../utils/api";
import { pathBasename } from "../../utils/pathDisplay";
import "../import/import-sources.css";

interface DroppedFolders {
  paths: string[];
  ignored: number;
}

interface FolderPickerModalProps {
  onClose: (queuedJobIds: string[], rememberedCount: number) => void;
  onRememberFolder?: (path: string) => Promise<void>;
  droppedFolders?: DroppedFolders;
  onFoldersStaged?: (batch: DroppedFolders) => void;
}

interface ImportSource {
  path: string;
  error?: string;
}

const IS_DEVELOPMENT = import.meta.env.DEV;

const FolderPickerModal: React.FC<FolderPickerModalProps> = ({
  onClose,
  onRememberFolder,
  droppedFolders,
  onFoldersStaged,
}) => {
  const { t: copy } = useTranslation("workspace");

  const [sources, setSources] = useState<ImportSource[]>([]);
  const [draftPath, setDraftPath] = useState("");
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [submitting, setSubmitting] = useState<"import" | "remember">();
  const [startingPath, setStartingPath] = useState("");
  const [queuedCount, setQueuedCount] = useState(0);
  const [rememberedCount, setRememberedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [browseCancelled, setBrowseCancelled] = useState(false);
  const [showLinuxPath, setShowLinuxPath] = useState(false);
  const queuedPaths = useRef(new Map<string, string>());
  const rememberedPaths = useRef(new Set<string>());
  const busyRef = useRef(false);
  const mounted = useRef(false);
  const busy = isBrowsing || Boolean(submitting);
  const pendingDrop = useRef(droppedFolders);
  pendingDrop.current = droppedFolders;
  const dialogRef = useRef<HTMLElement>(null);
  const close = () => onClose([...queuedPaths.current.values()], rememberedPaths.current.size);
  useModalFocus(dialogRef, close, !busy);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!droppedFolders || busy) return;
    setSources((current) => {
      const included = new Set([
        ...queuedPaths.current.keys(),
        ...rememberedPaths.current,
        ...current.map(({ path }) => path),
      ]);
      const added: ImportSource[] = [];
      for (const path of droppedFolders.paths) {
        if (typeof path !== "string" || !path.trim() || included.has(path)) continue;
        included.add(path);
        added.push({ path });
      }
      return [...current, ...added];
    });
    setBrowseCancelled(false);
    setError(droppedFolders.ignored > 0 ? copy("someOfTheDroppedItemsCouldntBe") : null);
    onFoldersStaged?.(droppedFolders);
  }, [busy, droppedFolders, onFoldersStaged]);

  useEffect(() => {
    if (IS_DEVELOPMENT) return;
    let current = true;
    void fetchRuntimeInfo()
      .then((runtime) => {
        if (current)
          setShowLinuxPath(
            runtime.host_platform === "linux" && runtime.display_platform !== "windows",
          );
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  const hasDraft = Boolean(draftPath.trim());
  const hasSource = (path: string) =>
    queuedPaths.current.has(path) ||
    rememberedPaths.current.has(path) ||
    sources.some((source) => source.path === path);
  const draftIsNew = hasDraft && !hasSource(draftPath);
  const pendingCount = sources.length + Number(draftIsNew);
  const hasSourceError = sources.some((source) => Boolean(source.error));

  const addSource = (path: string) => {
    if (!path.trim()) return;
    if (hasSource(path)) {
      setError(copy("thisFolderIsAlreadySelectedOrWas"));
      return;
    }
    setSources((current) => [...current, { path }]);
    setDraftPath("");
    setError(null);
    setBrowseCancelled(false);
  };

  const browse = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setIsBrowsing(true);
    setError(null);
    setBrowseCancelled(false);
    try {
      const path = await selectImportFolder();
      if (path) addSource(path);
      else setBrowseCancelled(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : copy("couldntOpenTheFolderPicker"),
      );
    } finally {
      busyRef.current = false;
      setIsBrowsing(false);
    }
  };

  const submit = async (action: "import" | "remember") => {
    if (busyRef.current || pendingCount === 0 || (action === "remember" && !onRememberFolder))
      return;
    busyRef.current = true;
    setSubmitting(action);
    setError(null);
    setBrowseCancelled(false);
    const pending = draftIsNew ? [...sources, { path: draftPath }] : sources;
    const failed: ImportSource[] = [];
    setSources(pending);
    setDraftPath("");
    for (const { path } of pending) {
      // Leaving this workspace (for example after a library switch) must not
      // send additional writes from an old batch into the new library.
      if (!mounted.current) return;
      setStartingPath(path);
      try {
        if (action === "remember") {
          await onRememberFolder(path);
          if (!mounted.current) return;
          rememberedPaths.current.add(path);
          setRememberedCount(rememberedPaths.current.size);
        } else {
          const job = await processFolder(path);
          if (!mounted.current) return;
          queuedPaths.current.set(path, job.id);
          setQueuedCount(queuedPaths.current.size);
        }
        setSources((current) => current.filter((source) => source.path !== path));
      } catch (requestError) {
        failed.push({
          path,
          error: requestError instanceof Error ? requestError.message : copy("couldntAddTheFolder"),
        });
      }
    }
    if (!mounted.current) return;
    busyRef.current = false;
    setSubmitting(undefined);
    setStartingPath("");
    setSources(failed);
    if (failed.length === 0 && !pendingDrop.current) close();
  };

  return (
    <div
      className="modal-backdrop folder-picker-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busyRef.current) close();
      }}
    >
      <section
        className="folder-picker-modal import-sources-modal"
        role="dialog"
        ref={dialogRef}
        aria-modal="true"
        aria-labelledby="folder-picker-title"
      >
        <header className="folder-picker-modal__header">
          <div>
            <h2 id="folder-picker-title">{copy("addPhotoFolders")}</h2>
            <p>{copy("chooseFoldersOnThisDeviceOrA")}</p>
          </div>
          <button
            type="button"
            className="modal-close-button"
            onClick={close}
            disabled={busy}
            aria-label={copy("closeFolderPicker")}
          >
            ×
          </button>
        </header>

        <form
          className="folder-picker-modal__form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busyRef.current) addSource(draftPath);
          }}
        >
          <div className="folder-picker-modal__content">
            {!IS_DEVELOPMENT && (
              <button
                type="button"
                className="folder-picker-modal__browse"
                data-initial-focus
                onClick={() => void browse()}
                disabled={busy}
              >
                <span className="folder-icon" aria-hidden="true" />
                <span>
                  <strong>
                    {isBrowsing
                      ? copy("openingFolderPicker")
                      : sources.length > 0
                        ? copy("chooseAnotherFolder")
                        : copy("selectFolders")}
                  </strong>
                </span>
              </button>
            )}
            {(IS_DEVELOPMENT || showLinuxPath) && (
              <div className="folder-picker-modal__dev-input">
                <label htmlFor="development-import-path">{copy("photoFolderPath")}</label>
                <div className="import-sources__path-entry">
                  <input
                    id="development-import-path"
                    type="text"
                    value={draftPath}
                    onChange={(event) => {
                      setDraftPath(event.target.value);
                      setError(null);
                    }}
                    placeholder={
                      IS_DEVELOPMENT ? copy("cUsersNamePicturesOrHomeName") : "/mnt/fotos"
                    }
                    disabled={busy}
                    data-initial-focus={IS_DEVELOPMENT || undefined}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button type="submit" className="secondary-button" disabled={!hasDraft || busy}>
                    {copy("addToList")}
                  </button>
                </div>
                <p>
                  {IS_DEVELOPMENT
                    ? copy("enterAPathFaceManagerCanAccess")
                    : copy("youCanAlsoEnterThePathTo")}
                </p>
              </div>
            )}

            {sources.length > 0 && (
              <section className="import-sources__selection" aria-label={copy("selectedFolders")}>
                <h3>
                  {sources.length === 1
                    ? copy("show1FolderSelected")
                    : copy("valueFoldersSelected", { value: sources.length })}
                </h3>
                <ul>
                  {sources.map((source) => (
                    <li key={source.path}>
                      <div className="import-sources__source-name">
                        <strong>{pathBasename(source.path)}</strong>
                        <span title={source.path}>{source.path}</span>
                        {source.error && (
                          <p className="import-sources__source-error" role="alert">
                            {source.error}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        className="secondary-button import-sources__remove"
                        aria-label={copy("removeValueFromSelection", { value: source.path })}
                        onClick={() =>
                          setSources((current) =>
                            current.filter((entry) => entry.path !== source.path),
                          )
                        }
                        disabled={busy}
                      >
                        {copy("remove")}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {busy && droppedFolders && (
              <p className="folder-picker-modal__status" role="status">
                {copy("droppedFoldersWillThenBeAddedTo")}
              </p>
            )}
            {error && (
              <p className="folder-picker-modal__error" role="alert">
                {error}
              </p>
            )}
            {browseCancelled && (
              <p className="folder-picker-modal__status" role="status">
                {copy("noNewFolderSelected")}
              </p>
            )}
            {(submitting || queuedCount > 0 || rememberedCount > 0) && (
              <p className="folder-picker-modal__status" role="status">
                {queuedCount > 0 && copy("foldersQueued", { count: queuedCount })}
                {rememberedCount > 0 && copy("foldersSaved", { count: rememberedCount })}
                {submitting === "remember"
                  ? copy("savingFolder", { name: pathBasename(startingPath) })
                  : submitting === "import"
                    ? copy("queuingFolder", { name: pathBasename(startingPath) })
                    : queuedCount > 0
                      ? copy("trackProgressInActivity")
                      : null}
              </p>
            )}

            <section className="import-sources__explanation" aria-label={copy("howImportingWorks")}>
              <h3>{copy("whatHappensToYourPhotos")}</h3>
              <ul>
                <li>{copy("faceManagerImportsJPEGPNGWebPAVIF")}</li>
                <li>{copy("filesStayWhereTheyAreIdenticalFiles")}</li>
                <li>{copy("findYourSavedFoldersUnderPhotosManage")}</li>
                <li>{copy("faceManagerDetectsFacesAndGroupsSimilar")}</li>
              </ul>
            </section>
          </div>

          <footer className="folder-picker-modal__footer">
            <button type="button" className="secondary-button" onClick={close} disabled={busy}>
              {queuedCount > 0 || rememberedCount > 0 ? copy("close") : copy("cancel")}
            </button>
            {onRememberFolder && (
              <button
                type="button"
                className="secondary-button"
                disabled={pendingCount === 0 || busy}
                onClick={() => void submit("remember")}
              >
                {submitting === "remember" ? copy("savingLabel") : copy("saveForLater")}
              </button>
            )}
            <button
              type="button"
              className="primary-button"
              disabled={pendingCount === 0 || busy}
              onClick={() => void submit("import")}
            >
              {submitting === "import"
                ? copy("addingToQueue")
                : onRememberFolder
                  ? copy("addAndImport")
                  : hasSourceError
                    ? copy("retryPendingFolders")
                    : pendingCount > 1
                      ? copy("importFoldersCount", { count: pendingCount })
                      : copy("importFolders")}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
};

export default FolderPickerModal;
