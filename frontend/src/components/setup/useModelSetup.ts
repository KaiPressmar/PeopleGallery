import { useTranslation } from "react-i18next";
import { useState } from "react";
import { getVerifiedWorkspaceLibraryId } from "../../utils/events";
import { useVisualIndexStatus } from "../visual-search/VisualIndexStatus";
import {
  downloadSemanticSearchModel,
  updateSemanticSearch,
} from "../visual-search/semanticSearchApi";
import { useSemanticSearchStatus } from "../visual-search/useSemanticSearchStatus";
import { updateVisualSearchSettings } from "../visual-search/visualSearchApi";
import { searchConfigured, setupSearch } from "./setupSearch";

export function useModelSetup() {
  const { t } = useTranslation("settings");
  const index = useVisualIndexStatus();
  const semantic = useSemanticSearchStatus();
  const [actionError, setActionError] = useState("");
  const readError = index.error || semantic.error;
  const loading = Boolean(readError) || !index.status || !semantic.status;
  const busy = index.busy || semantic.busy;
  const installed = semantic.status?.model_installed;
  const ready =
    searchConfigured(installed, index.status) && searchConfigured(installed, semantic.status);
  const retry = () => {
    setActionError("");
    index.refresh();
    semantic.retry();
  };

  const start = async () => {
    if (busy || ready || loading) return;
    setActionError("");
    const library = getVerifiedWorkspaceLibraryId();
    const sameLibrary = () => library === getVerifiedWorkspaceLibraryId();

    try {
      // One download provides both encoders. Only an explicit request changes the library.
      const download = installed
        ? Promise.resolve(true)
        : semantic.change(async () => {
            const result = await downloadSemanticSearchModel();
            if (!result.model_installed) throw new Error(t("packageStatus.missing"));
            return result;
          }, "download");
      await Promise.all([
        setupSearch(
          Boolean(installed),
          index.status,
          () => download,
          (change) => index.change(() => updateVisualSearchSettings(change)),
          sameLibrary,
          t("packageStatus.libraryChanged"),
        ),
        setupSearch(
          Boolean(installed),
          semantic.status,
          () => download,
          (change) => semantic.change(() => updateSemanticSearch(change)),
          sameLibrary,
          t("packageStatus.libraryChanged"),
        ),
      ]);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : t("packageStatus.enableFailed"));
    }
  };

  const error = readError || (!ready && (actionError || semantic.actionError)) || "";
  return { index, semantic, ready, loading, busy, error, start, retry };
}
