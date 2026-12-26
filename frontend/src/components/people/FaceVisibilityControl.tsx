import { useTranslation } from "react-i18next";
import ActionPopover from "../shared/ActionPopover";
import { OptionGroup } from "../shared/OptionGroup";
import type { FaceOverlayMode } from "./ImageGrid";
import "./FaceVisibility.css";

export function useFaceOptions() {
  const { t } = useTranslation("media");
  return [
    { value: "all", label: t("allFaces") },
    { value: "assigned", label: t("assignedFaces") },
    { value: "none", label: t("noMarkers") },
  ] as const;
}

export function FaceVisibilityControl({
  mode,
  scope,
  onChange: update,
}: {
  mode: FaceOverlayMode;
  scope: Exclude<FaceOverlayMode, "none">;
  onChange: (value: FaceOverlayMode) => void;
}) {
  const { t } = useTranslation("media");

  const faceOptions = useFaceOptions();
  const shown = mode !== "none";
  const scopeLabel = faceOptions.find((option) => option.value === mode)?.label;
  return (
    <div className="face-visibility" role="group" aria-label={t("facesInPhoto")}>
      <button
        type="button"
        className="face-visibility__toggle"
        aria-pressed={shown}
        aria-label={t("faceMarkers")}
        aria-description={scopeLabel}
        title={shown ? t("hideMarkers") : t("showMarkers")}
        onClick={() => update(shown ? "none" : scope)}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3" />
          <path d="M8.5 9v1m7-1v1M9 14a4 4 0 0 0 6 0" />
          {mode === "assigned" ? (
            <path d="m15 19 2 2 5-5" />
          ) : (
            <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
          )}
          {!shown && <path d="M2 2l20 20" />}
        </svg>
      </button>
      <ActionPopover label={t("visibleFaces")} triggerText="">
        <OptionGroup
          label={t("faceMarkers")}
          value={mode}
          options={faceOptions}
          onChange={update}
        />
      </ActionPopover>
    </div>
  );
}
