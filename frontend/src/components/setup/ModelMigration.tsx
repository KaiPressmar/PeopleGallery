import { useEffect, useRef } from "react";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { useModelPackage } from "./useModelPackage";
import { useModelSetup } from "./useModelSetup";
import { downloadSemanticSearchModel } from "../visual-search/semanticSearchApi";
import type { ModelPackage } from "./useModelPackage";

type Setup = ReturnType<typeof useModelSetup>;

export function existingLibrary(face: ModelPackage, setup: Setup) {
  return Boolean(
    face.migration?.existing ||
    face.migration?.required ||
    setup.semantic.status?.migration_required ||
    setup.index.status?.migration_required,
  );
}

// Upgrades retain the selected modes and pause state. The download endpoint
// wakes the current index without enabling a previously disabled feature.
export function ModelMigration({
  face,
  setup,
  onClose,
}: {
  face: ModelPackage;
  setup: Setup;
  onClose: () => void;
}) {
  const { setPreference } = useUiPreferences();
  const { index, semantic } = setup;
  const needsFace =
    face.installed === false &&
    (face.buffalo_installed || (face.migration?.required && face.migration.pending > 0));
  const needsSearch =
    semantic.status?.model_installed === false &&
    (semantic.status.enabled || index.status?.enabled);
  if (!needsFace && !needsSearch) return null;
  const bytes =
    (needsFace ? 39000000 : 0) + (needsSearch ? (semantic.status?.model_bytes ?? 377366538) : 0);
  const busy = face.busy || setup.busy;
  const error = (needsFace && face.error) || (needsSearch && semantic.actionError);
  const feature = needsFace
    ? needsSearch
      ? "Gesichtserkennung und Fotosuche"
      : "Gesichtserkennung"
    : "Fotosuche";
  return (
    <aside className="model-upgrade" aria-label="Modelle aktualisieren">
      <div>
        <strong>{feature} aktualisieren</strong>
        <p role="status">
          {busy
            ? "Download läuft im Hintergrund."
            : "Fehlende Modelle automatisch von GitHub laden · jetzt ca. " +
              Math.round(bytes / 1e6) +
              " MB. Deine Fotos bleiben auf diesem Gerät."}
        </p>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="settings-actions">
        {!busy && (
          <button
            className="primary-button"
            type="button"
            onClick={() => {
              setPreference(
                "automatic_model_downloads",
                needsFace ? (needsSearch ? "all" : "face") : "search",
              );
              if (needsFace) void face.install();
              if (needsSearch) void semantic.change(downloadSemanticSearchModel, "download");
            }}
          >
            {error ? "Erneut versuchen" : "Automatisch aktualisieren"}
          </button>
        )}
        <button className="secondary-button" type="button" onClick={onClose}>
          {busy ? "Ausblenden" : "Später"}
        </button>
      </div>
    </aside>
  );
}

// One attempt per launch. Do not retry failed transfers in a polling loop or
// turn a disabled search back on. A status failure never means "missing".
export function AutomaticModelDownloads() {
  const {
    values: { automatic_model_downloads: policy },
  } = useUiPreferences();
  const face = useModelPackage("face");
  const { semantic, index } = useModelSetup();
  const checked = useRef(false);
  useEffect(() => {
    if (
      checked.current ||
      !semantic.status ||
      !index.status ||
      face.installed === undefined ||
      face.readError ||
      semantic.error ||
      index.error
    )
      return;
    checked.current = true;
    if ((policy === "all" || policy === "face") && !face.installed && !face.busy)
      void face.install();
    if (
      (policy === "all" || policy === "search") &&
      !semantic.busy &&
      !semantic.status.model_operation &&
      semantic.status.model_health === "missing" &&
      (semantic.status.enabled || index.status.enabled)
    )
      void semantic.change(downloadSemanticSearchModel, "download");
  }, [policy, face, index, semantic]);
  return null;
}

export function ModelDownloadSettings() {
  const { values, setPreference } = useUiPreferences();
  return (
    <section className="settings-card">
      <label className="settings-card__title" htmlFor="model-download-policy">
        Fehlende Modelle beim Start laden
      </label>
      <select
        id="model-download-policy"
        value={values.automatic_model_downloads}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "off" || value === "all" || value === "search" || value === "face")
            setPreference("automatic_model_downloads", value);
        }}
      >
        <option value="off">Nur manuell</option>
        <option value="all">Fotosuche und Gesichtserkennung</option>
        <option value="search">Nur Fotosuche</option>
        <option value="face">Nur Gesichtserkennung</option>
      </select>
      <p className="settings-card__copy">
        Die Dateien kommen von GitHub. Deine Fotos bleiben auf diesem Gerät. Eine ausgeschaltete
        Suche bleibt aus.
      </p>
    </section>
  );
}
