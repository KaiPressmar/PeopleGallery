import locale from "i18next";
import React from "react";
import { WorkspaceLoadError } from "../layout/workspaceModules";

interface Props {
  children: React.ReactNode;
  title?: string;
}

interface State {
  error: Error | null;
  retryKey: number;
}

class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, retryKey: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(locale.t("workspace:couldntDisplayInterface"), error, info);
  }

  private retry = () => {
    this.setState((state) => ({ error: null, retryKey: state.retryKey + 1 }));
  };

  render() {
    if (this.state.error) {
      const reloadApp = this.state.error instanceof WorkspaceLoadError;
      return (
        <section className="page-error" role="alert">
          <span aria-hidden="true">!</span>
          <h2>{this.props.title ?? locale.t("workspace:couldntDisplayThisView")}</h2>
          <p>
            {locale.t(
              reloadApp
                ? "workspace:reloadApplicationHint"
                : "workspace:reloadThisViewIfTheProblemPersists",
            )}
          </p>
          <button
            className="neon-button"
            onClick={reloadApp ? () => window.location.reload() : this.retry}
            type="button"
          >
            {locale.t(reloadApp ? "workspace:reloadApplication" : "workspace:reloadView")}
          </button>
          <details>
            <summary>{locale.t("workspace:technicalDetails")}</summary>
            <code>{this.state.error.message}</code>
          </details>
        </section>
      );
    }
    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}

export default ErrorBoundary;
