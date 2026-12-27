import { useTranslation } from "react-i18next";
import { WinterLights } from "./WinterScene";
import { Icon } from "../shared/Icon";
import React from "react";
import type { AppPage } from "../../App";
import type { SharedLibraryState } from "../../utils/api";
import { WORKSPACE_VIEWPORT_CHANGED } from "../../utils/workspaceZoom";
import Sidebar from "./Sidebar";
import Topbar, { type TopbarAction } from "./Topbar";
import "./help-entry.css";
import "./workspace-history.css";

interface NavigationControls {
  id: string;
  canBack: boolean;
  canForward: boolean;
  backPage?: AppPage;
  forwardPage?: AppPage;
  step: (direction: -1 | 1) => boolean;
  notice?: string;
}

function subscribeToWorkspaceViewport(update: () => void) {
  window.addEventListener(WORKSPACE_VIEWPORT_CHANGED, update);
  return () => window.removeEventListener(WORKSPACE_VIEWPORT_CHANGED, update);
}

function isWorkspaceTight() {
  return document.documentElement.hasAttribute("data-workspace-tight");
}

const Layout: React.FC<{
  page: AppPage;
  navigation: NavigationControls;
  sharedLibrary?: SharedLibraryState | null;
  sharedLibraryReadError?: string | null;
  onChangePage: (p: AppPage) => void;
  onShowReleaseNotes?: () => void;
  onShowUpdate?: () => void;
  onShowHelp: () => void;
  onImportStateChange: (open: boolean) => void;
  topbarAction?: TopbarAction;
  preferenceNotice?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  page,
  navigation,
  sharedLibrary,
  sharedLibraryReadError,
  onChangePage,
  onShowReleaseNotes,
  onShowUpdate,
  onShowHelp,
  onImportStateChange,
  topbarAction,
  preferenceNotice,
  children,
}) => {
  const { t } = useTranslation("shell");

  const [rail, setRail] = React.useState(false);
  const themeInNavigation = React.useSyncExternalStore(
    subscribeToWorkspaceViewport,
    isWorkspaceTight,
  );
  const toggleLabel = rail ? t("expand") : t("collapse");
  return (
    <div
      data-rail={rail || undefined}
      className={`app-shell ${page === "people" ? "app-shell--photos" : "app-shell--task"}`}
    >
      <a
        className="workspace-skip-link"
        href="#app-workspace"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("app-workspace")?.focus({ preventScroll: true });
        }}
      >
        {t("skip")}
      </a>
      <Sidebar
        page={page}
        showThemeMenu={themeInNavigation}
        onChangePage={onChangePage}
        onShowReleaseNotes={onShowReleaseNotes}
        onShowUpdate={onShowUpdate}
      />

      <div className="app-main">
        <div className="workspace-header">
          <div className="workspace-location">
            <button
              type="button"
              className="workspace-rail-toggle"
              aria-label={toggleLabel}
              title={toggleLabel + " (Alt+B)"}
              aria-keyshortcuts="Alt+B"
              aria-controls="workspace-sidebar"
              aria-expanded={!rail}
              onClick={() => setRail(!rail)}
            >
              <Icon name="panel" size={20} />
            </button>
            <nav className="workspace-history" aria-label={t("history")}>
              <button
                type="button"
                aria-label={t("back")}
                disabled={!navigation.canBack}
                onClick={() => navigation.step(-1)}
                title={
                  navigation.backPage
                    ? t("toPrevious", { page: t(navigation.backPage) })
                    : t("back")
                }
                aria-keyshortcuts="Alt+ArrowLeft"
              >
                <Icon name="back" />
              </button>
              <button
                type="button"
                aria-label={t("forward")}
                disabled={!navigation.canForward}
                onClick={() => navigation.step(1)}
                title={
                  navigation.forwardPage
                    ? t("toNext", { page: t(navigation.forwardPage) })
                    : t("forward")
                }
                aria-keyshortcuts="Alt+ArrowRight"
              >
                <Icon name="forward" />
              </button>
            </nav>
            <span className="workspace-location__label">{t(page)}</span>
          </div>
          <WinterLights />
          <Topbar
            page={page}
            showThemeMenu={!themeInNavigation}
            route={`${navigation.id}:${window.location.hash}`}
            sharedLibrary={sharedLibrary}
            sharedLibraryReadError={sharedLibraryReadError}
            onShowHelp={onShowHelp}
            onImportStateChange={onImportStateChange}
            action={topbarAction}
          />
        </div>
        {navigation.notice && (
          <p className="workspace-history__notice" role="status">
            {navigation.notice}
          </p>
        )}
        {preferenceNotice}
        <main id="app-workspace" className="app-viewport" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
