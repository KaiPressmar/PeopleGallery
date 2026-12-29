import { useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { imageThumbnailUrl } from "../../utils/api";
import { ActionButton } from "../shared/ActionButton";
import DialogFrame from "../shared/DialogFrame";
import { Icon } from "../shared/Icon";
import LoadingStatus from "../shared/LoadingStatus";
import SearchField from "../shared/SearchField";
import { DiscoveryProgress } from "./DiscoveryProgress";
import { SearchInterpretation } from "./SearchInterpretation";
import { PhoneFilters } from "./PhoneFilters";
import { PhoneReview } from "./PhoneReview";
import { initialQuery, type Query, type Photo, type PhoneProps } from "./types";
import "./PhoneDialog.css";

export default function PhoneDialog(props: PhoneProps) {
  const { query, result, onClose, onQuery, onOpen, onTrips, loading, error } = props;
  const { t } = useTranslation("media");
  const [draft, setDraft] = useState(query.text);
  const [filters, setFilters] = useState(false);
  const [review, setReview] = useState<Photo>();
  const [grouped, setGrouped] = useState(true);
  const [selected, setSelected] = useState<number[]>([]);
  const [previous, setPrevious] = useState<number[]>([]);
  const apply = (q: Query) => {
    setDraft(q.text);
    setFilters(false);
    setSelected([]);
    setPrevious([]);
    onQuery({ ...initialQuery, ...q, offset: 0 });
  };
  const update = (patch: Partial<Query>) => apply({ ...query, text: draft.trim(), ...patch });
  const photos = result?.photos ?? [];
  const groups = new Map<number, Photo[]>();
  for (const photo of photos) {
    const key = photo.stack || photo.id;
    const group = groups.get(key);
    if (group) group.push(photo);
    else groups.set(key, [photo]);
  }
  const stacks = groups.size < photos.length;
  const shown =
    grouped && stacks
      ? [...groups].map(([id, group]) => group.find((item) => item.id === id) ?? group[0])
      : photos;
  const picked = photos.filter((photo) => selected.includes(photo.id));
  const target = selected.length ? picked : photos;
  const undated = target.filter((p) => p.kinds.includes("undated")).slice(0, 48);
  const activeFilters = [
    ...(query.subject ? [query.subject] : []),
    ...query.include.map((k) => t(`discover.kind.${k}`)),
    ...query.exclude.map((k) => t("discover.without", { name: t(`discover.kind.${k}`) })),
    ...(!query.personalized ? [t("discover.noAffinity")] : []),
    ...(query.ocr ? [t("discover.ocr")] : []),
  ];
  const hasQuery = query.literal || activeFilters.length > 0 || query.text || query.scope !== "all";
  const modified = query.text !== draft.trim();
  const smart = { ...query, offset: 0 };
  const isSaved = props.saved.some(
    (s) =>
      JSON.stringify({ ...initialQuery, ...s }) === JSON.stringify({ ...initialQuery, ...smart }),
  );
  const unavailable = loading || error || modified;
  const scopes = ["all", "import", "memories", "highlights"] as const;
  return createPortal(
    <>
      <div className="discover-overlay" {...(filters || review ? { inert: "" } : {})}>
        <DialogFrame
          title={t("discover.title")}
          className="discover"
          onClose={onClose}
          headerActions={
            <ActionButton variant="quiet" icon="close" onClick={onClose}>
              {t("discover.close")}
            </ActionButton>
          }
        >
          <div className="discover__scroll">
            <div className="discover__scope">
              <span>{t("discover.library")}</span>
              <DiscoveryProgress
                blocked={!!selected.length || unavailable || filters || !!review || query.ocr}
                refresh={() => onQuery({ ...query })}
              />
            </div>
            <form
              className="discover__toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                update({});
              }}
            >
              <select
                aria-label={t("discover.source")}
                value={query.scope}
                onChange={(e) => update({ scope: e.target.value as Query["scope"] })}
              >
                {scopes.map((scope) => (
                  <option key={scope} value={scope}>
                    {t(`discover.scope.${scope}`)}
                  </option>
                ))}
              </select>
              {(query.scope === "highlights" || query.scope === "memories") && (
                <select
                  value={query.count}
                  aria-label={t("discover.count")}
                  onChange={(e) => update({ count: Number(e.target.value) })}
                >
                  {[5, 10, 20, 50, 100].map((n) => (
                    <option value={n} key={n}>
                      {n}
                    </option>
                  ))}
                </select>
              )}
              <SearchField
                className="discover__search"
                label={t("discover.search")}
                placeholder={t(query.literal ? "discover.nameHint" : "discover.example")}
                value={draft}
                maxLength={512}
                onChange={setDraft}
                onClear={() => update({ text: "", literal: false })}
              />
              <ActionButton type="submit" icon="search">
                {t("discover.go")}
              </ActionButton>
              <ActionButton icon="filter" onClick={() => setFilters(true)}>
                {t("discover.filters")}
              </ActionButton>
            </form>
            <div className="discover__context">
              {(draft.trim() || query.literal) && !query.ocr && (
                <label className="discover__check">
                  <input
                    type="checkbox"
                    checked={query.literal}
                    onChange={(e) => update({ literal: e.target.checked })}
                  />
                  {t("discover.literal")}
                </label>
              )}
              {activeFilters.length > 0 && <strong>{activeFilters.join(" · ")}</strong>}
              {hasQuery && (
                <ActionButton variant="quiet" onClick={() => apply(initialQuery)}>
                  {t("discover.reset")}
                </ActionButton>
              )}
              {hasQuery && !query.ocr && (
                <ActionButton
                  variant="quiet"
                  icon="album"
                  disabled={isSaved || modified || error || loading || !result}
                  onClick={() => props.onSave(smart)}
                >
                  {t(isSaved ? "discover.saved" : "discover.save")}
                </ActionButton>
              )}
            </div>
            {loading ? (
              <LoadingStatus>{t("discover.loading")}</LoadingStatus>
            ) : error ? (
              <div role="alert">
                {t("discover.error")}{" "}
                <ActionButton onClick={() => onQuery({ ...query })}>
                  {t("discover.retry")}
                </ActionButton>
              </div>
            ) : (
              result && (
                <div key={JSON.stringify(query)}>
                  {!modified && result.interpretation && (
                    <SearchInterpretation plan={result.interpretation} />
                  )}
                  <div className="discover__context">
                    <span role="status">
                      {t(query.ocr ? "discover.ocrProgress" : "discover.progress", {
                        hits: photos.length,
                        start: result.scanned ? query.offset + 1 : 0,
                        end: query.offset + result.scanned,
                        total: result.total,
                      })}
                    </span>
                    {stacks && (
                      <label className="discover__check">
                        <input
                          type="checkbox"
                          checked={grouped}
                          disabled={picked.length > 0}
                          onChange={(e) => setGrouped(e.target.checked)}
                        />
                        {t("discover.group")}
                      </label>
                    )}
                  </div>
                  {(query.subject ||
                    (result.interpretation?.subject &&
                      !result.interpretation.fallback &&
                      result.semanticAvailable)) && (
                    <p>
                      {t(result.semanticAvailable ? "discover.subjectHint" : "discover.noSubject")}
                    </p>
                  )}
                  {query.scope === "memories" && <p>{t("discover.month")}</p>}
                  {query.scope === "highlights" && <p>{t("discover.rank")}</p>}
                  {query.ocr && (!result.ocrAvailable || result.ocrFailed > 0) && (
                    <p role="alert">
                      {result.ocrAvailable
                        ? t("discover.failed", { amount: result.ocrFailed })
                        : t("discover.noOcr")}
                    </p>
                  )}
                  {modified && <p role="status">{t("discover.pending")}</p>}
                  {result.interpretation?.ambiguous.length ? null : photos.length === 0 ? (
                    <div className="discover__empty">
                      <Icon name="photos" size={40} />
                      <h3>{t("discover.empty")}</h3>
                      <p>{t(result.hasMore ? "discover.nextHint" : "discover.emptyHint")}</p>
                    </div>
                  ) : (
                    <div className="discover__grid">
                      {shown.map((p) => {
                        const group = groups.get(p.stack || p.id)!;
                        return (
                          <div key={p.id} className="discover__tile">
                            <button
                              type="button"
                              className="discover__image"
                              disabled={modified}
                              onClick={() => setReview(p)}
                            >
                              <img src={imageThumbnailUrl(p.id)} alt={p.filename} loading="lazy" />
                              {grouped && group.length > 1 && (
                                <span>
                                  <Icon name="layers" size={16} />
                                  {t("discover.stackSize", { amount: group.length })}
                                </span>
                              )}
                              {p.preferred && (
                                <span>
                                  <Icon name="suggestion" size={16} />
                                  {t("discover.preferred")}
                                </span>
                              )}
                            </button>
                            <label>
                              <input
                                type="checkbox"
                                checked={selected.includes(p.id)}
                                aria-label={t("discover.select", { name: p.filename })}
                                disabled={modified}
                                onChange={(e) =>
                                  setSelected(
                                    e.target.checked
                                      ? [...selected, p.id]
                                      : selected.filter((id) => id !== p.id),
                                  )
                                }
                              />
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {(result.hasMore || previous.length > 0) && (
                    <div className="discover__pages">
                      {previous.length > 0 && (
                        <ActionButton
                          disabled={modified}
                          icon="back"
                          onClick={() => {
                            setSelected([]);
                            setPrevious(previous.slice(0, -1));
                            onQuery({ ...query, offset: previous[previous.length - 1] });
                          }}
                        >
                          {t("discover.previous")}
                        </ActionButton>
                      )}
                      {result.hasMore && (
                        <ActionButton
                          disabled={modified}
                          icon="forward"
                          onClick={() => {
                            setSelected([]);
                            setPrevious([...previous, query.offset]);
                            onQuery({ ...query, offset: query.offset + result.scanned });
                          }}
                        >
                          {t("discover.next")}
                        </ActionButton>
                      )}
                    </div>
                  )}
                </div>
              )
            )}
          </div>
          <footer>
            {picked.length > 0 && (
              <ActionButton
                disabled={unavailable}
                icon="album"
                onClick={() => props.onAlbum(picked.map((p) => p.id))}
              >
                {t("discover.album", { amount: picked.length })}
              </ActionButton>
            )}
            {picked.length > 0 && (
              <ActionButton variant="quiet" onClick={() => setSelected([])}>
                {t("discover.clear")}
              </ActionButton>
            )}
            {undated.length > 0 && (
              <ActionButton
                disabled={unavailable}
                icon="route"
                onClick={() => onTrips(undated.map((p) => p.id))}
              >
                {t("discover.trips", { amount: undated.length })}
              </ActionButton>
            )}
            <ActionButton
              variant="primary"
              icon="photos"
              disabled={unavailable || !target.length}
              onClick={() => onOpen(target.map((p) => p.id))}
            >
              {t(picked.length ? "discover.openPicked" : "discover.openPage", {
                amount: target.length,
              })}
            </ActionButton>
          </footer>
        </DialogFrame>
      </div>
      {filters && (
        <PhoneFilters
          {...props}
          query={{ ...query, text: draft.trim() }}
          onClose={() => setFilters(false)}
          onQuery={apply}
        />
      )}
      {review && (
        <PhoneReview
          initial={review}
          group={groups.get(review.stack || review.id) ?? [review]}
          onClose={() => setReview(undefined)}
          onOpen={onOpen}
          onAction={(id, action) => {
            setReview(undefined);
            setSelected([]);
            props.onAction(id, action);
          }}
        />
      )}
    </>,
    document.body,
  );
}
