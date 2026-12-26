import { getVerifiedWorkspaceLibraryId } from "../../utils/events";
import { useTranslation } from "react-i18next";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";
import { useModalFocus } from "../../hooks/useModalFocus";
import { copyTextToClipboard } from "../../utils/clipboard";
import "./lan-access.css";

type LanCommand =
  "status" | "start" | "invite" | "approve" | "reject" | "revoke" | "rename" | "stop";
const durations = [15, 30, 60] as const;
type ShareDuration = (typeof durations)[number];
type ShareOptions = {
  people: boolean;
  locations: boolean;
  favorites: boolean;
  photoIds?: number[];
  minutes: ShareDuration;
};
type SharePermissions = Pick<ShareOptions, "people" | "locations" | "favorites"> & {
  restricted: boolean;
  count: number;
};
type ShareContext = {
  libraryId?: string;
  target: string;
  photoIds?: number[];
};
type StartedShare = { expiresAt?: string; sourceIds: number[]; restricted: boolean };
type LanPayload = {
  libraryId?: string;
  target?: string;
  id?: string;
  name?: string;
  networkId?: string;
  setup?: boolean;
  options?: ShareOptions;
};

type LanInvitation = { url: string; expiresAt: string; target: string };
type PendingDevice = { id: string; name: string; code: string };
type LanDevice = { id: string; name: string; connected: boolean; lastSeenAt: string };

type LanStatus = {
  available: boolean;
  active: boolean;
  error?: string;
  networkId?: string;
  networkLabel?: string;
  setupAvailable?: boolean;
  public?: boolean;
  blocked?: boolean;
  expiresAt?: string;
  permissions?: SharePermissions;
  invitation?: LanInvitation | null;
  pending?: PendingDevice[];
  devices?: LanDevice[];
};

type LanApi = { lan_access(command: LanCommand, payload?: LanPayload): Promise<LanStatus> };

const DEFAULT_TARGET = "#/bilder";
const openEvent = "face-manager:open-lan-access";
const errorCodes = [
  "alreadyActive",
  "invalidOptions",
  "libraryChanged",
  "networkChanged",
  "networkPolicy",
  "setupFailed",
  "publicNetwork",
  "networkLocked",
  "listenerFailed",
  "networkUnavailable",
  "deviceLimit",
  "notReady",
  "timeout",
] as const;

export function lanApi() {
  const api = (window as Window & { pywebview?: { api?: LanApi } }).pywebview?.api;
  return typeof api?.lan_access === "function" ? api : undefined;
}

function currentTarget(hash: string) {
  if (
    /^#\/(?:bilder\/foto\/[1-9]\d*|weltkarte(?:\/foto\/[1-9]\d*)?|gesichter-pruefen\/(?:verzeichnis|person\/[1-9]\d*))$/.test(
      hash,
    )
  ) {
    return hash;
  }
  return DEFAULT_TARGET;
}

function shareContext(hash: string, selection?: number[]): ShareContext {
  const target = currentTarget(hash);
  const photoId = Number(target.match(/\/foto\/(\d+)$/)?.[1]);
  const photoIds = selection?.length
    ? [...new Set(selection)].sort((first, second) => first - second)
    : Number.isSafeInteger(photoId)
      ? [photoId]
      : undefined;
  return { target, photoIds, libraryId: getVerifiedWorkspaceLibraryId() };
}

export function openLanAccess(hash: string, selection?: number[]) {
  window.dispatchEvent(new CustomEvent(openEvent, { detail: shareContext(hash, selection) }));
}

function permittedTarget(target: string, options: Pick<ShareOptions, "people" | "locations">) {
  if (target.startsWith("#/gesichter-pruefen") && !options.people) return DEFAULT_TARGET;
  if (target.startsWith("#/weltkarte") && !options.locations) {
    return target.replace("#/weltkarte", DEFAULT_TARGET);
  }
  return target;
}

function timeLabel(locale: string, value?: string) {
  const date = new Date(value ?? "");
  return Number.isFinite(date.getTime())
    ? date.toLocaleTimeString(locale, { timeStyle: "short" })
    : undefined;
}

function qrImage(url: string) {
  const code = qrcode(0, "M");
  code.addData(url);
  code.make();
  return code.createDataURL(5, 20);
}

type SendCommand = (
  command: Exclude<LanCommand, "status">,
  payload?: LanPayload,
) => Promise<boolean>;

function DeviceList({
  devices,
  connected,
  busy,
  send,
}: {
  devices: LanDevice[];
  connected: number;
  busy: boolean;
  send: SendCommand;
}) {
  const { t, i18n } = useTranslation("shell");
  const [editing, setEditing] = useState<{ id: string; name: string }>();
  const heading = useId();

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = editing?.name.trim();
    if (!editing || !name) return;
    if (await send("rename", { id: editing.id, name })) setEditing(undefined);
  };

  return (
    <section className="lan-access__section" aria-labelledby={heading}>
      <h3 id={heading}>{t("devices.devices")}</h3>
      <p>{t("devices.count", { connected, paired: devices.length })}</p>
      {!devices.length && <p>{t("devices.empty")}</p>}
      <ul className="lan-access__devices">
        {devices.map((device) => {
          const lastSeen = timeLabel(i18n.language, device.lastSeenAt);
          return (
            <li key={device.id}>
              {editing?.id === device.id ? (
                <form className="lan-access__rename" onSubmit={(event) => void save(event)}>
                  <label>
                    {t("devices.name")}
                    <input
                      value={editing.name}
                      maxLength={60}
                      required
                      disabled={busy}
                      onChange={(event) => setEditing({ id: device.id, name: event.target.value })}
                    />
                  </label>
                  <div className="lan-access__actions">
                    <button
                      type="submit"
                      className="secondary-button"
                      disabled={busy || !editing.name.trim()}
                    >
                      {t("devices.save")}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => setEditing(undefined)}
                    >
                      {t("devices.cancel")}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="lan-access__device-copy">
                    <strong>{device.name}</strong>
                    <span>
                      {device.connected
                        ? t("devices.connected")
                        : lastSeen
                          ? t("devices.lastSeen", { lastSeen })
                          : t("devices.offline")}
                    </span>
                  </div>
                  <div className="lan-access__actions">
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={busy}
                      aria-label={t("devices.renameDevice", { name: device.name })}
                      onClick={() => setEditing({ id: device.id, name: device.name })}
                    >
                      {t("devices.rename")}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={busy}
                      aria-label={t("devices.disconnectDevice", { name: device.name })}
                      onClick={() => void send("revoke", { id: device.id })}
                    >
                      {t("devices.disconnect")}
                    </button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ShareSetup({
  status,
  context,
  busy,
  send,
}: {
  status: LanStatus;
  context: ShareContext;
  busy: boolean;
  send: SendCommand;
}) {
  const { t } = useTranslation("shell");
  const { networkId, networkLabel, setupAvailable } = status;
  const scopeName = useId();
  const networkLabelId = useId();
  const [trusted, setTrusted] = useState(false);
  const [setup, setSetup] = useState(true);
  const [restricted, setRestricted] = useState(Boolean(context.photoIds?.length));
  const [options, setOptions] = useState<ShareOptions>({
    people: false,
    locations: false,
    favorites: false,
    minutes: 30,
  });
  const enabled =
    status.available &&
    !status.blocked &&
    status.public === false &&
    Boolean(networkId && networkLabel);
  const start = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trusted || !enabled || busy) return;
    void send("start", {
      libraryId: context.libraryId,
      target: permittedTarget(context.target, options),
      networkId,
      setup: Boolean(setupAvailable && setup),
      options: { ...options, ...(restricted ? { photoIds: context.photoIds } : {}) },
    });
  };
  return (
    <form className="lan-access__setup" onSubmit={start}>
      <p>{t("devices.description")}</p>
      <p>{t("devices.local")}</p>
      {status.blocked ? (
        <p role="alert" className="lan-access__error">
          {t("devices.errors.networkPolicy")}
        </p>
      ) : status.public ? (
        <>
          {networkLabel && <p>{t("devices.network", { name: networkLabel })}</p>}
          <p className="lan-access__error">{t("devices.errors.publicNetwork")}</p>
        </>
      ) : enabled ? (
        <>
          <fieldset className="lan-access__section" disabled={busy}>
            <legend>{t("devices.scope")}</legend>
            {context.photoIds && (
              <>
                <label className="lan-access__choice">
                  <input
                    type="radio"
                    name={scopeName}
                    checked={restricted}
                    onChange={() => setRestricted(true)}
                  />
                  {t("devices.selectedPhotos", { count: context.photoIds.length })}
                </label>
                <label className="lan-access__choice">
                  <input
                    type="radio"
                    name={scopeName}
                    checked={!restricted}
                    onChange={() => setRestricted(false)}
                  />
                  {t("devices.wholeLibrary")}
                </label>
              </>
            )}
            {!context.photoIds && <p>{t("devices.wholeLibrary")}</p>}
            <p>{t("devices.readOnlyDefault")}</p>
            {(["people", "locations", "favorites"] as const).map((permission) => (
              <label key={permission} className="lan-access__choice">
                <input
                  type="checkbox"
                  checked={options[permission]}
                  onChange={(event) =>
                    setOptions({ ...options, [permission]: event.currentTarget.checked })
                  }
                />
                {t(`devices.permissions.${permission}`)}
              </label>
            ))}
            <label className="lan-access__duration">
              {t("devices.duration")}
              <select
                value={options.minutes}
                onChange={(event) => {
                  const minutes = durations.find((value) => String(value) === event.target.value);
                  if (minutes) setOptions({ ...options, minutes });
                }}
              >
                {durations.map((minutes) => (
                  <option value={minutes} key={minutes}>
                    {t("devices.minutes", { count: minutes })}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
          <fieldset className="lan-access__section" disabled={busy}>
            <legend>{t("devices.networkAccess")}</legend>
            <p id={networkLabelId}>{t("devices.network", { name: networkLabel })}</p>
            <label className="lan-access__choice">
              <input
                type="checkbox"
                aria-describedby={networkLabelId}
                required
                checked={trusted}
                onChange={(event) => setTrusted(event.currentTarget.checked)}
              />
              {t("devices.trust")}
            </label>
            {setupAvailable && (
              <label className="lan-access__choice">
                <input
                  type="checkbox"
                  checked={setup}
                  onChange={(event) => setSetup(event.currentTarget.checked)}
                />
                {t("devices.setup")}
              </label>
            )}
          </fieldset>
          <div className="lan-access__actions">
            <button type="submit" className="neon-button" disabled={busy || !trusted}>
              {t("devices.start")}
            </button>
          </div>
        </>
      ) : (
        <p role={busy ? "status" : undefined}>
          {t(busy ? "devices.checking" : "devices.errors.networkUnavailable")}
        </p>
      )}
    </form>
  );
}

function ActiveAccess({ permissions }: { permissions: SharePermissions }) {
  const { t } = useTranslation("shell");
  return (
    <div className="lan-access__section">
      <h3>{t("devices.activeScope")}</h3>
      <p>
        {permissions.restricted
          ? t("devices.selectedPhotos", { count: permissions.count })
          : t("devices.wholeLibrary")}
      </p>
      <ul className="lan-access__permissions">
        <li>{t(permissions.people ? "devices.access.people" : "devices.access.noPeople")}</li>
        <li>
          {t(permissions.locations ? "devices.access.locations" : "devices.access.noLocations")}
        </li>
        <li>{t(permissions.favorites ? "devices.access.favorites" : "devices.access.readOnly")}</li>
      </ul>
    </div>
  );
}

function LanDialog({
  status,
  context,
  startedShare,
  readError,
  busy,
  error,
  onClose,
  send,
  trigger,
}: {
  status?: LanStatus;
  context: ShareContext;
  startedShare?: StartedShare;
  readError: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  send: SendCommand;
  trigger: RefObject<HTMLButtonElement>;
}) {
  const { t, i18n } = useTranslation("shell");
  const dialog = useRef<HTMLElement>(null);
  const titleId = useId();
  const [copy, setCopy] = useState<{ url: string; error: boolean }>();
  const permissions = status?.permissions;
  const sameSelection =
    status?.expiresAt === startedShare?.expiresAt &&
    permissions?.restricted === startedShare?.restricted &&
    context.photoIds?.length === startedShare?.sourceIds.length &&
    context.photoIds?.every((id, index) => id === startedShare?.sourceIds[index]);
  const differentSelection = Boolean(context.photoIds && !sameSelection);
  const requestedTarget = permissions
    ? permittedTarget(context.target, permissions)
    : DEFAULT_TARGET;
  const eligibleInvite = status?.active && permissions && !differentSelection && !readError;
  const invitation =
    eligibleInvite && status.invitation?.target === requestedTarget ? status.invitation : undefined;
  const pending = status?.pending ?? [];
  const devices = status?.devices ?? [];
  const connected = devices.filter((entry) => entry.connected).length;
  const expiresAt = timeLabel(i18n.language, status?.expiresAt);
  const inviteExpiresAt = timeLabel(i18n.language, invitation?.expiresAt);
  const qrUrl = useMemo(() => {
    if (!invitation?.url) return undefined;
    try {
      return qrImage(invitation.url);
    } catch {
      return undefined;
    }
  }, [invitation?.url]);

  useModalFocus(dialog, onClose, !busy, true, undefined, undefined, trigger);

  const copyLink = async () => {
    if (!invitation?.url) return;
    try {
      await copyTextToClipboard(invitation.url);
      setCopy({ url: invitation.url, error: false });
    } catch {
      setCopy({ url: invitation.url, error: true });
    }
  };

  return createPortal(
    <div className="lan-access__overlay">
      <section
        ref={dialog}
        className="lan-access__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="lan-access__header">
          <h2 id={titleId}>{t("devices.title")}</h2>
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>
            {t("devices.close")}
          </button>
        </header>
        <div className="lan-access__body">
          {!status && !error && <p role="status">{t("devices.checking")}</p>}
          {error && (
            <p className="lan-access__error" role="alert">
              {error}
            </p>
          )}
          {status && !status.active && !readError && (
            <ShareSetup
              key={JSON.stringify([
                status.networkId,
                status.networkLabel,
                status.public,
                status.blocked,
              ])}
              status={status}
              context={context}
              busy={busy}
              send={send}
            />
          )}
          {status?.active && (
            <p>{expiresAt ? t("devices.activeUntil", { expiresAt }) : t("devices.active")}</p>
          )}
          {status?.active && permissions && <ActiveAccess permissions={permissions} />}
          <span className="lan-access__announcement" role="status">
            {pending.length > 0 ? t("devices.request") : ""}
          </span>
          {pending.map((request, index) => (
            <section key={request.id} className="lan-access__section lan-access__request">
              <h3 data-initial-focus={index === 0 ? true : undefined} tabIndex={-1}>
                {t("devices.allowTitle")}
              </h3>
              <p>{t("devices.verify", { name: request.name })}</p>
              <p
                className="lan-access__code"
                aria-label={t("devices.code", { code: request.code })}
              >
                {request.code}
              </p>
              <div className="lan-access__actions">
                <button
                  type="button"
                  className="neon-button"
                  disabled={busy}
                  onClick={() => void send("approve", { id: request.id })}
                >
                  {t("devices.allow")}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => void send("reject", { id: request.id })}
                >
                  {t("devices.deny")}
                </button>
              </div>
            </section>
          ))}
          {invitation && !pending.length && (
            <section className="lan-access__section lan-access__invitation">
              <h3>{t("devices.invitation")}</h3>
              <p>{t("devices.instructions")}</p>
              {qrUrl && <img className="lan-access__qr" src={qrUrl} alt={t("devices.qr")} />}
              {inviteExpiresAt && <p>{t("devices.expires", { time: inviteExpiresAt })}</p>}
              <label className="lan-access__link">
                {t("devices.link")}
                <input value={invitation.url} readOnly onFocus={(event) => event.target.select()} />
              </label>
              <button type="button" className="secondary-button" onClick={() => void copyLink()}>
                {t("devices.copy")}
              </button>
              <span role="status">
                {copy?.url === invitation.url &&
                  (copy.error ? t("devices.failedCopy") : t("devices.copied"))}
              </span>
            </section>
          )}
          {status?.active && differentSelection && <p>{t("devices.selectionConflict")}</p>}
          {eligibleInvite && !invitation && !pending.length && (
            <div className="lan-access__actions">
              <button
                type="button"
                className="neon-button"
                disabled={busy}
                onClick={() => void send("invite", { target: requestedTarget })}
              >
                {status.invitation
                  ? t("devices.replaceInvitation")
                  : devices.length
                    ? t("devices.another")
                    : t("devices.newInvitation")}
              </button>
            </div>
          )}
          {status?.active && (
            <>
              <DeviceList devices={devices} connected={connected} busy={busy} send={send} />
              <details className="lan-access__section">
                <summary>{t("devices.troubleshoot")}</summary>
                <p>{t("devices.troubleshootHint")}</p>
              </details>
              <footer className="lan-access__actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => void send("stop")}
                >
                  {t("devices.end")}
                </button>
              </footer>
            </>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}

export default function LanAccessButton() {
  const { t } = useTranslation("shell");
  const [hasBridge, setHasBridge] = useState(() => Boolean(lanApi()));
  const [status, setStatus] = useState<LanStatus>();
  const [context, setContext] = useState<ShareContext>();
  const [startedShare, setStartedShare] = useState<StartedShare>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [readError, setReadError] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const mutating = useRef(false);
  const revision = useRef(0);
  const active = Boolean(status?.active);
  const open = context !== undefined;
  const connected = status?.devices?.filter((device) => device.connected).length ?? 0;
  const waiting = status?.pending?.length ?? 0;

  useEffect(() => {
    let cancelled = false;
    let reading = false;
    const refresh = async () => {
      const api = lanApi();
      if (!api) return;
      setHasBridge(true);
      if (reading || mutating.current) return;
      reading = true;
      const expectedRevision = revision.current;
      try {
        const next = await api.lan_access("status");
        if (!cancelled && expectedRevision === revision.current) {
          setStatus(next);
          setReadError(false);
        }
      } catch {
        if (!cancelled && expectedRevision === revision.current) setReadError(true);
      } finally {
        reading = false;
      }
    };
    void refresh();
    window.addEventListener("pywebviewready", refresh);
    const poll = active || open ? window.setInterval(refresh, 1500) : undefined;
    return () => {
      cancelled = true;
      window.removeEventListener("pywebviewready", refresh);
      window.clearInterval(poll);
    };
  }, [active, open]);

  useEffect(() => {
    if (!hasBridge) return;
    const openFromSelection = (event: Event) => {
      const request = (event as CustomEvent<ShareContext>).detail;
      if (request) {
        setError("");
        setContext(request);
      }
    };
    window.addEventListener(openEvent, openFromSelection);
    return () => window.removeEventListener(openEvent, openFromSelection);
  }, [hasBridge]);

  const send: SendCommand = async (command, payload) => {
    const api = lanApi();
    if (!api || mutating.current) return false;
    mutating.current = true;
    revision.current += 1;
    setBusy(true);
    setError("");
    try {
      const next = await api.lan_access(command, payload);
      const needsNetwork = !next.active && next.available && !next.networkId;
      if (command !== "start" || !needsNetwork) setStatus(next);
      setReadError(false);
      setError(next.error ?? "");
      if (!next.error && command === "start") {
        setStartedShare(
          next.active && context?.photoIds
            ? {
                expiresAt: next.expiresAt,
                sourceIds: context.photoIds,
                restricted: Boolean(payload?.options?.photoIds),
              }
            : undefined,
        );
      }
      if (!next.active && command === "stop") setStartedShare(undefined);
      if (needsNetwork) {
        try {
          setStatus(await api.lan_access("status"));
        } catch {
          setStatus(next);
          setReadError(true);
        }
      }
      return !next.error;
    } catch {
      setError("failed");
      return false;
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  };

  if (!hasBridge) return null;
  const title = t("devices.title");
  const label = waiting
    ? t("devices.pending", { title })
    : active
      ? t("devices.connectedTitle", { title, connected })
      : title;
  const errorCode = error || status?.error;
  const knownError = errorCodes.find((code) => code === errorCode);
  const errorLabel = errorCode
    ? t(knownError ? `devices.errors.${knownError}` : "devices.failed")
    : readError
      ? t("devices.unreadable")
      : "";
  return (
    <>
      <button
        ref={trigger}
        className="theme-toggle lan-access-trigger"
        type="button"
        aria-haspopup="dialog"
        data-help-anchor="lan-access"
        aria-expanded={open}
        aria-label={label}
        title={label}
        data-active={active || undefined}
        onClick={() => {
          setError("");
          setContext(shareContext(window.location.hash));
        }}
      >
        <span className="lan-access-trigger__phone" aria-hidden="true" />
        <span className="lan-access-trigger__label" aria-hidden="true">
          {t("devices.devicesShort")}
        </span>
        {active && (
          <span className="lan-access-trigger__count" aria-hidden="true">
            {connected}
          </span>
        )}
        {waiting > 0 && (
          <span className="lan-access-trigger__request" aria-hidden="true">
            !
          </span>
        )}
      </button>
      <span className="lan-access__announcement" role="status">
        {waiting > 0 ? t("devices.wantsConnect") : ""}
      </span>
      {context && (
        <LanDialog
          status={status}
          context={context}
          startedShare={startedShare}
          readError={readError}
          busy={busy}
          error={errorLabel}
          onClose={() => setContext(undefined)}
          send={send}
          trigger={trigger}
        />
      )}
    </>
  );
}
