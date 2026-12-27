<a id="face-manager--facelift-0180"></a>

# Face Manager · 0.18.0 facelift

Historical design and acceptance notes for the 0.18.0 navigation changes. The three reference tasks were finding a photo or trip, editing an assignment and returning to the originating view.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/ui-facelift-0180.md)

<a id="gestaltung-und-orientierung"></a>

## Orientation and visual hierarchy

Keep Photos, People, Map, Filenames and Settings available from the shell; group infrequent destinations under More when compact. Use neutral media surfaces and meaningful contrast. Historical measurements gave secondary text 5.14:1 on the light canvas, 5.82:1 on white and 6.94:1 on the dark panel. Places and timeline answer different map questions. Quick switch provides an additional keyboard path, not a second routing system. On first run, selecting photo folders takes priority over release notices. Name progress and pause/resume/cancel actions in Activities.

<details>
<summary>References and examples</summary>

[developer.apple.com · sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars) · [Microsoft Fluent 2 Layout](https://fluent2.microsoft.design/layout) · [Fluent 2 Typografie](https://fluent2.microsoft.design/typography) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Adobe Lightroom Classic](https://helpx.adobe.com/lightroom-classic/desktop/viewing-photos/view-photos.html) · [Nielsen Norman Group](https://www.nngroup.com/articles/progressive-disclosure/) · [learn.microsoft.com · overview](https://learn.microsoft.com/en-us/windows/powertoys/command-palette/overview) · [Fluent 2 Einstieg](https://fluent2.microsoft.design/onboarding) · [w3.org · older users](https://www.w3.org/WAI/older-users/)

</details>

<a id="vier-verschiedene-wege"></a>

## Four different navigation and editing actions

Back/Forward restore concrete visits, including different states of the same URL. In this design, opening a workspace resumed its last view; “return to start” restored its defaults without resetting device preferences. Direct links honor their explicit source. Undo/redo instead reverse recorded local edits on the exact faces, detect later conflicts and end a redo chain after a new change. Browser history never repeats a confirmation. Close the topmost dialog first, preserve dirty drafts safely and keep filter reset local. Sync, file renaming and full restore retain their own safeguards. Consult the current README for present-day sidebar behavior.

References: [Microsoft Windows-Navigation](https://learn.microsoft.com/en-us/windows/apps/develop/ui/navigation/navigation-history-and-backwards-navigation) · [w3.org · dialog modal](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

<a id="abnahme"></a>

## Acceptance

Exercise the same route with different filters and anchors; open an album on the map, reset scope and navigate back; close nested dialogs with Back and Escape without losing a valid forward entry. Delay queries across filter/library changes to check stale selection. Undo and redo assignments and archive actions after background work and edits in another window. Test both supported desktop platforms, themes, large text, keyboard and slow loading.

<a id="weitere-sinnvolle-ideen"></a>

## Potential follow-up ideas

Saved searches, grouped map overviews and daily book pages were candidates for later work, not release claims. Compare a prototype with the same fixture before adopting an extra destination or step.

References: [navigation 0180](../screenshots/navigation-0180.webp) · [quick switch 0180](../screenshots/quick-switch-0180.webp) · [photobook 0180](../screenshots/photobook-0180.webp).
