---
name: face-manager-design-system
description: Design, implement or refactor PeopleGallery UI components, page composition, responsive layouts, themes, typography and visual hierarchy across React and CSS.
---

Optimize for task success, usability and consistency. A modern photo workspace
should look deliberate at rest and remain legible and stable during interaction.
Use the [style guide](../../../docs/design-system.md) and
[UI rules](../../../docs/ui-guidelines.md) for the affected surface.

1. Inspect the nearest comparable screen, [shared controls](../../../frontend/src/components/shared)
   and [theme roles](../../../frontend/src/styles/theme.css). Identify the subject,
   current scope and main action before choosing components. Give the subject
   visual priority through proportion, alignment, typography and whitespace.
2. Group by purpose rather than implementation. Separate navigation, filters,
   presentation and actions. Use one clear focal point, restrained accents,
   aligned labels and a consistent icon vocabulary. Remove redundant framing
   before shrinking text or targets. Avoid hiding frequent actions to look minimal.
3. Compose for available width and height. Preserve orientation, active item,
   selection and focus on resize. A map needs room for geography; settings need
   readable lines and aligned values. Share behavior, not an identical grid.
4. Refactor at behavior boundaries. Keep domain state and writes with their
   owner; extract a shared control when real uses agree on semantics, focus,
   disabled states and keyboard behavior. Migrate callers before deleting old
   styles. Capture reusable states in the existing style guide, not a second UI kit.

For shared changes, use [Design System Patterns](../design-system-patterns/SKILL.md) when available to compare
extension with a local exception. Preserve an existing caller as a regression
case. Test state ownership separately from the visual change. Use [Impeccable](../impeccable/SKILL.md)
for hierarchy and spacing after the interaction works, if available.

Compare rendered results with the original and a sibling screen in both themes.
Check English and German labels, plurals, accessible names and localized dates
in compact layouts with enlarged text and a custom accent. Share layout and
behavior across locales; keep translated text separate from domain state.
Explain the usability gain and remaining trade-off; code reuse alone is not a
visual improvement. Use the existing [validation workflow](../face-manager-validation/SKILL.md).
