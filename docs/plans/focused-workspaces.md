<a id="arbeitsflächen-für-kleine-fenster"></a>

# Workspaces for small windows

This review began on develop after PR #143. It compared recurring photo, people and map tasks at 390 × 740, 768 × 600 and 1440 × 900. The findings below describe that baseline and its acceptance fixtures.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/focused-workspaces.md)

<a id="befunde-und-umbau"></a>

## Findings and changes

At 390 × 740 the shell occupied about 196 px before content. Combine history and tools when space permits, while keeping import/help labeled and release notes reachable. Collapse secondary gallery controls behind a visible active-filter count. Replace the full case list above an open group with a list/detail switch, preserving its URL, selection and return focus. On wide screens retain the two panes. Separate map controls, clear scope and visible results; do not put all filters and export above the map. Give Filenames one short task description and a compact filter bar. Keep settings sections reachable without a five-row preamble. At 320 CSS px, keep ordinary controls readable without horizontal scrolling; the map remains a two-dimensional surface.

References: [Material Design](https://m3.material.io/foundations/layout/canonical-examples/overview) · [Nielsen Norman Group](https://www.nngroup.com/articles/progressive-disclosure/) · [W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow) · [w3.org · target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum) · [developer.apple.com · maps](https://developer.apple.com/design/human-interface-guidelines/maps).

<a id="abnahme"></a>

## Acceptance

In the fixture at 768 × 600, the first face after opening a group moved from roughly y=1,250 to 390. At 390 × 740, switching to photo results on the map moved them from about y=940 to 270. Exercise opening a group, returning focus, direct URLs and browser Back/Forward. Switch from map to photos or stops and back using the keyboard. Check custom dates, fixed areas, photo book export, visible active filters, shell overlap and horizontal scroll. Rerun affected suggestion, import, gallery, activity, album, settings and history flows before making broader claims.
