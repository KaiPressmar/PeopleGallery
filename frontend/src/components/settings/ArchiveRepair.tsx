import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import { usePersonName } from "../../utils/personNames";
import { useModalFocus } from "../../hooks/useModalFocus";
import { faceCropUrl } from "../../utils/api";
import { beginOperationActivity } from "../import/operationActivity";
import OperationActivityLink from "../import/OperationActivityLink";
import {
  addArchiveRepairSnapshot,
  applyArchiveRepair,
  inspectArchiveRepair,
  undoArchiveRepair,
  type ArchiveRepairCandidate,
  type ArchiveRepairPreview,
} from "../../utils/libraryMaintenance";
import "./LibraryMaintenance.css";

const PAGE_SIZE = 24;

function Confirmation({
  undo,
  count,
  onClose,
  onConfirm,
}: {
  undo: boolean;
  count: number;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation("settings");
  const dialog = useRef<HTMLElement>(null);
  useModalFocus(dialog, onClose);
  const amount = t("archive.faces", { count });
  return (
    <div className="modal-backdrop">
      <section
        ref={dialog}
        className="settings-card library-maintenance-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-repair-confirm-heading"
      >
        <h2 id="archive-repair-confirm-heading">
          {undo ? t("archive.undoTitle") : t("archive.discardTitle")}
        </h2>
        <p>{undo ? t("archive.undoCopy", { amount }) : t("archive.discardCopy", { amount })}</p>
        <div className="settings-actions">
          <button type="button" className="secondary-button" data-initial-focus onClick={onClose}>
            {t("archive.cancel")}
          </button>
          <button type="button" className="primary-button" onClick={onConfirm}>
            {undo ? t("archive.undoAction") : t("archive.discardAction")}
          </button>
        </div>
      </section>
    </div>
  );
}

function RepairCandidate({
  candidate,
  busy,
  selected,
  onChange,
}: {
  candidate: ArchiveRepairCandidate;
  busy: boolean;
  selected: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t, i18n } = useTranslation("settings");
  const [photo, setPhoto] = useState<"loading" | "ready" | "missing">("loading");
  const { label: shortName, fullName } = usePersonName(candidate.person_name);
  return (
    <label className="archive-repair-face">
      <input
        type="checkbox"
        disabled={busy || photo !== "ready"}
        checked={selected}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {photo !== "missing" && (
        <img
          loading="lazy"
          src={faceCropUrl(candidate.face_id)}
          alt=""
          onLoad={() => setPhoto("ready")}
          onError={() => {
            setPhoto("missing");
            onChange(false);
          }}
        />
      )}
      <span>
        <strong title={fullName !== shortName ? fullName : undefined}>{shortName}</strong>
        {candidate.photo_filename && <small>{candidate.photo_filename}</small>}
        <small>
          {t("archive.previously")}{" "}
          {candidate.restore_status === "unknown_person"
            ? t("archive.unknown")
            : t("archive.notFace")}
        </small>
        <small>
          {candidate.source_name.startsWith("registered-")
            ? t("archive.addedOn")
            : t("archive.backupFrom")}{" "}
          {new Date(candidate.source_date).toLocaleDateString(i18n.language, {
            dateStyle: "medium",
          })}
        </small>
        {photo === "missing" && <small>{t("archive.missing")}</small>}
      </span>
    </label>
  );
}

export default function ArchiveRepair({ active }: { active: boolean }) {
  const { t } = useTranslation("settings");
  const [preview, setPreview] = useState<ArchiveRepairPreview>();
  const [selected, setSelected] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [confirmation, setConfirmation] = useState<"apply" | "undo">();
  const [phase, setPhase] = useState<"inspect" | "apply" | "undo" | "add">();
  const [feedback, setFeedback] = useState<{
    text: string;
    error?: boolean;
    previewFailed?: boolean;
  }>();
  const [activityId, setActivityId] = useState<string>();
  const busy = phase !== undefined;
  const inFlight = useRef(false);
  const snapshotInput = useRef<HTMLInputElement>(null);
  const [scanNumber, setScanNumber] = useState(0);

  const run = async (action: "inspect" | "apply" | "undo", file?: File) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPhase(file ? "add" : action);
    setFeedback(undefined);
    setActivityId(undefined);
    setConfirmation(undefined);
    let success = "";
    try {
      if (file) {
        await addArchiveRepairSnapshot(file);
        success = t("archive.added");
      }
      if (action === "apply") {
        const batch = await applyArchiveRepair(selected);
        success = t("archive.discarded", { count: batch.count });
      }
      if (action === "undo" && preview?.latest_batch) {
        await undoArchiveRepair(preview.latest_batch.batch_id);
        success = t("archive.undone");
      }
      if (success) setFeedback({ text: success });
    } catch (error) {
      const unknown =
        (action === "apply" || action === "undo") &&
        (error instanceof TypeError || error instanceof SyntaxError);
      if (unknown) {
        setSelected([]);
        setPreview(undefined);
        setFeedback({
          error: true,
          previewFailed: true,
          text: t("archive.unclear"),
        });
      } else {
        setFeedback({
          error: true,
          text: error instanceof Error ? error.message : t("archive.failed"),
        });
      }
      inFlight.current = false;
      setPhase(undefined);
      return;
    }

    setPhase("inspect");
    setSelected([]);
    setPreview(undefined);
    const activity = beginOperationActivity({
      title: t("archive.activity"),
      summary: t("archive.comparing"),
      target: { page: "settings", settingsSection: "archivkorrektur" },
      linkLabel: t("archive.view"),
    });
    setActivityId(activity.id);
    try {
      const next = await inspectArchiveRepair();
      setPreview(next);
      setScanNumber((number) => number + 1);
      setVisibleCount(PAGE_SIZE);
      activity.complete(t("archive.compared", { count: next.checked_backups }));
    } catch (error) {
      const reason = error instanceof Error ? error.message : t("archive.checkFailed");
      const explanation = success
        ? t("archive.reloadFailed", { success })
        : t("archive.loadFailed");
      activity.fail(explanation);
      setFeedback({ error: true, previewFailed: true, text: `${explanation} ${reason}` });
    } finally {
      inFlight.current = false;
      setPhase(undefined);
    }
  };

  return (
    <section className="settings-card">
      <h3 id="settings-archivkorrektur" tabIndex={-1} className="settings-card__title">
        {t("archive.heading")}
      </h3>
      <p className="settings-card__copy">{t("archive.description")}</p>
      <div className="settings-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => void run("inspect")}
        >
          {phase === "inspect"
            ? t("archive.checking")
            : feedback?.previewFailed
              ? t("archive.retry")
              : t("archive.find")}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => snapshotInput.current?.click()}
        >
          {t("archive.add")}
        </button>
        <input
          ref={snapshotInput}
          type="file"
          hidden
          accept=".sqlite,.sqlite3,.db,application/octet-stream"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void run("inspect", file);
          }}
        />
      </div>
      {phase && phase !== "inspect" && (
        <p role="status">
          {phase === "add"
            ? t("archive.adding")
            : phase === "apply"
              ? t("archive.discarding")
              : t("archive.undoing")}
        </p>
      )}
      {feedback && (
        <p
          className={
            feedback.error ? "settings-feedback settings-feedback--error" : "settings-feedback"
          }
          role={feedback.error ? "alert" : "status"}
        >
          {feedback.text}
        </p>
      )}
      <OperationActivityLink activityId={activityId} />
      {preview && (
        <div className="archive-repair-results">
          <p role="status">
            {t("archive.checked", { count: preview.checked_backups })}
            {preview.automatic_repaired > 0 &&
              " " + t("archive.corrected", { count: preview.automatic_repaired })}
          </p>
          {preview.skipped_conflicts > 0 && (
            <p>{t("archive.conflicts", { count: preview.skipped_conflicts })}</p>
          )}
          {preview.candidates.length === 0 ? (
            <p>{t("archive.none")}</p>
          ) : (
            <>
              <p>{t("archive.select")}</p>
              <div className="archive-repair-faces">
                {preview.candidates.slice(0, visibleCount).map((candidate) => (
                  <RepairCandidate
                    key={`${scanNumber}:${candidate.token}`}
                    candidate={candidate}
                    busy={busy}
                    selected={selected.includes(candidate.token)}
                    onChange={(checked) =>
                      setSelected((values) =>
                        checked
                          ? Array.from(new Set([...values, candidate.token]))
                          : values.filter((token) => token !== candidate.token),
                      )
                    }
                  />
                ))}
              </div>
              <div className="settings-actions">
                {visibleCount < preview.candidates.length && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                  >
                    {t("archive.more")}
                  </button>
                )}
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy || selected.length === 0}
                  onClick={() => setSelected([])}
                >
                  {t("archive.clear")}
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={busy || selected.length === 0}
                  onClick={() => setConfirmation("apply")}
                >
                  {t("archive.discardSelection", { count: selected.length })}
                </button>
              </div>
            </>
          )}
          {preview.truncated && <p>{t("archive.truncated")}</p>}
          {preview.latest_batch && (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => setConfirmation("undo")}
            >
              {t("archive.undoLast")}
            </button>
          )}
        </div>
      )}
      {active && confirmation && (
        <Confirmation
          undo={confirmation === "undo"}
          count={confirmation === "undo" ? (preview?.latest_batch?.count ?? 0) : selected.length}
          onClose={() => setConfirmation(undefined)}
          onConfirm={() => void run(confirmation)}
        />
      )}
    </section>
  );
}
