import { LanguagePicker } from "../../i18n/LanguagePicker";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import LoadingStatus from "../shared/LoadingStatus";
import LanLibrary from "./LanLibrary";
import {
  LanClient,
  parseInvitation,
  sessionEnded,
  type LanInvitation,
  type LanPairing,
  type LanSession,
} from "./lanApi";
import "./lan.css";

const SESSION_INTERVAL = 15_000;
const RETRY_INTERVAL = 2_500;

export function takeInvitation(): LanInvitation | null {
  const fragment = location.hash;
  if (!fragment || fragment.startsWith("#/")) return null;
  history.replaceState(null, "", location.pathname);
  return parseInvitation(fragment);
}

type Connection =
  | { state: "loading" | "ended" | "offline" | "unsupported" }
  | { state: "waiting"; code: string }
  | { state: "live"; client: LanClient };

function LanConnection({ invitation }: { invitation: LanInvitation | null }) {
  const { t } = useTranslation("lan");

  const supported = window.isSecureContext && typeof WebTransport === "function";
  const [connection, setConnection] = useState<Connection>({
    state: !invitation ? "ended" : supported ? "loading" : "unsupported",
  });
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState(false);
  const peer = useRef<LanClient>();
  const stopped = useRef(false);
  const disconnecting = useRef(false);
  const retry = useRef<() => void>();

  const closePeer = useCallback(() => {
    const client = peer.current;
    peer.current = undefined;
    client?.close();
  }, []);

  const lock = useCallback(() => {
    stopped.current = true;
    closePeer();
    setConnection({ state: "ended" });
  }, [closePeer]);

  const onLibrarySessionEnded = useCallback(
    (client: LanClient) => {
      if (peer.current === client) lock();
    },
    [lock],
  );

  useEffect(() => {
    if (!invitation || !supported) return;
    let active = true;
    let stage: "invite" | "pair" | "live" = "invite";
    let resumeToken: string | undefined;
    let expiresAt = 0;
    let timer: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;

    function schedule(delay: number) {
      clearTimeout(timer);
      if (active && !stopped.current) timer = setTimeout(tick, delay);
    }

    function rememberSession(response: LanSession, client: LanClient) {
      const expiry = Date.parse(response.expiresAt);
      if (!Number.isFinite(expiry) || expiry <= Date.now()) {
        lock();
        return;
      }
      if (response.resumeToken) resumeToken = response.resumeToken;
      if (stage !== "live") {
        const target = response.target?.startsWith("#/") ? response.target : "#/bilder";
        history.replaceState(null, "", `${location.pathname}${target}`);
      }
      stage = "live";
      expiresAt = expiry;
      setConnection((current) =>
        current.state === "live" && current.client === client ? current : { state: "live", client },
      );
    }

    async function check() {
      if (!active || stopped.current || request || disconnecting.current) return;
      if (expiresAt && Date.now() >= expiresAt) {
        lock();
        return;
      }
      request = new AbortController();
      const { signal } = request;
      let delay = RETRY_INTERVAL;
      try {
        let client = peer.current;
        const reconnecting = !client?.open;
        if (reconnecting) {
          if (stage === "pair" || (stage === "live" && !resumeToken)) {
            lock();
            return;
          }
          client = await LanClient.connect(invitation, signal);
          if (!active || stopped.current) {
            client.close();
            return;
          }
          peer.current = client;
          void client.closed.then((ended) => {
            if (!active || stopped.current || peer.current !== client) return;
            if (ended || stage === "pair") lock();
            else {
              setConnection({ state: "offline" });
              schedule(RETRY_INTERVAL);
            }
          });
        }
        let response: LanPairing;
        if (stage === "invite") {
          stage = "pair";
          response = await client.request<LanPairing>("pair", {
            signal,
            method: "POST",
            body: { token: invitation.token },
          });
        } else if (stage === "pair") {
          response = await client.request<LanPairing>("pair", { signal });
        } else if (reconnecting) {
          response = await client.request<LanSession>("resume", {
            signal,
            method: "POST",
            body: { token: resumeToken },
          });
        } else {
          response = await client.request<LanSession>("session", { signal });
        }
        if (!active || stopped.current) return;
        if (response.state === "pending") {
          setConnection({ state: "waiting", code: response.code });
        } else {
          rememberSession(response, client);
          delay = Math.min(SESSION_INTERVAL, Math.max(0, expiresAt - Date.now()));
        }
      } catch (error) {
        if (!active || stopped.current) return;
        if (sessionEnded(error)) lock();
        else {
          if (stage !== "pair") closePeer();
          setConnection({ state: "offline" });
        }
      } finally {
        request = undefined;
        schedule(delay);
      }
    }

    function tick() {
      if (document.visibilityState === "visible") void check();
    }

    function recheck() {
      clearTimeout(timer);
      tick();
    }

    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) recheck();
    }

    retry.current = recheck;
    void check();
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("online", recheck);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      active = false;
      retry.current = undefined;
      request?.abort();
      closePeer();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("online", recheck);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [invitation, supported, lock, closePeer]);

  async function disconnect(client: LanClient) {
    if (disconnecting.current) return;
    disconnecting.current = true;
    setEnding(true);
    setEndError(false);
    try {
      await client.request<void>("session", { method: "DELETE" });
      lock();
    } catch (error) {
      if (sessionEnded(error)) lock();
      else setEndError(true);
    } finally {
      disconnecting.current = false;
      setEnding(false);
      retry.current?.();
    }
  }

  return (
    <div className="lan-app">
      <header className="lan-header">
        <LanguagePicker />
        <div>
          <strong>Face Manager</strong>
          {connection.state === "live" && <span>{t("online")}</span>}
        </div>
        {connection.state === "live" && (
          <button
            className="secondary-button"
            type="button"
            disabled={ending}
            aria-busy={ending || undefined}
            onClick={() => void disconnect(connection.client)}
          >
            {t("disconnect")}
          </button>
        )}
      </header>
      {connection.state === "live" ? (
        <>
          {(ending || endError) && (
            <div className="lan-feedback">
              {ending ? (
                <LoadingStatus>{t("disconnecting")}</LoadingStatus>
              ) : (
                <p className="lan-error" role="alert">
                  {t("disconnectFailed")}
                </p>
              )}
            </div>
          )}
          <LanLibrary client={connection.client} onSessionEnded={onLibrarySessionEnded} />
        </>
      ) : (
        <main className="lan-status" aria-live="polite">
          {connection.state === "loading" && (
            <>
              <h1>{t("checking")}</h1>
              <p>{t("allow")}</p>
            </>
          )}
          {connection.state === "unsupported" && (
            <>
              <h1>{t("unsupported")}</h1>
              <p>{t("requires")}</p>
            </>
          )}
          {connection.state === "waiting" && (
            <>
              <h1>{t("confirm")}</h1>
              <p>{t("compare")}</p>
              <p className="lan-code" aria-label={t("code", { code: connection.code })}>
                {connection.code}
              </p>
            </>
          )}
          {connection.state === "offline" && (
            <>
              <h1>{t("connecting")}</h1>
              <p>{t("network")}</p>
              <p>{t("firewall")}</p>
              <button type="button" className="secondary-button" onClick={() => retry.current?.()}>
                {t("retry")}
              </button>
            </>
          )}
          {connection.state === "ended" && (
            <>
              <h1>{t("ended")}</h1>
              <p>{t("invite")}</p>
            </>
          )}
        </main>
      )}
    </div>
  );
}

export default function LanApp({ invitation }: { invitation: LanInvitation | null }) {
  const [launch, setLaunch] = useState({ invitation, number: 0 });
  useEffect(() => {
    function openInvitation() {
      if (!location.hash || location.hash.startsWith("#/")) return;
      const next = takeInvitation();
      setLaunch((previous) => ({ invitation: next, number: previous.number + 1 }));
    }
    window.addEventListener("hashchange", openInvitation);
    return () => window.removeEventListener("hashchange", openInvitation);
  }, []);
  return <LanConnection key={launch.number} invitation={launch.invitation} />;
}
