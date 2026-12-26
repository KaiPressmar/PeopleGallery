import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import ActionPopover from "../shared/ActionPopover";
import { OptionGroup } from "../shared/OptionGroup";
import "./person-list-tools.css";

const sizes = ["small", "standard", "large"] as const;
export type GridSize = (typeof sizes)[number];

interface AppearanceProps {
  label: string;
  value: GridSize;
  onChange: (size: GridSize) => void;
}

export default function PersonGridAppearance({ label, value, onChange }: AppearanceProps) {
  const { t } = useTranslation("review");
  return (
    <ActionPopover label={t("view")} icon="grid">
      <OptionGroup
        label={label}
        value={value}
        options={sizes.map((value) => ({ value, label: t(`size_${value}`) }))}
        onChange={onChange}
      />
    </ActionPopover>
  );
}

interface ListToolsProps<T extends string> {
  children: ReactNode;
  sort: T;
  options: readonly { value: T; label: string }[];
  onSort: (value: T) => void;
  size?: AppearanceProps;
  actions?: ReactNode;
  disabled?: boolean;
}

/** Keep search, ordering and density in one predictable row in both lists. */
export function PersonListTools<T extends string>({
  children,
  sort,
  options,
  onSort,
  size,
  actions,
  disabled,
}: ListToolsProps<T>) {
  const { t } = useTranslation("review");
  return (
    <div className="person-list-tools">
      {children}
      <div className="person-list-tools__display">
        <ActionPopover label={t("sort")} icon="sort">
          <fieldset className="person-list-tools__order" disabled={disabled}>
            <OptionGroup label={t("sortBy")} value={sort} options={options} onChange={onSort} />
          </fieldset>
        </ActionPopover>
        {size && <PersonGridAppearance {...size} />}
        {actions}
      </div>
    </div>
  );
}
