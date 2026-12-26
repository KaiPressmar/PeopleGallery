import { useTranslation } from "react-i18next";
import React, { useId, useRef, useState, type RefObject } from "react";
import type { SharedLibraryController } from "../../hooks/useSharedLibrary";
import { navigationHash } from "../../utils/navigation";
import { pathBasename } from "../../utils/pathDisplay";
import {
  selectImportFolder,
  updateSharedLibrary,
  type SharedLibraryConfig,
  type SharedLibraryFolder,
  type SharedLibraryUpdate,
  type SharedLibraryState,
} from "../../utils/api";
import ConfirmActionDialog from "../shared/ConfirmActionDialog";
import OpenPathFolder from "./OpenPathFolder";
import "./shared-library.css";

function configOf(state: SharedLibraryFolder): SharedLibraryConfig {
  const { source_path, sync_path, paused, share_embeddings, write_enabled, assist_paused } = state;
  return { source_path, sync_path, paused, share_embeddings, write_enabled, assist_paused };
}

function withUnapprovedPaths(
  config: SharedLibraryConfig,
  paths: Partial<Pick<SharedLibraryConfig, "source_path" | "sync_path">>,
): SharedLibraryConfig {
  return {
    ...config,
    ...paths,
    write_enabled: false,
    initialize_share: false,
    share_embeddings: false,
    assist_paused: false,
  };
}

const EMPTY_CONFIG: SharedLibraryConfig = {
  source_path: null,
  sync_path: null,
  paused: false,
  share_embeddings: false,
};

function SharedFolderEditor({
  folder,
  resource,
  controller,
  browsing,
  setBrowsing,
  onSaved,
  onCancel,
  heading,
}: {
  folder?: SharedLibraryFolder;
  resource: SharedLibraryState;
  controller: SharedLibraryController;
  browsing: boolean;
  setBrowsing: (value: boolean) => void;
  onSaved: (notice: string) => void;
  onCancel?: () => void;
  heading: RefObject<HTMLHeadingElement>;
}) {
  const { readError, working, mutate } = controller;
  const scope = useId();
  const sourceInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLDetailsElement>(null);
  const isAdding = Boolean(onCancel);
  React.useEffect(() => {
    if (isAdding) sourceInput.current?.focus();
  }, [isAdding]);
  const configured = Boolean(folder);
  const writeAvailable = (folder?.write_available ?? resource.write_available) === true;
  const analysisAvailable = (folder?.analysis_available ?? resource.analysis_available) === true;
  const folderId = folder?.folder_id ?? (resource.folders && !folder ? "new" : undefined);
  const { t } = useTranslation("settings");
  const [draft, setDraft] = useState<SharedLibraryConfig | null>(null);
  const draftRef = useRef<SharedLibraryConfig | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<
    { type: "unlink"; path: string } | { type: "disable" } | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [browsingField, setBrowsingField] = useState<"source_path" | "sync_path" | null>(null);
  const browseInFlight = useRef(false);
  const inputs = draft ?? (folder ? configOf(folder) : EMPTY_CONFIG);
  const disabled = working || browsing;
  const canSave = Boolean(inputs.source_path?.trim());
  const conflictCount = folder?.conflict_count ?? folder?.conflicts?.length ?? 0;
  const parentPath = readError ? null : folder?.parent_source_path;
  const savedSyncPath = folder?.sync_path !== folder?.source_path ? folder?.sync_path : null;

  const setConfigDraft = (next: SharedLibraryConfig | null) => {
    draftRef.current = next;
    setDraft(next);
  };

  const changePath = (field: "source_path" | "sync_path", path: string) => {
    const base = draftRef.current ?? inputs;
    if (base[field] !== path) setConfigDraft(withUnapprovedPaths(base, { [field]: path }));
  };

  const selectParentFolder = (path: string) => {
    setConfigDraft(
      withUnapprovedPaths(draftRef.current ?? inputs, { source_path: path, sync_path: null }),
    );
    setActionError(null);
    setNotice(t("sharing.draft"));
    if (editor.current) editor.current.open = true;
    sourceInput.current?.focus();
  };

  const browse = async (field: "source_path" | "sync_path", opener: HTMLButtonElement) => {
    if (browseInFlight.current || disabled) return;
    browseInFlight.current = true;
    setBrowsingField(field);
    setBrowsing(true);
    setNotice(null);
    setActionError(null);
    try {
      const path = await selectImportFolder();
      if (path) changePath(field, path);
      else setNotice(t("sharing.notSelected"));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t("sharing.pickerFailed"));
    } finally {
      browseInFlight.current = false;
      setBrowsingField(null);
      setBrowsing(false);
      window.requestAnimationFrame(() => {
        if (
          opener.isConnected &&
          opener.closest(".page-pane--active") &&
          document.activeElement === document.body
        )
          opener.focus();
      });
    }
  };

  const save = async (
    config: SharedLibraryUpdate,
    success: string,
    options: {
      keepDraft?: boolean;
      focusSection?: boolean;
      surfaceDialogError?: boolean;
    } = {},
  ) => {
    if (browseInFlight.current) {
      if (options.surfaceDialogError) throw new Error(t("sharing.closePicker"));
      return;
    }
    setNotice(null);
    setActionError(null);
    try {
      const next = await mutate(() => updateSharedLibrary(config));
      if (!next && options.surfaceDialogError) throw new Error(t("sharing.alreadySaving"));
      if (next) {
        if (!options.keepDraft) setConfigDraft(null);
        if (!configured || options.focusSection) onSaved(success);
        else setNotice(success);
      }
    } catch (error) {
      if (options.surfaceDialogError) throw error;
      setActionError(error instanceof Error ? error.message : t("sharing.saveFailed"));
    }
  };

  return (
    <div className="shared-library__folder">
      {folder && (
        <div className="shared-library__status">
          <h4>{pathBasename(folder.source_path ?? "") || t("sharing.photoFolder")}</h4>
          <dl className="shared-library__overview">
            <div>
              <dt>{t("sharing.connection")}</dt>
              <dd>{readError ? t("sharing.lastKnown") : t(`sharing.${folder.status}`)}</dd>
            </div>
            {!readError && (folder.status === "online" || folder.status === "read_only") && (
              <div>
                <dt>{t("sharing.access")}</dt>
                <dd>
                  {folder.status === "online" ? t("sharing.writable") : t("sharing.readonly")}
                </dd>
              </div>
            )}
            {!readError && (
              <div>
                <dt>{t("sharing.cases")}</dt>
                <dd>{t("sharing.reviewCount", { count: conflictCount })}</dd>
              </div>
            )}
          </dl>
          {!readError && folder.preview && folder.proposed_count !== undefined && (
            <p>{t("sharing.proposed", { count: folder.proposed_count })}</p>
          )}
          {!readError && !folder.preview && folder.imported_decisions !== undefined && (
            <p>{t("sharing.imported", { count: folder.imported_decisions })}</p>
          )}
          {!readError && folder.status === "offline" && <p>{t("sharing.offlineHint")}</p>}
          {!readError && folder.status === "read_only" && <p>{t("sharing.readHint")}</p>}
          {!readError && folder.error && (
            <p className="settings-feedback settings-feedback--error" role="alert">
              {folder.error}
            </p>
          )}
          {folder.source_path && (
            <div className="shared-library__path-actions">
              <small className="shared-library__source-path">{folder.source_path}</small>
              <OpenPathFolder
                path={folder.source_path}
                label={t("sharing.openPhotos")}
                disabled={disabled}
              />
            </div>
          )}
          {savedSyncPath && (
            <div className="shared-library__path-actions">
              <small className="shared-library__source-path">
                <strong>{t("sharing.syncFolder")}</strong> {savedSyncPath}
              </small>
              <OpenPathFolder
                path={savedSyncPath}
                label={t("sharing.openSync")}
                disabled={disabled}
              />
            </div>
          )}
          {parentPath && parentPath !== inputs.source_path && (
            <>
              <p id={`${scope}-parent`}>{parentPath}</p>
              <div className="shared-library__path-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={disabled}
                  aria-describedby={`${scope}-parent`}
                  onClick={() => selectParentFolder(parentPath)}
                >
                  {t("sharing.pickParent")}
                </button>
                <OpenPathFolder
                  path={parentPath}
                  label={t("sharing.openParent")}
                  disabled={disabled}
                />
              </div>
            </>
          )}
        </div>
      )}
      {folder?.linked_paths && folder.linked_paths.length > 0 && (
        <div className="shared-library__status">
          <p>{t("sharing.linkedFolders")}</p>
          <ul className="shared-library__alias-list">
            {folder.linked_paths.map((path) => (
              <li key={path}>
                <span>{path}</span>
                <OpenPathFolder path={path} disabled={disabled} />
                {folderId && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={disabled}
                    onClick={() => setConfirmation({ type: "unlink", path })}
                  >
                    {t("sharing.unlink")}
                    <span className="shared-library__sr-only">
                      {" "}
                      {t("sharing.withPath", { path })}
                    </span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <details ref={editor} open={onCancel ? true : undefined}>
        <summary>
          {configured ? t("sharing.edit") : t("sharing.setup")}
          {folder && (
            <span className="shared-library__sr-only">
              {" "}
              {t("sharing.forPath", { path: folder.source_path })}
            </span>
          )}
        </summary>
        <form
          className="shared-library__form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!canSave) return;
            void save(
              {
                ...inputs,
                folder_id: folderId,
                source_path: inputs.source_path?.trim() || null,
                sync_path: inputs.sync_path?.trim() || null,
                write_enabled: writeAvailable ? inputs.write_enabled === true : undefined,
                initialize_share:
                  writeAvailable &&
                  inputs.write_enabled === true &&
                  inputs.initialize_share === true
                    ? true
                    : undefined,
                share_embeddings:
                  writeAvailable &&
                  analysisAvailable &&
                  inputs.write_enabled === true &&
                  inputs.share_embeddings === true,
              },
              t("sharing.saved"),
            );
          }}
        >
          {folder?.blocked_paths &&
            folder.blocked_paths.length > 0 &&
            folder.source_path === inputs.source_path && (
              <div className="shared-library__status">
                <p>{t("sharing.excluded")}</p>
                <ul className="shared-library__alias-list">
                  {folder.blocked_paths.map((path) => (
                    <li key={path}>
                      <span>{path}</span>
                      <OpenPathFolder path={path} disabled={disabled} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          <p>{t("sharing.instructions")}</p>
          {(
            [
              ["source_path", t("sharing.photoFolder"), t("sharing.photosHint")],
              ["sync_path", t("sharing.optionalSync"), t("sharing.syncHint")],
            ] as const
          ).map(([field, label, help]) => {
            const isSource = field === "source_path";
            const effectivePath =
              inputs[field]?.trim() || (isSource ? null : inputs.source_path?.trim());
            const savedPath = isSource ? folder?.source_path : savedSyncPath;
            return (
              <div key={field} className="shared-library__path">
                <label className="settings-field">
                  <span>{label}</span>
                  <input
                    ref={isSource ? sourceInput : undefined}
                    className="settings-number-input settings-text-input"
                    value={inputs[field] ?? ""}
                    disabled={disabled}
                    required={isSource}
                    autoComplete="off"
                    spellCheck={false}
                    aria-describedby={`${scope}-${field}`}
                    onChange={(event) => changePath(field, event.target.value)}
                  />
                </label>
                <div className="shared-library__path-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={disabled}
                    onClick={(event) => void browse(field, event.currentTarget)}
                  >
                    {browsingField === field
                      ? t("sharing.opening")
                      : isSource
                        ? t("sharing.choosePhotos")
                        : t("sharing.chooseSync")}
                  </button>
                  {effectivePath !== savedPath && (
                    <OpenPathFolder
                      path={effectivePath}
                      label={isSource ? t("sharing.openPhotos") : t("sharing.openSync")}
                      disabled={disabled}
                    />
                  )}
                </div>
                <p id={`${scope}-${field}`}>
                  {help} {t("sharing.typePath")}
                </p>
              </div>
            );
          })}
          <p>{t("sharing.privacy")}</p>
          {writeAvailable && (
            <>
              <label className="shared-library__toggle">
                <input
                  type="checkbox"
                  checked={inputs.write_enabled === true}
                  aria-describedby={`${scope}-write`}
                  disabled={disabled}
                  onChange={(event) =>
                    setConfigDraft({
                      ...inputs,
                      write_enabled: event.target.checked,
                      initialize_share: false,
                      share_embeddings: false,
                      assist_paused: false,
                    })
                  }
                />
                {t("sharing.allowWrite")}
              </label>
              <p id={`${scope}-write`}>{t("sharing.writeHint")}</p>
              {inputs.write_enabled === true && (
                <label className="shared-library__toggle">
                  <input
                    type="checkbox"
                    checked={inputs.initialize_share === true}
                    disabled={disabled}
                    onChange={(event) =>
                      setConfigDraft({ ...inputs, initialize_share: event.target.checked })
                    }
                  />
                  {t("sharing.initialize")}
                </label>
              )}
              {inputs.write_enabled === true && analysisAvailable && (
                <>
                  <label className="shared-library__toggle">
                    <input
                      type="checkbox"
                      checked={inputs.share_embeddings === true}
                      disabled={disabled}
                      aria-describedby={`${scope}-analysis`}
                      onChange={(event) =>
                        setConfigDraft({
                          ...inputs,
                          share_embeddings: event.target.checked,
                          assist_paused: false,
                        })
                      }
                    />
                    {t("sharing.shareFeatures")}
                  </label>
                  <p id={`${scope}-analysis`}>{t("sharing.featuresHint")}</p>
                  {inputs.share_embeddings && (
                    <label className="shared-library__toggle">
                      <input
                        type="checkbox"
                        checked={inputs.assist_paused === true}
                        disabled={disabled}
                        aria-describedby={`${scope}-assist`}
                        onChange={(event) =>
                          setConfigDraft({ ...inputs, assist_paused: event.target.checked })
                        }
                      />
                      {t("sharing.pauseAssist")}
                    </label>
                  )}
                  {inputs.share_embeddings && (
                    <p id={`${scope}-assist`}>{t("sharing.assistHint")}</p>
                  )}
                </>
              )}
            </>
          )}
          {configured && (
            <label className="shared-library__toggle">
              <input
                type="checkbox"
                checked={inputs.paused}
                disabled={disabled}
                onChange={(event) => setConfigDraft({ ...inputs, paused: event.target.checked })}
              />
              {t("sharing.pauseSync")}
            </label>
          )}
          <div className="settings-actions">
            <button type="submit" className="primary-button" disabled={disabled || !canSave}>
              {t("sharing.save")}
            </button>
            {configured && (
              <button
                type="button"
                className="secondary-button"
                disabled={disabled}
                onClick={() => setConfirmation({ type: "disable" })}
              >
                {t("sharing.disable")}
              </button>
            )}
            {onCancel && (
              <button
                type="button"
                className="secondary-button"
                disabled={disabled}
                onClick={onCancel}
              >
                {t("sharing.cancel")}
              </button>
            )}
          </div>
          {draft && (
            <p className="settings-save-state settings-save-state--pending" role="status">
              {t("sharing.applyHint")}
            </p>
          )}
        </form>
      </details>
      {confirmation?.type === "unlink" && (
        <ConfirmActionDialog
          title={t("sharing.unlinkTitle")}
          confirmLabel={t("sharing.unlink")}
          returnFocusRef={heading}
          onClose={() => setConfirmation(null)}
          onConfirm={() =>
            save(
              { folder_id: folderId, remove_linked_path: confirmation.path },
              t("sharing.unlinked"),
              { keepDraft: true, focusSection: true, surfaceDialogError: true },
            )
          }
          errorMessage={t("sharing.unlinkFailed")}
        >
          <p>{t("sharing.unlinkCopy", { path: confirmation.path })}</p>
        </ConfirmActionDialog>
      )}
      {confirmation?.type === "disable" && (
        <ConfirmActionDialog
          title={t("sharing.disableTitle")}
          confirmLabel={t("sharing.disable")}
          returnFocusRef={heading}
          onClose={() => setConfirmation(null)}
          onConfirm={() =>
            save(
              {
                folder_id: folderId,
                source_path: null,
                sync_path: null,
                paused: false,
                share_embeddings: false,
                write_enabled: writeAvailable ? false : undefined,
              },
              t("sharing.disabled"),
              { focusSection: true, surfaceDialogError: true },
            )
          }
          errorMessage={t("sharing.disableFailed")}
        >
          <p>{t("sharing.disableCopy", { path: folder?.source_path })}</p>
        </ConfirmActionDialog>
      )}
      {notice && (
        <p className="settings-feedback" role="status">
          {notice}
        </p>
      )}
      {actionError && (
        <p className="settings-feedback settings-feedback--error" role="alert">
          {actionError}
        </p>
      )}
    </div>
  );
}

export default function SharedLibrarySettings({
  controller,
}: {
  controller: SharedLibraryController;
}) {
  const { resource, folders, readError, working, refresh } = controller;
  const { t } = useTranslation("settings");
  const [adding, setAdding] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  if (resource?.available === false || (!resource && !readError)) return null;

  const conflictCount = resource?.conflict_count ?? resource?.conflicts?.length ?? 0;
  const finish = (message: string) => {
    setNotice(message);
    window.requestAnimationFrame(() => heading.current?.focus());
  };

  return (
    <section className="settings-card shared-library" aria-labelledby="shared-library-title">
      <h3 id="shared-library-title" className="settings-card__title" tabIndex={-1} ref={heading}>
        {t("sharing.heading")}
      </h3>
      <p className="settings-card__copy">
        {resource?.preview ? t("sharing.previewHint") : t("sharing.description")}
      </p>
      {readError && (
        <div className="settings-feedback settings-feedback--error">
          <p role="alert">{readError}</p>
          <button
            type="button"
            className="secondary-button"
            disabled={working || browsing}
            onClick={() => void refresh(true)}
          >
            {t("sharing.retry")}
          </button>
        </div>
      )}
      {resource && (
        <>
          {folders.length > 0 && resource.device_name && (
            <p>
              {t("sharing.device")} {resource.device_name}
            </p>
          )}
          {conflictCount > 0 && (
            <a
              className="secondary-button shared-library__review"
              href={navigationHash({ page: "review", reviewView: "shared" })}
            >
              {t("sharing.review", { count: conflictCount })}
            </a>
          )}
          {!folders.length && resource.error && (
            <p className="settings-feedback settings-feedback--error" role="alert">
              {resource.error}
            </p>
          )}
          <div className="shared-library__folders">
            {folders.map((folder) => (
              <SharedFolderEditor
                key={folder.folder_id ?? "legacy"}
                folder={folder}
                resource={resource}
                controller={controller}
                browsing={browsing}
                setBrowsing={setBrowsing}
                heading={heading}
                onSaved={finish}
              />
            ))}
            {(adding || !folders.length) && (
              <SharedFolderEditor
                key="new"
                resource={resource}
                controller={controller}
                browsing={browsing}
                setBrowsing={setBrowsing}
                heading={heading}
                onSaved={(message) => {
                  setAdding(false);
                  finish(message);
                }}
                onCancel={
                  adding
                    ? () => {
                        setAdding(false);
                        window.requestAnimationFrame(() => addButton.current?.focus());
                      }
                    : undefined
                }
              />
            )}
          </div>
          {resource.folders && folders.length > 0 && !adding && (
            <button
              type="button"
              className="secondary-button"
              ref={addButton}
              disabled={working || browsing}
              onClick={() => {
                setNotice(null);
                setAdding(true);
              }}
            >
              {t("sharing.add")}
            </button>
          )}
        </>
      )}
      {working && <p role="status">{t("sharing.saving")}</p>}
      {notice && (
        <p className="settings-feedback" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
