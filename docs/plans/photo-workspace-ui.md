<a id="ui-plan-fotoarbeitsplatz-suche-und-karte"></a>

# Photo workspace, search and map

This plan records the reasoning behind the photo workspace and its constraints. The workflow plan coordinates delivery and acceptance. Photo stacking and recognition quality are separate concerns.

References: [photo review workspace](photo-review-workspace.md) · [face model combination](face-model-combination.md).

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/photo-workspace-ui.md)

<a id="vergleichsbasis"></a>

## Baseline for comparison

Use the versioned 0.30-series desktop and compact scenes, the plan worktree at 9e3e471 and the relevant components. Compare the way reference apps organize search, collections and original photos. Never copy a reference app’s appearance or claim a prototype is shipped.

<details>
<summary>References and examples</summary>

[immich-app / immich · 31408](https://github.com/immich-app/immich/discussions/31408) · [immich-app / immich · 24664](https://github.com/immich-app/immich/discussions/24664) · [immich-app / immich · UserSidebar.svelte](https://github.com/immich-app/immich/blob/91da5e36eb410e26ee699de945a23ff04fee8e05/web/src/lib/components/shared-components/side-bar/UserSidebar.svelte#L73) · [Originalansicht](https://docs.immich.app/features/facial-recognition/) · [mobile Bildansicht](https://support.google.com/photos/thread/354436763?hl=en) · [Sammlungen](https://blog.google/products-and-platforms/products/photos/google-photo-tools-holiday-season-2026/) · [Photo stacks](https://support.google.com/photos/answer/14169846?co=GENIE.Platform%3DDesktop) · [Explore photo locations](https://support.google.com/photos/answer/6153599?co=GENIE.Platform%3DAndroid&hl=en-SS) · [Original mit Screenshot](https://support.apple.com/en-am/guide/photos/pht8b9ba4aa9/mac) · [Filter photos](https://support.apple.com/en-lk/guide/photos/pht5f5daeb1b/mac) · [Karte](https://support.apple.com/en-ca/guide/photos/pht4c00b8ddc/mac) · [Lightroom Classic: Filter](https://helpx.adobe.com/lightroom-classic/desktop/organize-photos-in-lightroom-classic/finding-photos-catalog.html) · [Vergleich](https://helpx.adobe.com/lightroom-classic/desktop/viewing-photos/browse-compare-photos.html) · [Karte](https://helpx.adobe.com/lightroom-classic/desktop/maps/maps-module.html) · [annotierte Fensteraufbau](https://docs.digikam.org/en/main_window/interface_layout.html) · [Gruppenaktionen](https://docs.digikam.org/en/setup_application/miscs_settings.html)

</details>

<a id="live-abgleich-im-hauptcheckout"></a>

### Live baseline in the primary checkout

The comparison used 50dec48, a separate Vite frontend/cache and the running local backend. Keep private library photos, paths and names out of artifacts. Reproduce geometry with public fixtures. The 390 × 844 and 1280 × 900 views expose different competition between controls and results.

<a id="p0--gemeinsame-gestaltung-für-navigation-werkzeuge-und-dialoge"></a>

## P0 · Navigation, tools and dialogs

Keep navigation, content, presentation, filtering, selection and writes distinct. Reduce competing controls in compact photos, maps and review without hiding common operations. One workspace should establish a reusable behavior before a pattern is applied elsewhere.

References: [photo library compact](../screenshots/photo-library-compact.webp) · [photo map compact](../screenshots/photo-map-compact.webp) · [people review compact](../screenshots/people-review-compact.webp) · [photo comparison compact](../screenshots/photo-comparison-compact.webp) · [album remove confirmation](../screenshots/album-remove-confirmation.webp).

<a id="bedienrollen-bekommen-feste-plätze"></a>

### Give each control a predictable place

Workspace navigation selects a destination. Local navigation selects a view of the same source. Search and filters change membership; sorting, grouping and zoom only change presentation. Object actions belong to their object, selection actions to the selection, and long-running progress to Activities.

<a id="flächen-rahmen-und-komponenten-anordnung"></a>

### Surfaces, borders and composition

Keep photos, faces and maps continuous. Use borders where inputs, selections or media need them, not around every row. Use anchored popovers for small reversible choices, an inspector for persistent context and focused dialogs for decisions. Opening a tool must not shift the underlying medium. Validate the existing filter bar and dialog semantics before extending shared controls.

References: [theme.css](../../frontend/src/styles/theme.css#L3) · [DialogFrame.tsx](../../frontend/src/components/shared/DialogFrame.tsx#L16) · [LibraryFilterBar.tsx](../../frontend/src/components/shared/LibraryFilterBar.tsx#L292) · [workspace-theme.css](../../frontend/src/styles/workspace-theme.css#L355).

<a id="dauerhafte-ui-richtlinien-im-repository"></a>

### Keep UI guidance in the repository

Place shared rules in the UI guidelines and link them from contributor and agent instructions. Document stable user-facing distinctions, visible focus, selection scope and safe return paths. Apply these rules in the existing review; do not create a second release checklist.

References: [ui guidelines](../ui-guidelines.md) · [CONTRIBUTING](../../CONTRIBUTING.md) · [AGENTS](../../AGENTS.md).

<a id="p0--gesichter-schon-während-langer-importe-prüfen"></a>

## P0 · Review faces during long imports

Show why suggestion work is queued or running and provide a next action. Keep already published, still-valid suggestions usable. Refresh in the background without moving keyboard focus or invalidating an open comparison. Let people review already processed faces from a running import; do not mark newly loaded crops automatically. Keep manual assignments ahead of regrouping.

References: [ReviewInbox.tsx](../../frontend/src/components/clusters/ReviewInbox.tsx#L1303) · [SuggestionActivity.tsx](../../frontend/src/components/clusters/SuggestionActivity.tsx#L24) · [face model combination](face-model-combination.md#p0--personenzuordnung-während-langer-importe).

<a id="p0--suchbereich-und-auswahl-stimmen-überall"></a>

## P0 · Match search and selection scope everywhere

Show source, applied criteria and result count near the search. Validate supported scope before ranking for text, visual and content search; explain unsupported filters instead of silently expanding the result. Keep a draft separate from applied criteria, the current photo and the batch selection. Preserve exact results, active tile and scroll anchor through opening originals and returning. Reject stale responses after a library or query change.

<details>
<summary>References and examples</summary>

[PeoplePage.tsx](../../frontend/src/components/people/PeoplePage.tsx#L297) · [PeoplePage.tsx](../../frontend/src/components/people/PeoplePage.tsx#L1152) · [PeoplePage.tsx](../../frontend/src/components/people/PeoplePage.tsx#L1839) · [VisualSearchNavigation.ts](../../frontend/src/components/visual-search/VisualSearchNavigation.ts) · [photo library](../screenshots/photo-library.webp) · [photo library compact](../screenshots/photo-library-compact.webp) · [LibraryFilterBar.tsx](../../frontend/src/components/shared/LibraryFilterBar.tsx#L292) · [SavedFilters.tsx](../../frontend/src/components/shared/SavedFilters.tsx) · [useAppNavigation.ts](../../frontend/src/hooks/useAppNavigation.ts#L116)

</details>

<a id="p1--galerie-bilddetails-vergleich-und-serien"></a>

## P1 · Gallery, details, comparisons and series

Keep original photos dominant. Show a useful preview while an original loads. Put details beside the photo, or switch panes on small screens. In comparison, keep the reference fixed as candidates change and identify linked versus independent zoom. Do not treat the active photo as a batch selection. Preserve existing series, location visibility and assignment logic; a second inspector needs a demonstrated task benefit.

References: [photo gallery](../screenshots/photo-gallery.webp) · [photo comparison](../screenshots/photo-comparison.webp) · [face model combination](face-model-combination.md#stapelmodell-nutzersicht-und-rechenersparnis-getrennt-planen) · [DialogFrame.tsx](../../frontend/src/components/shared/DialogFrame.tsx#L16) · [useModalFocus.ts](../../frontend/src/hooks/useModalFocus.ts#L27).

<a id="p1--karte-und-reise-als-zusammenhängende-arbeitsfläche"></a>

## P1 · A connected map and trip workspace

Distinguish the resting viewport, an explicit fixed area, a selected place and a trip. Keep album, favorites, date and selection legible. Gallery actions target the current results; album actions must distinguish all results from marked photos. Offline, missing GPS, inferred stops and cancelled requests require explicit states. Test opening from a photo or album and returning to the same origin.

<details>
<summary>References and examples</summary>

[photo map](../screenshots/photo-map.webp) · [photo map compact photos](../screenshots/photo-map-compact-photos.webp) · [photo map from gallery](../screenshots/photo-map-from-gallery.webp) · [MapPage.tsx](../../frontend/src/components/map/MapPage.tsx#L1156) · [MapGallery.tsx](../../frontend/src/components/map/MapGallery.tsx#L139) · [AlbumPickerDialog.tsx](../../frontend/src/components/shared/AlbumPickerDialog.tsx) · [PhotoTimelineFilter.tsx](../../frontend/src/components/people/PhotoTimelineFilter.tsx#L26)

</details>

<a id="p2--navigation-seitenleisten-einstellungen-und-aktivitäten"></a>

## P2 · Navigation, settings and activities

Keep Photos, People and Map predictable at all widths. Make lower-frequency destinations reachable without multiplying navigation levels. Settings search should open an actual task, not change a value. Show local edit feedback at the affected setting. Activities owns background progress and links to the operation, source, result or an actionable reason for waiting.

References: [Sidebar.tsx](../../frontend/src/components/layout/Sidebar.tsx) · [SettingsPage.tsx](../../frontend/src/components/settings/SettingsPage.tsx#L1032) · [SettingsPage.tsx](../../frontend/src/components/settings/SettingsPage.tsx#L1519) · [BackgroundTasksStatus.tsx](../../frontend/src/components/import/BackgroundTasksStatus.tsx#L1203).

<a id="reihenfolge-prüfungen-und-stopppunkte"></a>

## Sequence, tests and stop conditions

First exercise live review during import; then deliver gallery composition and accurate search scope together. Follow with original/comparison actions, map-to-album and finally shell/maintenance paths. On the compact photo fixture compare the first tile with the former y≈481 and preliminary one-row (48 px) improvement target. Do not ship fewer borders at the cost of hidden filters, wrong write scope, extra required steps, lost focus or broken undo. Compare first correct action, errors, task time, visible content and p95 under the same cache state; exercise 320–390 px, low laptop windows, 1280 × 900, light/dark, custom accent, 200% zoom, keyboard and available screen readers. Update screenshots and help with the changed workflows.

<details>
<summary>References and examples</summary>

[compact-review-flow.cjs](../../frontend/tests/compact-review-flow.cjs) · [person-batch-review-flow.cjs](../../frontend/tests/person-batch-review-flow.cjs) · [import-review-flow.cjs](../../frontend/tests/import-review-flow.cjs) · [photo-search-flow.cjs](../../frontend/tests/photo-search-flow.cjs) · [visual-search-flow.cjs](../../frontend/tests/visual-search-flow.cjs) · [semantic-search-flow.cjs](../../frontend/tests/semantic-search-flow.cjs) · [workspace-navigation-flow.cjs](../../frontend/tests/workspace-navigation-flow.cjs) · [windowed-gallery-flow.cjs](../../frontend/tests/windowed-gallery-flow.cjs) · [album-library-flow.cjs](../../frontend/tests/album-library-flow.cjs) · [map-facelift-flow.cjs](../../frontend/tests/map-facelift-flow.cjs) · [map-review-flow.cjs](../../frontend/tests/map-review-flow.cjs) · [activity-notice-flow.cjs](../../frontend/tests/activity-notice-flow.cjs) · [settings-order-flow.cjs](../../frontend/tests/settings-order-flow.cjs) · [settings-restore-flow.cjs](../../frontend/tests/settings-restore-flow.cjs) · [README](../../README.md) · [maintenance](../screenshots/maintenance.md) · [ui facelift 0180](ui-facelift-0180.md)

</details>
