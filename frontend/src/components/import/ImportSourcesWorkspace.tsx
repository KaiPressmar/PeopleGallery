import { useTranslation } from "react-i18next";
import LoadingStatus from "../shared/LoadingStatus";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { fetchRuntimeInfo, selectImportFolder } from "../../utils/api";
import {
  cancelImportSourceRelink,
  configureImportSource,
  fetchImportSources,
  registerImportSource,
  relinkImportSource,
  removeImportSource,
  scanImportSource,
  resolveImportSourceConflict,
  setImportSourceExclusion,
  type ImportSource,
  type ImportSourceConflict,
  type ImportSourcesSnapshot,
} from "../../utils/importSources";
import { pathBasename } from "../../utils/pathDisplay";
import OpenPathFolder from "../settings/OpenPathFolder";
import FolderPickerModal from "../shared/FolderPickerModal";
import SourceFolderExclusions from "./SourceFolderExclusions";
import FolderPathCleanup from "./FolderPathCleanup";
import "./import-sources.css";

const scanPending = (source: ImportSource) =>
  source.status === "running" || source.status === "queued";

type EditorAction = { type: "relink" | "remove"; id: string };
type Editor = EditorAction & { libraryId: string };
type SourceFeedback = {
  libraryId: string;
  sourceId: string;
  field: "automation" | "exclusions";
  message: string;
  tone: "pending" | "success" | "error";
};

function SourceConflictChoice({
  conflict,
  working,
  onConfirm,
}: {
  conflict: ImportSourceConflict;
  working: boolean;
  onConfirm: (path: string) => void;
}) {
  const { t } = useTranslation("tasks");
  const group = useId();
  const [selected, setSelected] = useState("");
  const choice = conflict.candidate_paths.includes(selected) ? selected : "";
  return (
    <fieldset className="managed-sources__conflict">
      <legend className="managed-sources__path">
        {t("oldLocation", { path: conflict.original_path })}
      </legend>
      {conflict.candidate_paths.map((path) => (
        <label key={path} className="managed-sources__path">
          <input
            type="radio"
            name={group}
            checked={choice === path}
            disabled={working}
            onChange={() => setSelected(path)}
          />
          {path}
        </label>
      ))}
      <button
        type="button"
        className="secondary-button"
        disabled={!choice || working}
        aria-label={t("checkLinkFor", { path: conflict.original_path })}
        onClick={() => onConfirm(choice)}
      >
        {t("checkLink")}
      </button>
    </fieldset>
  );
}

export default function ImportSourcesWorkspace({
  sourceId,
  onBack,
}: {
  sourceId?: string;
  onBack: () => void;
}) {
  const { t, i18n } = useTranslation("tasks");
  const timestamp = (value: string | null) => {
    const date = value ? new Date(value) : null;
    return date && Number.isFinite(date.getTime())
      ? date.toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" })
      : t("never");
  };
  const heading = useRef<HTMLHeadingElement>(null);
  const targetHeading = useRef<HTMLHeadingElement>(null);
  const focusedSource = useRef<string>();
  const editorField = useRef<HTMLInputElement>(null);
  const editorAction = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const editorOpener = useRef<HTMLButtonElement>(null);
  const restoreEditorFocus = useRef(false);
  const scanButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterSave = useRef<string>();
  const performing = useRef(false);
  const [snapshot, setSnapshot] = useState<ImportSourcesSnapshot>();
  const [pickerLibraryId, setPickerLibraryId] = useState<string>();
  const [refresh, setRefresh] = useState(0);
  const [working, setWorking] = useState(false);
  const [readError, setReadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [feedback, setFeedback] = useState<SourceFeedback>();
  const [draft, setDraft] = useState<Editor>();
  const [path, setPath] = useState("");
  const [manualPath, setManualPath] = useState(import.meta.env.DEV);
  const editor = draft?.libraryId === snapshot?.library_id ? draft : undefined;

  const dismissEditor = () => {
    restoreEditorFocus.current = true;
    setDraft(undefined);
    setPath("");
    setActionError("");
  };
  const targetSource = snapshot?.sources.find((source) => source.id === sourceId);
  useLayoutEffect(() => {
    focusedSource.current = undefined;
    heading.current?.focus({ preventScroll: true });
  }, [sourceId]);

  useLayoutEffect(() => {
    if (!sourceId || !targetSource || focusedSource.current === sourceId) return;
    focusedSource.current = sourceId;
    if (document.activeElement === heading.current || document.activeElement === document.body) {
      targetHeading.current?.focus();
    }
  }, [sourceId, targetSource]);

  useLayoutEffect(() => {
    if (editor) {
      (editorField.current ?? editorAction.current)?.focus();
    } else if (restoreEditorFocus.current) {
      restoreEditorFocus.current = false;
      const opener = editorOpener.current;
      (opener?.isConnected ? opener : addButton.current)?.focus({ preventScroll: true });
    }
  }, [editor]);

  useLayoutEffect(() => {
    const id = focusAfterSave.current;
    if (id) scanButtons.current.get(id)?.focus({ preventScroll: true });
    focusAfterSave.current = undefined;
  }, [snapshot]);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    let active = true;
    void fetchRuntimeInfo()
      .then((runtime) => {
        if (active)
          setManualPath(
            runtime.host_platform === "linux" && runtime.display_platform !== "windows",
          );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (working) return;
    const controller = new AbortController();
    let timer: number | undefined;
    const load = async () => {
      let delay = 5000;
      try {
        const result = await fetchImportSources(controller.signal, true);
        if (controller.signal.aborted) return;
        setSnapshot(result);
        setReadError("");
        if (result.sources.some(scanPending)) delay = 1000;
      } catch (error) {
        if (!controller.signal.aborted)
          setReadError(
            error instanceof Error ? error.message : "Die Bilderordner sind nicht erreichbar.",
          );
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(load, delay);
      }
    };
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [refresh, working]);

  const run = async (
    operation: () => Promise<void>,
    reportError: (message: string) => void = setActionError,
  ) => {
    if (performing.current) return;
    performing.current = true;
    setWorking(true);
    setNotice("");
    setActionError("");
    setFeedback(undefined);
    try {
      await operation();
    } catch (error) {
      reportError(error instanceof Error ? error.message : t("actionFailed"));
    } finally {
      performing.current = false;
      setWorking(false);
    }
  };

  const saveSource = (
    operation: (libraryId: string) => Promise<ImportSource | void>,
    message: string,
    options: {
      dismiss?: boolean;
      removeId?: string;
      focusSource?: string;
      feedback?: Pick<SourceFeedback, "sourceId" | "field">;
    } = {},
  ) => {
    if (!snapshot) return;
    const { library_id: libraryId } = snapshot;
    const report = options.feedback
      ? (text: string, tone: SourceFeedback["tone"]) => {
          setFeedback({ libraryId, ...options.feedback, message: text, tone });
        }
      : undefined;
    void run(
      async () => {
        report?.(t("saving"), "pending");
        const updated = await operation(libraryId);
        focusAfterSave.current = options.focusSource;
        setSnapshot((current) => {
          if (current?.library_id !== libraryId) return current;
          if (!updated)
            return {
              ...current,
              sources: current.sources.filter(({ id }) => id !== options.removeId),
            };
          const index = current.sources.findIndex(({ id }) => id === updated.id);
          const sources = [...current.sources];
          if (index < 0) sources.push(updated);
          else sources[index] = { ...sources[index], ...updated };
          return { ...current, sources };
        });
        if (options.dismiss) dismissEditor();
        if (report) report(message, "success");
        else setNotice(message);
      },
      report && ((error) => report(error, "error")),
    );
  };

  const startEditor = (opener: HTMLButtonElement, action: EditorAction) => {
    if (!snapshot || working) return;
    editorOpener.current = opener;
    setPath("");
    setActionError("");
    setDraft({ ...action, libraryId: snapshot.library_id });
  };

  const chooseFolder = () =>
    void run(async () => {
      const selected = await selectImportFolder();
      if (selected) setPath(selected);
      else setNotice(t("noFolderChosen"));
    });

  const pathEditor = (onSubmit: (folder: string) => void, label: string) => (
    <form
      className="managed-sources__editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (!working && path.trim()) onSubmit(path);
      }}
    >
      {manualPath && (
        <label className="folder-picker-modal__dev-input">
          {t("folderPath")}
          <input
            ref={editorField}
            type="text"
            value={path}
            readOnly={working}
            onChange={(event) => setPath(event.target.value)}
          />
        </label>
      )}
      {!manualPath && path && <p className="managed-sources__path">{path}</p>}
      <div className="managed-sources__actions">
        <button
          type="button"
          ref={editorAction}
          className="secondary-button"
          aria-disabled={working}
          onClick={chooseFolder}
        >
          {t("chooseFolder")}
        </button>
        <OpenPathFolder path={path} disabled={working} />
        <button type="submit" className="primary-button" disabled={!path.trim() || working}>
          {label}
        </button>
        <button
          type="button"
          className="secondary-button"
          aria-disabled={working}
          onClick={() => {
            if (!working) dismissEditor();
          }}
        >
          {t("cancel")}
        </button>
      </div>
    </form>
  );

  return (
    <section
      className="import-sources-modal managed-sources managed-sources-workspace"
      aria-labelledby="managed-sources-title"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !editor || working || event.defaultPrevented) return;
        event.preventDefault();
        dismissEditor();
      }}
    >
      <header className="people-page-heading people-page-heading--with-actions">
        <div>
          <h1 id="managed-sources-title" ref={heading} tabIndex={-1} data-workspace-entry-heading>
            {t("manageFolders")}
          </h1>
        </div>
        <button type="button" className="secondary-button" onClick={onBack} disabled={working}>
          {t("toPhotos")}
        </button>
      </header>
      <div className="managed-sources-workspace__content">
        {readError && (
          <div role="alert">
            <p>{readError}</p>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setRefresh((value) => value + 1)}
            >
              {t("reload")}
            </button>
          </div>
        )}
        {!snapshot && !readError && <LoadingStatus>{t("loadingFolders")}</LoadingStatus>}
        <div className="managed-sources__actions">
          <button
            ref={addButton}
            type="button"
            className="primary-button"
            aria-haspopup="dialog"
            disabled={!snapshot || working}
            onClick={() => setPickerLibraryId(snapshot?.library_id)}
          >
            {t("addFolder")}
          </button>
          <a
            className="secondary-button managed-sources-workspace__link"
            href="#/einstellungen/speicherorte"
          >
            {t("wholeLibraryCheck")}
          </a>
        </div>
        {sourceId && snapshot && !targetSource && <p role="status">{t("removedFolder")}</p>}
        {actionError && (
          <p className="folder-picker-modal__error" role="alert">
            {actionError}
          </p>
        )}
        {notice && (
          <p className="folder-picker-modal__status" role="status">
            {notice}
          </p>
        )}
        {snapshot?.sources.length === 0 && <p>{t("foldersEmpty")}</p>}
        {snapshot && snapshot.sources.length > 0 && (
          <ul className="managed-sources__list">
            {snapshot.sources.map((source) => {
              const folder = source.folder_path;
              const name = pathBasename(folder);
              const pending = scanPending(source);
              const preview = source.status === "preview_ready" ? source.pending_path : null;
              const scanBlocked = pending || Boolean(source.pending_path);
              const canImport =
                source.status === "completed" && !source.pending_path && source.new_files > 0;
              const previewHintId = `import-source-preview-${source.id}`;
              const edit = editor?.id === source.id ? editor.type : undefined;
              const sourceFeedback =
                feedback?.sourceId === source.id && feedback.libraryId === snapshot.library_id
                  ? feedback
                  : undefined;
              const automation =
                sourceFeedback?.field === "automation" ? sourceFeedback : undefined;
              return (
                <li key={source.id} aria-label={folder}>
                  <div className="managed-sources__identity">
                    <h2
                      ref={sourceId === source.id ? targetHeading : undefined}
                      tabIndex={sourceId === source.id ? -1 : undefined}
                    >
                      {name}
                    </h2>
                    <p className="managed-sources__path" title={folder}>
                      {folder}
                    </p>
                    <p
                      className="managed-sources__status"
                      data-status={source.status}
                      role="status"
                    >
                      {t(`source_${source.status}`)}
                      {!source.auto_scan && ` · ${t("autoPaused")}`}
                    </p>
                  </div>
                  <dl className="managed-sources__dates">
                    <div>
                      <dt>{t("lastCheck")}</dt>
                      <dd>{timestamp(source.last_scan_at)}</dd>
                    </div>
                    <div>
                      <dt>{t("lastSuccess")}</dt>
                      <dd>{timestamp(source.last_success_at)}</dd>
                    </div>
                  </dl>
                  {source.error && <p className="folder-picker-modal__error">{source.error}</p>}
                  {source.status === "running" && source.scanned_files > 0 && (
                    <p>{t("scanned", { count: source.scanned_files })}</p>
                  )}
                  {source.status === "completed" && (
                    <p>
                      {source.new_files > 0
                        ? t("newPhotos", { count: source.new_files })
                        : source.error
                          ? t("noNewChecked")
                          : t("noNewPhotos")}
                      {source.new_folders > 0 &&
                        ` · ${t("newFolders", { count: source.new_folders })}`}
                      {source.relinked_files > 0 &&
                        ` · ${t("relinked", { count: source.relinked_files })}`}
                      {source.unavailable_files > 0 &&
                        ` · ${t("missing", { count: source.unavailable_files })}`}
                      {source.conflicts > 0 && ` · ${t("unclear", { count: source.conflicts })}`}
                    </p>
                  )}
                  {source.status === "completed" &&
                    !source.pending_path &&
                    !!source.conflict_candidates?.length && (
                      <details className="managed-sources__editor">
                        <summary>{t("checkUnclear")}</summary>
                        <p>{t("verifyBeforeLink")}</p>
                        {source.conflict_candidates.map((conflict) => (
                          <SourceConflictChoice
                            key={conflict.original_path}
                            conflict={conflict}
                            working={working}
                            onConfirm={(candidate) =>
                              saveSource(
                                (libraryId) =>
                                  resolveImportSourceConflict(
                                    source.id,
                                    libraryId,
                                    conflict.original_path,
                                    candidate,
                                  ),
                                t("linkCheckQueued"),
                                { focusSource: source.id },
                              )
                            }
                          />
                        ))}
                      </details>
                    )}
                  <SourceFolderExclusions
                    key={snapshot.library_id}
                    source={source}
                    libraryId={snapshot.library_id}
                    saving={working}
                    blocked={pending || Boolean(source.pending_path)}
                    feedback={sourceFeedback?.field === "exclusions" ? sourceFeedback : undefined}
                    onCatalogChanged={(updated) => {
                      setSnapshot((current) =>
                        current?.library_id === snapshot.library_id
                          ? {
                              ...current,
                              sources: current.sources.map((entry) =>
                                entry.id === updated.id
                                  ? {
                                      ...entry,
                                      catalog_hidden_folders: updated.catalog_hidden_folders,
                                    }
                                  : entry,
                              ),
                            }
                          : current,
                      );
                      setRefresh((value) => value + 1);
                    }}
                    save={(relativePath, excluded) =>
                      saveSource(
                        (libraryId) =>
                          setImportSourceExclusion(source.id, libraryId, relativePath, excluded),
                        excluded ? t("excludedSaved") : t("excludedRemoved"),
                        { feedback: { sourceId: source.id, field: "exclusions" } },
                      )
                    }
                  />
                  <FolderPathCleanup
                    key={`cleanup:${snapshot.library_id}`}
                    sourceId={source.id}
                    libraryId={snapshot.library_id}
                    folder={folder}
                    disabled={working || pending || Boolean(source.pending_path)}
                    followLatest={sourceId === source.id}
                  />
                  <div className="managed-sources__automation">
                    <div
                      className="managed-sources__settings"
                      role="group"
                      aria-label={t("autoFor", { path: folder })}
                    >
                      <label>
                        <input
                          type="checkbox"
                          checked={source.auto_scan}
                          aria-disabled={working}
                          onChange={(event) => {
                            if (!working)
                              saveSource(
                                (libraryId) =>
                                  configureImportSource(source.id, libraryId, {
                                    auto_scan: event.target.checked,
                                  }),
                                t("saveScan"),
                                { feedback: { sourceId: source.id, field: "automation" } },
                              );
                          }}
                        />
                        {t("scanAuto")}
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={source.auto_import}
                          aria-disabled={working}
                          onChange={(event) => {
                            if (!working)
                              saveSource(
                                (libraryId) =>
                                  configureImportSource(source.id, libraryId, {
                                    auto_import: event.target.checked,
                                  }),
                                t("saveImport"),
                                { feedback: { sourceId: source.id, field: "automation" } },
                              );
                          }}
                        />
                        {t("autoImport")}
                      </label>
                    </div>
                    {automation && (
                      <p
                        className="managed-sources__automation-feedback"
                        data-tone={automation.tone}
                        role={automation.tone === "error" ? "alert" : "status"}
                      >
                        {automation.message}
                      </p>
                    )}
                    {source.auto_import_blocked && (
                      <div className="managed-sources__auto-resume">
                        <p>{t("afterCancel")}</p>
                        <button
                          type="button"
                          className="secondary-button"
                          aria-disabled={working}
                          aria-label={t("resumeAutoFor", { path: folder })}
                          onClick={() =>
                            saveSource(
                              (libraryId) =>
                                configureImportSource(source.id, libraryId, { auto_import: true }),
                              t("autoEnabled"),
                              { focusSource: source.id },
                            )
                          }
                        >
                          {t("resumeAuto")}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="managed-sources__operations">
                    <div
                      className="managed-sources__actions managed-sources__source-actions"
                      role="group"
                      aria-label={t("checkImport")}
                    >
                      <button
                        type="button"
                        className={canImport ? "secondary-button" : "primary-button"}
                        aria-disabled={working || scanBlocked}
                        ref={(button) => {
                          if (button) scanButtons.current.set(source.id, button);
                          else scanButtons.current.delete(source.id);
                        }}
                        aria-label={t("checkFor", { path: folder })}
                        aria-describedby={
                          source.pending_path && !pending ? previewHintId : undefined
                        }
                        onClick={() => {
                          if (!scanBlocked)
                            saveSource(
                              (libraryId) => scanImportSource(source.id, libraryId, false),
                              t("scanQueued"),
                            );
                        }}
                      >
                        {t("scanNow")}
                      </button>
                      {canImport && (
                        <button
                          type="button"
                          className="primary-button"
                          aria-disabled={working}
                          aria-label={t("importFor", { path: folder })}
                          onClick={() =>
                            saveSource(
                              (libraryId) => scanImportSource(source.id, libraryId, true),
                              t("photosQueued"),
                              { focusSource: source.id },
                            )
                          }
                        >
                          {t("importNew")}
                        </button>
                      )}
                    </div>
                    <div
                      className="managed-sources__actions managed-sources__source-actions managed-sources__maintenance"
                      role="group"
                      aria-label={t("locationManagement")}
                    >
                      <OpenPathFolder path={folder} disabled={working} />
                      <button
                        type="button"
                        className="secondary-button"
                        aria-disabled={working || pending}
                        aria-label={t("changeFor", { path: folder })}
                        onClick={(event) => {
                          if (!pending)
                            startEditor(event.currentTarget, { type: "relink", id: source.id });
                        }}
                      >
                        {t("changeLocation")}
                      </button>
                      <button
                        type="button"
                        className="secondary-button managed-sources__remove"
                        aria-disabled={working || pending}
                        aria-label={t("removeFor", { path: folder })}
                        onClick={(event) => {
                          if (!pending)
                            startEditor(event.currentTarget, { type: "remove", id: source.id });
                        }}
                      >
                        {t("removeManaged")}
                      </button>
                    </div>
                  </div>
                  {source.pending_path && (
                    <div className="managed-sources__editor">
                      <h4>{t("newLocation")}</h4>
                      <p className="managed-sources__path">{source.pending_path}</p>
                      {!pending && <p id={previewHintId}>{t("finishPreview")}</p>}
                      {preview && (
                        <p>
                          {t("verified", { count: source.relinked_files })}
                          {` · ${t("unverified", { count: source.unavailable_files })}`}
                          {source.conflicts > 0 &&
                            ` · ${t("unclear", { count: source.conflicts })}`}
                          {` · ${t("newPhotos", { count: source.new_files })}`}
                        </p>
                      )}
                      <div className="managed-sources__actions">
                        <OpenPathFolder
                          path={source.pending_path}
                          label={t("openNewFolder")}
                          disabled={working}
                        />
                        {preview && (
                          <button
                            type="button"
                            className="primary-button"
                            aria-disabled={working}
                            aria-label={t("useFor", { path: preview })}
                            onClick={() =>
                              saveSource(
                                (libraryId) =>
                                  relinkImportSource(source.id, libraryId, preview, true),
                                t("checkingLink"),
                                { focusSource: source.id },
                              )
                            }
                          >
                            {t("acceptLocation")}
                          </button>
                        )}
                        {!pending && (
                          <button
                            type="button"
                            className="secondary-button"
                            aria-disabled={working}
                            aria-label={t("discardFor", { path: source.pending_path })}
                            onClick={() =>
                              saveSource(
                                (libraryId) => cancelImportSourceRelink(source.id, libraryId),
                                t("previousKept"),
                                { focusSource: source.id },
                              )
                            }
                          >
                            {t("discardPreview")}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {edit === "relink" &&
                    pathEditor(
                      (folderPath) =>
                        saveSource(
                          (libraryId) => relinkImportSource(source.id, libraryId, folderPath),
                          t("checkingNew"),
                          { dismiss: true },
                        ),
                      t("checkNewLocation"),
                    )}
                  {edit === "remove" && (
                    <div className="managed-sources__editor">
                      <p>{t("keepPhotos")}</p>
                      {!!source.catalog_hidden_folders?.length && <p>{t("clearHidden")}</p>}
                      <div className="managed-sources__actions">
                        <button
                          ref={editorAction}
                          type="button"
                          className="secondary-button"
                          aria-disabled={working}
                          onClick={() => {
                            if (!working) dismissEditor();
                          }}
                        >
                          {t("cancel")}
                        </button>
                        <button
                          type="button"
                          className="primary-button managed-sources__confirm-remove"
                          aria-disabled={working}
                          onClick={() =>
                            saveSource(
                              (libraryId) => removeImportSource(source.id, libraryId),
                              t("folderRemoved"),
                              { dismiss: true, removeId: source.id },
                            )
                          }
                        >
                          {t("removeFolder")}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {pickerLibraryId && pickerLibraryId === snapshot?.library_id && (
        <FolderPickerModal
          onRememberFolder={async (folder) => {
            await registerImportSource(folder, pickerLibraryId);
          }}
          onClose={(queued, remembered) => {
            setPickerLibraryId(undefined);
            if (queued.length || remembered) setRefresh((value) => value + 1);
            if (queued.length) setNotice(t("importQueued"));
            else if (remembered) setNotice(t("savedWithoutImport"));
          }}
        />
      )}
    </section>
  );
}
