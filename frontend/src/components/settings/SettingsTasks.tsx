import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "../shared/Icon";
import type { SettingsSection } from "../../utils/navigation";

export const SETTINGS_NAV_ITEMS = [
  "darstellung",
  "modelle",
  "dateinamen",
  "erkennung",
  "updates",
  "daten",
] as const;
export type SettingsTarget =
  | SettingsSection
  | "shared-library-title"
  | "settings-diagnostics"
  | "model-download-policy"
  | "settings-language";
export const settingsIcons: Record<SettingsTarget, IconName> = {
  darstellung: "appearance",
  modelle: "layers",
  dateinamen: "rename",
  erkennung: "people",
  updates: "refresh",
  daten: "storage",
  sicherung: "history",
  speicherorte: "folder",
  "shared-library-title": "globe",
  archivkorrektur: "archive",
  inhaltssuche: "search",
  "settings-diagnostics": "activity",
  "model-download-policy": "download",
  "settings-language": "globe",
};

const maintenance = [
  {
    title: "library",
    tasks: ["sicherung", "speicherorte", "shared-library-title", "archivkorrektur"],
  },
  { title: "diagnosis", tasks: ["inhaltssuche", "settings-diagnostics"] },
] as const;
const searchIndex = [
  { title: "application", tasks: [...SETTINGS_NAV_ITEMS, "settings-language"] },
  { title: "models", tasks: ["model-download-policy"] },
  ...maintenance,
] as const;
const terms: Record<SettingsTarget, string> = {
  darstellung:
    "heller dunkler mode akzent farbe farbschema theme design modus hellmodus dunkelmodus weihnachten weihnachtslook winterdorf schneemann schnee system appearance light dark accent color colour christmas winter snow",
  modelle:
    "opencv yunet sface insightface buffalo_l siglip 2 einrichten herunterladen download installieren importieren paket gesichtserkennung gesichter bildähnlichkeit ähnliche fotos beispielbild bildsuche bildindex suchindex suchindizes bilder worte textsuche models search install import package recognition face detection visual similarity photos picture words text",
  dateinamen:
    "umbenennen namen personen vorname nachname spitzname format trennzeichen benennungsschema rename name person nickname separator filename",
  erkennung:
    "cluster gesichter neu ordnen genauigkeit schwelle schwellenwert präzision ähnlichkeit recognition grouping precision threshold faces erkennungsqualität recognition quality personenerkennung personenvorschläge automatisch optimieren automatic tuning optimize person matching",
  updates: "version aktualisierung automatische suchen updates check automatically",
  daten: "bibliotheksstatus library status maintenance",
  sicherung: "backup export wiederherstellen restore sicherung",
  speicherorte:
    "originale pfade vorschau cache speicherplatz miniaturen thumbnails originals paths storage previews limits",
  "shared-library-title":
    "freigabe abgleich netzwerk teilen synchronisieren shared network sync folders",
  archivkorrektur: "archiv falsch verworfen discarded archived faces",
  inhaltssuche:
    "motiv bilder suche siglip fotos text beschreibung semantisch worten begriffe content search semantic words subject descriptions",
  "settings-diagnostics":
    "fehlerprotokoll detailgrad logs protokollierung diagnostics logging errors selbstdiagnose diagnosebericht reparatur health report repair",
  "model-download-policy":
    "fehlende modelle beim start laden automatisch automatische downloads herunterladen nur manuell automatic download missing models startup manual policy",
  "settings-language":
    "sprache ändern wechseln deutsch englisch change switch language german english system eingabeformate datumsformat dezimaltrennzeichen komma punkt input formats date format decimal separator comma point",
};

const searchKey = (text: string) =>
  text
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss");

export function useSettingsTasks(sharedAvailable: boolean, query?: string) {
  const { t } = useTranslation("settings");
  const words = searchKey(query ?? "")
    .trim()
    .split(/\s+/);
  const groups: readonly {
    title: "library" | "diagnosis" | "application" | "models";
    tasks: readonly SettingsTarget[];
  }[] = query === undefined ? maintenance : searchIndex;
  return groups
    .map(({ title, tasks }) => ({
      id: title,
      title: t(`nav.${title}`),
      tasks: tasks.flatMap((section) => {
        const label = t(`section.${section}`);
        if (section === "shared-library-title" && !sharedAvailable) return [];
        const searchable = searchKey(`${label} ${terms[section]}`);
        return words.every((word) => searchable.includes(word)) ? [{ section, label }] : [];
      }),
    }))
    .filter((group) => group.tasks.length);
}

export function SettingsTasks({
  groups,
  heading: Heading = "h3",
  onChoose,
  current,
  pending = [],
}: {
  pending?: readonly SettingsTarget[];
  groups: ReturnType<typeof useSettingsTasks>;
  onChoose: (section: SettingsTarget) => void;
  heading?: "h2" | "h3";
  current?: SettingsTarget;
}) {
  const { t } = useTranslation("settings");
  return (
    <>
      {groups.map(({ id, title, tasks }) => (
        <div className="settings-tasks" key={id}>
          <Heading>{title}</Heading>
          <ul aria-label={title}>
            {tasks.map(({ section, label }) => (
              <li key={section}>
                <button
                  className="settings-nav__link"
                  type="button"
                  aria-description={pending.includes(section) ? t("draft.pending") : undefined}
                  data-settings-target={section}
                  aria-current={section === current ? "location" : undefined}
                  onClick={() => onChoose(section)}
                >
                  <Icon name={settingsIcons[section]} size={17} />
                  <span>{label}</span>
                  <Icon name="forward" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export function MaintenanceLinks({
  heading,
  logDirty,
  sharedAvailable,
  current,
  onChoose,
}: {
  sharedAvailable: boolean;
  logDirty: boolean;
  heading?: "h2" | "h3";
  current?: SettingsTarget;
  onChoose: (target: SettingsTarget) => void;
}) {
  const { t } = useTranslation("settings");
  const groups = useSettingsTasks(sharedAvailable);
  return (
    <nav className="settings-maintenance-nav" aria-label={t("section.daten")}>
      <SettingsTasks
        pending={logDirty ? ["settings-diagnostics"] : []}
        heading={heading}
        groups={groups}
        current={current}
        onChoose={onChoose}
      />
    </nav>
  );
}
