import i18next from "i18next";
import { useTranslation } from "react-i18next";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { API_BASE, apiFetch, readApiError, type RuntimeInfo } from "../../utils/api";
import "./runtime-status.css";

type ProviderState = "idle" | "checking" | "active" | "fallback" | "error";
type ProviderDetails = {
  provider_state?: ProviderState;
  provider_reason?: string;
  provider_timings_ms?: Record<string, number>;
  execution_provider: string;
  compute_mode: "gpu" | "cpu";
  provider_initialized?: boolean;
};
type EmbeddingSpaceDetails = { embedding_space_mismatch_count?: number | null };
export type RuntimeStatusInfo = RuntimeInfo & ProviderDetails & EmbeddingSpaceDetails;

const REASONS = {
  not_checked: "hardware.not_checked",
  initializing: "hardware.initializing",
  checking_cuda: "hardware.checking_cuda",
  checking_intel: "hardware.checking_intel",
  checking_cpu: "hardware.checking_cpu",
  cuda_active: "hardware.cuda_active",
  intel_active: "hardware.intel_active",
  cpu_only: "hardware.cpu_only",
  gpu_unavailable: "hardware.gpu_unavailable",
  cuda_probe_failed: "hardware.cuda_probe_failed",
  cuda_startup_failed: "hardware.cuda_startup_failed",
  intel_startup_failed: "hardware.intel_startup_failed",
  cuda_inference_failed: "hardware.cuda_inference_failed",
  intel_inference_failed: "hardware.intel_inference_failed",
  model_assets_failed: "hardware.model_assets_failed",
  model_setup_required: "hardware.model_setup_required",
  model_weights_invalid: "hardware.model_weights_invalid",
  cpu_startup_failed: "hardware.cpu_startup_failed",
  cpu_inference_failed: "hardware.cpu_inference_failed",
  diagnostic_busy: "hardware.diagnostic_busy",
  diagnostic_unsupported: "hardware.diagnostic_unsupported",
  diagnostic_timeout: "hardware.diagnostic_timeout",
  diagnostic_models_missing: "hardware.diagnostic_models_missing",
  diagnostic_worker_failed: "hardware.diagnostic_worker_failed",
} as const;

const PHASES = {
  model_assets: "hardware.model_assets",
  provider_probe: "hardware.provider_probe",
  runtime_preload: "hardware.runtime_preload",
  device_probe: "hardware.device_probe",
  sessions: "hardware.sessions",
  detection_session: "hardware.detection_session",
  recognition_session: "hardware.recognition_session",
  prepare: "hardware.prepare",
  warmup: "hardware.warmup",
} as const;
const HARDWARE: Record<string, string> = { cuda: "NVIDIA", intel: "Intel", cpu: "CPU" };

function phaseLabel(stage: string): string | undefined {
  const [hardware, ...parts] = stage.split("_");
  const key = HARDWARE[hardware] ? parts.join("_") : stage;
  if (!Object.prototype.hasOwnProperty.call(PHASES, key)) return undefined;
  const phase = i18next.t(PHASES[key as keyof typeof PHASES], { ns: "shell" });
  return HARDWARE[hardware] ? `${HARDWARE[hardware]} · ${phase}` : phase;
}

function reasonLabel(reason?: string) {
  if (!reason || !Object.prototype.hasOwnProperty.call(REASONS, reason)) return undefined;
  return i18next.t(REASONS[reason as keyof typeof REASONS], { ns: "shell" });
}

function providerName(details: ProviderDetails) {
  const t = i18next.getFixedT(null, "shell");
  if (details.execution_provider === "CUDAExecutionProvider") return "NVIDIA CUDA";
  if (details.execution_provider === "OpenVINOExecutionProvider") return t("hardware.intel");
  return t("hardware.cpu");
}

function Timings({ details }: { details?: ProviderDetails | null }) {
  const { t, i18n } = useTranslation("shell");
  const timings = Object.entries(details?.provider_timings_ms ?? {}).flatMap(([stage, ms]) => {
    const label = phaseLabel(stage);
    return label ? [{ stage, label, ms }] : [];
  });
  if (timings.length === 0) return null;
  return (
    <details className="runtime-status__timings">
      <summary>{t("hardware.timings")}</summary>
      <dl>
        {timings.map(({ stage, label, ms }) => (
          <div key={stage}>
            <dt>{label}</dt>
            <dd>{Math.round(ms).toLocaleString(i18n.language)} ms</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default function RuntimeStatus({
  runtime,
  unavailable,
  route,
}: {
  runtime: RuntimeStatusInfo | null;
  unavailable: boolean;
  route: string;
}) {
  const { t } = useTranslation("shell");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const panelId = useId();
  const [checking, setChecking] = useState(false);
  const [diagnostic, setDiagnostic] = useState<ProviderDetails | null>(null);
  const [diagnosticHardware, setDiagnosticHardware] = useState<RuntimeInfo["hardware"]>(null);
  const [diagnosticError, setDiagnosticError] = useState("");
  const state =
    runtime?.provider_state ??
    (runtime?.provider_initialized === false ? "idle" : runtime ? "active" : "checking");
  const mode =
    !unavailable && (state === "active" || state === "fallback")
      ? runtime?.compute_mode
      : undefined;
  const hardware = diagnosticHardware ?? runtime?.hardware;
  const label = unavailable
    ? t("hardware.unavailable")
    : state === "idle"
      ? hardware
        ? t("hardware.devices")
        : t("hardware.idle")
      : state === "checking"
        ? t("hardware.checking")
        : state === "error"
          ? t("hardware.error")
          : state === "fallback"
            ? t("hardware.fallback")
            : (mode?.toUpperCase() ?? t("hardware.checking"));
  const reason = unavailable
    ? t("hardware.offline")
    : mode === "gpu" && runtime
      ? t("hardware.recognitionProvider", { provider: providerName(runtime) })
      : (reasonLabel(runtime?.provider_reason) ??
        (runtime && mode
          ? t("hardware.provider", { provider: providerName(runtime) })
          : t("hardware.loading")));

  useEffect(() => setOpen(false), [route]);

  useLayoutEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const navigation = () => setOpen(false);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    window.addEventListener("popstate", navigation);
    window.addEventListener("hashchange", navigation);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("popstate", navigation);
      window.removeEventListener("hashchange", navigation);
    };
  }, [open]);

  const startDiagnostic = async () => {
    setChecking(true);
    setDiagnostic(null);
    setDiagnosticError("");
    try {
      const response = await apiFetch(`${API_BASE}/runtime/gpu-diagnostic`, {
        method: "POST",
        signal: AbortSignal.timeout(35_000),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, t("hardware.testUnavailable")));
      const result: ProviderDetails & Pick<RuntimeInfo, "hardware"> = await response.json();
      setDiagnostic(result);
      if (result.hardware) setDiagnosticHardware(result.hardware);
    } catch (error) {
      setDiagnosticError(
        error instanceof Error ? error.message : t("hardware.diagnostic_worker_failed"),
      );
    } finally {
      setChecking(false);
    }
  };

  const outcome = reasonLabel(diagnostic?.provider_reason);
  return (
    <div
      className="runtime-status"
      ref={root}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        type="button"
        ref={trigger}
        className={`compute-mode-badge compute-mode-badge--${mode ?? "unknown"}`}
        aria-label={t("hardware.label", { label })}
        title={t("hardware.label", { label })}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="compute-mode-badge__indicator" aria-hidden="true" />
        <span className="runtime-status__badge-copy">
          <strong>{t("hardware.badge")}</strong>
          <small>{label}</small>
        </span>
      </button>
      <section
        className="runtime-status__panel"
        id={panelId}
        ref={panel}
        tabIndex={-1}
        hidden={!open}
        aria-label={t("hardware.heading")}
      >
        {hardware && (
          <dl className="runtime-status__devices">
            <dt>{t("hardware.cpu")}</dt>
            <dd>{hardware.cpu_name || hardware.architecture || t("hardware.unknown")}</dd>
            <dt>{t("hardware.graphics")}</dt>
            {hardware.graphics.map(({ vendor, pci_id }, index) => (
              <dd key={`${pci_id}-${index}`}>
                {vendor} · PCI {pci_id}
              </dd>
            ))}
            {!hardware.graphics.length && hardware.graphics_complete && (
              <dd>{t("hardware.noGraphics")}</dd>
            )}
            {!hardware.graphics_complete && <dd>{t("hardware.incomplete")}</dd>}
          </dl>
        )}
        <strong>{t("hardware.recognition")}</strong>
        <p>{reason}</p>
        {!unavailable && (runtime?.embedding_space_mismatch_count ?? 0) > 0 && (
          <p>
            {t("hardware.incompatible", { count: runtime?.embedding_space_mismatch_count ?? 0 })}
          </p>
        )}
        <Timings details={runtime} />
        <button
          type="button"
          className="secondary-button"
          disabled={checking || unavailable || state === "checking"}
          onClick={() => void startDiagnostic()}
        >
          {checking ? t("hardware.testing") : t("hardware.test")}
        </button>
        {diagnostic && (
          <div className="runtime-status__result">
            <p role={diagnostic.provider_state === "error" ? "alert" : "status"}>
              {outcome && outcome !== reason ? outcome : t("hardware.tested")}
            </p>
            <Timings details={diagnostic} />
          </div>
        )}
        {diagnosticError && <p role="alert">{diagnosticError}</p>}
      </section>
    </div>
  );
}
