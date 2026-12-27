import { useTranslation } from "react-i18next";
import { LanguagePicker } from "./i18n/LanguagePicker";
import { initializeLanguage } from "./i18n/init";
import enGuide from "./i18n/guide/en.json";
import deGuide from "./i18n/guide/de.json";
import enMedia from "./i18n/media/en.json";
import deMedia from "./i18n/media/de.json";
import enTasks from "./i18n/tasks/en.json";
import deTasks from "./i18n/tasks/de.json";
import { FaceVisibilityControl } from "./components/people/FaceVisibilityControl";
import type { FaceOverlayMode } from "./components/people/ImageGrid";
import { ActivityDisclosure } from "./components/import/ActivityDisclosure";
import { ActivityProgress } from "./components/import/ActivityProgress";
import "./components/import/activities.css";
import { SettingsLoading } from "./components/shared/WorkspaceLoading";
// Vite development entry only. Deliberately independent of the library, storage and app router.
import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { ActionButton } from "./components/shared/ActionButton";
import ActionPopover from "./components/shared/ActionPopover";
import ConfirmActionDialog from "./components/shared/ConfirmActionDialog";
import { Icon } from "./components/shared/Icon";
import { OptionGroup } from "./components/shared/OptionGroup";
import { SectionNavigation } from "./components/shared/SectionNavigation";
import { ModeSwitch } from "./components/shared/ModeSwitch";
import SearchField from "./components/shared/SearchField";
import "./styles/theme.css";
import "./styles/global.css";
import "./styles/neon.css";
import "./styles/controls.css";
import "./components/layout/workspace-history.css";
import "./styles/styleguide.css";

const roles = [
  "canvas",
  "sidebar",
  "panel",
  "group",
  "action",
  "selected",
  "focus",
  "danger",
] as const;
const stops = [
  ["Lazise", 9, 20],
  ["Bardolino", 11, 35],
  ["Garda", 15, 0],
] as const;
const albumPhotos = [
  { id: 1, year: "2025" },
  { id: 2, year: "2026" },
  { id: 3, year: "2026" },
];
const people = ["Ada", "Ellen", "Emil", "Grace"];
function FilenameSetting() {
  const { t } = useTranslation("guide");
  const [saved, setSaved] = useState<"full" | "first">("full");
  const [draft, setDraft] = useState(saved);
  const [status, setStatus] = useState<"idle" | "error" | "saved">("idle");
  const triedSave = useRef(false);
  return (
    <section>
      <h2>{t("settingTitle")}</h2>
      <p>{t("settingHelp")}</p>
      <form
        className="specimen-setting"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft === saved) return;
          if (!triedSave.current) {
            triedSave.current = true;
            setStatus("error");
            return;
          }
          setSaved(draft);
          setStatus("saved");
        }}
      >
        <label htmlFor="example-name-format">{t("settingName")}</label>
        <div className="specimen-row">
          <select
            id="example-name-format"
            value={draft}
            onChange={(event) => {
              setDraft(event.currentTarget.value === "first" ? "first" : "full");
              setStatus("idle");
            }}
          >
            <option value="full">{t("fullName")}</option>
            <option value="first">{t("firstName")}</option>
          </select>
          <ActionButton type="submit" variant="primary" disabled={draft === saved}>
            {t(status === "error" ? "retry" : "save")}
          </ActionButton>
        </div>
        <div>
          {t("savedExample")}{" "}
          <code>{saved === "full" ? "2026-05-12_Ada-Lovelace.jpg" : "2026-05-12_Ada.jpg"}</code>
        </div>
        {status === "error" && <p role="alert">{t("saveProblem")}</p>}
        {status === "saved" && <p role="status">{t("saved")}</p>}
      </form>
    </section>
  );
}

function Styleguide() {
  const { t, i18n } = useTranslation("guide");
  useEffect(() => {
    document.title = t("documentTitle");
  }, [t]);
  const [scheme, setScheme] = useState<"light" | "dark">("light");
  const [markers, setMarkers] = useState<FaceOverlayMode>("all");
  const [lastMarkers, setLastMarkers] = useState<"all" | "assigned">("all");
  const [query, setQuery] = useState("");
  const [reverse, setReverse] = useState(false);
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState("all");
  const [photos, setPhotos] = useState(albumPhotos);
  const [previousPhotos, setPreviousPhotos] = useState<typeof albumPhotos>();
  const selectedPhotos = photos.filter((photo) => year === "all" || photo.year === year);
  const [confirm, setConfirm] = useState(false);
  const [mapView, setMapView] = useState<"places" | "journey">("places");
  const [expanded, setExpanded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [scope, setScope] = useState<"all" | "recent">("all");
  const names = (scope === "all" ? people : people.slice(-2)).filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  if (reverse) names.reverse();
  return (
    <main className="specimen">
      <header>
        <LanguagePicker />
        <div>
          <img src="/favicon.svg" alt="" width="36" height="36" /> PeopleGallery
        </div>
        <ModeSwitch
          label={t("colorScheme")}
          value={scheme}
          options={[
            { value: "light", label: t("light") },
            { value: "dark", label: t("dark") },
          ]}
          onChange={(value) => {
            document.documentElement.dataset.colorScheme = value;
            setScheme(value);
          }}
        />
      </header>
      <h1>{t("title")}</h1>
      <p>{t("intro")}</p>
      <section>
        <h2>{t("colors")}</h2>
        <ul className="specimen-colors">
          {roles.map((role) => (
            <li key={role}>
              <span style={{ background: `var(--theme-${role})` }} />
              {t(`role_${role}`)}
              <code>--theme-{role}</code>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{t("browse")}</h2>
        <p>{t("scopeHint")}</p>
        <SectionNavigation<"all" | "recent">
          label={t("people")}
          switchLabel={t("switchSection")}
          threshold={390}
          current={scope}
          onChange={setScope}
          options={[
            { value: "all", icon: "people", label: t("allPeople"), count: people.length },
            { value: "recent", icon: "history", label: t("recent"), count: 2 },
          ]}
        />
        <div className="specimen-row">
          <SearchField
            label={t("find")}
            clearLabel={t("clearSearch")}
            className="specimen-search"
            value={query}
            onChange={setQuery}
          />
          <ActionPopover label={reverse ? t("descending") : t("ascending")}>
            <OptionGroup
              label={t("sort")}
              value={reverse ? "desc" : "asc"}
              options={[
                { value: "asc", label: t("ascending") },
                { value: "desc", label: t("descending") },
              ]}
              onChange={(order) => setReverse(order === "desc")}
            />
          </ActionPopover>
        </div>
        <p role="status">{names.length ? names.join(" · ") : t("noResults")}</p>
      </section>
      <section>
        <h2>{t("faces")}</h2>
        <p>{t("faceHint")}</p>
        <FaceVisibilityControl
          mode={markers}
          scope={lastMarkers}
          onChange={(value) => {
            if (value !== "none") setLastMarkers(value);
            setMarkers(value);
          }}
        />
      </section>
      <section>
        <h2>{t("views")}</h2>
        <p>{t("viewHint")}</p>
        <div className="specimen-row">
          <strong>{t("map")}</strong>
          <ModeSwitch<"places" | "journey">
            label={t("mapView")}
            value={mapView}
            options={[
              { value: "places", label: t("places") },
              {
                value: "journey",
                label: t("journey"),
                description: t("chronology"),
              },
            ]}
            onChange={setMapView}
          />
        </div>
        <p role="status">
          {t("mapSummary", {
            date: new Intl.DateTimeFormat(i18n.language, {
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            }).format(Date.UTC(2026, 4, 12)),
            count: 18,
          })}
        </p>
        {mapView === "places" ? (
          <p>Bardolino (7) · Garda (8) · Lazise (3)</p>
        ) : (
          <ol>
            {stops.map(([place, hour, minute]) => (
              <li key={place}>
                {new Intl.DateTimeFormat(i18n.language, {
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: "UTC",
                }).format(Date.UTC(2026, 4, 12, hour, minute))}{" "}
                · {place}
              </li>
            ))}
          </ol>
        )}
      </section>
      <section>
        <h2>{t("activities")}</h2>
        <p>{t("activityHint")}</p>
        <div className="specimen-activity">
          <div className="specimen-row">
            <Icon name="activity" />
            <strong>{t("import")}</strong>
          </div>
          <div role="status">
            {paused ? t("paused") : t("running")} · {t("checked", { done: 32, total: 80 })}
          </div>
          <ActivityProgress value={40} label={t("vacation")} />
          <ActionButton onClick={() => setPaused(!paused)}>
            {paused ? t("resume") : t("pause")}
          </ActionButton>
          <ActivityDisclosure
            label={t("queue")}
            expanded={expanded}
            controls="example-queue"
            onToggle={() => setExpanded(!expanded)}
            count={2}
          />
          <ul id="example-queue" hidden={!expanded}>
            <li>{t("prepare")}</li>
            <li>{t("suggestions")}</li>
          </ul>
        </div>
      </section>
      <section>
        <h2>{t("loading")}</h2>
        <p>{t("loadingHint")}</p>
        <ActionButton aria-expanded={loading} onClick={() => setLoading(!loading)}>
          {loading ? t("hidePreview") : t("showLoading")}
        </ActionButton>
        {loading && <SettingsLoading />}
      </section>
      <FilenameSetting />
      <section>
        <h2>{t("selectConfirm")}</h2>
        <label>
          {t("travelDates")}{" "}
          <select value={year} onChange={(event) => setYear(event.currentTarget.value)}>
            <option value="all">{t("allYears")}</option>
            <option>2026</option>
            <option>2025</option>
          </select>
        </label>
        <div className="specimen-row">
          <span role="status">
            <Icon name="album" />{" "}
            {photos.length === 0
              ? t("albumEmpty")
              : selectedPhotos.length === 0
                ? t("emptyYear")
                : t("albumSelection", { count: selectedPhotos.length })}
          </span>
          <ActionButton
            variant="primary"
            disabled={!selectedPhotos.length}
            onClick={() => setConfirm(true)}
          >
            {t("remove")}
          </ActionButton>
          <ActionButton
            disabled={!previousPhotos}
            onClick={() => {
              if (previousPhotos) setPhotos(previousPhotos);
              setPreviousPhotos(undefined);
            }}
          >
            {t("undo")}
          </ActionButton>
        </div>
        {confirm && (
          <ConfirmActionDialog
            title={t("removeQuestion", { count: selectedPhotos.length })}
            confirmLabel={t("removeConfirm")}
            onConfirm={() => {
              setPreviousPhotos(photos);
              setPhotos(photos.filter((photo) => !selectedPhotos.includes(photo)));
            }}
            onClose={() => setConfirm(false)}
          >
            <p>{t("kept")}</p>
          </ConfirmActionDialog>
        )}
      </section>
    </main>
  );
}
initializeLanguage("preview", {
  en: { guide: enGuide, media: enMedia, tasks: enTasks },
  de: { guide: deGuide, media: deMedia, tasks: deTasks },
});
createRoot(document.getElementById("root")!).render(<Styleguide />);
