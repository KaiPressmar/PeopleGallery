import { useTranslation } from "react-i18next";
import { ReleaseSections } from "./ReleaseSections";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchUpdateDownloadState,
  installDownloadedUpdate,
  openUpdateRelease,
  skipUpdate,
  startUpdateDownload,
  type AvailableUpdate,
  type UpdateDownloadState,
} from "../../utils/api";

import { useModalFocus } from "../../hooks/useModalFocus";
import { useUbuntuUpdateOutcome } from "../../hooks/useUbuntuUpdateOutcome";
import UbuntuUpdateOutcome from "./UbuntuUpdateOutcome";

interface Props {
  update: AvailableUpdate;
  onClose: () => void;
  onSkip: () => void;
}

function formatBytes(value?: number | null): string {
  if (!value) return "0 MB";
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

const UpdateAvailableModal: React.FC<Props> = ({ update, onClose, onSkip }) => {
  const { t: copy } = useTranslation("workspace");

  const [downloadState, setDownload] = useState<UpdateDownloadState>({ status: "idle" });
  const [confirmInstall, setConfirmInstall] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const downloadRequest = useRef(0);
  const version = update.latest_version ?? "";
  const download = downloadState.version === version ? downloadState : { status: "idle" as const };
  const isLinux = update.build_variant === "linux";
  const canDownload = update.can_install && update.download_available;
  const isDownloading = download.status === "downloading";
  const ubuntuOutcome = useUbuntuUpdateOutcome(isLinux, version);

  useEffect(() => {
    if (!canDownload) return;
    let active = true;
    const request = downloadRequest.current;
    void fetchUpdateDownloadState()
      .then((state) => {
        if (active && request === downloadRequest.current) setDownload(state);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [canDownload, version]);

  useEffect(() => {
    if (!isDownloading) return;
    let active = true;
    let timer: number;
    const poll = async () => {
      try {
        const state = await fetchUpdateDownloadState();
        if (!active) return;
        setDownload(state);
        if (state.status !== "downloading" || state.version !== version) return;
      } catch {
        // Keep polling after transient connection errors.
      }
      if (active) timer = window.setTimeout(poll, 750);
    };
    timer = window.setTimeout(poll, 750);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isDownloading, version]);

  const dialogRef = useRef<HTMLElement>(null);
  useModalFocus(dialogRef, onClose, !busy);

  const progress = useMemo(() => {
    if (!download.total_bytes || !download.downloaded_bytes) return null;
    return Math.min(100, Math.round((download.downloaded_bytes / download.total_bytes) * 100));
  }, [download.downloaded_bytes, download.total_bytes]);

  const handleDownload = async () => {
    downloadRequest.current += 1;
    setBusy(true);
    setError(null);
    try {
      setDownload(await startUpdateDownload(version));
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : copy("downloadFailed"));
    } finally {
      setBusy(false);
    }
  };

  const handleInstall = async () => {
    setBusy(true);
    setError(null);
    try {
      await installDownloadedUpdate(version);
    } catch (installError) {
      // Revalidation can invalidate a cached installer and make it downloadable again.
      await fetchUpdateDownloadState()
        .then(setDownload)
        .catch(() => undefined);
      setBusy(false);
      setConfirmInstall(false);
      setError(installError instanceof Error ? installError.message : copy("updateFailed"));
    }
  };

  const handleSkip = async () => {
    setBusy(true);
    setError(null);
    try {
      await skipUpdate(version);
      onSkip();
    } catch (skipError) {
      setError(skipError instanceof Error ? skipError.message : copy("couldntSkipThisVersion"));
      setBusy(false);
    }
  };

  const handleOpenRelease = async () => {
    setError(null);
    try {
      await openUpdateRelease(version);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : copy("githubIsUnavailable"));
    }
  };

  return (
    <div
      className="modal-backdrop update-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="update-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
      >
        <header className="update-modal__header">
          <div>
            <span className="update-modal__eyebrow">{copy("newVersionAvailable")}</span>
            <h2 id="update-title">PeopleGallery {version}</h2>
            <p>
              {copy("installedVersion")} {update.current_version}
              {update.build_variant && ` · ${update.build_variant.toUpperCase()}`}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-button"
            onClick={onClose}
            aria-label={copy("closeUpdateNotice")}
          >
            ×
          </button>
        </header>

        <div className="update-modal__content">
          <ReleaseSections sections={update.sections ?? []} />

          {download.status === "downloading" && (
            <div className="update-download" role="status">
              <div>
                <strong>{copy("downloadingUpdate")}</strong>
                <span>
                  {progress === null ? formatBytes(download.downloaded_bytes) : `${progress} %`}
                </span>
              </div>
              <progress
                value={download.downloaded_bytes ?? 0}
                max={download.total_bytes ?? undefined}
              />
            </div>
          )}
          {download.status === "ready" && (
            <div className="update-download update-download--ready" role="status">
              <strong>{copy("updateDownloadedAndVerified")}</strong>
              <span>
                {download.installer_name} · {formatBytes(download.total_bytes)}
              </span>
            </div>
          )}
          {(error || (download.status === "error" && download.error)) && (
            <div className="update-modal__error" role="alert">
              {error || download.error}
            </div>
          )}
          <UbuntuUpdateOutcome result={ubuntuOutcome} />

          {confirmInstall && (
            <div className="update-confirm">
              <strong>{copy("startTheUpdateNow")}</strong>
              <p>
                {isLinux
                  ? copy("faceManagerWillCloseFollowTheInstructions")
                  : copy("faceManagerWillCloseAndTheInstaller")}
              </p>
              <div className="update-confirm__actions">
                <button
                  type="button"
                  className="settings-text-button"
                  onClick={() => setConfirmInstall(false)}
                  disabled={busy}
                >
                  {copy("cancel")}
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={handleInstall}
                  disabled={busy}
                >
                  {busy ? copy("starting") : copy("closeFaceManagerAndInstall")}
                </button>
              </div>
            </div>
          )}
        </div>

        {!confirmInstall && (
          <footer className="update-modal__footer">
            <div className="update-modal__secondary-actions">
              <button
                type="button"
                className="settings-text-button"
                onClick={handleSkip}
                disabled={busy || download.status === "downloading"}
              >
                {copy("skipThisVersion")}
              </button>
              <button type="button" className="settings-text-button" onClick={onClose}>
                {copy("later")}
              </button>
              <button type="button" className="settings-text-button" onClick={handleOpenRelease}>
                {copy("openGitHub")}
              </button>
            </div>
            {canDownload ? (
              download.status === "ready" ? (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setConfirmInstall(true)}
                >
                  {copy("installUpdate")}
                </button>
              ) : (
                <button
                  type="button"
                  className="primary-button"
                  onClick={handleDownload}
                  disabled={busy || isDownloading}
                >
                  {isDownloading
                    ? copy("downloading")
                    : download.status === "error"
                      ? copy("downloadAgain")
                      : copy("downloadUpdate")}
                </button>
              )
            ) : (
              <span className="update-modal__availability">
                {isLinux && update.download_available
                  ? copy("downloadTheUbuntuPackageFromGitHubClose")
                  : copy("openTheReleasePageToDownloadThis")}
              </span>
            )}
          </footer>
        )}
      </section>
    </div>
  );
};

export default UpdateAvailableModal;
