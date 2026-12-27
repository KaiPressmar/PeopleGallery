import { useTranslation } from "react-i18next";
import { useId } from "react";

export type SearchScopeChoice = "" | "scope" | "library";

export default function SearchScopeField({
  label,
  omitted,
  value,
  disabled,
  onChange,
}: {
  label?: string;
  omitted?: readonly string[];
  value: SearchScopeChoice;
  disabled?: boolean;
  onChange: (choice: SearchScopeChoice) => void;
}) {
  const { t: copy } = useTranslation("workspace");

  const selectionId = useId();
  const noticeId = useId();
  if (!label && !omitted?.length) return <p>{copy("searchScopeEntireLibrary")}</p>;
  return (
    <div className="visual-search-dialog__scope">
      <label htmlFor={selectionId}>{copy("searchScope")}</label>
      <select
        id={selectionId}
        value={value}
        disabled={disabled}
        aria-describedby={omitted?.length ? noticeId : undefined}
        onChange={(event) => onChange(event.currentTarget.value as SearchScopeChoice)}
      >
        {omitted?.length ? <option value="">{copy("chooseWhereToSearch")}</option> : null}
        {label ? <option value="scope">{label}</option> : null}
        <option value="library">{copy("entireLibrary")}</option>
      </select>
      {omitted?.length ? (
        <p id={noticeId}>
          {copy("photoFiltersThatDontApply")} {omitted.join(", ")}.
        </p>
      ) : null}
    </div>
  );
}
