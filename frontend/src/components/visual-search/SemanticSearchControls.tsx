import { Cleanup } from "../setup/ModelPackageControls";
import { useVisualIndexStatus } from "./VisualIndexStatus";
import LoadingStatus from "../shared/LoadingStatus";
import { useState } from "react";
import ConfirmActionDialog from "../shared/ConfirmActionDialog";
import { showActivity } from "../import/activityNavigation";
import SemanticModelActivity from "./SemanticModelActivity";
import {
  cleanupSearchModels,
  clearSemanticSearchIndex,
  downloadSemanticSearchModel,
  updateSemanticSearch,
} from "./semanticSearchApi";
import { useSemanticSearchStatus } from "./useSemanticSearchStatus";
import { visualSearchStatusLabel } from "./visualSearchApi";
import "./visual-search.css";

const number = new Intl.NumberFormat("de-DE");

export default function SemanticSearchControls({
  state,
  allowClear = false,
  combined = false,
  onLeave,
}: {
  state: ReturnType<typeof useSemanticSearchStatus>;
  allowClear?: boolean;
  combined?: boolean;
  onLeave?: () => void;
}) {
  const { status, error, actionError, busy, change, retry, modelActivity } = state;
  const visual = useVisualIndexStatus(allowClear);
  const [confirmClear, setConfirmClear] = useState(false);
  const modelSize = status && number.format(Math.round(status.model_bytes / 1_000_000));
  const modelSetup = status && !combined && (
    <div className="visual-search-dialog__setup">
      <p>
        Einmalig {modelSize} MB für beide Sucharten. GitHub erhält deine IP-Adresse und Abrufdaten.
        Die Fotos bleiben auf dem Face-Manager-Rechner.
      </p>
      <p>Google SigLIP 2 INT8 (Apache 2.0)</p>
      <div className="settings-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => void change(downloadSemanticSearchModel, "download")}
        >
          Modell herunterladen und installieren
        </button>
      </div>
    </div>
  );
  return (
    <>
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" className="secondary-button" onClick={retry}>
            Status erneut laden
          </button>
        </p>
      )}
      {actionError && <p role="alert">{actionError}</p>}
      <SemanticModelActivity activity={modelActivity} />
      {modelActivity?.state === "running" && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            onLeave?.();
            showActivity("library:semantic-model");
          }}
        >
          In Aktivitäten ansehen
        </button>
      )}
      {!status && !error && <LoadingStatus>Die Inhaltssuche wird geladen …</LoadingStatus>}
      {status && !status.model_installed && (
        <>
          {status.model_health === "damaged" && (
            <p role="alert">Das Suchmodell ist beschädigt. Installiere das Modellpaket erneut.</p>
          )}
          {modelSetup}
        </>
      )}
      {status?.model_installed && status.cleanup_available && (allowClear || combined) && (
        <Cleanup
          label="Alte Suchdaten entfernen"
          description={`Die alten Suchdateien (${number.format(Math.ceil((status.legacy_bytes ?? 0) / 1e6))} MB) werden gelöscht. Fotos und neuer Index bleiben erhalten.`}
          busy={busy}
          remove={() => change(cleanupSearchModels)}
        />
      )}
      {status?.model_installed && !combined && (
        <>
          <p>
            {modelSize} MB Modell ·{" "}
            {status.enabled
              ? `${number.format(status.indexed)} von ${number.format(status.total)} Fotos erfasst`
              : "Inhaltssuche ausgeschaltet"}
          </p>
          {status.enabled && <p role="status">{visualSearchStatusLabel(status)}</p>}
          <div className="settings-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void change(() => updateSemanticSearch({ enabled: !status.enabled }))}
            >
              {status.enabled ? "Inhaltssuche deaktivieren" : "Inhaltssuche aktivieren"}
            </button>
            {status.enabled && (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => void change(() => updateSemanticSearch({ paused: !status.paused }))}
              >
                {status.paused ? "Inhaltsanalyse fortsetzen" : "Inhaltsanalyse pausieren"}
              </button>
            )}
            {status.shared_index && <p>Eine Pause gilt für beide Sucharten.</p>}
            {allowClear &&
              (status.shared_index && visual.status?.enabled ? (
                <p>Deaktiviere zuerst die Bildsuche, um den gemeinsamen Index zu löschen.</p>
              ) : (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy || status.indexed === 0}
                  onClick={() => setConfirmClear(true)}
                >
                  Inhaltsindex löschen
                </button>
              ))}
          </div>
        </>
      )}
      {confirmClear && (
        <ConfirmActionDialog
          title="Inhaltsindex löschen?"
          confirmLabel="Inhaltsindex löschen"
          onClose={() => setConfirmClear(false)}
          onConfirm={async () => {
            if (!(await change(clearSemanticSearchIndex)))
              throw new Error("Der Inhaltsindex konnte nicht gelöscht werden.");
          }}
        >
          Die lokal gespeicherten Merkmale für die Inhaltssuche werden gelöscht.
        </ConfirmActionDialog>
      )}
    </>
  );
}
