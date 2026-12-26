<a id="review-der-bedienelemente-in-face-manager"></a>

# Review of Face Manager controls

December 2, 2026. This review covers the action hierarchy in People, photo and file lists, the map, imports and settings. P1 findings were the first delivery; P2 findings were opportunities, not a claim that every control had changed.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/ui-controls-2026-12.md)

<a id="referenzen-und-gestaltungsentscheidungen"></a>

## Reference patterns and design decisions

Separate navigation, filter state and actions on selected records. Photo-led layouts need large evidence and few competing controls. Use the same names for the same actions, support keyboard and touch, and distinguish current page, pressed state, expansion, focus and busy state programmatically.

<details>
<summary>Evidence and references</summary>

[People and pets in Apple Photos](https://support.apple.com/guide/photos/find-and-name-people-and-pets-phtad9d981ab/mac) · [Group photos](https://support.apple.com/en-ca/guide/photos/phtad4b69675/mac) · [Airtable data views](https://www.airtable.com/guides/build/create-custom-views-of-data) · [Shopify index tables](https://shopify.dev/docs/api/app-home/latest/patterns/compositions/index-table) · [IBM Carbon – Data Table](https://carbondesignsystem.com/components/data-table/usage/) · [Apple HIG – Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) · [Material 3 – Bottom Sheets](https://m3.material.io/components/bottom-sheets/overview) · [WAI modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

</details>

<a id="fotos-und-personen"></a>

### Photos and people

Use portraits to open a person’s photos. Keep naming and correcting faces separate from ordinary browsing. Compare the project’s photo research and design guide rather than copying another product’s interface.

[Reference design research](../design-research.md#vom-porträt-zur-zuordnung) · [Design guide](../design-system.md#gesichter-auf-fotos).

<a id="vergleich-der-muster"></a>

### Comparing interaction patterns

Photo libraries separate browsing, naming and correction. Data-table patterns separate filtering/sorting from batch actions. On a map, moving the viewport is not the same as filtering photos. A focused dialog or compact sheet should have a named completion action, Cancel, and predictable focus, not replace the primary work surface.

<details>
<summary>Evidence and references</summary>

[Apple Photos](https://support.apple.com/en-asia/guide/photos/phtad9d981ab/mac) · [Google Fotos](https://support.google.com/photos/answer/6128838) · [Airtable](https://www.airtable.com/guides/build/create-custom-views-of-data) · [Shopify Index Table](https://shopify.dev/docs/api/app-home/latest/patterns/compositions/index-table) · [Carbon Data Table](https://carbondesignsystem.com/components/data-table/usage/) · [Apple Photos map](https://support.apple.com/en-ca/guide/photos/pht4c00b8ddc/mac) · [Apple Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) · [Android Bottom Sheet](https://developer.android.com/develop/ui/compose/components/bottom-sheets-partial) · [Fluent Drawer](https://fluent2.microsoft.design/components/web/react/core/drawer/usage) · [WAI dialog example](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/dialog/) · [WAI sort example](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/).

</details>

<a id="refactoring-vorschlag-zur-unabhängigen-prüfung"></a>

## Refactoring proposal

Flatten portrait and group lists without losing hover, focus or selected state. Align names and photo counts with portraits. Share visible, individually removable filters and one reset action between Photos and Filenames. Give photo search a submit action. Separate map position and appearance; keep area selection directly available on desktop.

<a id="inventar-und-befunde"></a>

## Inventory and findings

P1: portrait hierarchy, shared selection/filter controls, folder identity and position-versus-style on the map. P2: distinguish editable photobook drafts from exported files, standardize destructive confirmations, preserve existing busy locks and keep nested dialogs and recovery actions keyboard-accessible. The archive maps findings to individual controls and existing workflow coverage.

<a id="unabhängige-prüfung-und-folgerungen"></a>

## Independent review and changes

Require visible focus on borderless portraits, direct access to profile actions, a single filter reset, deliberate focus after removing a chip and full paths for identically named folders. Keep the desktop map area control accessible and combine country/position in compact mode. Subsequent work standardized confirmations for photo removal, shared folders and history deletion: identify target and effect, focus Cancel initially and show errors in place. Photobook sections distinguish page setup, framing, design, trip data, saving the editable draft and exporting PNG/ZIP.

<a id="abnahme"></a>

## Acceptance

The existing People journey covered name search, profile navigation, photo opening, edit scope, focus return and 320 CSS px. Photo search covered submission, results, history, special characters, empty state and compact focus; gallery coverage included resizing to 375 px. Keyboard selection of a map viewport must not create an area filter. Isolated libraries exercised map, gallery, photobook and trip workflows. Six README screenshots were refreshed and help labels checked.

<a id="bedienung-im-folgeschnitt"></a>

## Follow-up interaction changes

The name picker lists all existing people with type filtering and keyboard navigation. Multiple suggestions for the same person can be applied together using stable IDs and revalidation of all affected suggestions. Preserve selection on conflict. Show more groups focuses the first new group; a retry returns focus to the map or print preview. Ctrl+wheel zooms the map under the pointer, otherwise the interface; Ctrl+0 resets interface zoom.

[Name picker issue](https://github.com/KaiPressmar/face-manager/issues/200) · [Combined suggestions issue](https://github.com/KaiPressmar/face-manager/issues/201) · [Zoom](https://github.com/KaiPressmar/face-manager/issues/202).
