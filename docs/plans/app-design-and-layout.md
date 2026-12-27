# PeopleGallery: design, layout and usability roadmap

See the [implementation sequence](ui-implementation.md) for work packages, dependencies, tests and rollout. This roadmap explains the design decisions.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/app-design-and-layout.md)

## Language and localization

**Target, not a claim of current support:** Maintain the repository in English.
Offer the application in English and German with the same capabilities. The
language of a plan, issue or developer environment does not determine the UI
language. German labels in the earlier plans illustrate one locale only.
See the [technical proposal and worked example](photo-review-workspace.md#localization-implementation-decision)
for library selection, catalog layout, runtime boundaries and pilot checks.

1. **Establish the baseline before the pilots.** Inventory visible and assistive
   text across the desktop and browser interfaces, including startup, menus,
   dialogs, empty states, background work, errors and help. Identify text from
   the backend and native shell. Start a shared glossary of user concepts, not
   literal translations of component names. Write new technical material in
   English and migrate existing German sections as they are revised, retaining
   working links and historical evidence.
2. **Build one localization path.** Provide a discoverable language choice in
   Settings, persist it locally and define first-run selection and fallback for
   unsupported locales. Keep the choice independent of shared library data.
   Update document language, accessible names and open surfaces together.
   Keep stable internal IDs, routes, stored values and API contracts independent
   of translated labels. Map backend error codes and parameters to messages;
   never translate user-entered names, filenames or paths.
3. **Prove the approach in both pilots.** Use paired English and German message
   catalogs, complete sentences with named parameters, plural rules and
   locale-aware formatting. Avoid assembling phrases from translated fragments.
   Test the [map and review scenarios](photo-review-workspace.md#bilingual-workflow-checks).
   In Settings, switch language with a pending edit: preserve the draft, current
   section and focus without saving unrelated preferences. Check restart and
   a second client using the same library.
4. **Roll out by workflow.** Migrate shared controls and each remaining area in
   the sequence below. Include both locales in every new feature from design
   through review. Detect missing keys and mismatched parameters automatically;
   check wording, clipping, focus and meaningful recovery in the rendered UI.
   Record uncovered surfaces explicitly. Maintain both release histories together. Never rewrite published entries.

For skill evaluations, use the same task and data in both languages. Compare
the outcome, not the number of characters. If only mockups or one language are
available, label the missing runtime evidence rather than reporting a pass.

**Design direction:** a quiet photo workspace. Let the photo, face or map establish the visual identity. Use concise titles, one clear next action and just enough structure to orient the user.

<a id="aktive-roadmap-eine-anwendung-verschiedene-aufgaben"></a>

## Active roadmap: one application, different tasks

Use the map and settings as the first two end-to-end pilots. The numbered sections below retain the original investigation and engineering constraints, not a second delivery sequence. Navigation, theme, components and layout can change; user data, recorded decisions, access to features and reliable return paths must survive. Judge each change by whether a person can complete, understand and correct the task.

References: [photo review workspace](photo-review-workspace.md).

<a id="was-die-oberfläche-zusammenhält"></a>

### What unifies the interface

Let the photo or decision come first, its tools second. Use whitespace, aligned edges, short titles and type size to group related work. Use accent color for the current destination or primary action, not decoration. Make focus, danger and selection distinct without color. Keep the title, return path, search, active filters, selection and overflow familiar without forcing every view into the same number of columns. Study Immich’s composable search, Google Photos’ place-to-photo flow and Apple Photos’ separation of filters from presentation.

References: [Immich](https://docs.immich.app/features/searching/) · [Explore photo locations](https://support.google.com/photos/answer/6153599?hl=de&co=GENIE.Platform%3DAndroid) · [Filter photos](https://support.apple.com/de-de/guide/photos/pht5f5daeb1b/mac).

<a id="zwei-wege-ein-designsystem"></a>

### Two routes through one design system

For existing views, inventory the complete workflow before changing the layout. For new features, identify the affected object, entry point, result, return path and possible failure first. Compare reusing a control, extending a suitable pattern or keeping a genuinely different workflow local. A hypothetical “photos without a location” filter is a design exercise, not a feature commitment.

References: [information architecture](../information-architecture.md#platz-für-eine-neue-funktion-bestimmen) · [information architecture](../information-architecture.md#schablone-für-änderungen-und-abnahme) · [design system](../design-system.md#kopiervorlage-für-die-nächste-änderung).

<a id="arbeitsplan-für-die-designskills"></a>

### Design skills work plan

Give each skill one job and test it against a representative user task. The result should explain the chosen design, rejected alternative and remaining uncertainty, not just list general design principles.

<a id="s1--aufgaben-verteilen-und-ausgangsstand-sichern"></a>

#### S1 · Assign responsibilities and capture a baseline

Use product design to choose the workflow, design system to compose it, UI review to inspect the rendered result and validation to select relevant checks. Record the original design, steps, evidence and known friction for each probe before updating the guidance.

References: [AGENTS](../../AGENTS.md) · [SKILL](../../.agents/skills/face-manager-product-design/SKILL.md) · [SKILL](../../.agents/skills/face-manager-design-system/SKILL.md) · [SKILL](../../.agents/skills/face-manager-ui-review/SKILL.md) · [SKILL](../../.agents/skills/face-manager-validation/SKILL.md).

<a id="s2--den-designsystem-skill-zum-entscheidungswerkzeug-ausbauen"></a>

#### S2 · Turn the design-system skill into a decision tool

Choose the workspace and task before choosing components. Establish the primary subject, orientation and next action before adding decoration. Reuse a control only when its semantics, behavior and keyboard contract match. Show normal, selected, editing, loading, empty and failed states in both themes and compact layouts. Use existing theme roles and demonstrate the real components in the style guide. For example, place photos beside a wide map but switch between panes in a narrow window; switching panes must not change the area being searched.

References: [design system](../design-system.md#schablonen-für-arbeitsbereiche) · [theme.css](../../frontend/src/styles/theme.css) · [design system](../design-system.md#visuelle-werte) · [styleguide.tsx](../../frontend/src/styleguide.tsx).

<a id="s3--externe-skills-gezielt-einführen"></a>

#### S3 · Introduce external skills selectively

**Installed as optional, offline project references.** The three local skills
own the workflow. See [source revisions, licenses and decisions](../reviews/ui-integration.md#skill-sources-and-probe-review).

- [Impeccable](../../.agents/skills/impeccable/SKILL.md) checks cognitive load before polish.
- [Web Design Guidelines](../../.agents/skills/web-design-guidelines/SKILL.md) adds semantic, keyboard and state checks. Reproduce findings in the app.
- [Frontend Design](../../.agents/skills/frontend-design/SKILL.md) supplies a contrasting composition, not a separate visual identity.
- [Design System Patterns](../../.agents/skills/design-system-patterns/SKILL.md) helps decide whether to reuse, extend or keep a local exception.

When updating a reference, inspect licenses, files, scripts and external calls.
Keep executable installers, hooks and private libraries out of the review.
Use the [installer lock](../../skills-lock.json) for installer-managed skills
only. Pin adapted content separately; rerun affected probes before adopting it.

<a id="s4--wirkung-prüfen-und-gezielt-nachbessern"></a>

#### S4 · Check the effect and refine the guidance

Repeat the baseline probes with unchanged data using the revised local skills; then compare against a relevant optional reference. Record what improved, stayed the same or became worse. Keep a recommendation only if it improves task completion, scope, keyboard access or visibility. Remove duplication and misleading triggers from the skills.

<a id="reihenfolge-und-ergebnisse"></a>

### Delivery sequence and evidence

1. Inventory reachable pages, dialogs, commands, deep links, states and control roles. 2. Compare a conservative simplification with a restructured alternative using the same public fixture. 3. Deliver and exercise map and settings pilots before propagating patterns. 4. Align the shell, search, selection, photo and people workflows. 5. Finish import, activities, filenames, maintenance, recovery, updates, help, LAN and the associated documentation. A finished pilot is not evidence that every workflow has passed.

References: [ui controls 2026 12](../reviews/ui-controls-2026-12.md) · [design system](../design-system.md) · [shared](../../frontend/src/components/shared).

<a id="pilot-karte-welche-fotos-habe-ich-hier-gemacht"></a>

### Map pilot: which photos did I take here?

Start with the map, photo markers, place search and visible scope. Do not reserve an empty photo inspector. Choosing a location opens its results; visits belong beside the place, while Trips is a direct entry even with no location selected. Separate panning, viewing photos in the resting viewport, fixing an area and selecting photos for an operation. Retain the appropriate return path from an original, album or stop. On narrow screens switch between map and results without losing filters or camera position.

References: [photo review workspace](photo-review-workspace.md) · [MapPage.tsx](../../frontend/src/components/map/MapPage.tsx).

<a id="pilot-einstellungen-wo-ändere-ich-das-und-wann-wirkt-es"></a>

### Settings pilot: where do I change this, and when does it apply?

Keep a searchable task list beside one active section; use a compact selector or focused search dialog when space is tight. Separate everyday appearance, models/search and naming from library maintenance, backups and diagnosis. Show current values, identify device versus library scope and make advanced options discoverable. Show immediate changes as they happen. Keep draft values on errors and give saved forms explicit Save and Discard actions. Explain consequences before replacement, removal or a download. A search result navigates; it never changes a setting.

References: [SettingsPage.tsx](../../frontend/src/components/settings/SettingsPage.tsx).

<a id="wie-wir-entscheiden"></a>

### How decisions are made

Compare task success, mistaken scope, steps, focus return and visible space for the subject using the same data. Inspect 1366 × 768 and 1920 × 1080 desktop windows and 390 × 844 compact windows in English and German. Record the decision, rejected alternative, evidence and untested states in the existing UI review. A cleaner screenshot is not enough to justify an extra step or hidden action.

<details>
<summary>References and examples</summary>

[SKILL](../../.agents/skills/face-manager-product-design/SKILL.md) · [SKILL](../../.agents/skills/face-manager-design-system/SKILL.md) · [SKILL](../../.agents/skills/face-manager-ui-review/SKILL.md) · [styleguide.tsx](../../frontend/src/styleguide.tsx) · [theme.css](../../frontend/src/styles/theme.css) · [check-ui.sh](../../scripts/check-ui.sh) · [information architecture](../information-architecture.md)

</details>

<a id="1-recherche-und-übertragung-auf-face-manager"></a>

## 1. Research and transfer

Use Windows/Fluent and GNOME guidance for navigation, spacing, adaptive containers and menus; Apple, Google Photos, Immich and darktable for collection, gallery and map patterns. WCAG and ARIA patterns inform contrast, keyboard behavior and focus management. Do not reproduce proprietary layouts, adopt a new accent for novelty, put small text on translucent images or mix navigation with destructive actions.

<details>
<summary>References and examples</summary>

[Windows Design Basics](https://learn.microsoft.com/en-us/windows/apps/design/basics/) · [fluent2.microsoft.design · layout](https://fluent2.microsoft.design/layout) · [Design-Tokens](https://fluent2.microsoft.design/design-tokens) · [Ebenen](https://fluent2.microsoft.design/elevation) · [GNOME: Navigation](https://developer.gnome.org/hig/guidelines/navigation.html) · [anpassbare Fenster](https://developer.gnome.org/hig/guidelines/adaptive.html) · [developer.gnome.org · menus.html](https://developer.gnome.org/hig/patterns/controls/menus.html) · [Apple: Sammlungen](https://developer.apple.com/design/human-interface-guidelines/collections) · [developer.apple.com · split views](https://developer.apple.com/design/human-interface-guidelines/split-views) · [developer.android.com · canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts) · [NN/g: Nutzerkontrolle](https://www.nngroup.com/articles/user-control-and-freedom/) · [Fehlertexte](https://www.nngroup.com/articles/error-message-guidelines/) · [WCAG 2.2: Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) · [sichtbarer Fokus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)

</details>

<a id="2-wo-die-heutige-oberfläche-am-meisten-gewinnt"></a>

## 2. Where the interface gains most

Prioritize the first visible photo, evidence in face review, map scope, finding a setting, safe filename review and context when returning from dialogs. In compact gallery, review and map fixtures, measure content position and visible evidence before moving controls. Keep the print preview, album membership, current selection and outstanding task status legible.

<details>
<summary>References and examples</summary>

[photo library compact](../screenshots/photo-library-compact.webp) · [people unnamed list compact](../screenshots/people-unnamed-list-compact.webp) · [photo map compact](../screenshots/photo-map-compact.webp) · [filenames](../screenshots/filenames.webp) · [appearance](../screenshots/appearance.webp) · [activities across app](activities-across-app.md#6-aktivitäten-popup-vom-langen-stapel-zur-schnellübersicht)

</details>

<a id="3-gemeinsames-gestaltungs--und-bedienraster"></a>

## 3. Shared layout and interaction rules

Keep the existing theme. Compose global actions, workspace identity, local views, source/search, result state and content in that order where relevant. Reuse icons and names for identical operations. Respond to available width and height, including 200% zoom. Distinguish this page, loaded results, all matches and explicit selection before any write. Provide text alternatives, visible focus, stable hit targets and recoverable error messages.

References: [theme.css](../../frontend/src/styles/theme.css) · [LibraryFilterBar.tsx](../../frontend/src/components/shared/LibraryFilterBar.tsx) · [workspaceDestinations.ts](../../frontend/src/components/layout/workspaceDestinations.ts) · [useBoundedPanel.ts](../../frontend/src/components/layout/useBoundedPanel.ts).

<a id="4-in-kleinen-schritten-umsetzen-und-fehler-verhindern"></a>

## 4. Implement and verify in small steps

Deliver working vertical slices against public baseline scenes. Compare 320 × 568, 390 × 844, 768 × 600, 1024 × 600 and 1440 × 900, light/dark, keyboard and zoom. Exercise navigation, gallery, appearance and review after their respective changes. Keep screenshot generation separate from acceptance. Update the README and in-app help when behavior changes.

References: [workspace-navigation-flow.cjs](../../frontend/tests/workspace-navigation-flow.cjs) · [windowed-gallery-flow.cjs](../../frontend/tests/windowed-gallery-flow.cjs) · [appearance-settings-flow.cjs](../../frontend/tests/appearance-settings-flow.cjs) · [cluster-safety-flow.cjs](../../frontend/tests/cluster-safety-flow.cjs) · [maintenance](../screenshots/maintenance.md).

<a id="5-frontend-so-organisieren-dass-die-gestaltung-wartbar-bleibt"></a>

## 5. Organize the frontend for maintainable design

Keep React, TypeScript and Vite. Migrate one feature at a time through its normal entry point. Do not adopt a second component framework or a parallel store simply to restyle controls.

References: [package.json](../../frontend/package.json).

<a id="was-vergleichbare-projekte-tatsächlich-tun"></a>

### Lessons from comparable projects

Compare named slots, component APIs, state ownership and keyboard/focus behavior in the cited systems. Reuse the principle rather than copying the implementation. Give a component one clear owner and test the behavior of the composition rather than relying on a catalog screenshot.

<details>
<summary>References and examples</summary>

[Grafana Saga](https://grafana.com/developers/saga) · [mattermost / mattermost · STYLE_GUIDE.md](https://github.com/mattermost/mattermost/blob/master/webapp/STYLE_GUIDE.md#styling--theming) · [tldraw: UI-Bausteine](https://tldraw.dev/sdk-features/ui-primitives) · [tldraw.dev · ui components](https://tldraw.dev/sdk-features/ui-components) · [excalidraw / excalidraw · Dialog.tsx](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/components/Dialog.tsx) · [React: Zustandsstruktur](https://react.dev/learn/choosing-the-state-structure) · [Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks#custom-hooks-let-you-share-stateful-logic-not-state-itself) · [typescriptlang.org · narrowing.html](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)

</details>

<a id="zuständigkeiten-und-erste-schnittstellen"></a>

### Ownership and interfaces

Theme tokens own color and density; shared controls own repeatable interactions; the shell owns navigation and global status; features own queries, selection, write scope and recovery. Feature-specific components can use shared controls, but shared controls must not depend on feature APIs. Keep a focused exception when a shared abstraction would blur semantics.

<details>
<summary>References and examples</summary>

[theme.css](../../frontend/src/styles/theme.css) · [ThemeContext.tsx](../../frontend/src/theme/ThemeContext.tsx) · [global.css](../../frontend/src/styles/global.css) · [neon.css](../../frontend/src/styles/neon.css) · [workspace-theme.css](../../frontend/src/styles/workspace-theme.css) · [useModalFocus.ts](../../frontend/src/hooks/useModalFocus.ts) · [ConfirmActionDialog.tsx](../../frontend/src/components/shared/ConfirmActionDialog.tsx) · [useBoundedPanel.ts](../../frontend/src/components/layout/useBoundedPanel.ts) · [LibraryFilterBar.tsx](../../frontend/src/components/shared/LibraryFilterBar.tsx) · [PeoplePage.tsx](../../frontend/src/components/people/PeoplePage.tsx) · [ImageRenamePage.tsx](../../frontend/src/components/renaming/ImageRenamePage.tsx) · [personBatchApi.ts](../../frontend/src/utils/personBatchApi.ts) · [api.ts](../../frontend/src/utils/api.ts) · [navigation.ts](../../frontend/src/utils/navigation.ts)

</details>

<a id="referenzschnitt-aktivitäten-und-kontextuelle-rückmeldung"></a>

### Reference slice: activities and contextual feedback

Separate activity data from presentation. Each shared resource has one reader/owner, including semantic search status and the photo index. Distinguish loading a route, initial data loading, refreshing a usable view and executing a write. A shared feedback component renders status, error or recovery; the feature supplies the actual consequence and retry action. Refreshes must not disturb focus or input.

<details>
<summary>References and examples</summary>

[BackgroundTasksStatus.tsx](../../frontend/src/components/import/BackgroundTasksStatus.tsx) · [activities across app](activities-across-app.md#5-status-und-links-technisch-vereinheitlichen) · [PhotoIndexActivity.tsx](../../frontend/src/components/import/PhotoIndexActivity.tsx) · [useSemanticSearchStatus.ts](../../frontend/src/components/visual-search/useSemanticSearchStatus.ts) · [useApiResource.ts](../../frontend/src/hooks/useApiResource.ts) · [apiResource.ts](../../frontend/src/utils/apiResource.ts)

</details>

<a id="migration-und-pflege-im-alltag"></a>

### Incremental migration and upkeep

Move one active caller at a time with the same observable states and rollback path. Compare desktop and LAN contracts instead of coupling their stores. During development, run the affected resource, request-policy and browser flows; at integration use the normal repository gate. Keep dead compatibility paths out of new code.

<details>
<summary>References and examples</summary>

[main.tsx](../../frontend/src/main.tsx) · [lan-main.tsx](../../frontend/src/lan-main.tsx) · [api-resource.test.cjs](../../frontend/tests/api-resource.test.cjs) · [request-policy.test.cjs](../../frontend/tests/request-policy.test.cjs) · [activity-notice-flow.cjs](../../frontend/tests/activity-notice-flow.cjs) · [workspace-navigation-flow.cjs](../../frontend/tests/workspace-navigation-flow.cjs) · [lan-browser-flow.cjs](../../frontend/tests/lan-browser-flow.cjs)

</details>

<a id="6-bilderordner-als-eigene-verlinkbare-arbeitsfläche"></a>

## 6. Photo folders as a linkable workspace

Keep Manage folders in Photos and the plus button for adding photos. Both should share the native folder picker, while keeping “import now” distinct from “remember source”. Make a selected source/subfolder linkable with a return path. Use a tree and focused details, or switch between them when narrow. Preview exclusions, hiding, location checks, moved folders and cleanup separately. Do not infer deleted originals from an offline drive. Show the affected paths and counts before confirming and preserve the ability to cancel.

<details>
<summary>References and examples</summary>

[navigation.ts](../../frontend/src/utils/navigation.ts) · [PeoplePage.tsx](../../frontend/src/components/people/PeoplePage.tsx) · [ImportSourcesWorkspace.tsx](../../frontend/src/components/import/ImportSourcesWorkspace.tsx) · [import_sources.py](../../backend/services/import_sources.py) · [FolderFilterModal.tsx](../../frontend/src/components/shared/FolderFilterModal.tsx) · [Topbar.tsx](../../frontend/src/components/layout/Topbar.tsx) · [FolderPickerModal.tsx](../../frontend/src/components/shared/FolderPickerModal.tsx) · [app.py](../../backend/app.py#L2910) · [storage.py](../../backend/services/storage.py#L1629) · [activities across app](activities-across-app.md) · [source_reconciliation.py](../../backend/services/source_reconciliation.py) · [pipeline.py](../../backend/services/pipeline.py) · [SettingsPage.tsx](../../frontend/src/components/settings/SettingsPage.tsx)

</details>

<a id="7-gemeinsamer-umsetzungsnachweis"></a>

## 7. Combined implementation evidence

Tie each work package to its normal entry point, before/after scene, relevant tests and known gaps. Check both plans together so a completed subtask cannot mask an unfinished workflow. Run focused checks while iterating and the repository gate against the final tree.

References: [CONTRIBUTING](../../CONTRIBUTING.md#3-validate-the-change).
