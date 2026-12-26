import { useEffect, useRef, useState } from "react";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { useModalFocus } from "../../hooks/useModalFocus";
import SemanticSearchControls from "../visual-search/SemanticSearchControls";
import { useModelSetup } from "./useModelSetup";
import { ModelMigration, existingLibrary } from "./ModelMigration";
import "./model-setup.css";
import {
  updateVisualSearchSettings,
  visualSearchStatusLabel,
} from "../visual-search/visualSearchApi";
import { FaceModelSetup } from "./ModelPackageControls";
import { useModelPackage } from "./useModelPackage";

export default function InitialModelSetup({ onDismiss }: { onDismiss: (defer: boolean) => void }) {
  const { values, setPreference } = useUiPreferences();
  const [repair, setRepair] = useState(false);
  const face = useModelPackage("face");
  const setup = useModelSetup();
  const { semantic, index } = setup;
  const [visualError, setVisualError] = useState("");
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLElement>(null);

  const [choseSetup, setChoseSetup] = useState(false);
  const migration = !choseSetup && existingLibrary(face, setup);
  const needsSetup = face.installed === false || semantic.status?.model_installed === false;
  const known = face.installed !== undefined && Boolean(semantic.status && index.status);
  const [automatic, setAutomatic] = useState<"search" | "all">();
  const ready = Boolean(face.installed && setup.ready);
  useEffect(() => {
    if (!migration && known && needsSetup) setOpen(true);
  }, [migration, known, needsSetup]);
  useEffect(() => {
    if (automatic && (ready || (automatic === "search" && setup.ready))) onDismiss(false);
  }, [automatic, ready, setup.ready, onDismiss]);
  const onClose = () => onDismiss(migration || Boolean(face.readError || semantic.error));
  useModalFocus(dialog, onClose, true, open && !migration);
  if (
    migration &&
    known &&
    !face.installed &&
    !face.buffalo_installed &&
    face.migration?.existing &&
    !face.migration.pending &&
    !semantic.status?.model_installed &&
    !semantic.status?.enabled &&
    !index.status?.enabled
  ) {
    return (
      <aside className="model-upgrade" aria-label="Fotosuche entdecken">
        <strong>Fotos leichter finden</strong>
        <p>Suche mit Worten, einem ähnlichen Bild oder nach Personen.</p>
        <div className="settings-actions">
          <button type="button" className="primary-button" onClick={() => setChoseSetup(true)}>
            Einrichten
          </button>
          <button type="button" className="secondary-button" onClick={() => onDismiss(false)}>
            Schließen
          </button>
        </div>
      </aside>
    );
  }
  if (migration)
    return known ? <ModelMigration face={face} setup={setup} onClose={onClose} /> : null;
  if (!open) return null;
  const searchBytes = semantic.status?.model_installed
    ? 0
    : (semantic.status?.model_bytes ?? 377366538);
  const bytes = searchBytes + (face.installed ? 0 : face.downloadBytes);
  const offerRepair = values.automatic_model_downloads === "off";
  function start(mode: "search" | "all") {
    setAutomatic(mode);
    if (offerRepair && repair)
      setPreference("automatic_model_downloads", setup.ready ? "face" : mode);
    if (mode === "all" && !face.installed) void face.install();
    if (!setup.ready) void setup.start();
  }
  const busy = setup.busy || face.busy;
  return (
    <div className="modal-backdrop">
      <section
        className="update-modal model-setup"
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-setup-title"
        aria-describedby="model-setup-description"
      >
        <header className="update-modal__header model-setup__header">
          <div>
            <h2 id="model-setup-title">Fotosuche einrichten</h2>
            <p id="model-setup-description">
              Finde ähnliche Fotos oder suche mit Worten wie „Strand im Winter“. Deine Fotos bleiben
              auf diesem Gerät.
            </p>
          </div>
        </header>
        <div className="update-modal__content model-setup__cards">
          {bytes > 0 && <span>Beim Download erhält GitHub deine IP-Adresse und Abrufdaten.</span>}
          {!face.installed && (
            <span>
              Für die Personensuche vergleicht Face Manager Gesichter und speichert ihre Merkmale
              lokal.
            </span>
          )}
          {bytes > 0 && offerRepair && (
            <label className="model-setup-repair">
              <input
                type="checkbox"
                checked={repair}
                disabled={busy}
                onChange={(event) => setRepair(event.currentTarget.checked)}
              />
              Fehlende Dateien künftig automatisch laden
            </label>
          )}
          <div className="settings-actions">
            {!setup.ready && (
              <button
                type="button"
                className="primary-button"
                disabled={busy || setup.loading}
                onClick={() => start("search")}
              >
                Fotosuche einrichten{searchBytes > 0 && ` · ${Math.round(searchBytes / 1e6)} MB`}
              </button>
            )}
            {!face.installed && (
              <button
                type="button"
                className={setup.ready ? "primary-button" : "secondary-button"}
                disabled={busy || setup.loading}
                onClick={() => start("all")}
              >
                {setup.ready ? "Personen einrichten" : "Fotosuche und Personen einrichten"} ·{" "}
                {Math.round(bytes / 1e6)} MB
              </button>
            )}
          </div>
          {busy && <p role="status">Einrichtung läuft …</p>}
          {setup.ready && !face.installed && <p role="status">Die Fotosuche ist aktiviert.</p>}
          {(face.error || setup.error) && <p role="alert">{face.error || setup.error}</p>}
          <details className="model-setup-options">
            <summary>Funktionen einzeln einrichten</summary>
            <section className="settings-card" aria-label="Ähnliche Fotos">
              <h3 className="settings-card__title">Ähnliche Fotos</h3>
              {!index.status?.model_installed && !semantic.status?.model_installed && (
                <p>Lade das gemeinsame Suchmodell unter „Fotos nach Inhalt suchen“ herunter.</p>
              )}
              {(index.status?.model_installed || semantic.status?.model_installed) &&
                index.status &&
                (index.status.enabled ? (
                  <p>{visualSearchStatusLabel(index.status)}</p>
                ) : (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={index.busy}
                    onClick={async () => {
                      setVisualError("");
                      try {
                        await index.change(() => updateVisualSearchSettings({ enabled: true }));
                      } catch {
                        setVisualError("Die Bildsuche konnte nicht aktiviert werden.");
                      }
                    }}
                  >
                    Bildsuche aktivieren
                  </button>
                ))}
              {visualError && <p role="alert">{visualError}</p>}
            </section>
            <section className="settings-card" aria-label="Fotos nach Inhalt suchen">
              <h3 className="settings-card__title">Fotos nach Inhalt suchen</h3>
              <SemanticSearchControls state={semantic} onLeave={onClose} />
            </section>
            <section className="settings-card" aria-label="Gesichtserkennung">
              <h3 className="settings-card__title">Gesichtserkennung</h3>
              <FaceModelSetup model={face} onLeave={onClose} />
            </section>
          </details>
        </div>
        <footer className="update-modal__footer model-setup__footer">
          {!ready && <p>Später unter „Einstellungen → Modelle und Suche“.</p>}
          <button type="button" className="secondary-button" data-initial-focus onClick={onClose}>
            {busy
              ? "Im Hintergrund fortfahren"
              : ready || setup.ready
                ? "Fertig"
                : "Später einrichten"}
          </button>
        </footer>
      </section>
    </div>
  );
}
