<a id="von-der-foto-app-zum-designsystem-für-face-manager"></a>

# From photo applications to the PeopleGallery design system

Photo apps answer three different questions: Where is my photo? How do I view the same collection differently? What decision am I making about this person? PeopleGallery needs its own pattern for the third. A suggestion, a confirmed identity and a selection for editing must never look the same.

<a id="vom-porträt-zur-zuordnung"></a>

## From portrait to assignment

| Reference                                                               | Observation                                                    | Decision for PeopleGallery                                                                                   |
| ----------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [Immich](https://docs.immich.app/features/facial-recognition/)          | Photo details connect recognized people with more photos.      | Put the people list beside the photo; it must work even when face markers are hidden.                        |
| [Google Photos](https://support.google.com/photos/answer/6128838?hl=de) | People can name a face group and correct one wrong assignment. | Before changing a face, show the portrait and its current name. Offer a separate entry for group-wide edits. |
| [Apple Photos](https://support.apple.com/en-us/108795)                  | Small portraits provide recognizable entry points.             | Use round crops in details and assignment dialogs without covering faces in the photo.                       |

<a id="was-als-regel-festgehalten-werden-muss"></a>

## What needs a documented rule?

The [U.S. Web Design System](https://designsystem.digital.gov/design-tokens/) defines a limited scale for values that could otherwise vary continuously. Its [button guidance](https://designsystem.digital.gov/components/button/) documents usage, variants, interaction and implementation together. For PeopleGallery, distinguish four levels:

1. **Principle** – The relevant image remains visible. A new option gets its place according to its scope.
2. **Token** — Use named roles for text, surface, selection, focus and danger. A custom accent must not change the meaning of a warning.
3. **Component** – A recurring element has a name, defined anatomy, permitted variants, inputs, states, keyboard behavior and a living example in the code.
4. **Workflow** — The feature defines which objects an action affects, their source, the consequence and the return path. These decisions do not belong inside a generic button.

Fix the narrowest level that explains the problem. A hidden album action needs better placement; weak keyboard focus in every list needs a shared correction. See the [UI guidelines](ui-guidelines.md).

<a id="welche-muster-wir-übernehmen"></a>

## Patterns we adopt

<a id="immich--vom-bestand-zum-suchergebnis"></a>

### Immich: from library to search results

[Immich’s web interface](https://immich.app/) presents the library as a continuous photo surface. Its [advanced search](https://docs.immich.app/features/searching/) combines people, places and albums.

**Decision.** Filtering by person keeps the user in Photos; opening the person navigates to their profile. Changing search type should preserve the album and leave the scope visible. With no matches, show which restrictions apply and let the user remove one.

<a id="google-fotos--von-der-übersicht-zum-ort-und-zum-einzelbild"></a>

### Google Photos: from overview to place to individual photo

[Google’s 2020 mobile redesign](https://blog.google/products-and-platforms/products/photos/reDesigned-google-photos/) used larger thumbnails, smaller gutters and places as an entry to photos. Its [product overview](https://www.google.com/photos/about/) also illustrates a stack count on a cover photo. These are examples from specific versions, not a prescription for desktop navigation.

**Decision.** Let photos form a continuous surface. A border, second card or permanent command row for every photo consumes space needed to recognize faces. Use a small group count for orientation and state the actual number of affected photos before a write. Zoom and position act on the map; result actions belong beside the results.

<a id="apple-fotos--von-der-sammlung-zur-lokalen-ansicht"></a>

### Apple Photos: from collection to local view

In the [Mac photo library](https://support.apple.com/de-de/guide/photos/pht53854a251/mac), Apple separates the sidebar’s source selection from toolbar controls for view and thumbnail size. The [filter menu](https://support.apple.com/de-de/guide/photos/pht5f5daeb1b/mac) marks applied choices and supports combining criteria.

**Decision.** A workspace switch changes destination; a view switch beside the title keeps the source. Filters change membership; zoom and sort change presentation. Show the active filter count on its closed trigger. A multi-field draft gets Apply and Cancel; an immediate presentation choice needs no confirmation.

<a id="visueller-befund-vor-dem-umbau"></a>

## Visual findings before the redesign

The [screenshot workflow](screenshots/maintenance.md) uses public sample photos. These observations refer to the baseline search “Porträt” with one active filter; the measured heights are not fixed layout targets.

| View                        | Observation                                                                                                               | Comparison at the next change                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Photos, 1440 × 900          | The first photo started at y≈249. “Photos” appeared in navigation, header and title.                                      | Compare the first row at the same tile size. Give the header a distinct purpose, such as a return path.           |
| Photos, 390 × 844           | Two navigation rows, title, search, actions and result status pushed the first photo to y≈346, about 41% of the viewport. | Check how much of the first face stays visible. Opening a filter should not move the underlying tile.             |
| People                      | Two portraits appeared below a long search field; a review action and count sat beside the title.                         | Keep review directly reachable. Distinguish open-case counts from photos per person, including five-digit counts. |
| Map                         | “View photos” beside results and “Go to photos” below the map competed.                                                   | Differentiate switching to results from opening Photos. Check area, album and return path.                        |
| Filenames and Settings      | “Filenames” named both the rename table and its configuration. The table repeated the selection count.                    | Distinguish reviewing renames from changing the naming rule. Show one count per selection.                        |
| Single photo and comparison | Details used the right column; zoom belonged to one image, linked zoom to both.                                           | Preserve photo space on narrow screens. Do not make a shared action appear to affect only the right photo.        |

<a id="detailvergleich-für-unterseiten-karte-und-aktivitäten"></a>

## Comparing subpages, maps and activities

[Apple Photos](https://support.apple.com/en-asia/guide/photos/pht56eafa987/mac) groups time views above the grid. [Immich](https://docs.immich.app/features/facial-recognition/) separates the people directory from tools for one person. [Google Photos](https://blog.google/products-and-platforms/products/photos/google-photo-tools-holiday-season-2026/) offers direct person filtering in shared albums. For PeopleGallery, keep review sections visible, scope search to the current section and let the portrait open its person. The active section must remain identifiable beside several four-digit counts.

These examples document particular versions. The following limits apply to adopting their patterns in PeopleGallery, not to the reference products in general.

| Observation                                                                                                                                              | Risk here                                                                                                     | Design decision                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [Apple Photos on Mac](https://support.apple.com/de-de/guide/photos/pht5f5daeb1b/mac) groups time views and marks filters separately.                     | Five long section names with counts, plus shared review, can overwhelm a segmented control.                   | Give related destinations one area. Hide icons first; if labels still do not fit, let the current name open a menu.         |
| [Google’s 2020 map view](https://blog.google/products-and-platforms/products/photos/reDesigned-google-photos/) paired the map with chronological photos. | A fixed area makes it unclear whether panning changes the results; duplicate timeline controls compound this. | Use one location selection, one timeline switch near the title and a visible result scope.                                  |
| [Immich background jobs](https://docs.immich.app/administration/jobs-workers/) have task-specific states and controls.                                   | On small screens many equally emphatic rows compete with the current import.                                  | Show running work and its results first, then the queue and completed tasks. Show percentages only for measurable progress. |

Check the [review sections](screenshots/people-findings.webp), [photo map](screenshots/photo-map.webp) and [Activities](screenshots/activities.webp) with sample data against the [acceptance rules](design-system.md#unterseiten-ansichten-und-aufgaben).

<a id="abgleich-nach-der-umsetzung"></a>

## Comparison after implementation

With the same public photos and “Porträt” search, the first subject moved from y≈249 to 234 in the [wide fixture](screenshots/photo-library.webp) and from y≈346 to 331 in the [compact fixture](screenshots/photo-library-compact.webp). Search, count and reset remained accessible. These rendered measurements do not establish that people work faster.

- **Immich.** A continuous grid and persistent search define Photos. The timeline is an explicit jump because sort order and date sources can differ. The sidebar can collapse to leave more room for photos.
- **Google Photos.** Round portraits in [People](screenshots/people-directory.webp) help identify familiar faces. The directory and review tasks share section navigation rather than competing with a second task list. [Place search](screenshots/photo-map-place-years.webp) shows the years actually represented in the library.
- **Apple Photos.** [View options](screenshots/photo-view.webp) open beside their trigger so changes remain visible in the grid. The [map](screenshots/photo-map.webp) shows results alongside it when wide; narrow windows switch explicitly between panes.
- **Domain-specific tasks.** [Filenames](screenshots/filenames.webp) shows the selection count once. [Maintenance](screenshots/settings-tasks.webp) groups library, search and diagnostic tasks. Both expose consequential actions in context.

<a id="erneute-prüfung-mit-einer-gefüllten-bibliothek"></a>

## Follow-up review with a populated library

Three findings in a populated library pointed to the same problem: sorting required another picker inside a menu, a permanent right column stole grid space, and opening Suggestions moved the title, ordering controls and menus. The directory and Suggestions now share a heading, section bar and search tools. At 1440 px the top edge of the section bar was about y=128 in both tested views. No private photos or names were retained as evidence.

<a id="schablone-für-eine-neue-oder-überarbeitete-komponente"></a>

## Template for a new or revised component

Document the following when proposing a component. Replace the filter example with the feature’s actual decisions.

| Question               | Example “Filter”                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose                | Narrow the current results. Thumbnail size is a presentation choice, not a filter.                                                       |
| Placement and anatomy  | Beside search: a named trigger, active count, expanded state, labeled field groups and any final actions.                                |
| State ownership        | The view owns applied criteria; the panel owns an unconfirmed draft. The count describes applied criteria, not results.                  |
| Compact behavior       | Keep a label or accessible icon and count. Bound the panel to the window and scroll its contents.                                        |
| Keyboard               | Open with click, Enter or Space. Tab reaches inputs. Escape dismisses the top layer and discards its draft; return focus to the trigger. |
| Empty or failed states | Keep the filters when there are no results. Preserve an unsuccessful draft for retry.                                                    |
| Evidence               | Link the real caller and shared component. Exercise closed, open, applied and reset states with the same source and viewport.            |

Compare before and after with identical photos, window, zoom, theme and scroll anchor. Measure distance to the first photo, fully visible faces and competing actions. Then test keyboard behavior and the return path separately. A screenshot cannot prove focus handling or write scope.

<a id="barrierefreiheit-als-abnahmekriterium"></a>

## Accessibility as an acceptance criterion

- [WCAG 2.2 text contrast](https://www.w3.org/TR/WCAG22/#contrast-minimum) sets AA minimums of 4.5:1 for normal text and 3:1 for large text. [Non-text contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast) generally requires 3:1 for essential control/state information against adjacent colors. Check labels over light, dark and busy photos.
- [Target size](https://www.w3.org/TR/WCAG22/#target-size-minimum) concerns the clickable area: 24 × 24 CSS px at AA, subject to the stated exceptions. Enlarge the hit area around small icons. [Keyboard focus](https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum) must not be entirely obscured by sticky bars; PeopleGallery aims to keep the whole ring visible.
- [Command menus](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/) use arrow navigation and a return path from submenus; a filter form remains a form. For a [modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), focus moves inside, Tab stays inside and closing returns focus. For irreversible actions, focus the safer option first.

<a id="vom-aufnahmeort-zur-fotobuchseite"></a>

## From photo location to photo book page

These observations concern the platforms and versions documented in the linked help or source.

- [Immich Web](https://github.com/immich-app/immich/blob/main/web/src/routes/%28user%29/map/%5B%5Bphotos%3Dphotos%5D%5D/%5B%5BassetId%3Did%5D%5D/%2Bpage.svelte) opens a dismissible location-group photo view with a count and selection actions, alongside the map when wide and below it when narrow. PeopleGallery keeps the desktop grid beside the map. In compact mode, a strip of four previews shows what the Photos pane contains.
- [Google Photos for Android](https://support.google.com/photos/answer/6153599?hl=de&co=GENIE.Platform%3DAndroid) connects Places to photos within the viewport and uses a heatmap to reveal concentrations. PeopleGallery also needs a fixed area so comparing nearby locations or designing a book cannot silently change the chosen photos.
- [Apple Photos on iPhone](https://support.apple.com/de-de/guide/iphone/iph390138909/ios) offers the map in the library and in collections. Thumbnails open a place’s photos. An album map should therefore begin with that album’s places in view and retain a way back.

<a id="prüfwege"></a>

### Verification paths

1. **Browse.** Pan, open a location group and pan again. The selected group should remain fixed. Release the area to follow the viewport again. Favorite a photo and return to the list.
2. **Find a place.** Search a location represented in several years. “Moab 2025” should select the same photos as the year beside Moab. Keep conflicting date filters visible. Pass the query through to trip discovery.
3. **Narrow the results.** Combine album, year and favorites. With no results, allow widening just the area. A command that resets other filters must say so.
4. **Understand a trip.** Go from a photo to its location, timeline and a repeat visit. Distinguish stop photos, all results and selected photos. Return from the stop to the list and from the timeline to the original photo.
5. **Print.** Compare single-page and spread previews for the same trip. Inspect place names, route and fold at full size. Zooming the preview does not edit the crop; crop controls do. Never export the fold guide.

<a id="welche-aufgabe-gehört-auf-welche-fläche"></a>

## Which task belongs on which surface?

The map first answers “Where are my photos?”. The same scope can then support a timeline or printable design. Separate pages for places, trips and output would duplicate search and selection and obscure the return path. Places and timeline therefore share a workspace; print design has its own focused dialog, editable stops and independent preview.

| Observation                                                                                            | Decision                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wide screens separated title, search and actions; on small laptops the results heading broke mid-word. | Put mode, search, filters and book design on a shared row if space permits. Compact the tools before hiding scope. Keep results beside the map when wide.                                |
| The same filter appeared as both a count and removable chip, with permanent offline guidance.          | Keep the count in compact mode. Explain online details where the layer setting changes. Keep the source visible.                                                                         |
| Regional maps emphasized cities unrelated to the photos.                                               | Use nearby place names and thumbnails before more distant cities. Let the user fix results while comparing areas.                                                                        |
| Straight lines in the book looked like recorded routes.                                                | Explain dashed lines in the legend. Show straight-line distance and time between stops. Car, motorcycle and train can all fit the same observations; save only the person’s chosen mode. |

Test the sample album at 1024 × 768 and 1440 × 940. The album return link, results heading and map tools should remain legible. In the book editor, choose motorcycle for one leg, hide an endpoint and restore its position. A suggestion must never overwrite that choice.

<a id="rückweg-oder-neue-auswahl"></a>

### Return path or new selection?

The arrow beside an album returns to its original order and selection; the × only removes the filter. From an album directory or single photo, show the matching return action near the title. Keep it there in compact mode when the filter controls move into a menu.

Gallery opens the results without leaving the map. The three-dot menu can open that set in Photos for further filtering, for instance by person. Do not move those actions while panning.

Match the standard map’s water and place labels to light or dark mode; print colors are independent. Online details load at the relevant zoom unless the user chose offline maps. Print detail requires separate consent.

<a id="viele-fotos-am-gleichen-ort"></a>

### Many photos at the same place

Start from the map for repeated family visits to Potsdam, or album suggestions when you remember the date of a celebration. Both should lead to the same photos and saved album. An additional main page for excursions would duplicate this choice.

- **Where was it?** Results follow the resting map unless you fix the area. Visits loads relevant photo days when opened and starts with the latest applicable year.
- **Which Saturday?** A day includes only photos in scope. Times distinguish multiple events on one day. The day list remains available even if event suggestions are limited.
- **How do I see the entire trip?** An overlapping photo, not just an overlapping time, links a map result to an event. Otherwise a different family member’s simultaneous trip could be included. Show which photos match the selection and which others belong to the suggested event.
- **Did I save it already?** A saved suggestion opens its album. Open events remain in Albums. The cover opens photos, the trip action opens the timeline and the draft action opens the saved book design.

Run `UI_SMOKE_FAMILY=1 UI_SMOKE_ONLY=familyVisits ./scripts/check-ui.sh` to exercise these paths with an isolated library of 25,285 synthetic images. It includes repeat visits, events on the same day, photos without coordinates and multi-day trips. The fixture tests grouping by time and place; it does not measure visual similarity on real family photos.
