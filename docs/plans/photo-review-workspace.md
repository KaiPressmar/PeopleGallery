# PeopleGallery: photo, people and map workflows

See [implementation packages for maps and settings](ui-implementation.md) for pilot delivery and acceptance.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/photo-review-workspace.md)

## Localization implementation decision

**Implemented for the [integrated workflows](../reviews/ui-integration.md).** Use i18next with react-i18next for the React
surfaces, paired JSON files for copy and built-in Intl for formatting. Keep
the [product scope and rollout](app-design-and-layout.md#language-and-localization)
in the roadmap. This section describes the smallest implementation to pilot.

### Why this fits this repository

- [React bindings](https://react.i18next.com/latest/usetranslation-hook) let a
  component subscribe to just the namespace it uses. [Plural handling](https://www.i18next.com/translation-function/plurals)
  and [fallback](https://www.i18next.com/principles/fallback) are already defined.
  The existing [TypeScript configuration](../../frontend/tsconfig.json) imports
  JSON. No new extraction step, browser language detector or translation server
  is needed for two bundled languages.
- [Lingui](https://lingui.dev/tutorials/react) is a credible alternative when
  source-text extraction and translator-managed catalogs are priorities. Its
  macro workflow would also need to work in both Vite builds and the
  [Node test loader](../../frontend/tests/load-typescript.cjs), which transpiles
  TypeScript directly. Revisit it if maintaining explicit keys becomes the
  dominant cost. Do not mix two message systems.
- A custom dictionary looks shorter for buttons but leaves us responsible for
  plural selection, fallback, interpolation and rerendering. Do not add our
  own translation hook, per-language components or language branches in JSX.

### What a feature author writes

Proposed paths relative to the frontend source root:

```text
i18n/
  init.ts             shared initialization and language changes
  format.ts           locale-aware dates and numbers
  i18next.d.ts        key types inferred from English resources
  common/{en,de}.json shared actions only
  map/{en,de}.json    places, visits and journeys
  settings/{en,de}.json
```

For example, the two map files contain the same semantic keys. Use complete
phrases with [built-in formatting](https://www.i18next.com/translation-function/formatting) and pass a **number** as `count`, not a preformatted string.

English:

```json
{
  "backToMap": "Back to map",
  "showPhotos_one": "View {{count, number}} photo",
  "showPhotos_other": "View {{count, number}} photos"
}
```

German:

```json
{
  "backToMap": "Zurück zur Karte",
  "showPhotos_one": "{{count, number}} Foto ansehen",
  "showPhotos_other": "{{count, number}} Fotos ansehen"
}
```

Inside a React component with its existing count and action:

```tsx
const { t } = useTranslation("map");
return (
  <button type="button" onClick={openPhotos}>
    {t("showPhotos", { count: photoCount })}
  </button>
);
```

For an ordinary label change, edit only the catalog pair. For a new action,
add the pair and use a literal key in the component. Reuse a common key only
when the meaning is identical, not just because two English words match.
Register namespaces once. Use [i18next resource typing](https://www.i18next.com/overview/typescript)
for key completion and verify a deliberately misspelled key fails in the
project's actual compiler configuration. JSON key types alone do not guarantee
placeholder parity. Check both catalogs separately.

### Keep language at the edges

- **Bootstrap:** initialize once before rendering [desktop](../../frontend/src/main.tsx),
  [LAN](../../frontend/src/lan-main.tsx) or the [style guide](../../frontend/src/styleguide.tsx).
  Pass each entry only its statically imported namespaces; the LAN build should
  not import desktop settings or recovery screens. Bundle both languages for
  offline use. Avoid lazy loading until measured bundle cost warrants it.
  Keep the style guide independent of the backend and persistent preferences.
- **Preference:** offer System, English and Deutsch. Resolve explicit choice
  first, then the first supported system language, then English. Normalize
  regional variants for catalog lookup. Keep regional formatting where
  compatible. Set the document language and title on startup and change.
  Change language in place, never remount the app by locale. Do not put
  language in shared library state. LAN uses the visiting browser's own
  preference, with a session fallback when storage is unavailable.
- **Native startup:** the [desktop shell](../../backend/desktop_main.py) can
  display recovery HTML before React runs and serves the app on a local port.
  Browser storage alone cannot cover native startup or a changed origin.
  Store the desktop preference in per-user application configuration outside
  the library. Pass it to the UI on startup and update it via the desktop
  boundary. Keep only native menu and startup messages in a small packaged
  catalog readable without the server; escape values in generated HTML.
  Verify Windows and Ubuntu packages, including startup failure. If a native
  menu requires restart, state that explicitly.
- **State:** keep IDs such as `locations` and `journey` in [map state](../../frontend/src/components/map/MapPage.tsx).
  Resolve labels at render time, not at module import. Store facts rather than
  translated sentences in pending notifications. Recompute translated search
  indexes, options and memoized labels on language change. Never derive React
  keys, routes, selection or sort identity from displayed copy.
- **Formatting:** replace fixed locale formatters incrementally. Preserve the
  existing UTC semantics of [album dates](../../frontend/src/components/albums/AlbumSuggestions.tsx)
  and distinguish capture days from local timestamps. Do not localize persisted
  timestamps, file naming rules or map coordinates used for calculations.
- **Errors:** evolve [API error handling](../../frontend/src/utils/api.ts) to
  accept stable codes and named parameters alongside existing detail messages.
  Use the same mapping for blocked-operation events and ordinary requests.
  Preserve conflict data. Unknown codes get a safe localized fallback, not
  raw exception text. Keep legacy user-facing messages during migration;
  never select behavior by matching a translated sentence.

### Pilot and maintenance checks

Start with language selection, one map photo count and one recoverable error.
Run a small Node test comparing catalog keys, nonempty values, plural variants
and placeholder names, including formatted placeholders. Test counts 0, 1, 2
and 12,345 in both languages, unsupported system languages and missing keys
without fallback masking catalog gaps. Check type errors and both production
builds, including dependency notices. Exercise the workflows below with the
Internet disconnected but local connections available. Verify a desktop restart and an independent LAN client.
Expand by feature only after the pilot; no repository-wide string replacement.

## Bilingual workflow checks

Follow the [English repository and bilingual UI plan](app-design-and-layout.md#language-and-localization).
The German examples below are reference states, not fixed strings or a
German-only product requirement. Use these pairs as draft copy for review:

| Task                | English                                       | German                                                      | Invariant                                           |
| ------------------- | --------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------- |
| Explore a place     | View photos here                              | Fotos hier ansehen                                          | Same place, filter scope and photos                 |
| Return from a visit | Back to map                                   | Zurück zur Karte                                            | Same marker, zoom and keyboard focus                |
| Review a face       | Assign person                                 | Person zuweisen                                             | Same face and person; opening alone changes nothing |
| Act on a selection  | Add 1 photo to album / Add 12 photos to album | 1 Foto zum Album hinzufügen / 12 Fotos zum Album hinzufügen | Only the explicitly selected photos                 |

Exercise both locales with zero, one and many results, long names and narrow
windows. Check tooltip, accessible name, confirmation, error and undo text
against the actual action. Switch language mid-task and verify that selection,
scroll position, pending decisions and return paths survive. Dates may look
different; the selected day, visit and chronological order must not change.
Use stable test identifiers for domain objects and assert localized names
separately. Record which combinations were actually exercised.

Use the application roadmap for new work. The original analysis and recognition experiments are background evidence, not additional commitments.

References: [app design and layout](app-design-and-layout.md) · [Related section](#10-bereits-abgenommene-vorarbeiten-und-grenzen-der-experimente) · [ui guidelines](../ui-guidelines.md) · [face model combination](face-model-combination.md) · [photo workspace ui](photo-workspace-ui.md).

<a id="unabhängiger-review-bestand-lücken-und-entscheidungen"></a>

## Independent review: what exists and what is missing

Separate working behavior from proposals. Keep search scope, pre-ranking filters, import progress and partial results. Remove duplicate toolbars and empty inspectors, not comparison evidence. The map’s presentation, results pane and geographic scope are different things. Motion should explain transitions, remain optional and never delay a decision.

References: [Apple: Motion](https://developer.apple.com/design/human-interface-guidelines/motion?changes=l_1) · [Photo stacks](https://support.google.com/photos/answer/14169846?co=GENIE.Platform%3DDesktop&hl=en-en).

<a id="1-was-sich-sichtbar-ändern-soll"></a>

## 1. What should visibly change?

Give the directory and profiles the width for their photos. In face review, use a case list beside evidence only when both fit. In compact mode show the selected group directly. Make the map the main medium and keep its active filter visible. Navigation, filters, presentation and actions must be distinguishable. Use the same public fixtures before and after at 390 × 844 and laptop/desktop sizes.

<details>
<summary>References and examples</summary>

[KaiPressmar / face-manager · people-review.webp](https://github.com/KaiPressmar/PeopleGallery/blob/659091cd30930a5e78ac31aff8ddf95e36b13e78/docs/screenshots/people-review.webp) · [KaiPressmar / face-manager · people-unnamed.webp](https://github.com/KaiPressmar/PeopleGallery/blob/659091cd30930a5e78ac31aff8ddf95e36b13e78/docs/screenshots/people-unnamed.webp) · [KaiPressmar / face-manager · people-review-compact.webp](https://github.com/KaiPressmar/PeopleGallery/blob/659091cd30930a5e78ac31aff8ddf95e36b13e78/docs/screenshots/people-review-compact.webp) · [KaiPressmar / face-manager · people-suggestions-compact.webp](https://github.com/KaiPressmar/PeopleGallery/blob/659091cd30930a5e78ac31aff8ddf95e36b13e78/docs/screenshots/people-suggestions-compact.webp) · [KaiPressmar / face-manager · photo-map-selected-journey-laptop.webp](https://github.com/KaiPressmar/PeopleGallery/blob/659091cd30930a5e78ac31aff8ddf95e36b13e78/docs/screenshots/photo-map-selected-journey-laptop.webp) · [KaiPressmar / face-manager · photo-map-compact.webp](https://github.com/KaiPressmar/PeopleGallery/blob/659091cd30930a5e78ac31aff8ddf95e36b13e78/docs/screenshots/photo-map-compact.webp)

</details>

<a id="produktvergleich-muster-übernehmen-nicht-oberflächen-kopieren"></a>

### Product comparison: adopt patterns, not interfaces

Compare Immich’s people/original-photo transitions, Apple’s collections, and Google Photos’ places, face grouping and map scope. A suggestion, a confirmed identity and a selected crop must look different. Favor a pattern only if it preserves evidence and provides a reliable way back.

<details>
<summary>References and examples</summary>

[docs.immich.app · facial recognition](https://docs.immich.app/features/facial-recognition/) · [immich-app / immich · 27047](https://github.com/immich-app/immich/discussions/27047) · [immich-app / immich · 31408](https://github.com/immich-app/immich/discussions/31408) · [Face groups](https://support.google.com/photos/answer/6128838?co=GENIE&hl=en) · [Explore photo locations](https://support.google.com/photos/answer/6153599?co=GENIE.Platform%3DAndroid&hl=en-en) · [support.apple.com · mac](https://support.apple.com/en-gb/guide/photos/phtad9d981ab/mac) · [Orte auf dem Mac](https://support.apple.com/en-ca/guide/photos/pht4c00b8ddc/mac) · [Reisesammlungen](https://support.apple.com/en-lb/guide/iphone/iph7cce5d7a2/27/ios/27) · [digiKam: People View](https://docs.digikam.org/en/left_sidebar/people_view.html)

</details>

<a id="2-gemeinsamer-bauplan"></a>

## 2. Common composition

Order title and return action, local navigation, criteria and scope, content, then contextual actions. Use one primary action for the current task. Keep the local inspector beside rather than above the photos. At small widths switch views and preserve their state; do not stack a full case list above the selected group. Short windows, text enlargement and long German labels are separate constraints. Preserve sensible crop sizes and keyboard focus.

Measure the usable width **after** application navigation. Prototype guides: split review around 850 px (240–280 px list, 16 px gap, about 540 px for evidence). Split a map only when roughly 550 px for the map plus 240–320 px for results and a gap fit. Otherwise show one pane at a time. Face crops typically need 104–144 px, or 96–120 px when compact. At 320 px or enlarged text, wrap rather than clip. These are design guides, not fixed viewport breakpoints.

<a id="3-personen-und-gesichter-prüfen"></a>

## 3. Reviewing people and faces

Use the left column as a case list, not a settings form. Show the group count once. The evidence pane contains a compact identity row, actions and face crops. Selection changes the toolbar mode, not the whole layout. Keep the operation’s count, current person and original context visible. Separate confirmed identities, uncertain proposals, archived faces and editable selections.

References: [Immich-Personenansicht](https://docs.immich.app/features/facial-recognition/#actions) · [Face groups](https://support.google.com/photos/answer/6128838?co=GENIE&hl=en) · [Filter photos](https://support.apple.com/en-lk/guide/photos/pht5f5daeb1b/mac) · [support.apple.com · mac](https://support.apple.com/en-euro/guide/photos/phta8b25fa42/mac) · [Related section](#8-fachliche-regeln-für-gesichter).

<a id="detailkritik-der-offenen-gruppe"></a>

### Detailed review of the open group

Keep navigation, selected group position and group-wide actions distinct from actions on one crop. A normal click opens the original; selection mode marks crops. Keep a usable face crop, an unobstructed face badge and a keyboard path back from the original. Reduce duplicate headings and toolbar rows before shrinking the evidence. A failed operation retains its selection.

References: [App-Bar-Muster von Google](https://m3.material.io/components/app-bars/guidelines) · [developer.apple.com · toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars) · [Beschriftungen](https://developer.apple.com/design/human-interface-guidelines/labels).

<a id="4-fotokarte-und-unteransichten"></a>

## 4. Photo map and subviews

Distinguish the question (places or timeline), the results (visible area, fixed region, album, place or trip), and the action (gallery, select, open in Photos, add to album or design a book). Visits belong to a selected location; trip discovery must also be reachable without selecting one. A fixed area does not move while panning. A pane switch does not change sources. Preserve stop identity, date range and return to the originating photo or album.

References: [MapPage.tsx](../../frontend/src/components/map/MapPage.tsx) · [WorldMap.tsx](../../frontend/src/components/map/WorldMap.tsx).

<a id="5-alle-dialoge-und-tiefen-ansichten-in-diesem-umfang"></a>

## 5. Dialogs and deeper views in scope

Review galleries, comparisons, assignment, name creation, albums, map filters, photo book design and confirmation dialogs as complete journeys. Preserve origin, scope, focus, selection and safe exits. Keep the photograph or comparison visible when opening a local tool. Use a focused dialog for consequential decisions, not a third nested menu.

References: [DialogFrame.tsx](../../frontend/src/components/shared/DialogFrame.tsx) · [MapGallery.tsx](../../frontend/src/components/map/MapGallery.tsx) · [PhotoComparisonDialog.tsx](../../frontend/src/components/people/PhotoComparisonDialog.tsx) · [MapAlbumDialog.tsx](../../frontend/src/components/map/MapAlbumDialog.tsx) · [photobook compact](../screenshots/photobook-compact.webp).

<a id="6-kleines-weihnachts-easter-egg-weihnachtslook-und-schnee"></a>

## 6. Optional holiday theme and snow

Offer a seasonal preview from December 1 through January 6. The theme is off unless explicitly enabled and can be turned off in the same place. Keep the underlying light/dark mode and accent unchanged. Three clicks or keyboard activations build a snowman; the fourth starts over. Share its stage between the sidebar and preview. Pause snow locally, respect reduced motion and stop simulations offscreen. Decoration must not capture focus or intercept content clicks. Verify persistence, keyboard access, seasonal boundaries and disabling the theme.

References: [WinterScene.tsx](../../frontend/src/components/layout/WinterScene.tsx) · [Topbar.tsx](../../frontend/src/components/layout/Topbar.tsx) · [SettingsPage.tsx](../../frontend/src/components/settings/SettingsPage.tsx) · [ThemeContext.tsx](../../frontend/src/theme/ThemeContext.tsx) · [appearance-settings-flow.cjs](../../frontend/tests/appearance-settings-flow.cjs).

<a id="7-umsetzung-in-überprüfbaren-paketen"></a>

## 7. Independently verifiable packages

Start with Unnamed as a complete reference: list, group, selection, set-aside, original and return. Then align profiles, suggestions, archive and corrections. Implement place/area/results before trip timeline and design. Exercise gallery, comparison, album and photo book transitions before migrating patterns further. Treat holiday decoration as an independent optional package.

References: [ui guidelines](../ui-guidelines.md).

<a id="freigabe-und-unabhängige-prüfung"></a>

### Release and independent review

Evaluate visual hierarchy, the semantics and scope of writes, focus/keyboard, compact windows, map geometry, offline behavior and return paths. Compare the same public data in both themes and locales. Record actual rendered/test evidence separately from prototypes and untested Windows, Ubuntu or assistive-technology paths.

<details>
<summary>References and examples</summary>

[compact-review-flow.cjs](../../frontend/tests/compact-review-flow.cjs) · [person-profile-review-flow.cjs](../../frontend/tests/person-profile-review-flow.cjs) · [person-batch-review-flow.cjs](../../frontend/tests/person-batch-review-flow.cjs) · [assignment-review-flow.cjs](../../frontend/tests/assignment-review-flow.cjs) · [import-review-flow.cjs](../../frontend/tests/import-review-flow.cjs) · [workspace-navigation-flow.cjs](../../frontend/tests/workspace-navigation-flow.cjs) · [map-facelift-flow.cjs](../../frontend/tests/map-facelift-flow.cjs) · [map-review-flow.cjs](../../frontend/tests/map-review-flow.cjs) · [album-library-flow.cjs](../../frontend/tests/album-library-flow.cjs) · [album-draft-annotations-flow.cjs](../../frontend/tests/album-draft-annotations-flow.cjs)

</details>

<a id="messwerte-nach-dem-umbau"></a>

### Measurements after the redesign

With 132 faces at 1366 × 768, the grid began at y=266 rather than about 660 in the earlier comparable scene. At 1920 × 1080 at least four complete rows fit without shrinking 120 × 120 crops; suggestions used more than 1,400 px instead of 560 px. In the compact public group scene the first crop moved from about y=670 to 440. In the 1024 × 768 trip scene the map moved from about y=618 to 198, with roughly 300 px visible. These are measurements of fixture layouts, not user performance claims.

References: [people review compact](../screenshots/people-review-compact.webp) · [photo map selected journey laptop](../screenshots/photo-map-selected-journey-laptop.webp) · [photo map compact](../screenshots/photo-map-compact.webp).

<a id="8-fachliche-regeln-für-gesichter"></a>

## 8. Domain rules for faces

Keep assigning a person, confirming a suggestion, rejecting a candidate, marking unknown, marking a false detection and separating a group distinct. Human decisions take precedence over automatic work. Never imply that moving one face changes every face in its photo. Confirm actions over an entire group, and preserve recorded assignment decisions.

<a id="umfang-und-rückmeldung"></a>

### Scope and feedback

In the original, act on the framed face only. In selection mode, name and count the chosen faces. A whole-group action explicitly names its larger scope and asks for confirmation where needed. Report how many faces changed and why; use Undo when supported. Resolve the current group at write time and verify batch membership rather than writing to stale face IDs.

References: [ClusterPage.tsx](../../frontend/src/components/clusters/ClusterPage.tsx#L2847) · [app.py](../../backend/app.py#L3408) · [ClusterPage.tsx](../../frontend/src/components/clusters/ClusterPage.tsx#L3115).

<a id="9-bestandsschutz-und-bewusste-auslassungen"></a>

## 9. Preserve existing behavior; avoid speculative features

Review the live application before introducing a second panel, gallery, filter or navigation system. Preserve stable routes, selections, focus and undo across transitions. Limit experiments to isolated fixtures and do not infer recognition improvements from layout work.

<a id="anwendungsweiter-layout-audit"></a>

### Application-wide layout audit

Audit shell, photos and gallery, people/profile/review, maps and trips, albums/photo books, filenames, settings, import/activities, setup, recovery and LAN. Record purpose, current scope and existing next action before moving tools. Check selection and focus in desktop, narrow and short layouts. If a change does not shorten or clarify the task, keep the current path.

<details>
<summary>References and examples</summary>

[docs.immich.app · facial recognition](https://docs.immich.app/features/facial-recognition/#actions) · [Face groups](https://support.google.com/photos/answer/6128838?co=GENIE&hl=en#zippy=%2Cremove-an-item-from-a-group) · [Filter photos](https://support.apple.com/en-lk/guide/photos/pht5f5daeb1b/mac) · [support.apple.com · mac](https://support.apple.com/en-euro/guide/photos/phta8b25fa42/mac) · [immich-app / immich · 27047](https://github.com/immich-app/immich/discussions/27047) · [support.apple.com · mac](https://support.apple.com/en-ca/guide/photos/pht4c00b8ddc/mac)

</details>

<a id="10-bereits-abgenommene-vorarbeiten-und-grenzen-der-experimente"></a>

## 10. Accepted groundwork and limits of experiments

Keep previously verified navigation, scope, partial-results, index and import contracts unless explicitly changing them. Historical screenshot or timing improvements apply only to the same public fixture, cache state, viewport and build. An experimental prototype is not a production feature or evidence about private libraries.

References: [photo library compact](../screenshots/photo-library-compact.webp).
