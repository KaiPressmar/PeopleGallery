import { useTranslation } from "react-i18next";
import type { ReleaseNotesSection } from "../../utils/api";

const icons = { Neu: "+", Verbessert: "↑", Behoben: "✓" };

export function ReleaseSections({
  sections,
  history = false,
}: {
  sections: ReleaseNotesSection[];
  history?: boolean;
}) {
  const { i18n } = useTranslation();
  const Heading = history ? "h4" : "h3";
  return sections.map((section) => {
    const translation = i18n.resolvedLanguage === "en" && section.english;
    const { title, items } = translation || section;
    return (
      <section lang={translation ? "en" : "de"} className="whats-new-section" key={section.title}>
        <Heading>
          {history && <span aria-hidden="true">{icons[section.title] ?? "•"}</span>}
          {title}
        </Heading>
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    );
  });
}
