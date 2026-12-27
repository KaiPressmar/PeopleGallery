# PeopleGallery – design and composition

1. **Keep the subject in view.** Give photos, faces, maps and print previews the largest continuous area.
2. **Make context legible.** Show the workspace, source and selection once each. Keep an unfiltered map free of an empty inspector. A scoped album can open with results immediately.
3. **Make consequences clear.** A proposal is not an assignment. A search result navigates to a setting; it does not change it. Separate immediate preferences from drafts with explicit Save and Cancel.

See the [reference analysis](design-research.md), [task architecture](information-architecture.md), [UI review rules](ui-guidelines.md) and [integration evidence](reviews/ui-integration.md).

**Try the components.** Run `npm --prefix frontend run dev` and open the [local style guide](http://127.0.0.1:5173/styleguide.html). The [development entry](../frontend/src/styleguide.tsx) uses local example data, not a library. Compare English and German, both themes, narrow menus, empty search, loading, saving, confirmation and undo. Reuse shared interactions without coupling unrelated feature state.

<a id="markenbild"></a>

## Brand identity

The [app mark](../frontend/public/favicon.svg) places an ivory portrait card over a tilted mint print on a teal tile. Keep the coral sun separate from the portrait so both remain clear at small sizes. Use the same SVG for Linux and the sidebar. The two-tone PeopleGallery wordmark uses outlined letters so it needs no installed font. Below 96 px the web icon and small Windows icons keep the portrait alone for clarity. Export the Windows icon at 16, 24, 32, 48, 64, 128 and 256 px. Use an opaque square background for touch icons and keep the maskable artwork inside the central safe circle (80% diameter). Use it without distortion on a neutral background. At 36 px, leave at least 6 px clear around it. On wide screens place the name and version alongside it; on narrow screens prioritize navigation. Never watermark photos or exports.

Teal connects navigation and primary actions; coral belongs to the mark. Favorites and danger each have separate colors. People and map markers remain distinguishable with a custom accent. Keep dark surfaces muted and light surfaces paper-neutral. Avoid gradients behind text and colored tile shadows: the photo, not its frame, should determine perceived brightness and color.

**Language.** Use concise, direct language in both locales. Address users as “du” in German. Keep navigation consistent: “Photos / Bilder”, “People / Personen”, “Map / Karte”, “Albums / Alben”. Use concrete actions such as “Save name / Name speichern”. A group contains faces; a person is the named identity. Distinguish “Remove from album / Aus Album entfernen” from “Delete file / Datei löschen”. Name the affected item before suggesting recovery: “Folder unavailable. Reconnect the drive and check the folder again.” / „Der Ordner ist nicht erreichbar. Verbinde das Laufwerk und prüfe den Ordner erneut.“

<a id="aufbau-nach-geltungsbereich"></a>

## Organize by scope

Start with what the feature affects. Place it in the smallest context that covers its effect.

| Scope          | Location                                        | Example                                                                 | What survives navigation                                               |
| -------------- | ----------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Application    | Top bar; separate work and help controls        | Add photos, Activities, Help, theme                                     | Running import and theme                                               |
| Workspace      | Sidebar, or compact navigation above content    | Photos, People, Map, Albums; management includes Filenames and Settings | History. Choosing the current workspace again returns to its overview. |
| Workspace view | Beside or directly below the title              | Places/timeline or people directory/review                              | Applicable source, such as the active album                            |
| Result set     | Search/filter bar; active criteria beside count | “Porträt” within a selected album                                       | Criteria while opening a photo and returning                           |
| Selection      | Selection toolbar replaces ordinary actions     | “3 photos selected”, add to album, clear                                | Only valid IDs in the same library                                     |
| Object         | Tile, row, detail screen or inspector           | Favorite, filename, manage person                                       | Return to the originating object if still available                    |
| Draft          | Bounded local form or dialog                    | Rename preview or new album                                             | Keep input on failure; Cancel restores previous state                  |

<a id="fenster-und-navigation"></a>

### Window and navigation

```text
┌─────────────────┬──────────────────────────────────────────────────────────┐
│ Mark · Name     │ Sidebar  ‹  ›          Add photos  Activities   Help ◐ │
│                 ├──────────────────────────────────────────────────────────┤
│ Library         │ Title                                     Local action │
│   Photos        │ [View switch only when multiple views exist]           │
│   People        │ Search   Filters                       Scope   Select  │
│   Map           │ [Results and applied criteria]                         │
│   Albums        │                                                        │
│ ─────────────── │                                                        │
│ Management      │ Media surface                              [Inspector] │
│   Filenames     │                                                        │
│   Settings      │                                                        │
└─────────────────┴──────────────────────────────────────────────────────────┘
```

- **Above 900 effective pixels:** the sidebar takes 16% of window width, bounded to 188–224 px. The 72 px icon view keeps six destinations, current workspace and release history. Labels return on the next launch. The normal top bar is at least 56 px high; the page title belongs to the content.
- **At 900 px or less:** show three named primary destinations and More. More contains albums, management, version and available updates. Put history and global actions below. The active local section name opens its peers. Reserve “More” for main navigation; give object actions specific names.
- **At 540 px or less:** place icons above destination names. At 360 px or less, use labeled icons for long global actions. Below 18 rem of navigation width, prefer two rows of two destinations. Measure effective width after app zoom; use a container query for local controls. When two panes no longer fit, provide a switch.
- **Short windows:** reduce toolbar gaps at heights below 500 px. Compact 32 px targets may work for mouse/keyboard. Keep every active object reachable by keyboard rather than imposing a page-wide minimum height.
- **Return.** Use links for stable destinations and buttons for actions. Ctrl+F focuses local search; Ctrl+O opens import. Alt+Left and Alt+Right navigate backward and forward. Closing a detail view returns focus to the tile that opened it. If that tile is gone, focus the next item or the workspace heading.

<a id="visuelle-werte"></a>

## Visual tokens

[Theme tokens](../frontend/src/styles/theme.css) are the source of truth. Use semantic roles in new components. [Accent generation](../frontend/src/utils/accentColor.ts) derives colors from a custom choice. If neutral surfaces change, update the [contrast cases](../frontend/tests/accent-color.test.cjs) as well.

| Role                                         | Light             | Dark              | Use                                                            |
| -------------------------------------------- | ----------------- | ----------------- | -------------------------------------------------------------- |
| `--theme-canvas`                             | #FFFFFF           | #151719           | Canvas and content header                                      |
| `--theme-sidebar`                            | #F3F6F6           | #1B1E21           | Workspace navigation                                           |
| `--theme-panel` / `--theme-group`            | #F9FBFB / #E9EFEF | #202427 / #2B3034 | Inspector, grouped controls                                    |
| `--theme-overlay`                            | #F9FBFB           | #262B2F           | Menus and popovers                                             |
| `--theme-text` / `--theme-text-secondary`    | #162226 / #4F6065 | #F4F6F7 / #B7C1C6 | Names and secondary text                                       |
| `--theme-action` / `--theme-on-action`       | #006761 / #FFFFFF | #82DED2 / #062F30 | Main action and text on it                                     |
| `--theme-selected` / `--theme-selected-text` | #D6F2EE / #004F4B | #193F40 / #B5F6EF | Active view, also distinguished by shape or text               |
| `--theme-focus`                              | #006B77           | #80DFED           | Keyboard focus ring, offset from the selection outline         |
| `--theme-danger`                             | #97364A           | #FF9CAD           | Destructive confirmation, always labeled with an explicit verb |

- **Type:** use the system font, left-align text and use sentence case appropriate to the language. At a 16 px base: title 24–32 px, section 18 px, body 16 px, controls 14 px, metadata 12 px. Use `--font-title`, `--font-section`, `--font-body`, `--font-control` and `--font-meta`. Aim for line heights of 1.15 in titles and 1.5 in prose. Align short counts with tabular digits. Let long paths wrap or provide access to the full value.
- **Spacing:** 4 px within a pair, 8 px between tools, 12–16 px within groups, 24–32 px between sections. Use `--workspace-inline` for 14–32 px outer margins. Photo grid gutters are a distinct 6 px value in [photoGridLayout](../frontend/src/components/people/photoGridLayout.ts); change the layout and virtual-row calculation together.
- **Shape:** search, buttons, filters, tabs and loading placeholders share `--radius-control` (10 px). A compound search control has a single silhouette. In segments, account for the inset when rounding selected items. Use 4 px corners for small images, 12 px for menus, 16 px for dialogs and circles for portraits.
- **Interaction:** use 16–20 px icons with round line ends. Standard click targets are at least 36 px; aim for 44 px on touch. Give focus a 2 px ring with at least 2 px separation. Use a two-tone edge over media. Names and functions cannot require hover. Color transitions can take 130 ms; avoid animated relayout and respect reduced motion.

<a id="bausteine-und-regeln"></a>

## Components and rules

| Component                                                                                                                                             | Placement and purpose                                                                                                                            | Behavior                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Icon](../frontend/src/components/shared/Icon.tsx)                                                                                                    | Monochrome icon beside its label; down arrow for menu, sideways arrow for navigation.                                                            | Decorative icons are hidden from assistive technology. Name the control itself; an emoji alone is not a command.                                                            |
| [ActionButton](../frontend/src/components/shared/ActionButton.tsx)                                                                                    | At most one filled primary action per active task. Secondary for alternatives, quiet for supporting actions, danger at final confirmation.       | Defaults to button. Forms explicitly use submit. Prevent duplicate writes and announce progress; explain why an unavailable action cannot run.                              |
| [SectionNavigation](../frontend/src/components/shared/SectionNavigation.tsx)                                                                          | Peer destinations with labels, counts and one current key. When narrow, show the current name and a menu arrow.                                  | [People](screenshots/people-directory.webp) · [Compact albums](screenshots/albums-compact.webp)                                                                             |
| [OptionGroup](../frontend/src/components/shared/OptionGroup.tsx)                                                                                      | Show actual alternatives in the first menu. A check mark and pressed state indicate the current choice.                                          | A single immediate choice closes; keep independent groups open for further changes. [Sort order](screenshots/people-order.webp) · [Photo view](screenshots/photo-view.webp) |
| [ModeSwitch](../frontend/src/components/shared/ModeSwitch.tsx)                                                                                        | Two to four peer views of the same content.                                                                                                      | Exactly one value is pressed. Tab to a button, then use Space or Enter. Use links instead for independent destinations.                                                     |
| [SearchField](../frontend/src/components/shared/SearchField.tsx) and [LibraryFilterBar](../frontend/src/components/shared/LibraryFilterBar.tsx)       | Magnifier, input and clear button; adjacent search modes and filters. Group source and selection separately.                                     | Enter applies immediately. Clear affects only the query. Show active restrictions when the filter panel is closed.                                                          |
| [ActionPopover](../frontend/src/components/shared/ActionPopover.tsx)                                                                                  | Short local actions beside their trigger. Allow a 6 px gap, at least 8 px to the viewport edge and internal scrolling.                           | Focus the first usable control. Tab reaches options. Escape returns focus. Dismiss on outside interaction without stealing focus. Use a draft form for multi-field input.   |
| [DialogFrame](../frontend/src/components/shared/DialogFrame.tsx) and [ConfirmActionDialog](../frontend/src/components/shared/ConfirmActionDialog.tsx) | Title, affected objects, consequences, local error, Cancel and a specific action. Confirmation width at most 30 rem, with 12 px outer clearance. | Keep focus inside; focus the safe option first. Prevent duplicate writes; preserve the draft after failure and return focus on close.                                       |
| [LoadingStatus](../frontend/src/components/shared/LoadingStatus.tsx)                                                                                  | Replace unavailable initial content or its heading.                                                                                              | Announce the initial load. Delay animation. Retain usable results during refresh but disable stale writes.                                                                  |

<a id="gesichter-auf-fotos"></a>

### Faces in photos

The [face visibility control](../frontend/src/components/people/FaceVisibilityControl.tsx) affects all photo surfaces. Its popover shares the three options used in Photos → View; a check mark identifies the saved choice. Hiding and showing markers restores the previous choice for the session. A box currently being drawn stays visible.

**Color scheme.** Editing a face from the grid follows the app theme. Full-screen galleries use a dark surround; their menus, details and dialogs use dark roles, including the dark variant of the chosen accent. Closing returns to the originating theme.

| Element              | Rules                                                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Photo                | Neutral surround. Do not tint skin or dim other people on hover.                                                                                                                      |
| Detected face        | Four rounded corner marks with a dark edge. The whole face box is a click target.                                                                                                     |
| Caption              | Dark 28 px pill with white text and a colored icon. Repeat the 12 px caption in full in photo details. Person, question mark and archive icons distinguish states.                    |
| Face under review    | Persistent, stronger closed outline and filled badge. Other people remain easy to find.                                                                                               |
| Keyboard and pointer | On focus or hover, close the corners in 220 ms. Focusing the portrait in details also highlights its face. Add a fixed focus outline; under reduced motion change states immediately. |
| Dialog               | Anchor the decision to portrait, name and filename. Search or create a person, confirm and return to the image. Keep the group action separate.                                       |

- **Many faces:** from four unnamed faces in a grid tile, use one count that opens the gallery. In the gallery restore individual badges. If space is tight, move them to the edge or use icons; full names remain available in details.
- **One face:** the badge and details portrait open the same dialog. An uncertain suggestion shows comparison photo, proposed name and status. Change only the selected crop; marking it unknown moves it to the archive.
- **Face group:** open the group in People. Identify exactly which faces are selected before assigning. Preserve the input after failure.
- **Edit a box:** drag the center to move, or a corner to resize. Offer keyboard and two-tap alternatives. Saving changes only the current face box, not its assignment. Explain any limitation on automatic comparisons before saving.

[Individual assignment in the gallery](screenshots/face-assignment.webp) · [Adjusting a box in the gallery](screenshots/face-correction.webp) · [Assigning a face in the light grid](screenshots/face-assignment-light.webp) · [Adjusting a box in the light grid](screenshots/face-correction-light.webp)

<a id="menü-oder-untermenü-wählen"></a>

### Choose a menu or submenu

1. For a permanent destination, use main or local navigation. More may group infrequent destinations, but the current one must remain identifiable with the menu closed.
2. For object actions, order open/view first, edit next and remove last, separated from safer actions. Provide a visible or keyboard alternative to right-click. Right-clicking an unselected item must not silently act on an unrelated selection.
3. For a command menu, use arrow navigation, Home, End, selection and Escape as in the [theme menu](../frontend/src/components/layout/Topbar.tsx). A form with fields instead uses ordinary tab order.
4. For further choices, use at most one submenu. Group related filter fields in a named form. If more is required, open a focused form or inspector rather than a third floating menu. In narrow windows replace the panel’s content and provide a clear return.
5. For editing with a live preview, use an inspector or dedicated workspace. Opening an option must not move or recenter the subject.

<a id="auswahl-und-suche-konsistent-gestalten"></a>

### Keep selection and search consistent

- Search has a magnifier, accessible name and clear button when populated. Use the placeholder for expected input, not as the label. “Filename or path” and “Place, day or trip” make scope explicit. Name any destination that opens a different search workspace.
- Use a labeled select for one form value. [Shared controls styling](../frontend/src/styles/controls.css) enhances supporting desktop browsers; touch devices and older webviews can retain the system picker. A check marks the selection; a separate ring marks focus.
- Keep font weight stable across peer destinations. Mark the current destination with fill and underline. Arrow keys, Home and End navigate command menus; inputs retain their editing keys.
- Give frequent tasks direct inputs. A capture day requires one date; a month requires one month; a range needs two endpoints. The timeline jumps by file date and does not apply a capture-date filter.
- From six saved filters, offer local search. Before deleting, name the exact filter in confirmation. Cancel returns focus to the trigger. Deleting a filter does not delete photos.

**Toolbar states.** Use neutral resting actions, an input border for search and a magnifier on the left. Mark the active destination with selected styling and `aria-current`; hovering another destination changes only its background. View switches use `aria-pressed`. Keyboard focus has its own ring. Compare computed radii after navigating, not just on initial load.

<a id="tastatur-und-suche"></a>

### Keyboard and search

- A shortcut belongs to a visible tool. Update its hint, `aria-keyshortcuts`, help and browser checks together. Alt+K opens shortcut help. Global shortcuts must not activate behind a modal; preserve native keys inside text inputs.
- Use Left/Right for peer sections and Up/Down in menus. Home/End reach the boundaries. Enter or Space activates the focused command. Escape first clears populated search, then dismisses the top layer and restores focus.
- Map search handles one intent at a time: **Place** combines location and capture year, **Day** opens a calendar, **Trip** passes the query to suggestions. Keep input and results together. At about 1120 px of workspace width search, map filters and book design can share the title row. Keep criteria legible below it, or show their count on the compact trigger. Result actions apply to the photo list. A marker shows one matching preview and a count; above 32 groups or without a preview, use count markers. Show filenames on hover/focus and persistently on touch.

<a id="unterseiten-ansichten-und-aufgaben"></a>

### Subpages, views and tasks

Before adding a command, identify the destination, exact affected set and return path. Consolidate duplicate commands with identical effects. If two commands act on different sets, distinguish those sets explicitly in their labels.

- **Subpages:** People and Albums use `SectionNavigation` under the title, with a 4 px inset, 2 px gaps, 17 px icons and targets of at least 36 px (44 px for touch). Use a fine inner border and selected fill; do not change font weight or dimensions on activation. Counts use tabular digits without separate badges. A dash means unknown. Hide icons first; if labels still do not fit, show the active name and a menu with aligned counts. Test six-digit counts at 320 px. Preserve title, navigation and search positions across sections.
- **Views:** put two short peers beside the title. Places and timeline change presentation, not the underlying album/date filters. Prefer the selected location or fixed area, otherwise the viewport, otherwise the world map. Return to Places at the same position. Distinguish all current results from marked photos.
- **Tasks:** keep Activities summary and Close reachable. Group task name, measured progress, ETA and controls; put result links beside their task. Condense the queue to one count and summarize completed work behind running tasks. Keep failures and manual pauses visible. Deep links open the right group and focus its entry. Never confuse automatic waiting with a user pause.
- **Acceptance:** simulate one running and six queued tasks. Allow narrow result links to wrap. A lost connection must not announce false completion. Open sections and comparisons by keyboard, close with Escape and return to a filtered map with the same album.

<a id="zustände-planen"></a>

### Plan for states

Keep title, section navigation and tools stable across state changes. Reserve space for counts, search and map context. Restore scroll and focus before showing the first image when possible; a saved return position takes precedence over a default destination.

- On initial load, reserve the expected shape. Announce loading once per area; hide decorative placeholders from assistive technology and tab order.
- Keep short waits still. After 250 ms, a placeholder may gently pulse three times over 1.65 s per cycle. Keep it static in inactive views and reduced-motion mode. [Try the style-guide example](../frontend/styleguide.html).
- Keep usable content during refresh. Previous search results may remain visible until replaced, but disable stale operations. Clear old content when the library changes.
- Test delayed replies, compact windows, returning from a deeply scrolled list and direct section links. Check that the first content appears where reserved.

| Condition                  | Display                                                         | Next step                                      |
| -------------------------- | --------------------------------------------------------------- | ---------------------------------------------- |
| Empty                      | “No photos yet” and an invitation to add some                   | Add photos                                     |
| No matches                 | Show query, source and applied criteria                         | Remove a criterion or clear the search         |
| Partial                    | State loaded and total counts separately                        | Load more or explicitly select available items |
| Selected                   | Show check/outline on each item and total plus scope in toolbar | Apply to that set or clear it                  |
| In progress                | Progress on the initiating control; longer tasks in Activities  | Continue to use other areas                    |
| Error or offline           | Error in the affected field, folder or photo                    | Try again, check source or cancel              |
| Success                    | Brief status and Undo if available                              | Retain focus in context                        |
| Conflict or library change | Explain which selected items are no longer available            | Refresh and review the current selection       |

<a id="schablonen-für-arbeitsbereiche"></a>

## Workspace patterns

| Workspace                                                                                      | Composition                                                                                                                                                                                       | Compact behavior                                                                                                          |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Photos](screenshots/photo-library.webp)                                                       | Title, folder management, search and criteria lead into the grid. Favorite sits bottom-right. Selection replaces search tools.                                                                    | [Compact](screenshots/photo-library-compact.webp) uses a second action row; additional search modes may live in overflow. |
| [Original](screenshots/photo-gallery.webp) and [comparison](screenshots/photo-comparison.webp) | Dark image stage, navigation at the edges, details on the right. Identify reference and candidate; shared zoom belongs to both.                                                                   | Show one large image with explicit switching. Dismiss details before leaving the gallery.                                 |
| [People](screenshots/people-directory.webp)                                                    | Section navigation, then search. Round portraits show name and photo count. Each review area has a stable destination.                                                                            | The active name opens its peers. A profile offers only actions for that person.                                           |
| [Face review](screenshots/people-review.webp)                                                  | Separate confirmed examples from suggestions. Show rectangular crops, target person and count for the actual object.                                                                              | Show one group at a time, navigate between groups and return to the original/list without losing context.                 |
| [Map](screenshots/photo-map.webp)                                                              | Keep Places and timeline beside the title. Put filters above, tools below and photos/stops beside the map. Gallery stays on the map; the check mark selects; overflow can open results in Photos. | Switch between map and results. The strip previews photos. Preserve stop, filters and viewport.                           |
| [Albums](screenshots/albums.webp)                                                              | Title search and subsets precede the cover grid. The cover opens photos; a separate action opens a draft.                                                                                         | [Compact](screenshots/albums-compact.webp): Albums is under More. Allow long titles to wrap.                              |
| [Photo book](screenshots/photobook.webp)                                                       | Group format and layout controls. Center the preview, page beside it and export after inspection.                                                                                                 | Switch between preview and editing. Verify page count and target before export.                                           |
| [Filenames](screenshots/filenames.webp)                                                        | Place naming form and rule link near title, then filter, sort, select and review. Show current and proposed names side by side.                                                                   | Stack names with a clear direction, readable path and per-file result.                                                    |
| [Settings](screenshots/settings.webp)                                                          | Searchable local section list, then one named task per group. Distinguish instant changes and drafts.                                                                                             | Use a section selector; selecting a match focuses the actual heading.                                                     |
| [Import](screenshots/import-sources.webp) and [Activities](screenshots/activities.webp)        | Check folders in the importer. Follow active work in Activities. Keep error, retry and affected source together.                                                                                  | Bound/scroll the panel internally. Make the latest status and action keyboard-accessible.                                 |
| Setup, Help, updates, recovery                                                                 | Explain prerequisites and deferrable choices. Help points to the real control. Name the library, backup and consequences before restoring.                                                        | Do not advance a tour behind a modal. Maintenance tasks need a return path.                                               |
| [LAN browser](screenshots/wlan-mobile.webp)                                                    | Connection status and disconnect control above three library destinations. Share icon, color, face and grid conventions.                                                                          | Omit desktop administration and explicitly report lost connections.                                                       |

<a id="kopiervorlage-für-die-nächste-änderung"></a>

## Template for the next change

Before choosing a control, use the [task template](information-architecture.md#schablone-für-änderungen-und-abnahme):
where will someone look, what is affected and how will they get back?
Prefer an existing action or view when it fits. The following example
switches between two views of the same result set; it is not a mandatory
toolbar for every new feature.

```tsx
// The feature owns the source, selection and command.
<ModeSwitch
  label="Map view"
  value={pane}
  options={[
    { value: "map", label: "Map", controls: "map-panel" },
    { value: "results", label: "Photos", controls: "result-panel" },
  ]}
  onChange={setPane}
/>
<ActionPopover label="More photo actions">
  <ActionButton variant="quiet" icon="album" onClick={openAlbumPicker}>
    Add to album
  </ActionButton>
</ActionPopover>
```

Use the [component template](design-research.md#schablone-für-eine-neue-oder-überarbeitete-komponente) for a new page. Decide the sequence of actions before choosing widths and breakpoints. Fix recurring behavior in the shared component; keep domain rules with their feature.

**Acceptance.** Compare 1366 × 768 and 1920 × 1080 with populated lists, 390 × 844 and 320 × 568 with a menu open, and 640 × 360 for short height. Cover light/dark, custom accent, keyboard, 200% zoom and long German labels. Check visible subject, selection and return path. Update the affected browser flow and [tour screenshots](screenshots/maintenance.md) when behavior changes.

<a id="kartengrafik-und-ausgabe"></a>

## Map artwork and export

The standard map uses local regional relief and leaves room for nearby place labels beside photo markers. Keep the scale and touch targets clear. Show an actual sample of each layer in the picker. Use teal for selection and a warm contrasting color for the route onscreen.

Default photo book exports to sans-serif text on light paper, with a dark teal route for contrast. Keep scale and legend separate from the subject. Reuse the same transport vector paths in editor and print; every interactive icon has a text label or accessible name.
