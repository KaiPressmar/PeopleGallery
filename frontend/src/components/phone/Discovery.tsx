import { useRef, useState } from "react";
import { useApiResource } from "../../hooks/useApiResource";
import { API_BASE, requestJson } from "../../utils/api";
import PhoneDialog from "./PhoneDialog";
import { initialQuery, type Query, type Result, type PhoneProps } from "./types";

type Page = Result & { library_id: string; saved: Query[] };
function post<T>(path: string, body: unknown, signal?: AbortSignal) {
  return requestJson<T>(
    API_BASE + "/discovery/" + path,
    {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    "",
  );
}

export default function Discovery({
  onClose,
  onAlbum,
  onTrips,
  onOpen,
  initialText,
}: Pick<PhoneProps, "onClose" | "onTrips" | "onAlbum" | "onOpen"> & { initialText: string }) {
  const [query, setQuery] = useState({ ...initialQuery, text: initialText.slice(0, 160) });
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const key = JSON.stringify(query);
  const { data, loading, error, reload } = useApiResource(key, async (signal) => ({
    key,
    page: await post<Page>("search", query, signal),
  }));
  const page = data?.key === key ? data.page : undefined;
  async function save(path: string, body: object) {
    if (!page || pending.current) return;
    pending.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await post(path, { ...body, library_id: page.library_id });
      reload();
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  return (
    <PhoneDialog
      query={query}
      result={page}
      loading={loading || saving}
      error={failed || !!error}
      saved={page?.saved ?? []}
      onQuery={(next) => {
        setFailed(false);
        if (JSON.stringify(next) === key) reload();
        else setQuery(next);
      }}
      onAction={(id, action) =>
        void save("choice", { id, action, signals: page?.photos.find((p) => p.id === id)?.kinds })
      }
      onSave={(q) => void save("saved", { query: q, remove: false })}
      onRemove={(q) => void save("saved", { query: q, remove: true })}
      onAlbum={onAlbum}
      onClose={onClose}
      onOpen={onOpen}
      onTrips={onTrips}
    />
  );
}
