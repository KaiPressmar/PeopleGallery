<a id="bedienung-und-farbgestaltung-von-face-manager"></a>

# PeopleGallery appearance and interaction

This historical redesign distinguishes proposals and measurements from the current design system. The live theme is authoritative for current color values and components.

References: [design system](../design-system.md#gesichter-auf-fotos) · [theme.css](../../frontend/src/styles/theme.css).

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/theme-redesign.md)

<a id="funktionsverbesserungen-und-abnahme"></a>

## Workflow improvements and acceptance

The original comparison used Chromium with an empty library and a 400-photo library. Exercise search, pending import review, returning to original photos, backup, guarded cleanup and settings in light/dark and compact views. Keep current data on refresh and preserve drafts after failed writes.

<a id="befund-am-aktuellen-stand"></a>

## Baseline findings

The 3a79c83 comparison used the same sample library at 1360 × 900. Existing background, text and accent rules were spread across stylesheets. Audit the actual consumer and its state before replacing a color. Ensure text selection, focus and galleries remain legible on media.

References: [neon.css](../../frontend/src/styles/neon.css) · [global.css](../../frontend/src/styles/global.css) · [main.tsx](../../frontend/src/main.tsx).

<a id="referenzen-und-übertragung-auf-face-manager"></a>

## References and rationale

A neutral surround lets the photo retain its own luminance and color. Lightroom and darktable illustrate this principle; Fluent, Carbon and WCAG provide references for semantic roles, contrast and focus. Adopt the reasoning rather than a branded appearance.

References: [Adobe Lightroom Classic](https://helpx.adobe.com/lightroom-classic/desktop/workspace/workspace-basics.html) · [darktable](https://docs.darktable.org/usermanual/5.6/en/module-reference/utility-modules/darkroom/color-assessment/) · [fluent2.microsoft.design · color tokens](https://fluent2.microsoft.design/color-tokens/) · [carbondesignsystem.com · guidelines](https://www.carbondesignsystem.com/building-blocks/foundations/color/guidelines) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

<a id="gestaltung-und-farbrollen"></a>

## Visual roles

Separate canvas, navigation, panels, controls, overlay and media. Use borders and spacing for structure; reserve shadows for floating layers. In this proposal controls, cards and dialogs used 8, 12 and 16 px radii. Use 1rem for body/help, at least 0.875rem for controls/status, 0.75rem for supporting metadata, 1.125rem for section titles and 1.5rem for page titles. Verify at 200%. Distinguish action, selection, focus, information, success, warning and danger. A focus ring needs a contrasting inner edge and sufficient contrast on both sides, including busy photos. Keep status text and icons; never rely on color alone. The German design record preserves the original light/dark color pairs and measured ratios; use the live theme for new work.

<a id="anwendung-auf-alle-arbeitsbereiche"></a>

## Apply the roles across workspaces

Test shell/navigation, photo grid/gallery, review/profile, maps and export, activities, albums, filenames, settings, confirmations and LAN. Preserve person colors, chart/map encodings and print colors independently of the app accent. Protect original photo color and use a consistent dark gallery surround even from a light workspace.

<a id="zuordnung-der-vorhandenen-farbwerte"></a>

## Mapping existing colors

Map old values according to their function, not their hex value. The same cyan might mean a selected tab, a primary action or purely decorative glow. Replace these with separate semantic roles; distinguish a keyboard ring from either selection or hover. Audit exceptional overlays and print paths explicitly.

<a id="umsetzung-in-etappen"></a>

## Implementation stages

Define the token contract and pilot it; migrate shared controls first; then photos/people, context-sensitive gallery/map/import return paths, and maintenance. Keep current behavior at every stage. Reuse the existing theme controller and persistence rather than introducing a second source of truth.

<details>
<summary>References and examples</summary>

[theme.ts](../../frontend/src/utils/theme.ts) · [ThemeContext.tsx](../../frontend/src/theme/ThemeContext.tsx) · [global.css](../../frontend/src/styles/global.css) · [workflow.css](../../frontend/src/styles/workflow.css) · [map.css](../../frontend/src/components/map/map.css) · [MapAlbumArtwork.ts](../../frontend/src/components/map/MapAlbumArtwork.ts)

</details>

<a id="abnahme-vor-dem-merge"></a>

## Before merge

Exercise desktop and compact windows at 390 and 320 px in light/dark and custom accent. Check contrast on real photos, hover, keyboard focus, large text, empty/loading/failure views and all dialogs. Use public fixtures for screenshots; validate the actual desktop webviews separately from Chromium when available.

References: [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

<a id="ergebnis-des-peer-reviews"></a>

## Peer-review outcomes

Include the search term in request/cache identity; do not let an old page overwrite a new query. Keep automatic review selection for the general entry without suppressing explicit deep links. Distinguish full import retries from one affected file. Bind cleanup confirmation to the reviewed library, scope and state; invalidate stale previews and protect offline drives. Verify the theme in supported desktop webviews and document any untested platform.
