import translations from "i18next";
import { SettingsLoading } from "../shared/WorkspaceLoading";
import { useTranslation } from "react-i18next";
import { LanguagePicker } from "../../i18n/LanguagePicker";
import { workspaceLayoutScale } from "../../utils/workspaceZoom";
import { useUnsavedSettings } from "./useUnsavedSettings";
import SettingsNavigation from "./SettingsNavigation";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AppSettings,
  type FilenamePersonNameForm,
  checkForUpdates,
  exportDatabase,
  fetchSettings,
  fetchImagePathCleanup,
  importDatabase,
  LibraryRecoveryRequired,
  reclusterAllFaces,
  startImagePathCleanup,
  updateSettings,
} from "../../utils/api";
import { useTheme } from "../../theme/ThemeContext";
import { MaintenanceLinks, SETTINGS_NAV_ITEMS, type SettingsTarget } from "./SettingsTasks";
import HolidayLookSettings from "./HolidayLookSettings";
import { ThemeMode } from "../../utils/theme";
import type { SettingsSection } from "../../utils/navigation";
import PreviewCacheSettings from "./PreviewCacheSettings";
import OpenPathFolder from "./OpenPathFolder";
import AccentSettings from "./AccentSettings";
import SharedLibrarySettings from "./SharedLibrarySettings";
import SemanticSearchSettings from "./SemanticSearchSettings";
import VisualSearchSettings from "./VisualSearchSettings";
import { ModelDownloadSettings } from "../setup/ModelMigration";
import ModelSetupAction from "../setup/ModelSetupAction";
import FaceModelSettings from "./FaceModelSettings";
import type { SharedLibraryController } from "../../hooks/useSharedLibrary";
import { useUbuntuUpdateOutcome } from "../../hooks/useUbuntuUpdateOutcome";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import {
  applyImagePathCleanup,
  downloadRestoreBackup,
  fetchLibraryExportStatus,
  hasRestoreBackup,
  previewDatabaseRestore,
  reviewImagePathCleanup,
  type RestorePreview,
  type ReviewedImagePathCleanupStatus,
} from "../../utils/libraryMaintenance";
import RestoreConfirmation from "./RestoreConfirmation";
import ImagePathCleanupPreviewDialog from "./ImagePathCleanupPreviewDialog";
import { beginOperationActivity } from "../import/operationActivity";
import OperationActivityLink from "../import/OperationActivityLink";
import ConfirmActionDialog from "../shared/ConfirmActionDialog";
import GlossaryHint from "../shared/GlossaryHint";
import ArchiveRepair from "./ArchiveRepair";
import UbuntuUpdateOutcome from "../shared/UbuntuUpdateOutcome";
import { publishWorkspaceLibraryId, subscribeToTopic } from "../../utils/events";
import "./settings-maintenance-navigation.css";
import "./settings-card-title-row.css";
import "./settings-workspace.css";
import { Icon } from "../shared/Icon";

const THEME_OPTIONS: ThemeMode[] = ["system", "light", "dark"];
const PERSON_NAME_JOINER_PRESETS = [
  { label: "filename.comma", value: ", " },
  { label: "filename.period", value: " . " },
  { label: "filename.and", value: " und " },
  { label: "filename.plus", value: " + " },
] as const;
const FILENAME_TO_NAMES_SEPARATOR_PRESETS = [
  { label: "filename.space", value: " " },
  { label: "filename.hyphen", value: " - " },
  { label: "filename.underscore", value: "_" },
  { label: "filename.doubleHyphen", value: " -- " },
] as const;
const SAMPLE_BASENAME = "Sommerurlaub.jpg";
const SAMPLE_PEOPLE = [
  { name: "Anna Maria Müller", first: "Anna", nickname: "Anni" },
  { name: "Tom Schmidt", first: "Tom", nickname: null },
];
const NAME_FORM_OPTIONS: FilenamePersonNameForm[] = ["full", "first", "nickname"];

function sampleNames(form: FilenamePersonNameForm): string[] {
  return SAMPLE_PEOPLE.map((person) =>
    form === "first"
      ? person.first
      : form === "nickname"
        ? (person.nickname ?? person.first)
        : person.name,
  );
}
const LOG_LEVEL_OPTIONS = ["ERROR", "WARNING", "INFO", "DEBUG"] as const;

function saveDatabaseBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

type NativeBackupResult =
  | { status: "saved"; path: string }
  | { status: "cancelled" }
  | { status: "error"; message: string };

function nativeBackup() {
  return (
    window as Window & {
      pywebview?: {
        api?: {
          save_library_backup(previous: boolean): Promise<NativeBackupResult>;
        };
      };
    }
  ).pywebview?.api;
}

function buildSuffixFormatPreview(
  blockSeparator: string,
  joiner: string,
  form: FilenamePersonNameForm,
) {
  const extensionIndex = SAMPLE_BASENAME.lastIndexOf(".");
  const stem = extensionIndex >= 0 ? SAMPLE_BASENAME.slice(0, extensionIndex) : SAMPLE_BASENAME;
  const extension = extensionIndex >= 0 ? SAMPLE_BASENAME.slice(extensionIndex) : "";
  const joinedNames = sampleNames(form).join(joiner);
  const nextStem = `${stem}${blockSeparator}${joinedNames}`.trim();
  return `${nextStem}${extension}`;
}

function hasInvalidFilenameCharacters(value: string) {
  // eslint-disable-next-line no-control-regex -- File names must not contain ASCII control characters.
  return /[<>:"/\\|?*\u0000-\u001f]/.test(value);
}

function visibleSeparator(value: string, emptyLabel: string) {
  if (!value) return emptyLabel;
  return value.replaceAll(" ", "·");
}

const localTargets = [
  "shared-library-title",
  "settings-diagnostics",
  "model-download-policy",
  "settings-language",
] as const;
function isLocalTarget(section: SettingsTarget): section is (typeof localTargets)[number] {
  return localTargets.some((target) => target === section);
}
const sectionTargets: Partial<Record<SettingsSection, SettingsTarget[]>> = {
  darstellung: ["settings-language"],
  modelle: ["model-download-policy", "inhaltssuche"],
  daten: [
    "sicherung",
    "shared-library-title",
    "speicherorte",
    "archivkorrektur",
    "settings-diagnostics",
  ],
};

type FeedbackArea = "erkennung" | "updates" | "protokoll";
type StrictnessSave = { value: number; revision: number; libraryId?: string };
type BackupStatus =
  { status: "loading" | "error" } | { status: "loaded"; generatedAt: string | null };

function formatMaintenanceDate(value: string, locale: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

const ImagePathCleanupCard = React.memo(function ImagePathCleanupCard({
  active,
  pathCleanup,
  setPathCleanup,
}: {
  active: boolean;
  pathCleanup: ReviewedImagePathCleanupStatus | null;
  setPathCleanup: (next: ReviewedImagePathCleanupStatus) => void;
}) {
  const { t } = useTranslation("settings");
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [starting, setStarting] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timer: number | undefined;
    const refresh = async () => {
      try {
        const next = await fetchImagePathCleanup();
        if (cancelled) return;
        setPathCleanup(next);
        setStatusUnavailable(false);
        if (next.status === "queued" || next.status === "running") {
          timer = window.setTimeout(refresh, 1000);
        }
      } catch {
        if (!cancelled) {
          setStatusUnavailable(true);
          timer = window.setTimeout(refresh, 5000);
        }
      }
    };
    void refresh();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [active, revision, setPathCleanup]);

  const running = starting || pathCleanup?.status === "queued" || pathCleanup?.status === "running";
  const review = !pathCleanup?.scope ? pathCleanup?.review : null;
  const start = async (operation: "check" | "review" | { token: string }) => {
    if (running) return;
    setConfirmRemoval(operation === "review");
    setStarting(true);
    setError(null);
    try {
      const request =
        operation === "check"
          ? startImagePathCleanup(false)
          : operation === "review"
            ? reviewImagePathCleanup()
            : applyImagePathCleanup(operation.token);
      const next = await request;
      if (operation === "review" && (next.reason !== "manual_review" || next.scope)) {
        setError(t("feedback.alreadyChecking"));
      }
      setPathCleanup(next);
      setStatusUnavailable(false);
      setRevision((current) => current + 1);
    } catch (cleanupError) {
      setError(
        cleanupError instanceof Error ? cleanupError.message : t("feedback.cleanupStartFailed"),
      );
    } finally {
      setStarting(false);
    }
  };

  let summary = t("paths.loading");
  switch (pathCleanup?.status) {
    case "queued":
      summary = t("paths.wait");
      break;
    case "running":
      summary = t("feedback.checkingPaths", { count: pathCleanup.scanned_paths });
      break;
    case "completed":
      summary = t("feedback.checkedPaths", {
        count: pathCleanup.scanned_paths,
        missing: pathCleanup.unavailable_paths,
      });
      if (pathCleanup.reason === "manual") {
        summary +=
          " " +
          t("feedback.removed", {
            paths: t("feedback.pathCount", { count: pathCleanup.removed_paths }),
            photos: t("feedback.photoCount", { count: pathCleanup.removed_images }),
          });
      }
      break;
    case "failed":
      summary =
        pathCleanup.reason === "manual" || pathCleanup.reason === "manual_review"
          ? t("paths.cleanupFailed")
          : t("paths.failed");
      break;
    case "idle":
      summary = t("paths.idle");
      break;
  }
  if (pathCleanup?.scope) {
    summary = running ? t("paths.folderBusy") : t("paths.oneFolder");
  }

  return (
    <section className="settings-card">
      <h4 className="settings-card__title">{t("paths.title")}</h4>
      <p className="settings-card__copy">{t("paths.about")}</p>
      <div className="settings-maintenance-status" aria-live="polite">
        {summary}
      </div>
      <div className="settings-actions">
        <button
          className="secondary-button"
          type="button"
          onClick={() => void start("check")}
          disabled={running}
        >
          {running ? t("paths.running") : t("paths.check")}
        </button>
        {Boolean(
          pathCleanup?.last_check?.unavailable_paths ||
          (!pathCleanup?.scope && pathCleanup?.unavailable_paths),
        ) && (
          <button
            className="secondary-button"
            type="button"
            onClick={() => void start("review")}
            disabled={running}
          >
            {t("paths.review")}
          </button>
        )}
      </div>
      {error && (
        <p className="settings-feedback settings-feedback--error" role="alert">
          {error}
        </p>
      )}
      {statusUnavailable && !error && (
        <p className="settings-feedback settings-feedback--error" role="alert">
          {t("paths.statusFailed")}
        </p>
      )}
      {active && confirmRemoval && (
        <ImagePathCleanupPreviewDialog
          busy={running}
          review={review}
          error={
            error || (pathCleanup?.status === "failed" ? t("feedback.cleanupPreviewFailed") : null)
          }
          onClose={() => setConfirmRemoval(false)}
          onConfirm={(token) => void start({ token })}
        />
      )}
    </section>
  );
});

const SettingsPage: React.FC<{
  active: boolean;
  activeSection?: SettingsSection;
  sharedLibrary: SharedLibraryController;
  onNavigateSection: (section: SettingsSection) => void;
}> = ({ active, activeSection, sharedLibrary, onNavigateSection }) => {
  const { t, i18n } = useTranslation("settings");
  const {
    mode: themeMode,
    setMode: setThemeMode,
    saveFailed: themeSaveFailed,
    retrySave: retryThemeSave,
    adoptPersistedSettings,
  } = useTheme();
  const { retry: retryPreferences } = useUiPreferences();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const settingsEpoch = useRef(0);
  const settingsLibraryId = useRef<string>();
  const expectedSettingsLibraryId = useRef<string>();
  const hydrateThemeOnLoad = useRef(false);
  const localRestoreInFlight = useRef(false);
  const recoveredLibraryPending = useRef(false);
  const [cachePolicyRevision, setCachePolicyRevision] = useState(0);
  const [cachePolicySaving, setCachePolicySaving] = useState(false);
  const [strictnessInput, setStrictnessInput] = useState("0.50");
  const [filenameBlockSeparatorInput, setFilenameBlockSeparatorInput] = useState(" ");
  const [personJoinerInput, setPersonJoinerInput] = useState(", ");
  const [nameFormInput, setNameFormInput] = useState<FilenamePersonNameForm>("full");
  const [fileLogLevelInput, setFileLogLevelInput] =
    useState<AppSettings["file_log_level"]>("ERROR");
  const [isLoading, setIsLoading] = useState(true);
  // These writes return complete settings snapshots. Keep them serialized.
  const [savingAction, setSavingAction] = useState<
    "filename" | "logs" | "updates" | "grouping" | null
  >(null);
  const nameFormField = useRef<HTMLDivElement>(null);
  const [clusteringSaveState, setClusteringSaveState] = useState<"saved" | "pending" | "error">(
    "saved",
  );
  const isSaving = savingAction !== null || clusteringSaveState === "pending";
  const automaticGrouping = settings?.clustering_automatic ?? true;
  const [isReclustering, setIsReclustering] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isInspectingBackup, setIsInspectingBackup] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    file: File;
    preview: RestorePreview;
    activity: ReturnType<typeof beginOperationActivity>;
  } | null>(null);
  const [restoreBackupAvailable, setRestoreBackupAvailable] = useState(false);
  const [backupStatus, setBackupStatus] = useState<BackupStatus>({ status: "loading" });
  const [backupStatusRevision, setBackupStatusRevision] = useState(0);
  const [backupFeedback, setBackupFeedback] = useState<{
    text: string;
    error?: boolean;
    path?: string;
    activityId?: string;
  } | null>(null);
  const [pathCleanup, setPathCleanup] = useState<ReviewedImagePathCleanupStatus | null>(null);
  const backupInFlight = useRef(false);
  const backupActionDisabled =
    isExporting ||
    isImporting ||
    isInspectingBackup ||
    isSaving ||
    cachePolicySaving ||
    pendingRestore !== null;
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const lastUbuntuUpdate = useUbuntuUpdateOutcome(active);
  const [feedback, setFeedback] = useState<
    Partial<Record<FeedbackArea, { text: string; error: boolean }>>
  >({});
  const [filenameFeedback, setFilenameFeedback] = useState<{ text: string; error: boolean } | null>(
    null,
  );
  const restoreOpener = useRef<HTMLButtonElement>(null);
  const logLevelField = useRef<HTMLSelectElement>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const focusSection = useRef<SettingsSection>();
  const strictnessSaveTimerRef = useRef<number | null>(null);
  const strictnessRevisionRef = useRef(0);
  const pendingStrictnessRef = useRef<StrictnessSave | null>(null);
  const strictnessSaveInFlightRef = useRef(false);
  const queuedStrictnessRef = useRef<StrictnessSave | null>(null);
  const suffixPreview = buildSuffixFormatPreview(
    filenameBlockSeparatorInput,
    personJoinerInput,
    nameFormInput,
  );
  const [sampleFirst, sampleSecond] = sampleNames(nameFormInput);
  const missingBlockSeparator = filenameBlockSeparatorInput.length === 0;
  const invalidBlockSeparator =
    missingBlockSeparator || hasInvalidFilenameCharacters(filenameBlockSeparatorInput);
  const invalidPersonJoiner = hasInvalidFilenameCharacters(personJoinerInput);
  const filenameFormatChanged =
    settings !== null &&
    (filenameBlockSeparatorInput !== settings.filename_person_block_separator ||
      personJoinerInput !== settings.filename_person_joiner ||
      nameFormInput !== (settings.filename_person_name_form ?? "full"));
  const logLevelChanged = settings !== null && fileLogLevelInput !== settings.file_log_level;
  useUnsavedSettings(filenameFormatChanged || logLevelChanged);
  const canSaveFilenameFormat =
    filenameFormatChanged && !invalidBlockSeparator && !invalidPersonJoiner && !isSaving;
  const [settingsLoadError, setSettingsLoadError] = useState<{
    text: string;
    recoveryRequired: boolean;
  } | null>(null);
  const [settingsLoadAttempt, setSettingsLoadAttempt] = useState(0);
  const settingsPageRef = useRef<HTMLDivElement>(null);
  const [confirmRecluster, setConfirmRecluster] = useState(false);
  const reclusterButtonRef = useRef<HTMLButtonElement>(null);
  const [selectedSection, setSelectedSection] = useState<SettingsSection>(
    activeSection ?? "darstellung",
  );
  const [subsection, setSubsection] = useState<SettingsTarget>();
  const sharedMaintenanceAvailable =
    sharedLibrary.resource?.available !== false &&
    Boolean(sharedLibrary.resource || sharedLibrary.readError);

  const applyLoadedSettings = useCallback(
    (data: AppSettings) => {
      if (recoveredLibraryPending.current) {
        recoveredLibraryPending.current = false;
        publishWorkspaceLibraryId(data.library_id);
        retryPreferences();
      }
      settingsLibraryId.current = data.library_id;
      setSettings(data);
      setStrictnessInput(data.clustering_strictness.toFixed(2));
      setFilenameBlockSeparatorInput(data.filename_person_block_separator);
      setPersonJoinerInput(data.filename_person_joiner);
      setNameFormInput(data.filename_person_name_form ?? "full");
      setFileLogLevelInput(data.file_log_level);
    },
    [retryPreferences],
  );

  const invalidateSettingsDrafts = useCallback(() => {
    settingsEpoch.current += 1;
    setPathCleanup(null);
    strictnessRevisionRef.current += 1;
    if (strictnessSaveTimerRef.current !== null)
      window.clearTimeout(strictnessSaveTimerRef.current);
    strictnessSaveTimerRef.current = null;
    pendingStrictnessRef.current = null;
    queuedStrictnessRef.current = null;
    setClusteringSaveState("saved");
    setSavingAction(null);
    setFeedback({});
    setFilenameFeedback(null);
  }, []);

  const goToSection = (section: SettingsSection, focusHeading: boolean) => {
    if (activeSection === section) {
      const group = document.getElementById(`settings-${section}`);
      group?.scrollIntoView({ block: "start" });
      if (focusHeading) {
        const heading = group?.matches("h2, h3, h4")
          ? group
          : group?.querySelector<HTMLElement>("h2, h3, h4");
        heading?.focus({ preventScroll: true });
      }
      return;
    }
    focusSection.current = focusHeading ? section : undefined;
    onNavigateSection(section);
  };

  const goToTask = (section: SettingsTarget) => {
    // These optional and diagnostic sections only have local anchors.
    if (isLocalTarget(section)) {
      const heading = document.getElementById(section);
      heading?.scrollIntoView({ block: "start" });
      (heading?.querySelector<HTMLElement>("select") ?? heading)?.focus({ preventScroll: true });
    } else {
      goToSection(section, true);
    }
  };

  const report = (area: FeedbackArea, text?: string, error = false) => {
    setFeedback((current) => ({ ...current, [area]: text ? { text, error } : undefined }));
  };

  const sectionFeedback = (area: FeedbackArea) => {
    const result = feedback[area];
    return (
      result && (
        <p
          className={
            result.error ? "settings-feedback settings-feedback--error" : "settings-feedback"
          }
          role={result.error ? "alert" : "status"}
        >
          {result.text}
        </p>
      )
    );
  };

  useEffect(() => {
    let active = true;
    void hasRestoreBackup()
      .then((available) => {
        if (active) setRestoreBackupAvailable(available);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void fetchLibraryExportStatus()
      .then(({ generated_at }) => {
        if (!cancelled) setBackupStatus({ status: "loaded", generatedAt: generated_at });
      })
      .catch(() => {
        if (!cancelled) setBackupStatus({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [active, backupStatusRevision]);

  useEffect(() => {
    let cancelled = false;
    const epoch = settingsEpoch.current;
    setIsLoading(true);
    setSettingsLoadError(null);

    fetchSettings()
      .then((data) => {
        if (cancelled || epoch !== settingsEpoch.current) return;
        if (
          expectedSettingsLibraryId.current &&
          data.library_id !== expectedSettingsLibraryId.current
        ) {
          throw new Error(translations.t("settings:feedback.libraryChanged"));
        }
        applyLoadedSettings(data);
        if (hydrateThemeOnLoad.current) {
          hydrateThemeOnLoad.current = false;
          adoptPersistedSettings(data);
        }
      })
      .catch((loadError) => {
        if (cancelled || epoch !== settingsEpoch.current) return;
        setSettingsLoadError({
          text:
            loadError instanceof Error
              ? loadError.message
              : translations.t("settings:feedback.loadFailed"),
          recoveryRequired: loadError instanceof LibraryRecoveryRequired,
        });
      })
      .finally(() => {
        if (!cancelled && epoch === settingsEpoch.current) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      if (strictnessSaveTimerRef.current !== null) {
        window.clearTimeout(strictnessSaveTimerRef.current);
      }
    };
  }, [settingsLoadAttempt, applyLoadedSettings, adoptPersistedSettings]);

  useEffect(
    () =>
      subscribeToTopic<{ reason?: string; library_id?: string }>("clusters", (update) => {
        if (
          update.reason !== "database_import" ||
          localRestoreInFlight.current ||
          (update.library_id && update.library_id === settingsLibraryId.current)
        )
          return;
        expectedSettingsLibraryId.current = update.library_id;
        hydrateThemeOnLoad.current = true;
        invalidateSettingsDrafts();
        setPendingRestore(null);
        setBackupFeedback(null);
        setSettingsLoadAttempt((attempt) => attempt + 1);
        void hasRestoreBackup()
          .then(setRestoreBackupAvailable)
          .catch(() => {});
      }),
    [invalidateSettingsDrafts],
  );

  // The compact switcher grows when a translation wraps or a second draft appears.
  useLayoutEffect(() => {
    const page = settingsPageRef.current;
    const nav = page?.querySelector<HTMLElement>(".settings-navigation");
    const scroller = page?.closest<HTMLElement>(".page-content");
    if (!active || isLoading || !page || !nav || !scroller) return;
    let previousOffset = 0;
    const measure = () => {
      const offset = nav.offsetHeight + parseFloat(getComputedStyle(scroller).paddingBlockStart);
      page.style.setProperty("--settings-nav-offset", offset + "px");
      const heading = document.activeElement;
      // Preserve the anchored heading when the selected label grows or shrinks.
      if (
        previousOffset &&
        previousOffset !== offset &&
        heading instanceof HTMLElement &&
        page.contains(heading) &&
        heading.matches("h2, h3, h4") &&
        nav.querySelector("select")?.getClientRects().length
      ) {
        const top = heading.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
        if (top >= 0 && top <= (previousOffset + 24) * workspaceLayoutScale()) {
          (heading.closest(".settings-group__header")?.parentElement ?? heading).scrollIntoView({
            block: "start",
          });
        }
      }
      previousOffset = offset;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [active, isLoading]);

  useLayoutEffect(() => {
    if (!active || isLoading || !activeSection) return;
    const target = document.getElementById(`settings-${activeSection}`);
    if (!target) return;
    target.scrollIntoView({ block: "start" });
    if (
      focusSection.current === activeSection ||
      ["speicherorte", "inhaltssuche", "modelle", "sicherung", "archivkorrektur"].includes(
        activeSection,
      )
    ) {
      focusSection.current = undefined;
      (target.matches("h2, h3, h4")
        ? target
        : target.querySelector<HTMLElement>("h2, h3, h4")
      )?.focus({ preventScroll: true });
    }
  }, [active, activeSection, isLoading]);

  useLayoutEffect(() => {
    const page = settingsPageRef.current;
    const scroller = page?.closest<HTMLElement>(".page-content");
    if (!active || isLoading || !page || !scroller) return;
    const sections = SETTINGS_NAV_ITEMS.flatMap((section) => {
      const element = page.querySelector<HTMLElement>(`#settings-${section}`);
      return element ? [{ section, element }] : [];
    });
    let frame: number | undefined;
    const update = () => {
      frame = undefined;
      const scrollerTop = scroller.getBoundingClientRect().top;
      const scale = workspaceLayoutScale();
      let visible: SettingsSection = "darstellung";
      for (const { section, element } of sections) {
        // A section scrolled into view rests below the sticky switcher (its scroll margin), so that
        // resting place counts as "reached" even when it lies further down than the default band.
        const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
        const threshold =
          scrollerTop + scale * Math.max(Math.min(96, scroller.clientHeight / 4), margin + 8);
        if (element.getBoundingClientRect().top > threshold) break;
        visible = section;
      }
      const scrollRange = scroller.scrollHeight - scroller.clientHeight;
      if (scrollRange > 2 && scroller.scrollTop >= scrollRange - 2) {
        visible = sections[sections.length - 1]?.section ?? visible;
      }
      setSelectedSection(visible);
      const subsection = sectionTargets[visible]
        ?.filter((target) => {
          const node = document.getElementById(
            isLocalTarget(target) ? target : `settings-${target}`,
          );
          if (!node) return false;
          const top = node.getBoundingClientRect().top;
          const margin = parseFloat(getComputedStyle(node).scrollMarginTop) || 0;
          return top <= scrollerTop + scale * Math.max(96, margin + 16);
        })
        .slice(-1)[0];
      setSubsection(subsection);
    };
    const measure = () => {
      frame ??= window.requestAnimationFrame(update);
    };
    const resize = new ResizeObserver(measure);
    const nav = page.querySelector(".settings-navigation");
    if (nav) resize.observe(nav);
    resize.observe(page);
    resize.observe(scroller);
    scroller.addEventListener("scroll", measure, { passive: true });
    update();
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      resize.disconnect();
      scroller.removeEventListener("scroll", measure);
    };
  }, [active, activeSection, isLoading]);

  const persistStrictness = async (save: StrictnessSave) => {
    if (strictnessSaveInFlightRef.current) {
      queuedStrictnessRef.current = save;
      return;
    }
    const { value, revision, libraryId } = save;
    strictnessSaveInFlightRef.current = true;
    setClusteringSaveState("pending");
    try {
      const next = await updateSettings(
        {
          clustering_strictness: value,
        },
        libraryId,
      );
      if (strictnessRevisionRef.current === revision) {
        setSettings(next);
        setClusteringSaveState("saved");
      }
    } catch (saveError) {
      if (strictnessRevisionRef.current === revision) {
        setClusteringSaveState("error");
        report(
          "erkennung",
          saveError instanceof Error ? saveError.message : t("feedback.groupingSaveFailed"),
          true,
        );
      }
    } finally {
      strictnessSaveInFlightRef.current = false;
      const queued = queuedStrictnessRef.current;
      queuedStrictnessRef.current = null;
      if (queued) {
        void persistStrictness(queued);
      }
    }
  };

  const scheduleStrictnessSave = (value: string) => {
    if (localRestoreInFlight.current) return;
    setStrictnessInput(value);
    report("erkennung");
    setClusteringSaveState("pending");
    strictnessRevisionRef.current += 1;
    const revision = strictnessRevisionRef.current;
    const save = { value: Number(value), revision, libraryId: settingsLibraryId.current };
    pendingStrictnessRef.current = save;
    if (strictnessSaveTimerRef.current !== null) {
      window.clearTimeout(strictnessSaveTimerRef.current);
    }
    strictnessSaveTimerRef.current = window.setTimeout(() => {
      strictnessSaveTimerRef.current = null;
      pendingStrictnessRef.current = null;
      void persistStrictness(save);
    }, 300);
  };

  const flushStrictnessSave = () => {
    const pending = pendingStrictnessRef.current;
    if (!pending) return;
    if (strictnessSaveTimerRef.current !== null) {
      window.clearTimeout(strictnessSaveTimerRef.current);
      strictnessSaveTimerRef.current = null;
    }
    pendingStrictnessRef.current = null;
    void persistStrictness(pending);
  };

  const handleResetStrictness = () => {
    if (!settings || localRestoreInFlight.current) return;
    const value = settings.clustering_strictness_default;
    if (strictnessSaveTimerRef.current !== null) {
      window.clearTimeout(strictnessSaveTimerRef.current);
      strictnessSaveTimerRef.current = null;
    }
    pendingStrictnessRef.current = null;
    strictnessRevisionRef.current += 1;
    const revision = strictnessRevisionRef.current;
    setStrictnessInput(value.toFixed(2));
    report("erkennung");
    void persistStrictness({ value, revision, libraryId: settingsLibraryId.current });
  };

  const handleAutomaticGrouping = async (enabled: boolean) => {
    if (isSaving || localRestoreInFlight.current) return;
    const epoch = settingsEpoch.current;
    setSavingAction("grouping");
    report("erkennung");
    try {
      const next = await updateSettings(
        { clustering_automatic: enabled },
        settingsLibraryId.current,
      );
      if (epoch !== settingsEpoch.current) return;
      setSettings(next);
      setStrictnessInput(next.clustering_strictness.toFixed(2));
      setClusteringSaveState("saved");
    } catch {
      if (epoch === settingsEpoch.current)
        report("erkennung", t("feedback.groupingSaveFailed"), true);
    } finally {
      if (epoch === settingsEpoch.current) setSavingAction(null);
    }
  };

  const handleRecluster = async () => {
    setIsReclustering(true);
    report("erkennung");
    try {
      const { scheduled, status } = await reclusterAllFaces();
      report(
        "erkennung",
        !scheduled
          ? t("feedback.noFaces")
          : status === "queued"
            ? t("feedback.regroupQueued")
            : t("feedback.regroupStarted"),
      );
    } catch (reclusterError) {
      report(
        "erkennung",
        reclusterError instanceof Error ? reclusterError.message : t("feedback.regroupFailed"),
        true,
      );
    } finally {
      setIsReclustering(false);
    }
  };

  const handleSaveSuffixFormat = async () => {
    if (!canSaveFilenameFormat || localRestoreInFlight.current) return;
    const epoch = settingsEpoch.current;
    setSavingAction("filename");
    setFilenameFeedback(null);
    try {
      const next = await updateSettings(
        {
          filename_person_block_separator: filenameBlockSeparatorInput,
          filename_person_joiner: personJoinerInput,
          filename_person_name_form: nameFormInput,
        },
        settingsLibraryId.current,
      );
      if (epoch !== settingsEpoch.current) return;
      setSettings(next);
      setFilenameBlockSeparatorInput(next.filename_person_block_separator);
      setPersonJoinerInput(next.filename_person_joiner);
      setNameFormInput(next.filename_person_name_form ?? "full");
      setFilenameFeedback({
        text: t("filename.saved"),
        error: false,
      });
    } catch (saveError) {
      if (epoch !== settingsEpoch.current) return;
      setFilenameFeedback({
        text: saveError instanceof Error ? saveError.message : t("filename.saveError"),
        error: true,
      });
    } finally {
      if (epoch === settingsEpoch.current) setSavingAction(null);
    }
  };

  const handleSaveLogLevel = async () => {
    if (isSaving || localRestoreInFlight.current) return;
    const epoch = settingsEpoch.current;
    setSavingAction("logs");
    report("protokoll");
    try {
      const next = await updateSettings(
        {
          file_log_level: fileLogLevelInput,
        },
        settingsLibraryId.current,
      );
      if (epoch !== settingsEpoch.current) return;
      setSettings(next);
      setFileLogLevelInput(next.file_log_level);
      report("protokoll", t("logs.saved"));
    } catch (saveError) {
      if (epoch !== settingsEpoch.current) return;
      report(
        "protokoll",
        saveError instanceof Error ? saveError.message : t("logs.saveError"),
        true,
      );
    } finally {
      if (epoch === settingsEpoch.current) setSavingAction(null);
    }
  };

  const handleAutomaticUpdateChecks = async (enabled: boolean) => {
    if (isSaving || localRestoreInFlight.current) return;
    const epoch = settingsEpoch.current;
    setSavingAction("updates");
    report("updates");
    try {
      const next = await updateSettings(
        { automatic_update_checks: enabled },
        settingsLibraryId.current,
      );
      if (epoch !== settingsEpoch.current) return;
      setSettings(next);
      window.dispatchEvent(
        new CustomEvent("face-manager:update-check-setting", { detail: enabled }),
      );
      report("updates", enabled ? t("updates.enabled") : t("updates.disabled"));
    } catch (saveError) {
      if (epoch !== settingsEpoch.current) return;
      report(
        "updates",
        saveError instanceof Error ? saveError.message : t("updates.saveError"),
        true,
      );
    } finally {
      if (epoch === settingsEpoch.current) setSavingAction(null);
    }
  };

  const handleManualUpdateCheck = async () => {
    setIsCheckingUpdates(true);
    report("updates");
    try {
      const update = await checkForUpdates(true);
      if (update.update_available) {
        window.dispatchEvent(new CustomEvent("face-manager:update-available", { detail: update }));
      }
      report(
        "updates",
        update.update_available
          ? t("updates.available", { version: update.latest_version })
          : t("updates.latest", { version: update.current_version }),
      );
    } catch (checkError) {
      report(
        "updates",
        checkError instanceof Error ? checkError.message : t("updates.failed"),
        true,
      );
    } finally {
      setIsCheckingUpdates(false);
    }
  };

  const handleExport = async (previous = false) => {
    if (backupInFlight.current || pendingRestore) return;
    backupInFlight.current = true;
    setIsExporting(true);
    const desktop = nativeBackup();
    const preparation = previous ? t("feedback.preparingPrevious") : t("feedback.creatingCopy");
    const activity = beginOperationActivity({
      title: previous ? t("feedback.exportPrevious") : t("feedback.backup"),
      summary: desktop?.save_library_backup ? undefined : preparation,
      target: { page: "settings", settingsSection: "sicherung" },
      linkLabel: t("feedback.viewBackup"),
    });
    setBackupFeedback({
      text: desktop?.save_library_backup ? t("feedback.selectDestination") : preparation,
      activityId: desktop?.save_library_backup ? undefined : activity.id,
    });
    try {
      if (desktop?.save_library_backup) {
        const result = await desktop.save_library_backup(previous);
        if (result.status === "error") throw new Error(result.message);
        if (result.status === "cancelled") {
          activity.dismiss();
          setBackupFeedback({ text: t("feedback.cancelled") });
          return;
        }
        const subject = previous ? t("feedback.previousLibrary") : t("feedback.backupSubject");
        activity.complete(t("feedback.saved", { subject }));
        setBackupFeedback({
          text: t("feedback.savedTo", { subject, path: result.path }),
          path: result.path,
          activityId: activity.id,
        });
      } else if (previous) {
        saveDatabaseBlob(await downloadRestoreBackup(), "face-manager-vorherige-bibliothek.sqlite");
        activity.complete(t("feedback.previousDownloading"));
        setBackupFeedback({
          text: t("feedback.previousDownloading"),
          activityId: activity.id,
        });
      } else {
        saveDatabaseBlob(await exportDatabase(), "face-manager-database.sqlite");
        activity.complete(t("feedback.backupDownloading"));
        setBackupFeedback({
          text: t("feedback.exported"),
          activityId: activity.id,
        });
      }
      if (!previous) setBackupStatusRevision((revision) => revision + 1);
    } catch (exportError) {
      activity.fail(t("feedback.deliverFailed"));
      setBackupFeedback({
        error: true,
        activityId: activity.id,
        text:
          exportError instanceof Error
            ? exportError.message
            : previous
              ? t("feedback.previousDownloadFailed")
              : t("feedback.createFailed"),
      });
    } finally {
      backupInFlight.current = false;
      setIsExporting(false);
    }
  };

  const handleImportClick = () => {
    if (!backupInFlight.current) fileInputRef.current?.click();
  };

  const handleImportChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || backupInFlight.current) return;
    const epoch = settingsEpoch.current;

    backupInFlight.current = true;
    setIsInspectingBackup(true);
    const activity = beginOperationActivity({
      title: t("feedback.checkBackup"),
      summary: t("feedback.checkingBackup"),
      target: { page: "settings", settingsSection: "sicherung" },
      linkLabel: t("feedback.viewBackup"),
    });
    setBackupFeedback({
      text: t("feedback.checkingBackup"),
      activityId: activity.id,
    });
    try {
      const preview = await previewDatabaseRestore(file);
      if (epoch !== settingsEpoch.current) {
        activity.dismiss();
        return;
      }
      activity.attention(t("feedback.checkedBackup"));
      setPendingRestore({ file, preview, activity });
      setBackupFeedback(null);
    } catch (previewError) {
      if (epoch !== settingsEpoch.current) {
        activity.dismiss();
        return;
      }
      activity.fail(t("feedback.selectedCheckFailed"));
      setBackupFeedback({
        error: true,
        activityId: activity.id,
        text:
          previewError instanceof Error ? previewError.message : t("feedback.backupCheckFailed"),
      });
    } finally {
      backupInFlight.current = false;
      setIsInspectingBackup(false);
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore || backupInFlight.current) return;
    const { file, preview } = pendingRestore;
    pendingRestore.activity.dismiss();
    backupInFlight.current = true;
    localRestoreInFlight.current = true;
    setPendingRestore(null);
    setIsImporting(true);
    const activity = beginOperationActivity({
      title: t("restore.action"),
      summary: t("feedback.restoring"),
      target: { page: "settings", settingsSection: "sicherung" },
      linkLabel: t("feedback.viewRestore"),
    });
    setBackupFeedback({ text: t("feedback.restoring"), activityId: activity.id });
    try {
      const result = await importDatabase(file, preview.checksum);
      activity.complete(t("feedback.restored"));
      recoveredLibraryPending.current = Boolean(settingsLoadError?.recoveryRequired);
      const renameCount = result.rename_quarantined_count ?? 0;
      const restoredFeedback =
        renameCount > 0
          ? t("feedback.restoredRenames", { count: renameCount })
          : t("feedback.restored");
      setBackupFeedback({
        text: t("feedback.reopening"),
        activityId: activity.id,
      });
      void hasRestoreBackup()
        .then(setRestoreBackupAvailable)
        .catch(() => {});
      invalidateSettingsDrafts();
      expectedSettingsLibraryId.current = undefined;
      try {
        const next = await fetchSettings();
        setSettingsLoadError(null);
        applyLoadedSettings(next);
        adoptPersistedSettings(next);
        setCachePolicyRevision((value) => value + 1);
        setBackupFeedback({ text: restoredFeedback, activityId: activity.id });
      } catch {
        setBackupFeedback({
          text: t("feedback.reopenFailed", { restoredFeedback }),
        });
        hydrateThemeOnLoad.current = true;
        setSettingsLoadAttempt((attempt) => attempt + 1);
      }
    } catch (importError) {
      // A broken connection can lose the response after the library has already changed.
      const unknown = importError instanceof TypeError || importError instanceof SyntaxError;
      const explanation = t("feedback.restoreUnclear");
      if (unknown) {
        activity.attention(explanation);
        setSettingsLoadAttempt((attempt) => attempt + 1);
      } else {
        activity.fail(t("feedback.confirmationFailed"));
      }
      setBackupFeedback({
        error: true,
        activityId: activity.id,
        text: unknown
          ? explanation
          : importError instanceof Error
            ? importError.message
            : t("feedback.restoreFailed"),
      });
    } finally {
      localRestoreInFlight.current = false;
      backupInFlight.current = false;
      setIsImporting(false);
    }
  };

  const restoreButton = (
    <button
      ref={restoreOpener}
      className="secondary-button"
      type="button"
      onClick={handleImportClick}
      disabled={backupActionDisabled}
    >
      {isImporting ? t("restore.work") : t("restore.button")}
    </button>
  );
  const restoreInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".sqlite,.db,application/octet-stream"
      hidden
      onChange={handleImportChange}
    />
  );
  const restoreFeedback = backupFeedback && (
    <>
      <p
        className={
          backupFeedback.error ? "settings-feedback settings-feedback--error" : "settings-feedback"
        }
        role={backupFeedback.error ? "alert" : "status"}
      >
        {backupFeedback.text}
      </p>
      <OpenPathFolder path={backupFeedback.path} isFile label={t("restore.openBackupFolder")} />
      <OperationActivityLink activityId={backupFeedback.activityId} />
    </>
  );

  return (
    <div className="settings-page" ref={settingsPageRef}>
      <div className="settings-page__header" id="settings-start">
        <div>
          <h1 className="settings-page__title">{t("nav.page")}</h1>
        </div>
      </div>
      {isLoading ? (
        <SettingsLoading />
      ) : settingsLoadError ? (
        <div className="settings-card">
          <p role="alert">{settingsLoadError.text}</p>
          {settingsLoadError.recoveryRequired && (
            <p className="settings-card__copy">{t("restore.needGood")}</p>
          )}
          <div className="settings-actions">
            {settingsLoadError.recoveryRequired && restoreButton}
            <button
              className="primary-button"
              type="button"
              onClick={() => setSettingsLoadAttempt((value) => value + 1)}
            >
              {t("setup.retry")}
            </button>
          </div>
          {restoreFeedback}
          {settingsLoadError.recoveryRequired && restoreInput}
        </div>
      ) : (
        <div className="settings-layout">
          <SettingsNavigation
            filenameDirty={filenameFormatChanged}
            logDirty={logLevelChanged}
            active={active}
            section={selectedSection}
            current={subsection}
            sharedAvailable={sharedMaintenanceAvailable}
            onChoose={goToTask}
          />
          <div className="settings-sections">
            <section className="settings-group" id="settings-darstellung">
              <header className="settings-group__header">
                <h2 tabIndex={-1}>{t("section.darstellung")}</h2>
              </header>
              <div className="settings-group__cards">
                <section className="settings-card">
                  <p className="settings-card__copy">{t("appearance.immediate")}</p>

                  <div
                    className="settings-theme-options"
                    role="radiogroup"
                    aria-label={t("section.darstellung")}
                  >
                    {THEME_OPTIONS.map((option) => (
                      <label
                        key={option}
                        className={
                          themeMode === option
                            ? "settings-theme-option settings-theme-option--active"
                            : "settings-theme-option"
                        }
                      >
                        <input
                          type="radio"
                          name="settings-theme"
                          checked={themeMode === option}
                          aria-label={t(`appearance.${option}`)}
                          aria-describedby={`settings-theme-${option}-description`}
                          onChange={() => setThemeMode(option)}
                        />
                        <span className="theme-sample" data-mode={option} aria-hidden="true">
                          {themeMode === option && <Icon name="check" size={16} />}
                        </span>
                        <strong>{t(`appearance.${option}`)}</strong>
                        <span id={`settings-theme-${option}-description`}>
                          {t(`appearance.${option}Description`)}
                        </span>
                      </label>
                    ))}
                  </div>
                  <div className="settings-language" id="settings-language">
                    <LanguagePicker />
                  </div>
                  <AccentSettings />
                  {themeSaveFailed && (
                    <div className="settings-feedback settings-feedback--error">
                      <p role="alert">{t("appearance.saveError")}</p>
                      <button className="secondary-button" type="button" onClick={retryThemeSave}>
                        {t("appearance.retry")}
                      </button>
                    </div>
                  )}
                  <HolidayLookSettings />
                </section>
              </div>
            </section>

            <section className="settings-group" id="settings-modelle" data-help-anchor="models">
              <header className="settings-group__header">
                <h2 tabIndex={-1}>{t("section.modelle")}</h2>
              </header>
              {active && (
                <div className="settings-group__cards">
                  <ModelSetupAction />
                  <FaceModelSettings />
                  <ModelDownloadSettings />
                  <VisualSearchSettings key={`${settings?.library_id}-visual`} />
                  <SemanticSearchSettings key={`${settings?.library_id}-semantic`} />
                </div>
              )}
            </section>

            <section className="settings-group" id="settings-dateinamen">
              <header className="settings-group__header">
                <h2 tabIndex={-1}>{t("section.dateinamen")}</h2>
                <p>{t("filename.intro")}</p>
              </header>
              <div className="settings-group__cards">
                <section className="settings-card">
                  <section
                    className="filename-rule-card filename-rule-card--name"
                    aria-labelledby="filename-rule-name"
                  >
                    <header className="filename-rule-card__header">
                      <div>
                        <h3 id="filename-rule-name">{t("filename.chooseName")}</h3>
                        <p>{t("filename.chooseHelp")}</p>
                      </div>
                    </header>
                    <div
                      className="settings-format-presets"
                      role="group"
                      aria-label={t("filename.nameForm")}
                      ref={nameFormField}
                    >
                      {NAME_FORM_OPTIONS.map((option) => (
                        <button
                          key={option}
                          className={
                            nameFormInput === option
                              ? "settings-format-preset settings-format-preset--active"
                              : "settings-format-preset"
                          }
                          type="button"
                          disabled={isSaving}
                          data-name-form={option}
                          aria-pressed={nameFormInput === option}
                          aria-describedby={`filename-name-form-${option}`}
                          onClick={() => {
                            setNameFormInput(option);
                            setFilenameFeedback(null);
                          }}
                        >
                          <strong>{t(`filename.${option}`)}</strong>
                          <code id={`filename-name-form-${option}`}>{sampleNames(option)[0]}</code>
                        </button>
                      ))}
                    </div>
                    <small>
                      {t(`filename.${nameFormInput}Description`)}
                      {nameFormInput !== "full" && t("filename.sameNames")}
                    </small>
                  </section>

                  <div className="filename-rule-grid">
                    <section className="filename-rule-card" aria-labelledby="filename-rule-start">
                      <header className="filename-rule-card__header">
                        <div>
                          <h3 id="filename-rule-start">{t("filename.blockTitle")}</h3>
                          <p>{t("filename.blockHelp")}</p>
                        </div>
                      </header>
                      <div
                        className="filename-rule-card__formula"
                        aria-label={t("filename.position")}
                      >
                        <span>{t("filename.original")}</span>
                        <strong title={t("filename.separator")}>
                          {visibleSeparator(filenameBlockSeparatorInput, t("filename.noCharacter"))}
                        </strong>
                        <span>{sampleFirst}</span>
                      </div>
                      <div className="settings-format-presets" aria-label={t("filename.block")}>
                        {FILENAME_TO_NAMES_SEPARATOR_PRESETS.map((preset) => (
                          <button
                            key={`${preset.label}-${preset.value}`}
                            className={
                              filenameBlockSeparatorInput === preset.value
                                ? "settings-format-preset settings-format-preset--active"
                                : "settings-format-preset"
                            }
                            type="button"
                            disabled={isSaving}
                            aria-pressed={filenameBlockSeparatorInput === preset.value}
                            onClick={() => {
                              setFilenameBlockSeparatorInput(preset.value);
                              setFilenameFeedback(null);
                            }}
                          >
                            <strong>{t(preset.label)}</strong>
                            <code>
                              {t("feedback.sampleFilename", {
                                separator: preset.value,
                                name: sampleFirst,
                              })}
                            </code>
                          </button>
                        ))}
                      </div>
                      <label className="settings-field filename-rule-card__custom">
                        <span>{t("filename.custom")}</span>
                        <input
                          className="settings-number-input settings-text-input"
                          type="text"
                          value={filenameBlockSeparatorInput}
                          disabled={isSaving}
                          aria-invalid={invalidBlockSeparator}
                          aria-describedby={
                            invalidBlockSeparator ? "filename-rule-start-error" : undefined
                          }
                          onChange={(event) => {
                            setFilenameBlockSeparatorInput(event.target.value);
                            setFilenameFeedback(null);
                          }}
                          onKeyDown={(event) => {
                            if (
                              event.key === "Enter" &&
                              !event.nativeEvent.isComposing &&
                              !isSaving
                            ) {
                              event.preventDefault();
                              void handleSaveSuffixFormat();
                            }
                          }}
                          placeholder={t("filename.blockPlaceholder")}
                        />
                        {invalidBlockSeparator && (
                          <small
                            id="filename-rule-start-error"
                            className="settings-save-state--error"
                          >
                            {missingBlockSeparator
                              ? t("filename.blockMissing")
                              : t("filename.blockInvalid")}
                          </small>
                        )}
                      </label>
                    </section>

                    <section className="filename-rule-card" aria-labelledby="filename-rule-people">
                      <header className="filename-rule-card__header">
                        <div>
                          <h3 id="filename-rule-people">{t("filename.peopleTitle")}</h3>
                          <p>{t("filename.peopleHelp")}</p>
                        </div>
                      </header>
                      <div
                        className="filename-rule-card__formula"
                        aria-label={t("filename.position")}
                      >
                        <span>{sampleFirst}</span>
                        <strong title={t("filename.join")}>
                          {visibleSeparator(personJoinerInput, t("filename.noCharacter"))}
                        </strong>
                        <span>{sampleSecond}</span>
                      </div>
                      <div className="settings-format-presets" aria-label={t("filename.between")}>
                        {PERSON_NAME_JOINER_PRESETS.map((preset) => (
                          <button
                            key={`${preset.label}-${preset.value}`}
                            className={
                              personJoinerInput === preset.value
                                ? "settings-format-preset settings-format-preset--active"
                                : "settings-format-preset"
                            }
                            type="button"
                            disabled={isSaving}
                            aria-pressed={personJoinerInput === preset.value}
                            onClick={() => {
                              setPersonJoinerInput(preset.value);
                              setFilenameFeedback(null);
                            }}
                          >
                            <strong>{t(preset.label)}</strong>
                            <code>{sampleNames(nameFormInput).join(preset.value)}</code>
                          </button>
                        ))}
                      </div>
                      <label className="settings-field filename-rule-card__custom">
                        <span>{t("filename.custom")}</span>
                        <input
                          className="settings-number-input settings-text-input"
                          type="text"
                          value={personJoinerInput}
                          disabled={isSaving}
                          aria-invalid={invalidPersonJoiner}
                          aria-describedby={
                            invalidPersonJoiner ? "filename-rule-people-error" : undefined
                          }
                          onChange={(event) => {
                            setPersonJoinerInput(event.target.value);
                            setFilenameFeedback(null);
                          }}
                          onKeyDown={(event) => {
                            if (
                              event.key === "Enter" &&
                              !event.nativeEvent.isComposing &&
                              !isSaving
                            ) {
                              event.preventDefault();
                              void handleSaveSuffixFormat();
                            }
                          }}
                          placeholder={t("filename.joinPlaceholder")}
                        />
                        {invalidPersonJoiner && (
                          <small
                            id="filename-rule-people-error"
                            className="settings-save-state--error"
                          >
                            {t("filename.joinInvalid")}
                          </small>
                        )}
                      </label>
                    </section>
                  </div>

                  <div className="settings-actions filename-defaults">
                    <small>
                      {t("filename.originalPreview")} <code>{SAMPLE_BASENAME}</code>
                    </small>
                    <button
                      className="secondary-button"
                      disabled={isSaving}
                      onClick={() => {
                        if (!settings) return;
                        setFilenameBlockSeparatorInput(
                          settings.filename_person_block_separator_default,
                        );
                        setPersonJoinerInput(settings.filename_person_joiner_default);
                        setNameFormInput(settings.filename_person_name_form_default ?? "full");
                        setFilenameFeedback(null);
                      }}
                    >
                      {t("filename.defaults")}
                    </button>
                  </div>
                  <div
                    className="filename-decision"
                    data-dirty={filenameFormatChanged || undefined}
                  >
                    <div className="settings-format-preview filename-format-result">
                      <span className="settings-format-preview__label">
                        {t("filename.preview")}
                      </span>
                      <code>{suffixPreview}</code>
                    </div>

                    <div className="settings-actions">
                      <button
                        className="primary-button"
                        onClick={handleSaveSuffixFormat}
                        aria-label={
                          savingAction === "filename" ? t("filename.saving") : t("filename.save")
                        }
                        disabled={!canSaveFilenameFormat}
                      >
                        {savingAction === "filename" ? (
                          t("filename.saving")
                        ) : (
                          <>
                            <span className="draft-wide">{t("filename.save")}</span>
                            <span className="draft-small">{t("draft.saveShort")}</span>
                          </>
                        )}
                      </button>
                      {filenameFormatChanged && (
                        <button
                          className="secondary-button"
                          type="button"
                          aria-label={t("draft.discard")}
                          disabled={isSaving}
                          onClick={() => {
                            nameFormField.current
                              ?.querySelector<HTMLButtonElement>(
                                `button[data-name-form="${settings.filename_person_name_form ?? "full"}"]`,
                              )
                              ?.focus();
                            setFilenameBlockSeparatorInput(
                              settings.filename_person_block_separator,
                            );
                            setPersonJoinerInput(settings.filename_person_joiner);
                            setNameFormInput(settings.filename_person_name_form ?? "full");
                            setFilenameFeedback(null);
                          }}
                        >
                          <span className="draft-wide">{t("draft.discard")}</span>
                          <span className="draft-small">{t("draft.discardShort")}</span>
                        </button>
                      )}
                    </div>
                    {filenameFormatChanged && !filenameFeedback && (
                      <small
                        className="settings-save-state settings-save-state--pending"
                        role="status"
                      >
                        {t("filename.unsaved")}
                      </small>
                    )}
                    {filenameFeedback && (
                      <p
                        className={
                          filenameFeedback.error
                            ? "settings-feedback settings-feedback--error"
                            : "settings-feedback"
                        }
                        role={filenameFeedback.error ? "alert" : "status"}
                      >
                        {filenameFeedback.text}
                      </p>
                    )}
                  </div>
                  <a className="rename-settings-link" href="#/dateinamen">
                    {t("filename.suggestions")} <span aria-hidden="true">→</span>
                  </a>
                </section>
              </div>
            </section>

            <section className="settings-group" id="settings-erkennung">
              <header className="settings-group__header">
                <h2 tabIndex={-1}>{t("section.erkennung")}</h2>
              </header>
              <div className="settings-group__cards">
                <section className="settings-card settings-card--clustering">
                  <div className="settings-card__title-row">
                    <h3 className="settings-card__title">{t("grouping.precision")}</h3>
                    <GlossaryHint term="groupingPrecision" />
                  </div>
                  <label className="settings-toggle-row settings-grouping-toggle">
                    <input
                      type="checkbox"
                      checked={automaticGrouping}
                      aria-labelledby="grouping-mode"
                      aria-describedby="grouping-summary"
                      aria-disabled={isSaving || !settings}
                      onChange={(event) => void handleAutomaticGrouping(event.target.checked)}
                    />
                    <span>
                      <strong id="grouping-mode">{t("grouping.automatic")}</strong>
                      <small id="grouping-summary">
                        {t(automaticGrouping ? "grouping.adaptive" : "grouping.about")}
                      </small>
                    </span>
                  </label>
                  {savingAction === "grouping" && (
                    <span role="status">{t("grouping.pending")}</span>
                  )}
                  {!automaticGrouping && (
                    <div className="settings-clustering-control">
                      <label className="settings-field">
                        <span className="settings-clustering-control__label">
                          <strong>{t("grouping.accuracy")}</strong>
                          <output>{Math.round(Number(strictnessInput) * 100)} %</output>
                        </span>
                        <input
                          className="settings-clustering-slider"
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={strictnessInput}
                          onChange={(event) => scheduleStrictnessSave(event.target.value)}
                          onPointerUp={flushStrictnessSave}
                          onBlur={flushStrictnessSave}
                          aria-label={t("grouping.slider")}
                          aria-describedby="grouping-summary"
                          aria-valuetext={`${Math.round(Number(strictnessInput) * 100)} %`}
                          disabled={savingAction !== null}
                        />
                        <span className="settings-clustering-scale">
                          <span>{t("grouping.looser")}</span>
                          <span>{t("grouping.stricter")}</span>
                        </span>
                      </label>

                      <div className="settings-clustering-actions">
                        <button
                          className="settings-text-button"
                          type="button"
                          onClick={handleResetStrictness}
                          disabled={isSaving}
                        >
                          {t("grouping.reset")}
                        </button>
                      </div>

                      <span
                        className={`settings-save-state settings-save-state--${clusteringSaveState}`}
                        role="status"
                      >
                        {clusteringSaveState === "pending"
                          ? t("grouping.pending")
                          : clusteringSaveState === "error"
                            ? t("grouping.failed")
                            : t("grouping.saved")}
                      </span>
                    </div>
                  )}
                  {settings && (
                    <details className="settings-clustering-details">
                      <summary>{t("grouping.details")}</summary>
                      <p>{t("grouping.rules")}</p>
                      <p>{t("grouping.why")}</p>
                      <div className="settings-clustering-details__values">
                        <span>
                          {t("grouping.similarity")}{" "}
                          {settings.clustering_profile.neighbor_threshold.toFixed(2)}
                        </span>
                        <span>
                          {t("grouping.cohesion")}{" "}
                          {settings.clustering_profile.cohesion_threshold.toFixed(2)}
                        </span>
                        <span>
                          {t("grouping.assignment")}{" "}
                          {settings.clustering_profile.person_anchor_threshold.toFixed(2)}
                        </span>
                        <span>
                          {t("grouping.required", {
                            percent: Math.round(
                              settings.clustering_profile.cluster_support_ratio * 100,
                            ),
                          })}
                        </span>
                      </div>
                    </details>
                  )}

                  <div className="settings-clustering-recluster">
                    <div>
                      <h3>{t("grouping.regroup")}</h3>
                      <p>{t("grouping.when")}</p>
                    </div>
                    <button
                      ref={reclusterButtonRef}
                      className="secondary-button"
                      type="button"
                      onClick={() => setConfirmRecluster(true)}
                      disabled={isReclustering || isSaving}
                    >
                      {isReclustering ? t("grouping.starting") : t("grouping.start")}
                    </button>
                  </div>
                  {sectionFeedback("erkennung")}
                  {confirmRecluster && (
                    <ConfirmActionDialog
                      title={t("grouping.confirm")}
                      confirmLabel={t("grouping.confirmButton")}
                      returnFocusRef={reclusterButtonRef}
                      onClose={() => setConfirmRecluster(false)}
                      onConfirm={handleRecluster}
                    >
                      <p>{t("grouping.duration")}</p>
                      <p>{t("grouping.stop")}</p>
                    </ConfirmActionDialog>
                  )}
                </section>
              </div>
            </section>

            <section className="settings-group" id="settings-updates">
              <header className="settings-group__header">
                <h2 tabIndex={-1}>{t("section.updates")}</h2>
              </header>
              <div className="settings-group__cards">
                <section className="settings-card">
                  <div className="settings-version">
                    <div>
                      <strong>Face Manager</strong>
                      <span>{t("updates.installed", { version: __APP_VERSION__ })}</span>
                    </div>
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={handleManualUpdateCheck}
                      disabled={isCheckingUpdates}
                    >
                      <Icon name="refresh" size={16} />
                      {isCheckingUpdates ? t("updates.checking") : t("updates.doCheck")}
                    </button>
                  </div>
                  <label className="settings-toggle-row">
                    <input
                      type="checkbox"
                      checked={settings?.automatic_update_checks ?? true}
                      onChange={(event) => void handleAutomaticUpdateChecks(event.target.checked)}
                      disabled={isSaving}
                    />
                    <span>
                      <strong>{t("updates.enable")}</strong>
                      <small>{t("updates.note")}</small>
                    </span>
                  </label>
                  <p className="settings-card__copy">{t("updates.intro")}</p>
                  {savingAction === "updates" && <span role="status">{t("filename.saving")}</span>}
                  {sectionFeedback("updates")}
                  <UbuntuUpdateOutcome result={lastUbuntuUpdate} />
                </section>
              </div>
            </section>

            <section className="settings-group" id="settings-daten">
              <header className="settings-group__header">
                <h2 tabIndex={-1}>{t("section.daten")}</h2>
              </header>
              <div className="settings-maintenance-compact">
                <MaintenanceLinks
                  logDirty={logLevelChanged}
                  sharedAvailable={sharedMaintenanceAvailable}
                  current={subsection}
                  onChoose={goToTask}
                />
              </div>
              <section
                className="settings-card settings-maintenance-overview"
                aria-labelledby="library-maintenance-overview"
              >
                <h3 id="library-maintenance-overview" className="settings-card__title">
                  {t("restore.libraryStatus")}
                </h3>
                <dl>
                  <dt>
                    <strong>{t("restore.lastExport")}</strong>
                  </dt>
                  <dd>
                    {backupStatus.status === "loaded" ? (
                      backupStatus.generatedAt ? (
                        <time dateTime={backupStatus.generatedAt}>
                          {formatMaintenanceDate(backupStatus.generatedAt, i18n.language)}
                        </time>
                      ) : (
                        t("restore.neverExported")
                      )
                    ) : backupStatus.status === "error" ? (
                      t("restore.unknown")
                    ) : (
                      t("restore.loading")
                    )}
                  </dd>
                  <dt>
                    <strong>{t("restore.lastCheck")}</strong>
                  </dt>
                  <dd>
                    {pathCleanup?.last_check ? (
                      <>
                        <time dateTime={pathCleanup.last_check.completed_at}>
                          {formatMaintenanceDate(
                            pathCleanup.last_check.completed_at,
                            i18n.language,
                          )}
                        </time>
                        {" · "}
                        {t("feedback.unreachable", {
                          count: pathCleanup.last_check.scanned_paths,
                          missing: pathCleanup.last_check.unavailable_paths,
                        })}
                      </>
                    ) : (
                      t("restore.noCheck")
                    )}
                  </dd>
                </dl>
                <p className="settings-card__copy">{t("restore.scope")}</p>
              </section>
              <div className="settings-group__cards">
                <section className="settings-card">
                  <h3 id="settings-sicherung" tabIndex={-1} className="settings-card__title">
                    <Icon name="history" size={18} /> {t("restore.heading")}
                  </h3>
                  <p className="settings-card__copy">{t("restore.headingHelp")}</p>

                  <details className="settings-meta settings-meta--details">
                    <summary>{t("restore.location")}</summary>
                    <code>{settings?.database_path}</code>
                  </details>
                  <OpenPathFolder
                    path={settings?.database_path}
                    isFile
                    label={t("restore.folder")}
                  />

                  <div className="settings-actions">
                    <button
                      className="primary-button"
                      data-help-anchor="backup"
                      type="button"
                      onClick={() => void handleExport()}
                      disabled={backupActionDisabled}
                    >
                      {t("restore.create")}
                    </button>
                    {restoreBackupAvailable && (
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => void handleExport(true)}
                        disabled={backupActionDisabled}
                      >
                        {nativeBackup()?.save_library_backup
                          ? t("restore.savePrevious")
                          : t("restore.download")}
                      </button>
                    )}
                  </div>
                  <div className="settings-recovery">
                    <h4>{t("restore.action")}</h4>
                    <p className="settings-card__copy">{t("restore.choose")}</p>
                    {restoreButton}
                  </div>
                  {restoreFeedback}
                  {restoreInput}
                </section>

                <SharedLibrarySettings controller={sharedLibrary} />

                <div className="settings-maintenance-group">
                  <h3 id="settings-speicherorte" tabIndex={-1}>
                    <Icon name="folder" size={18} /> {t("section.speicherorte")}
                  </h3>
                  <ImagePathCleanupCard
                    key={settings?.library_id}
                    active={active}
                    pathCleanup={pathCleanup}
                    setPathCleanup={setPathCleanup}
                  />
                  {settings && (
                    <PreviewCacheSettings
                      key={cachePolicyRevision}
                      settings={settings}
                      disabled={isImporting || cachePolicySaving}
                      onSavingChange={setCachePolicySaving}
                    />
                  )}
                </div>

                <ArchiveRepair active={active} />

                <section className="settings-card">
                  <h3 id="settings-diagnostics" tabIndex={-1} className="settings-card__title">
                    <Icon name="activity" size={18} /> {t("logs.title")}
                  </h3>
                  <p className="settings-card__copy">{t("logs.about")}</p>

                  <label className="settings-field">
                    <span>{t("logs.level")}</span>
                    <select
                      ref={logLevelField}
                      className="app-select settings-select-input"
                      value={fileLogLevelInput}
                      disabled={isSaving}
                      aria-describedby="settings-log-save-policy"
                      onChange={(event) => {
                        setFileLogLevelInput(event.target.value as AppSettings["file_log_level"]);
                        report("protokoll");
                      }}
                    >
                      {LOG_LEVEL_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {t(`logs.${option}`)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="settings-format-help">
                    <span>{t(`logs.${fileLogLevelInput}Description`)}</span>
                  </div>

                  <details className="settings-meta settings-meta--details">
                    <summary>{t("logs.location")}</summary>
                    <code>{settings?.error_log_path}</code>
                  </details>
                  <OpenPathFolder path={settings?.error_log_path} isFile label={t("logs.open")} />

                  <div className="settings-actions">
                    <button
                      className="primary-button"
                      onClick={handleSaveLogLevel}
                      disabled={isSaving || !logLevelChanged}
                    >
                      {savingAction === "logs" ? t("filename.saving") : t("logs.save")}
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={isSaving || !logLevelChanged}
                      onClick={() => {
                        if (!settings) return;
                        logLevelField.current?.focus();
                        setFileLogLevelInput(settings.file_log_level);
                        report("protokoll");
                      }}
                    >
                      {t("draft.discard")}
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={isSaving || fileLogLevelInput === settings?.file_log_level_default}
                      onClick={() => {
                        if (!settings) return;
                        logLevelField.current?.focus();
                        setFileLogLevelInput(settings.file_log_level_default);
                        report("protokoll");
                      }}
                    >
                      {t("logs.reset")}
                    </button>
                  </div>
                  <p id="settings-log-save-policy" className="settings-card__copy">
                    {logLevelChanged ? t("logs.unsaved") : t("logs.policy")}
                  </p>
                  {sectionFeedback("protokoll")}
                </section>
              </div>
            </section>
          </div>
        </div>
      )}
      {active && pendingRestore && (
        <RestoreConfirmation
          file={pendingRestore.file}
          preview={pendingRestore.preview}
          recovering={settingsLoadError?.recoveryRequired ?? false}
          onClose={() => {
            pendingRestore.activity.dismiss();
            setPendingRestore(null);
            requestAnimationFrame(() => restoreOpener.current?.focus());
          }}
          onConfirm={() => void confirmRestore()}
        />
      )}
    </div>
  );
};

export default SettingsPage;
