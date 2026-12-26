<a id="welche-inhalte-gehören-wohin"></a>

# Where does each feature belong?

The [design system](design-system.md) describes appearance and interaction. This guide places features according to the questions people bring to their library, drawing on the [reference analysis](design-research.md) and current workflows. Use these questions as tasks for user testing.

<a id="zuerst-den-inhalt-bestimmen"></a>

## Start with the content

| Question                              | Object and order                                                                   | Entry and return                                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Which photo am I looking for?         | Thumbnail first; original, location, capture data and people on demand.            | Photos → original → details or comparison. On close, focus the same grid tile.                                       |
| Who is in my photos?                  | Person, portrait and photo count; then photos, names, assignments and corrections. | People → profile → photos or review. All people returns to the directory query.                                      |
| Where does recognition need my input? | Group of unassigned faces, suggested name, comparison, then decision.              | People → review area → group → original. Return to the crop that opened it.                                          |
| Where was I?                          | Place, area and matching photos.                                                   | Map → Places → location or area → photo. From an original retain a link back to it.                                  |
| When was I there?                     | Trip, chronological stops and photos per visit. One place can have several visits. | Map → timeline → trip → stop → photos. Return via stops to trips.                                                    |
| What have I collected?                | Album cover and count; trip metadata and book draft belong with the album.         | Cover opens photos. A separate action opens its draft. Back restores directory query and subset.                     |
| What do I want to print?              | Chosen photos, map or trip. Review size, crop and labels before export.            | Start from the map or open an album draft. State the page count and destination before export.                       |
| Which files will change?              | File, path, current/proposed name, conflict, result.                               | Filenames → select → review renames → confirm. Edit the rule in Settings.                                            |
| What is happening to my library?      | Sources, transfers, indexing, backup and diagnostics.                              | Manage folders in Photos, start imports in the top bar, follow work in Activities and set lasting rules in Settings. |

**Give each object one main location.** Albums in navigation answers “What collections do I have?”. The album filter in Photos answers “Which collection should these results come from?”. Add to album acts on the selection. Distinguish all three by placement and accessible names without relying on color.

**Name what is counted.** A photo can contain several faces. Group review counts groups; batch review by person counts people. “With a suggestion” is a subset, not an additional total. Count visits separately from photos. Loaded, matching and selected are different. A proposed name is not a confirmed identity.

<a id="aufgaben-aus-einer-privaten-fotobibliothek"></a>

## Tasks in a personal photo library

Use these tasks to evaluate designs. Distinguish a direct path, a path composed from existing tools and an unresolved product gap.

| Task                                           | Path                                                                                        | Expected result and limit                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Find last Sunday’s photo                       | Photos → [Filters](screenshots/photo-filters.webp) → Day                                    | One capture date is enough. The timeline instead follows file dates.                                       |
| Narrow a whole vacation                        | Date range or month → folder → optional favorites                                           | Ranges can be open-ended; a month includes its final day.                                                  |
| Find photos from one phone folder              | Search for part of its path; apply a folder filter if needed                                | The query matches path text; the filter restricts the source.                                              |
| Find two friends in the same photo             | Select both in the people filter                                                            | Both must appear together. To collect separate photos, add each person’s results to one album.             |
| Revisit a family vacation                      | Set date and people → save filter with a name                                               | A saved filter stores criteria. Use an album to preserve a specific selection from map, import or search.  |
| Collect photos of a party from several cameras | Filter day, people or folders → select photos → create album                                | Album suggestions may group photos from the same time as one event. The saved album gets the chosen title. |
| Find a beach scene with a dog                  | [Search modes](screenshots/photo-search-modes.webp) → content search                        | Requires the local search model. Check the displayed scope before searching.                               |
| Find other views of a subject                  | Search by example or open similar photos from an original                                   | Similarity does not prove a duplicate and never implies deletion.                                          |
| See favorites from an album                    | Open album → turn on Favorites                                                              | The album itself does not change. Manage albums owns rename and delete.                                    |
| Correct a wrong name                           | People → profile → review assignments                                                       | Change only the selected faces. Library-wide findings stay in Possible mistakes.                           |
| Review faces after an import                   | Activities → review new faces                                                               | The import limits the source; Unnamed is the library-wide entry.                                           |
| Compare visits to the same city across years   | [Find a place](screenshots/photo-map-place-years.webp) → choose a year or enter “Moab 2025” | One location can have multiple visits. Open a numbered stop to isolate a visit.                            |
| Find a trip remembered by place and year       | Trips → “Paris 2025” → Enter                                                                | Pass the map query to trip discovery. Saved trips are also accessible in Albums.                           |
| Reconstruct a day trip                         | Enter capture date or pick a day → timeline                                                 | Stops follow capture times. Lines do not establish the route actually traveled.                            |
| Keep a custom region                           | Map → draw or fix area → timeline                                                           | Moving the viewport does not move the fixed result area.                                                   |
| Map photos of particular people                | Filter people in Photos → collect results in an album → show album on map                   | The album preserves the exact subset. A direct people picker on the map is a separate capability.          |
| Combine trips or selected stops                | Collect the desired photos in one album → open album on map                                 | Places show the union; the shared timeline is chronological, not a manually ordered itinerary.             |
| Include a photo without GPS                    | Find by date, folder, person or subject → add to album                                      | Do not invent a location. Moving a book-draft stop does not edit the original.                             |
| Revise a print map                             | Albums → photo book drafts → open draft → label stops                                       | Find a stop by place, date or number. Saving a draft and exporting a PNG are different actions.            |
| Prepare filenames for an archive               | Filenames → source and people → select → review                                             | Preview names and conflicts before writing. The naming rule lives in Settings.                             |
| Find a setting without knowing its name        | Find settings → try “threshold”, “snow” or “storage”                                        | Enter opens a sole match. Temporary view options remain on their workspace.                                |

<a id="noch-offene-produktentscheidungen"></a>

### Open product decisions

1. **Album suggestions.** Filter events, trips and vacations by year, preview membership and name the saved album. An album’s type is independent of whether it has a photo book draft.
2. **People on the map.** A direct handoff from filtered photos would need to state its exact membership and number without coordinates. The existing map shortcut opens the library map; an album reliably preserves an exact subset.
3. **Comparing routes.** Independent trips need separate timelines, colors and legends. Do not depict a line across a long gap as the route actually taken.

<a id="aufbau-aus-wiederkehrenden-aufgaben"></a>

## Organize around recurring tasks

Choose a location according to the object of the action. Managing a folder changes a source, sorting changes order and renaming changes a file. These need distinct entry points even when used in the same task.

| Pattern                 | Sequence                                                                      | What stays stable                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Directory with subpages | Title and quick action → sections → search/sort/view → results                | Keep the same title, section order and alignment when moving between directory and review.                   |
| Photo collection        | Source/title → search and filters → presentation and selection → count → grid | Albums has its own directory; album filtering narrows Photos. Selection replaces ordinary tools.             |
| Object with details     | Return path and identity → object actions → subject and inspector             | Opening a tool preserves the current photo, person or stop. Do not mix library-wide review into one profile. |
| Map or design surface   | View/search → subject and local tools → results and follow-up actions         | A camera position is not a fixed selection. Show a trip’s stops before its secondary actions.                |
| Settings                | Task search/index → active form → save and local feedback                     | Searching filters tasks without erasing drafts. Narrow windows use a section selector and search dialog.     |
| Batch change            | Scope and criteria → selection → before/after → confirm → per-object result   | Keep the filename comparison visible until confirmation and associate failures with their original rows.     |

<a id="grenzfälle-für-menüs"></a>

### When a menu is appropriate

- [Subpages](screenshots/people-sections-compact.webp): if a row no longer fits, use the active name to open the destinations. Do not repeat that name or move underlying content. Escape returns focus.
- [Direct choices](screenshots/people-order.webp): show actual values in the first menu. Avoid opening a Sort menu only to expose another picker. A standalone form select such as page size remains appropriate.
- [Presentation choices](screenshots/photo-view.webp): group independent settings in one labeled panel so users can adjust thumbnail size and see the effect without repeatedly reopening it.
- **Counts:** Suggestions counts groups with proposed names; suggestions to set aside have their own count. Unnamed includes open groups with suggestions, so do not sum them. Possible mistakes counts unresolved findings from completed checks. A dash means not yet known.

<a id="platz-für-eine-neue-funktion-bestimmen"></a>

## Decide where a new feature belongs

1. **Independent collection with its own search and empty state:** give it a navigation destination, as for Albums. Keep frequent Photos, People and Map entries visible when narrow; More holds secondary destinations.
2. **Another view of the same collection:** put a named switch beside the content. Places and timeline can share album and date filters without copying data.
3. **More detail about one object:** use a profile, detail view or inspector with a clear identity and return path. On narrow screens switch panes and preserve the hidden pane’s state.
4. **Subset or order:** use filters or presentation controls. A month, folder, favorites flag or person filter does not need its own page.
5. **Concrete change:** place it on the object, selection toolbar or focused dialog. A sequence with an editable preview, such as a photo book, merits its own workspace.
6. **Lasting preference:** put it in Settings and link to it from the affected workspace. Local zoom or sort stays local. Activities is the single progress destination for global background work.

<a id="suche-bestand-darstellung-und-aktionen"></a>

## Search, scope, presentation and actions

Read from title through local view, search, criteria, results status and content. Put a page action such as New album next to the title. Let related controls wrap together in narrow space, keeping the switch next to the pane it affects.

| Workspace                                               | What search applies to                                                                                 | What changes membership                                                                      | Presentation and local commands                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [Photos](screenshots/photo-library.webp)                | Filename/path; search modes include example image, content and map entry.                              | Folder, date, people, album and favorites. State unsupported filters before switching modes. | Sort, group, thumbnail size and face markers change only presentation; selection has its own toolbar. |
| Original and comparison                                 | Previous/next photo in the open set.                                                                   | Only an explicit choice changes the scope.                                                   | Details, favorite and zoom are local. Distinguish linked zoom and actions on the active photo.        |
| [People directory](screenshots/people-directory.webp)   | Person names.                                                                                          | Review name parts only for uncertain automatic splits.                                       | Sort changes order; View changes portrait size. Keep directory and review navigation stable.          |
| Profile                                                 | The named person defines the scope.                                                                    | Favorites within that person’s photos.                                                       | Photo size, assignment review, additional checks and name management belong here.                     |
| Suggestions and Unnamed                                 | Names or groups within the current review area.                                                        | Source, group size and available review criteria.                                            | Keep criteria visible; compare crops before assigning a name.                                         |
| Possible mistakes and set-aside faces                   | Person or selected archive category.                                                                   | Distinguish old archive decisions, unknown people and false detections.                      | Open originals in context. Correct or reopen only the selected faces.                                 |
| [Places](screenshots/photo-map.webp)                    | Place, date or trip; positioning the map changes the camera.                                           | Map date, album, favorites, selected place and fixed area.                                   | Zoom and layers are presentation. Identify results from the viewport versus a fixed area.             |
| [Timeline](screenshots/photo-map-selected-journey.webp) | Trip by place; stop by name, date or number.                                                           | Trip year narrows suggestions; date and album narrow photos.                                 | Keep chronological order, active stop and return path visible.                                        |
| [Albums](screenshots/albums.webp)                       | Album/trip title and start/end year.                                                                   | All albums, trip albums or book drafts, combined with the query.                             | A cover opens photos. Separate actions open the map, draft or album management.                       |
| [Photo book](screenshots/photobook.webp)                | Starting photos from map or album.                                                                     | The preview shows what the crop includes.                                                    | Jump to editing sections; page controls sit beside the preview, export at completion.                 |
| [Filenames](screenshots/filenames.webp)                 | Folder and person for file selection.                                                                  | The filter sits beside sort.                                                                 | Direct sort, page size and selection. Preview before writing and show per-file results.               |
| [Settings](screenshots/settings-tasks.webp)             | [Task search](screenshots/settings-find.webp) matches names and synonyms; compact mode opens a dialog. | The query narrows the task list, not the library.                                            | Navigate without saving. Identify instant changes, drafts and explicit confirmations.                 |
| Import, Activities and sharing                          | The source, running operation or shared library provides context.                                      | Review import scope first; expose only permitted shared content.                             | Show task progress, recovery and errors together. Never offer local-file writes in a read-only view.  |

<a id="verhalten-der-werkzeuge"></a>

## Tool behavior

- **Search:** label the object (“Search people”), not just the input. A placeholder is not an accessible name. Enter applies a pending query. Clearing preserves the workspace. Reject stale replies. Before switching to image or content search, name the target scope and let the user resolve unsupported criteria.
- **Filters:** keep frequent binary filters directly available and group multiple criteria in an anchored panel. The trigger count is applied criteria, not results, sort or the visible query. Let users remove individual criteria. Reset filters in Photos also resets text; clearing an album search retains its category.
- **Presentation:** ordering, tile size and markers must not remove results. A single sort can sit beside search. Leave a panel open for several independent adjustments and mark the actual selected values.
- **Menus:** show the most frequent safe action. In overflow, order open/view, add/edit, then separated remove. Name the trigger for its object. Open a form in a focused dialog; do not cascade floating menus. Inputs and sliders use normal tab order.
- **Focus:** keyboard users can open, reach options, dismiss with Escape and return to the trigger. Outside clicks must not steal focus. Only the top layer handles Escape. Bound the panel to the usable window and scroll internally if needed.
- **Empty and failed:** empty library → add photos; no results → clear criteria; missing location → explain what is included; missing model → offer setup; unavailable album → review the scope; failed request → retry. Never present an error as zero matches.

<a id="schablone-für-änderungen-und-abnahme"></a>

## Change and acceptance template

For a new view, complete this template during design and review. See the [design system](design-system.md) for the component patterns.

| Field                         | Example: album directory                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Task and object               | Find an unfinished photo book. Each result is an album.                                                    |
| Entry and return              | Albums, or More → Albums; open a draft and return to the same query.                                       |
| Source and criteria           | Available albums, narrowed to book drafts with matching title text.                                        |
| Visible and secondary actions | Title, New album, manage, subsets and search. Put Open draft on its result.                                |
| Lifetime                      | Store search and subset in navigation history; keep the draft in the album. Opening alone changes nothing. |
| Narrow layout and focus       | Wrap related tools and long titles. Give every cover and draft a distinct accessible name.                 |
| Edge cases                    | No albums, no matching titles, deleted album, long title, slow network, browser Back.                      |
| Evidence                      | Browser workflow, updated help, wide and compact views.                                                    |

**Acceptance questions:** Can someone review a person from a photo and return to that photo? Distinguish two trips to the same place? Find an album by name and open its draft? Does resizing thumbnails leave the count unchanged? Do Back and Forward restore the expected subset? Exercise these paths by keyboard, wide and narrow, and with an empty library.
