import { semanticModelProgress } from "../visual-search/semanticModelProgress";
import { useModelSetup } from "./useModelSetup";
import "./model-setup.css";

export default function ModelSetupAction() {
  const setup = useModelSetup();
  return <SearchSetupAction setup={setup} />;
}

export function SearchSetupAction({ setup }: { setup: ReturnType<typeof useModelSetup> }) {
  const { semantic, index, ready, busy, loading, error, start, retry } = setup;
  const bytes = semantic.status?.model_installed === false ? semantic.status.model_bytes : 0;
  const paused = index.status?.paused || semantic.status?.paused;
  const activity = semantic.modelActivity;
  return (
    <div className="search-setup">
      <div>
        <strong role="status">
          {ready ? "Beide Suchen sind aktiviert" : "Bildähnlichkeit und Inhaltssuche"}
        </strong>
        <p>
          Finde ähnliche Fotos mit einem Beispielbild oder suche mit Worten wie „Hund am Strand“.
        </p>
        <p>
          Beide Sucharten nutzen SigLIP 2 und einen gemeinsamen lokalen Index. Den Fortschritt
          siehst du unter „Aktivitäten → Fotoindizes“.
        </p>
        {!ready && paused && <p>Pausierte Analysen werden fortgesetzt.</p>}
        {activity?.state === "running" && (
          <p>Suchmodell · {semanticModelProgress(activity).text}</p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {!ready && (
        <div>
          {loading && error ? (
            <button type="button" className="secondary-button" onClick={retry}>
              Status erneut laden
            </button>
          ) : (
            <button
              type="button"
              className="primary-button"
              disabled={busy || loading}
              onClick={() => void start()}
            >
              {busy
                ? "Einrichtung läuft …"
                : loading
                  ? "Status wird geprüft …"
                  : bytes
                    ? "Suchmodell laden und aktivieren"
                    : "Beide Suchen aktivieren"}
            </button>
          )}
          {!busy && !loading && bytes > 0 && (
            <p>
              ca. {Math.round(bytes / 1_000_000)} MB · GitHub erhält deine IP-Adresse und
              Abrufdaten.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
