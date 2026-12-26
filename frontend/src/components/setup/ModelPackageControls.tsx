import { useRef, useState } from "react";
import { showActivity } from "../import/activityNavigation";
import LoadingStatus from "../shared/LoadingStatus";
import { modelPackageActivityId, modelPackageProgress } from "./modelPackageActivity";
import type { ModelPackage } from "./useModelPackage";
import "./model-setup.css";

function PackageStatus({ model, onLeave }: { model: ModelPackage; onLeave?: () => void }) {
  const operation = model.operation;
  const progress =
    operation?.state === "running" && !model.readError
      ? modelPackageProgress(operation)
      : undefined;
  return (
    <>
      {model.error && (
        <p role="alert">
          {model.error}{" "}
          {(model.installed === undefined || model.readError) && (
            <button type="button" className="secondary-button" onClick={model.retry}>
              Status erneut laden
            </button>
          )}
        </p>
      )}
      {progress && (
        <>
          <LoadingStatus>{progress.label}</LoadingStatus>
          {progress.transfer && <p>{progress.transfer}</p>}
          {progress.percent !== null && (
            <progress max={100} value={progress.percent} aria-label="Modellübertragung" />
          )}
        </>
      )}
      {model.pending && !operation && !model.error && (
        <LoadingStatus>Modelleinrichtung wird gestartet …</LoadingStatus>
      )}
      {model.installed === undefined && !model.busy && !model.error && (
        <LoadingStatus>Modellstatus wird geprüft …</LoadingStatus>
      )}
      {model.installed && !model.busy && <p role="status">Modell installiert.</p>}
      {operation?.state === "running" && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            onLeave?.();
            showActivity(modelPackageActivityId(operation));
          }}
        >
          In Aktivitäten ansehen
        </button>
      )}
    </>
  );
}

function OfflineFacePackage({ model }: { model: ModelPackage }) {
  const [file, setFile] = useState<File>();
  const input = useRef<HTMLInputElement>(null);
  const base =
    "https://media.githubusercontent.com/media/opencv/opencv_zoo/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/";
  return (
    <details className="model-package-import">
      <summary>OpenCV offline installieren</summary>
      <p>
        Lade auf einem anderen Gerät{" "}
        <a
          href={base + "face_detection_yunet/face_detection_yunet_2026may.onnx"}
          target="_blank"
          rel="noreferrer"
        >
          YuNet
        </a>{" "}
        und{" "}
        <a
          href={base + "face_recognition_sface/face_recognition_sface_2021dec.onnx"}
          target="_blank"
          rel="noreferrer"
        >
          SFace
        </a>{" "}
        herunter. Packe beide Dateien mit ihren ursprünglichen Namen direkt in ein ZIP-Archiv.
      </p>
      <div className="model-package-fields">
        <label>
          OpenCV (ZIP)
          <input
            ref={input}
            type="file"
            accept=".zip,application/zip"
            disabled={model.busy}
            onChange={(event) => setFile(event.currentTarget.files?.[0])}
          />
        </label>
        <div>
          <button
            type="button"
            className="secondary-button"
            disabled={!file?.size || model.busy}
            onClick={async () => {
              if (file?.size && (await model.install(file))) {
                if (input.current) input.current.value = "";
                setFile(undefined);
              }
            }}
          >
            OpenCV importieren
          </button>
        </div>
      </div>
    </details>
  );
}

export function Cleanup({
  label,
  description,
  busy,
  remove,
}: {
  label: string;
  description: string;
  busy: boolean;
  remove: () => Promise<boolean>;
}) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <div>
      <p>{description}</p>
      <div className="settings-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={async () => {
            if (await remove()) setConfirm(false);
          }}
        >
          Jetzt entfernen
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => setConfirm(false)}
        >
          Abbrechen
        </button>
      </div>
    </div>
  ) : (
    <div>
      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={() => setConfirm(true)}
      >
        {label}
      </button>
    </div>
  );
}

export function FaceModelSetup({
  model,
  allowReplacement = false,
  combined = false,
  onLeave,
}: {
  model: ModelPackage;
  allowReplacement?: boolean;
  combined?: boolean;
  onLeave?: () => void;
}) {
  const migration = model.migration;
  return (
    <>
      <PackageStatus model={model} onLeave={onLeave} />
      {model.installed !== undefined && (
        <>
          <p>
            {combined
              ? "OpenCV · YuNet und SFace"
              : "OpenCV erkennt Gesichter mit YuNet (MIT) und vergleicht sie mit SFace (Apache 2.0) lokal auf dem Prozessor."}
          </p>
          {!model.installed && !combined && (
            <div className="settings-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={model.busy}
                onClick={() => void model.install()}
              >
                OpenCV herunterladen
              </button>
              <span>ca. 39 MB von GitHub</span>
            </div>
          )}
          {model.installed && migration?.required && !migration.complete && (
            <p role="status">
              Noch zu prüfen: {migration.pending.toLocaleString("de-DE")}{" "}
              {migration.pending === 1 ? "Gesicht" : "Gesichter"}. Verbinde alle Speicherorte mit
              Originalen.
            </p>
          )}
          {model.installed && migration && migration.unavailable > 0 && (
            <p role="status">
              Ohne eindeutigen Vergleich: {migration.unavailable.toLocaleString("de-DE")}. Die
              Zuordnungen bleiben erhalten.
            </p>
          )}
          {(!model.installed || allowReplacement) && <OfflineFacePackage model={model} />}
          {model.legacy_cleanup_available &&
            model.installed &&
            migration?.complete &&
            !migration.pending && (
              <Cleanup
                label="Alte Gesichtsmodelle entfernen"
                description="Nur die bisherigen, von Face Manager verwalteten Modelldateien werden gelöscht. Deine Fotos und Zuordnungen bleiben erhalten."
                busy={model.busy}
                remove={model.cleanup}
              />
            )}
        </>
      )}
    </>
  );
}
