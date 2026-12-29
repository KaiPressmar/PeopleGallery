import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "../shared/ActionButton";
import SearchField from "../shared/SearchField";
import DialogFrame from "../shared/DialogFrame";
import { initialQuery, type Kind, type PhoneProps, type Query } from "./types";

const kinds: Kind[] = [
  "screenshot",
  "document",
  "chat",
  "favorite",
  "stacked",
  "live",
  "portrait",
  "undated",
  "noLocation",
  "noAlbum",
  "blurry",
  "dark",
  "bright",
  "lowres",
];

export function PhoneFilters({
  query,
  saved,
  onQuery,
  onRemove,
  onClose,
  result,
  loading,
  error,
}: Pick<
  PhoneProps,
  "query" | "saved" | "onQuery" | "onRemove" | "onClose" | "result" | "loading" | "error"
>) {
  const { t } = useTranslation("media");
  const [draft, setDraft] = useState(query);
  const change = (kind: Kind, choice: string) => {
    const include = draft.include.filter((k) => k !== kind);
    const exclude = draft.exclude.filter((k) => k !== kind);
    if (choice === "include") include.push(kind);
    if (choice === "exclude") exclude.push(kind);
    setDraft({ ...draft, include, exclude });
  };
  const describe = (q: Query) =>
    [
      t(`discover.scope.${q.scope}`),
      q.scope === "highlights" || q.scope === "memories" ? q.count : null,
      !q.personalized ? t("discover.noAffinity") : null,
      q.literal ? t("discover.literal") : null,
      q.text,
      q.subject,
      ...q.include.map((k) => t(`discover.kind.${k}`)),
      ...q.exclude.map((k) => t("discover.without", { name: t(`discover.kind.${k}`) })),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <div className="discover-overlay">
      <DialogFrame
        className="discover discover--filters"
        title={t("discover.filters")}
        onClose={onClose}
        headerActions={
          <ActionButton variant="quiet" onClick={onClose}>
            {t("discover.cancel")}
          </ActionButton>
        }
      >
        <div className="discover__scroll">
          {error && <p role="alert">{t("discover.error")}</p>}
          {saved.length > 0 && (
            <section>
              <h3>{t("discover.smart")}</h3>
              <p>{t("discover.smartHint")}</p>
              {saved.map((q) => (
                <div className="discover__saved" key={JSON.stringify(q)}>
                  <ActionButton icon="album" onClick={() => onQuery(q)}>
                    {describe(q)}
                  </ActionButton>
                  <ActionButton
                    variant="quiet"
                    aria-label={t("discover.removeNamed", { name: describe(q) })}
                    disabled={loading || error}
                    onClick={() => onRemove(q)}
                  >
                    {t("discover.remove")}
                  </ActionButton>
                </div>
              ))}
            </section>
          )}
          <section>
            <h3>{t("discover.subject")}</h3>
            {(result?.semanticAvailable || draft.subject) && (
              <SearchField
                label={t("discover.subject")}
                placeholder={t("discover.subjectExample")}
                value={draft.subject}
                onChange={(subject) => setDraft({ ...draft, subject })}
                onClear={() => setDraft({ ...draft, subject: "" })}
                maxLength={160}
              />
            )}
            <p>{t(result?.semanticAvailable ? "discover.subjectHint" : "discover.noSubject")}</p>
          </section>
          <section>
            <h3>{t("discover.readText")}</h3>
            <label className="discover__check">
              <input
                type="checkbox"
                checked={draft.ocr}
                disabled={!result?.ocrAvailable && !draft.ocr}
                onChange={(e) => setDraft({ ...draft, literal: false, ocr: e.target.checked })}
              />
              {t("discover.ocr")}
            </label>
            <p>{t(result?.ocrAvailable ? "discover.ocrHint" : "discover.noOcr")}</p>
          </section>
          <section>
            <label className="discover__check">
              <input
                type="checkbox"
                checked={draft.personalized}
                onChange={(e) => setDraft({ ...draft, personalized: e.target.checked })}
              />
              {t("discover.personalize")}
            </label>
            <p>{t("discover.affinityHint")}</p>
            <h3>{t("discover.combine")}</h3>
            {kinds.map((k) => (
              <label key={k} className="discover__criterion">
                {t(`discover.kind.${k}`)}
                <select
                  value={
                    draft.include.includes(k)
                      ? "include"
                      : draft.exclude.includes(k)
                        ? "exclude"
                        : "any"
                  }
                  onChange={(e) => change(k, e.target.value)}
                >
                  <option value="any">{t("discover.any")}</option>
                  <option value="include">{t("discover.include")}</option>
                  <option value="exclude">{t("discover.exclude")}</option>
                </select>
              </label>
            ))}
          </section>
          {result && (
            <p>
              {t("discover.activity", {
                corrected: result.corrected,
                reviewed: result.reviewed,
                preferred: result.preferred,
                dismissed: result.dismissed,
              })}
            </p>
          )}
        </div>
        <footer>
          <ActionButton variant="quiet" onClick={() => onQuery(initialQuery)}>
            {t("discover.reset")}
          </ActionButton>
          <ActionButton variant="primary" onClick={() => onQuery(draft)}>
            {t("discover.apply")}
          </ActionButton>
        </footer>
      </DialogFrame>
    </div>
  );
}
