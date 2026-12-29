# Release notes

These notes describe changes you can see in PeopleGallery. For technical details, see the pull requests.

## [Unreleased]

### New

- Describe what you are looking for in Discover and check which people, dates and subjects the app recognized.
- The app now checks your photos in the background. Highlights and similar shots draw from your entire library. You can pause and resume analysis.
- Use Photos → Discover to browse your last import, memories and personal highlights, compare similar photos and add picks to an album.
- Combine people, capture dates and suggested categories such as screenshots, documents or chat images, then save the search as a smart album.
- Import HEIC and HEIF photos and find matching Live Photos by their shared identifier.
- Choose the Atlas palette for photobook maps with cream paper, ochre land and copper routes and save it with your draft.
- Use “Fit photo locations” to zoom in on visible photo locations and return to the previous view.
- In wide windows you can show photos beside or below the map without losing your map position or filters.
- Choose your date format and decimal separator independently of the language in Settings → Appearance.

### Improved

- Softer terrain shading and clearer coastlines make routes and stops easier to follow on screen and in photobooks.
- Map search highlights the first match and shows photo counts by year.
- When the fixed area moves out of view, a notice lets you bring it back.
- Opening the map from an album leaves more room for the map on small screens.
- Gallery and Visits are easier to read on laptops.
- In Photos, find albums under Filters and face markers under View, leaving more room for photos in narrow windows.
- The selection toolbar shows the total number of matches and offers a direct comparison when you select two photos.
- Use the menu on a photo to copy its path or open its folder, including on touchscreens.

### Fixed

- Street and country names are less likely to overlap stop labels in photobooks.
- Viewing photos from the map overview opens the gallery without fixing the area.
- The actions at the bottom of the trip timeline no longer cover stops.
- Escape now exits photo selection immediately after you start it, and you can close the filter panel in small windows.

## [0.34.0] - 2026-12-27

### New

- PeopleGallery checks your library while idle, repairs incorrect search entries and shows advice in Settings. The diagnostic report stays on your device.
- Review possible additions to a trip, including photos without a date. Save your choices or undo a decision without changing the originals.
- On your phone, view just one photo, a selection or the whole library. Choose how long to share and whether to include names, locations or changes to favorites.
- On Ubuntu with an active firewall, you can request temporary access for your home network when you start sharing.
- Under “Appearance”, choose English, German or your system language. You can also read past release notes in either language.

### Improved

- Face Manager is now PeopleGallery. Look for the new portrait icon. Updating keeps your library, assignments and settings in place. If the app cannot find updates after the move, install PeopleGallery over your existing version once.
- Settings shows unsaved changes and the installed version. The filename preview and save action stay in view while editing when the window is tall enough. Ctrl+F also opens search in narrow windows.
- Automatic suggestions now draw on older photos and your corrections. Open “Recognition quality” to see who could benefit from more photos. Manual settings are preserved.
- Brief animations show which workspace or menu is opening. Photos stay in place as you move the pointer over them. The app respects your system’s reduced motion setting.
- After an update, open model setup from the top bar when you need it. Your photos stay in view.
- See more of the map at once. Select a place to see its photos or open Trips directly.
- Icons and arrow keys make navigation easier. Find settings using phrases such as “dark mode” and “change language”. Your search stays in place when you go back.
- PeopleGallery downloads and verifies models for you, including during repairs. Setup shows download sizes and lets you enable automatic downloads. You no longer need to import packages.
- Face recognition needs a new model after the update. Photo search reuses compatible data in the background. Your photos and assignments stay intact. You can then remove old packages under “Models and search”.
- Faces you mark or correct yourself can now help improve suggestions for other photos.
- After renaming files, browse all available file details and filter by errors, skipped files or renamed files.

### Fixed

- When you remove a photo and repeat the same search, it disappears from the results immediately.
- When several people share a nickname, you choose the right person when searching or merging profiles.
- In the compact gallery, Esc closes keyboard shortcuts first. After clearing an album search with no results, you can type again immediately.
- Video frame controls, name editing and filename actions stay within reach in small windows. Trip review and photobook previews leave more room for photos. Keyboard focus stays in place when section navigation switches to a compact menu.
- Photo actions and profile reviews have clearer labels for voice control. Background task announcements and unavailable folder notices follow the selected language.
- On your phone, you can return from a photo to the profile you opened it from.
- Closing the app now warns you about unsaved log level changes. If a view fails to load, you can reload the app.
- You can confirm several people in the same photo as reliable examples.

## [0.33.0] - 2026-12-24

### New

- Move or resize a face box without losing the assignment. Your edits survive reimport, and automatic comparisons skip the edited crop.
- Assign a person to a face or mark it as unknown directly on the photo. Open the face group to edit several faces together. You can still access faces in photo details when markers are hidden.

### Improved

- Accept or correct uncertain suggestions on the photo. You can also choose a different person for selected faces in the suggestions view.
- Corner markers and name labels leave faces visible. The face button toggles markers across the photo grid, galleries and manual editing without changing your preference to show only assigned faces.

## [0.32.0] - 2026-12-24

### New

- In Visits, find photo days, events and trips within the map area and save suggestions as albums.
- Filter album suggestions by repeat visits, outings or saved status. Open the map directly from a trip album.
- Choose a motorcycle as the mode of transport for a trip leg.
- Shift-drag to select a map area, or press Shift+Enter to pin the current view.
- In Photos → View, group photos by year, month, day or folder.

### Improved

- Use photo previews or search by place and year on the photo map. Pin the map area to keep the same results as you move around.
- See terrain and capture locations together on the map. Open results directly in the gallery.
- Online map detail is on by default when zooming. Providers receive the requested area and your IP address. You can turn this off permanently in Map appearance.
- Short outings can appear in trip suggestions when several photos document a stop and the return journey.
- Transport suggestions use the distance and time between photos and offer alternatives when several modes fit.
- Photobook maps have a new layout with transport icons. Check the artwork at full size before saving.

## [0.31.0] - 2026-12-23

### New

- Open Help → Keyboard shortcuts or press Alt+K to find shortcuts for search, filters, activities and navigation.
- Import and view WebP, AVIF, GIF, TIFF, BMP and JFIF images, and detect faces in them.
- Find videos in Photos. Play clips and animated GIFs, copy frames or save them as PNG files. Select a recognized face to jump to its position in the video.
- Search Albums by album title, trip name or year and open trip albums or photobook drafts directly. In narrow windows, find Albums under More.
- In Albums → Suggestions, review photos from events, trips and possible vacations, then create an album.
- The Christmas theme adds a string of lights and a snowy village. Click the snow to build a snowman, or pause the animations at any time.
- Select and assign faces as soon as they have been processed, even while the import continues.
- Add photos before setting up face recognition. Once the model is ready, run the pending analysis from Activities.
- Set up face recognition, similar photos and content search together. Face Manager recognizes existing models and lets you choose when to download others.
- Exclude or restore individual subfolders in Photos → Manage folders, even when a folder is temporarily unavailable.
- Preview which imported photos belong to a folder branch, then hide or show them without deleting files or assignments.
- Filter Photos by capture day, month or date range. The timeline jumps to the file date. Select all results includes up to 2,000 matches, not just those already shown.
- Allow previously rejected faces to appear again in a person’s suggestions.
- When a person has no confirmed face yet, the unusual faces view shows the examples used for comparison. Confirm the right group with one click.
- Sort people by name or number of faces and see who still has groups or suggestions to review.

### Improved

- People and Albums highlight the active section and use consistent search fields and buttons. Navigation and content stay in place while photos, people and maps load.
- Collapse the sidebar to icons for more room. Adjust image size in View; in Photos, the same menu also has sorting and face markers.
- Use the same navigation bar for the directory and all People review views. Possible errors counts outstanding findings after review; Dismissed counts set-aside faces. See why a comparison was limited, or change sorting and thumbnail size in the menu.
- Search the map by place, day or trip. Use the arrow keys to select places and capture years. Switch between Locations and Timeline to see the area’s photos in chronological order. On desktop, search Settings without losing sight of your task.
- Review individual faces, a selection or a whole group. Assign the marked face in the original photo without changing anyone else. Faces already processed during an import are available to review.
- Review one unnamed group at a time and move through your search results. Confirm a suggestion for the whole group. Dismissed groups have thumbnails and readable category counts.
- Trip suggestions include short sequences without location data and offer other matching photos to add.
- The photo map and trip timeline leave more room for the map. Find a stop’s photos directly at the stop.
- In the gallery, selection controls replace search and filters without hiding the current area. Image and content searches show which photos they cover and ask before dropping a filter.
- In a narrow comparison, switch between two large photos. Linked zoom uses one set of controls.
- The map shows whether results come from the visible or pinned area. Select individual map photos to open in Photos or add to an album.
- Settings search stays available as you move between sections, so you can keep looking for options such as backups or previews.
- Activities shows import progress and results together. Open the queue when needed; warnings stay visible. Background options open separately, and running and paused photo indexes remain identifiable.
- Face suggestions show whether they are waiting for an import or being calculated. Jump to the import if only one is blocking progress, or review the suggestions already available.
- Possible errors shows whether review is waiting or running and how many faces have been checked. Open the findings directly from Activities.
- Activities includes running backups, restores and longer batch renames, with a shortcut back to the relevant view.
- Bulk review assigns only faces you have seen by default. To include unseen faces, confirm a separate prompt showing exactly how many are affected.
- Undo an assignment from its confirmation message. If your entry matches exactly one existing person, press Enter to use their name.
- Suggestions opens a combined list. Open bulk review by person separately; background updates no longer switch your view.
- When a person has too few assignments for suggestions, bulk review explains how many more faces from different photos are needed and where to find suitable groups.
- Regrouping all faces after an update finishes much faster in large libraries.
- Photos, Filenames and folder views load faster in large libraries, even just after startup. Assigning or undoing after a suggestion refresh is less likely to report a busy library.
- Counts use consistent number formatting. The gallery includes the total, for example “Photo 269 of 71,183.”
- The color scheme button has a clearer icon. Compare photos stays visible during selection and explains that you need exactly two photos.
- Open all map results in Photos or select individual photos with the check mark. Short windows leave more room for the map.
- In Filenames, selection and file actions stay above the list. The rename preview separates unchanged names from conflicts and lists exactly which files will change.
- The guided tour has clearer button placement. Paused tasks in Activities no longer show contradictory time estimates.
- Content and similar-photo searches return up to 200 results instead of 24. Show more reveals them in batches; Open in Photos includes every match.
- Unnamed faces, Suggestions and bulk review load much faster and use less data in libraries with over 100,000 faces. Accepting a suggestion refreshes only the affected part. After a restart, bulk suggestions are ready immediately if the library is unchanged.
- In large libraries, bulk suggestions refresh about 20 seconds after confirmation instead of taking up to a minute. Unnamed faces regroup in small background batches so you can keep assigning faces. Newly imported groups then join suitable existing groups automatically.
- Unusual faces also finds mismatches within mixed groups. New suggestions appear before ranking finishes.
- Bulk assignments of more than 5,000 faces appear as a single history entry. Undo up to 50,000 faces in one step.
- The name picker shows recently used people first. Empty review sections advance to the next section, and notices about multiple photos include the filename.
- Person profiles show photos first. Open Review assignments for corrections and checks specific to that person.
- When no individual faces are selected in an unnamed group, entering a name assigns the whole group. Groups larger than 200 faces require confirmation.
- Keyboard navigation follows reading order, even in grids with tens of thousands of photos. A single notice summarizes unnamed faces on a photo. Face marker preferences persist, and previous search results stay dimmed while a new search runs.
- Arrow keys switch photos without delay. After creating an album, View album opens it directly. Less frequent selection actions are under More.
- Map photos load as you scroll, and markers are easier to select on small screens.
- Content and similar-photo searches respond much faster after the first search. Content search starts preparing when opened, speeding up the first query after launch.
- See the source and size of the content search model before downloading. If the direct download fails, download the matching ZIP separately and install it offline.
- Reopening or refreshing shows cached photo previews, face crops, portraits, album covers and search results immediately without another server request. Edited photos and face markers still appear up to date.
- Settings opens to Appearance. Infrequent options are under Advanced, full regrouping asks for confirmation, and links open the requested settings section directly.
- The seven-step guided tour remembers your place. Help, the person picker and the gallery have clearer focus indicators, screen reader labels and keyboard controls.
- Activities labels the performance setting Computing power. Pause running tasks with Pause. Superseded grouping runs are shown as canceled rather than failed.
- After renaming a person, their profile confirms the new name and history correctly labels the rename.

### Fixed

- Filenames also replaces older suffixes containing a first name, nickname or abbreviation so names are not duplicated.
- If a video repeatedly fails to load, Face Manager lists it under affected paths and continues the import.
- Switching libraries hides the previous library’s review results until the new library loads.
- The busy-library retry notice clears even if the connection drops during the retry.
- Name previews remain usable when some details about other affected people are missing.
- After deleting originals, check a photo folder or subfolder for missing files and preview orphaned entries before removing them. Other available locations and original files are preserved.
- Clearing a photo selection stays effective while results load. Selecting the same month again returns to its start. After loading more search results, keyboard focus moves to the first newly shown photo.
- Cancel stops unnamed-face regrouping even while it is waiting for the library.
- If a favorites change is only partly confirmed, see how many photos were updated and which still await confirmation.
- Face Manager no longer automatically replaces a damaged library with an empty one while running.
- Photo comparison shows whether each image is loading its original or preview. Retry an unavailable photo without closing the comparison.
- In very small windows, navigation leaves enough space to reach the first profile photo and review findings without scrolling.
- After an assignment or sort change, an unnamed group’s heading, faces and actions refer to the same group.
- Background tasks no longer remain paused indefinitely in containers or services with memory limits.
- Photos found through multiple linked folders appear only once after startup, import or restore.
- Manually entered names such as “Aunt Berta” are no longer flagged for name-part review.
- If the unnamed list fails to reload after an assignment, a group that has disappeared no longer remains selected.
- An unnamed group no longer appears twice in the list.
- Automatic regrouping continues when you assign faces while it is running.
- New groups again show their sorting status while Face Manager places them.
- Revoking a device’s Wi-Fi access also closes its existing connection.

## [0.30.0] - 2026-12-12

### New

- Assign faces from the keyboard: J/K moves between groups, Space or X selects the group, Ctrl+Z undoes and Ctrl+Shift+Z redoes. Press Enter to accept a suggested person for the selection.

### Improved

- Remove from person and Review again respond immediately in large libraries instead of blocking for minutes. Face Manager shows the sorting status while regrouping the faces in the background.
- Unusual assignments, the group overview and unnamed faces open faster and stay responsive with tens of thousands of groups.
- Even the last Filenames pages load immediately, with stable totals as you browse. Repeated content searches respond faster.
- Person suggestions remain available after acceptance while background work continues. Unrelated changes do not trigger recalculation. In large libraries, bulk acceptance takes about a second and the first per-person suggestions appear within seconds.
- Correct faces stays responsive for people with hundreds of subgroups by initially showing only the next groups.
- Enter in the name field no longer creates a new person by mistake. Use the separate button to create one.

### Fixed

- Undoing Create and assign also removes the newly created person instead of leaving an empty profile. Renaming a person no longer prevents undoing earlier changes.
- Undo restores people in bulk suggestions and groups in Unnamed without a page reload. The per-person calculation indicator no longer gets stuck.
- Correct faces responds reliably. The Other person and Merge dialogs show complete suggestion lists and confirmation controls. The loaded-groups action explains which groups it assigns.
- Satellite imagery no longer shows through other pages after leaving the map.
- Folder links no longer create duplicate entries in the folder tree or Filenames. Add photo folders reports nonexistent paths.
- Photo details show capture date and dimensions. Closing full view restores focus to the last photo. Remove from album works on a selection. Empty filters can no longer be saved, the search-type menu stays visible, and notices about photobook sizes, empty albums and missing folders are clearer.

## [0.29.0] - 2026-12-11

### New

- Person profiles show matching unnamed faces and existing assignments worth checking.
- Search the combined suggestion and review lists by person’s name or sort alphabetically.
- Bulk suggestions collect all matching unnamed faces for each person, including single faces and small groups. Deselect mismatches by clicking, pressing Space or pressing X for a whole group. Assign the rest with a click or Enter, including groups not yet viewed. Rejected faces stay rejected after regrouping. Individual groups are still available separately.
- Sort or filter unnamed groups by size, such as single faces or groups of more than ten. Select multiple groups to assign or dismiss together. Search also finds groups with a suggested person.
- In a profile, sort the least similar faces first and see why they stand out. Move, remove or mark faces as not a face individually or together, including by keyboard. Manually assigned or confirmed faces are marked and never changed automatically. Review mismatched groups at the top or assign them together; the overview flags faces and groups that resemble someone else.

### Improved

- History shows up to 50 changes, face thumbnails, their previous person and which assignments came from bulk suggestions.
- Review and assign suggestions as soon as they load, while other previews continue loading.
- Similar faces form fewer, larger groups, reducing tiny unnamed groups and subgroups within a person. Different people, explicitly separated faces and rejected suggestions stay separate.
- After the update, faces regroup once in the background. Person assignments and custom grouping settings are preserved.
- If the library is briefly busy, review actions retry automatically and show a retry notice.
- Review refreshes only once after a change. New suggestions appear as soon as they are ready.

### Fixed

- Directory, Suggestions and Unnamed labels and counts no longer break mid-word in narrow windows.
- When faces conflict, the individual view highlights the affected crops so you can correct the selection directly.
- Remove a person again to return their faces to Unnamed.
- Background regrouping preserves selected faces. The open view follows them to their new group instead of closing with an error.
- Renaming, merging or removing people and naming groups no longer hang for minutes during background work. Retry immediately if the library is briefly busy.
- Undo reverses a merge or rename on the first click in review.
- After renaming or merging a person, the name picker updates immediately without a reload.
- Undo and redo work again for Review again on dismissed faces.
- When a name matches several people, select an existing person first. Creating a new person is a separate action, preventing accidental duplicates.
- Dismissed opens to a category containing faces. With a search active, assigning a group no longer leaves the list showing no results while another group is open.
- Undo notices clear after a short time or when you switch views.
- The repeated-face notice in a person’s profile no longer wraps word by word. Path and folder labels no longer cover face names in Photos.
- Review the next suggestion promptly after accepting one. Suggestions, matching faces and unusual assignments no longer stay stuck refreshing or trigger a full regroup after a single assignment.
- Background regrouping preserves your selection and actions. Rejections remain effective while the group is unchanged.
- Overlapping background tasks and edits no longer make the app unresponsive for minutes. Retry undo or redo immediately if the library is briefly busy.

## [0.28.0] - 2026-12-10

### New

- Undo or redo person renames and merges in change history.

### Improved

- Face Manager verifies an update’s digital signature before installing it.
- The app copies your library before an update. Older versions leave newer libraries untouched and prompt for an update. Update before restoring a backup made by a newer version.
- Face Manager checks the downloaded face model and automatically downloads a fresh copy if the file is damaged or modified.
- The home-network mobile landing page now comes directly from the Face Manager project.
- Filename and folder searches respond faster in large libraries.

### Fixed

- A damaged photo no longer crashes the app or repeatedly stalls imports during analysis. Face Manager skips the photo and lists its path so you can retry it separately.

## [0.27.0] - 2026-12-09

### New

- Store first names, surnames and nicknames. Filters, faces and lists show short names, adding only as much surname as needed to distinguish people. Existing names are split automatically; uncertain cases appear in People for review.
- In Settings → Filenames, choose full names, first names or nicknames for renaming. Face Manager replaces the previous name suffix when it recognizes it.
- Scan a QR code to open Photos, People and the map on your home network. Mark favorites there and manage connected devices on the computer.
- Mark favorites with a heart in Photos, the gallery, profiles or the map. The favorites filter also applies to the map, trip timeline, photobooks and photo search.
- Compare two originals side by side with linked zoom and pan.
- Save commonly used photo and review filters under a name to reopen them later.
- Choose an accent color in Appearance. Face Manager adjusts it for light and dark windows to keep text and controls legible.

### Improved

- Renaming recognizes earlier name suffixes more reliably, including different separators, “and” and people no longer in the photo. The original filename is preserved without a duplicate name block.
- The desktop app remembers window size, maximized state and interface zoom. Adjust the width of gallery photo details.
- The photo context menu groups actions for the current photo and selection.
- Ctrl+O opens import selection; Ctrl+F focuses search in the current section. On desktop, drag photo folders into the selection before importing.
- Main navigation opens each section’s default view. Use the arrows beside its name to revisit earlier views with their filters and selections.
- Every person profile uses the same section links for photos, review findings and face corrections. All people returns to the directory with your search preserved.
- Headers and menus fit narrow or zoomed windows. Photo results, the map and review evidence appear sooner in the workspace.
- Hide storage warnings for deliberately disconnected drives in Activities. Face Manager continues checking the connection.
- Remounting a drive more reliably restores access to originals and updates the storage warning in Activities.
- Photos loads less data at startup.
- Large imports progress faster while you browse photos or review faces.
- Similar-photo and content search prepare photos faster and continue working while you browse.
- Activities shows what the photo search indexes are preparing or waiting for.
- Similar-photo search prioritizes the selected photo. Searches within albums and person profiles start faster.
- The gallery shows an available preview while the original loads.
- The whole photo remains visible beside or above its details. Refreshing the list keeps the open photo in view.
- Large collections with many faces import reliably and regroup faster.
- Map movement is smoother and trip timelines load faster.
- Exporting large backups uses less memory.
- On desktop, open library, backup, error log, photo and matching folders directly in the file manager.

### Fixed

- On Ubuntu, the side mouse buttons again navigate backward and forward reliably in the desktop app.
- Activities clears storage warnings for folders no longer used after a location change.
- Content search progress resumes updating automatically after a brief connection failure.
- Similar-photo settings indicate when preparation is waiting for free disk space.
- If interrupted rename status cannot be loaded, the app shows the error and offers a retry.

## [0.26.1] - 2026-12-04

### New

- Install and update the desktop app on Ubuntu 22.04 LTS and 24.04 LTS.

### Improved

- Face Manager combines rapid consecutive assignments when updating face groups.
- A conflict in a bulk selection leads directly to Show first conflict. Assigning becomes available after correction.

### Fixed

- Content search preparation starts as soon as enough memory becomes available.
- On Ubuntu, remounting a drive restores accessible photo folders and clears the Activities warning.

## [0.26.0] - 2026-12-04

### New

- Enable automatic acceleration in Activities to give background tasks more computing power when you leave the app idle.

### Improved

- Photo search preparation and face grouping share computing time. A paused grouping task no longer blocks photo search.
- After an interrupted update, restarting skips groups already checked. Regular app updates do not trigger full regrouping unless the grouping method has changed.
- Select matching suggestions for one person together. Conflicts show the affected crops so you can review them individually.

### Fixed

- On Ubuntu, Close Face Manager and install works again with a valid update package.
- Check again starts a fresh storage check even if an older check is running. A successful check clears the Activities warning.
- Face group updates show final steps such as saving and preparation without a misleading time estimate.
- The gallery keeps the whole photo visible after loading. Show on map is available for photos with a capture location.
- The top-bar color scheme menu follows the app’s light or dark appearance.
- Save a backup through the file dialog. The app confirms its location after saving.
- Add new photos immediately after restoring an older backup. Deferred folder checks start when the app is ready.
- Selected reference faces stay selected for retry after a temporary lock.
- Save a photobook spread in an album and reopen it later. The photobook dialog stays usable even with import notices visible.

## [0.25.0] - 2026-12-03

### New

- Optionally embed roads and buildings in close-up photobook maps.
- Optionally load higher-resolution satellite imagery. The map area and print resolution determine the level of detail.
- Move photobook stops using a suggested place or coordinates, or hide unwanted stops.
- Create 28 × 21 cm or 21 × 28 cm photobook maps and choose the Ink & Paper palette.
- Create a continuous map across a photobook spread with an adjustable fold guide.
- Activities reports unavailable photo locations. Waiting tasks resume when the drive becomes available.
- Search Photos for subjects such as “train” or “dog.” Download the model directly or install it from a ZIP file.
- When your computer is free, temporarily accelerate preparation for both photo searches in Activities.

### Improved

- Both color schemes use fewer borders. Search fields, filters and actions form clearer rows and are easier to find in narrow windows.
- Shift-click to select a range in Photos. Open a photo without losing the selection.
- For older libraries, Face Manager fills in missing photo data and previews in the background and prepares search once originals can be accessed and verified.
- Both photo searches support libraries with over 50,000 photos. Acceleration adapts to available computing power and can stay on until preparation finishes.
- Photobook landscape maps use finer terrain detail from locally bundled data.
- Choose from all existing person names and review several suggestions for the same person together.
- Zoom the interface or map with Ctrl and the mouse wheel.
- On Ubuntu, see the processor and detected graphics cards before the first analysis. The update installation result stays visible in Settings.
- The Ubuntu package includes a clearer description before installation and app information for supported software catalogs.
- Other imports can continue while one is paused. Resuming preserves photos already added and outstanding reviews.
- Maps, previews and your actions take priority over background photo and face processing.
- Zooming reveals city details, from major roads down to paths and buildings.
- Larger portraits, fewer borders and clearer actions make people, profiles and face groups easier to browse.
- Remove active filters directly in Photos and Filenames. In Photos, select Search to apply a query immediately.
- The photo map separates location selection from appearance. When photos match, opening the gallery is the first action.
- Use the visible map area directly, or jump to the stop correction blocking a photobook export.
- Filter trip suggestions by year and sort by start date.
- Before removing photos, disconnecting shared folders or deleting history, the confirmation explains what will change.
- New photobook maps start in landscape format with a terrain map and the Sand & Sage palette. Format and design remain editable.
- The photobook editor groups page setup, framing and appearance more clearly. Drafts and file export have separate sections.

### Fixed

- Select this page preserves selections on other Filenames pages. Changing filters explains when your selection is reset.
- Keyboard focus stays on the relevant action when entering or leaving bulk face selection.
- If a backup restore is interrupted, the app can load the previous library state at the next launch.
- If this device’s backup is missing, use a verified external backup. The preview explains which existing device data will be preserved.
- Galleries and guided help remain aligned when the interface is enlarged.
- Content search warns early if memory is insufficient. Reinstalling the model package retains a backup of the previous installation.
- Imports and library cleanup account for disconnected drives mounted in subfolders. A blocked check does not delay other locations.
- An open gallery retries failed previews when their photo folder becomes available again.
- The map reports more reliably when extra detail has loaded. Fine terrain remains available in photobooks even if the overview map fails.
- On Ubuntu, the update view refreshes the installation result while open.
- Confirm valid person suggestions during an import. A temporarily blocked action shows the reason beside it.
- The import notice immediately yields space when the Activities menu opens.
- Imports preserve trailing spaces in Linux folder names so the selected folder is scanned.
- The restore preview immediately warns if the selected backup file is empty.
- If the app is saving other changes, your selections stay intact. Retry saving assignments, settings or release-note acknowledgment.
- Resume an interrupted import with its previously saved photos and faces.
- Normally, new import work waits while you view photos or save edits. Explicitly accelerating analysis lets it use more computing power.
- Review further valid suggestions immediately after confirming one while the list refreshes in the background.

## [0.24.1] - 2026-12-02

### New

- Open an import’s photos from Activities and review just the faces it added.
- Search Photos by filename or folder path and combine the query with person, album and date filters.
- Find similar photos using an example image or a gallery photo, then compare matches with the example. Optionally prepare photos for search in the background.

### Improved

- Previews load faster when viewing a photo and its recognized faces together. Filename and similar-photo searches in an album or profile also respond faster.
- Light and dark modes use consistent styling. Primary actions, selected entries and keyboard focus are easier to distinguish.
- Face Manager runs on Windows and Ubuntu. Through v0.23.0, you can also build the Android app from source.
- The map and its photos or trip stops remain side by side in smaller laptop windows.
- The guided tour highlights controls in the app and resumes where you left off.
- Review faces leads to pending suggestions or unnamed faces. Return directly to the original photo or album from review or the map.
- Activities shows how many files were skipped because their image format is unsupported.
- Data and maintenance shows this device’s latest backup export and explains what library cleanup will change before you confirm.

### Fixed

- Import time estimates account for known and newly analyzed photos. When processing times vary widely, progress appears without a time estimate.
- Image search finds heavily resized or compressed copies of the same photo more reliably.
- Imports detect faces in the upright orientation of rotated or mirrored photos.
- If the library is busy saving, retry image search, import or saving an album without reentering your choices.

## [0.23.0] - 2026-11-30

### New

- Pinch to zoom the photo map. On Android, save photobook images and ZIP files to your chosen location.
- In Photos → Manage folders, check saved folders at any time and decide whether new photos should import automatically.
- Filter Photos by capture date range.
- On a touchscreen, mark a face by tapping two corners.
- Review faces brings together name suggestions, unnamed faces and existing assignments. Face Manager looks for unusual matches in the background. Review findings and earlier backups, and correct several selected faces together.
- In assignment review, show pairs with little comparison evidence, confirm them or split them into individual faces.
- Compare different-looking groups and their original photos side by side in an uncertain person profile.
- Open a photo’s capture location, explore trips around its capture date and return directly to the photo.

### Improved

- Similar faces are grouped more cautiously. Name suggestions consider different photos. Undo confirmed suggestions in local history.
- Review uses comparison photos confirmed later, including examples with glasses or a different appearance in older photos.
- Face crops that are hard to compare generate fewer premature correction suggestions.
- For bursts, grouping also considers other photos. Assignment review explains partial comparisons and offers Undo immediately after a correction.
- Merging face groups considers several independent photos. Names are checked for conflicts again immediately before saving.
- Supported desktop systems detect faces in small, tightly cropped portraits more reliably.
- Activities separates new, previously imported and unreadable photos. Recheck affected paths or jump to new faces.
- Large photo lists retain their selection and scroll position after refreshes and when returning from other views.
- Switch directly between light, dark and system themes and reach settings sections quickly in narrow windows.
- Check missing originals before removing library entries. Renaming shows both filenames and the exact number of files to change.
- Photos, filters and selection controls have a clearer layout. The gallery groups file actions under Photo details.
- The map distinguishes photos in the visible area from a pinned selection. Initial place matches appear while search continues.
- A selected trip shows its date range, stop order and the straight-line distance between connected stops.
- Confirm or correct an unusual face directly in the comparison and undo the decision if needed.
- Open a photobook draft directly from its trip album. In small windows, find export actions beside the preview and save the draft when closing.
- Find backups, shared folders and diagnostics more easily in Data and maintenance. Open release notes when needed after an update.
- Large photo libraries open faster and long photo lists scroll more smoothly.
- Find moved photos without losing assignments. When changing a whole folder, preview which photos can be matched confidently.

### Fixed

- Assignment review handles previously rejected people and duplicate face crops more reliably.
- Distinct faces in exact copies of a photo stay separate during automatic grouping.
- Incomplete comparisons no longer produce a specific name suggestion.
- Face Manager has a new app icon, also shown in the Ubuntu dock while its window is open.
- Reimporting verified unchanged photos preserves assignments and albums. Changed originals are reported.
- After a restore, Activities, face groups and appearance reflect the selected backup. Choose whether to resume pending imports.
- Review and recover interrupted renames at startup. Confirmed import cancellations remain effective after a restart.
- If groups temporarily fail to load, the review shows an error and offers a retry.
- Retry loading an open suggestion or missing previews directly in bulk review.
- Deselecting the last face leaves the selection empty. Suggestion images loaded later are not selected automatically.
- Android backup exports show write progress and confirm success only after writing finishes.
- Create empty albums. Canceling returns you to the same position in the album list.
- Place search results remain visible while new photos are imported.
- The map omits connections where the travel time is too short for the distance. Photos without locations are linked to a stop only when the evidence also fits outside the selected album and date range.
- Photobook drafts save their map area and reopen in the last saved state.
- Direct album links on the map survive a loading album list or a temporarily unavailable album.
- Show all locations returns from an empty map area to the world map.
- Album selection keeps only available photos selected. File selections survive sorting and page-size changes.
- Keyboard focus stays in the filter bar after removing a filter. In the gallery, Back closes photo details first.
- The reviewed preview of a new folder stays available until you apply or discard it.
- After a failed folder change, discard the preview and recheck the previous folder.
- On Windows, search works with folder names containing umlauts.
- Review interrupted renames from another backup by file path while continuing to use your library.
- Custom place names and transport choices in photobook drafts survive the addition of new photos to a stop.
- Review findings remain accessible when the list refreshes while you browse.
- Turning off automatic update checks also suppresses notifications from a check already in progress.
- In narrow windows, the map remains keyboard-accessible after showing photo locations or a stop.
- Closing the gallery restores keyboard focus to the photo you opened, even in long lists.
- Imports interrupted when closing resume at the next launch. An unavailable source folder waits until it reconnects.

## [0.22.0] - 2026-11-27

### Improved

- Enable online map detail to see streets, buildings and finer terrain and satellite imagery while zooming. A scale bar shows distances in the current view.
- Open the timeline from a location selection and save it as a trip album. Search long trip and stop lists by place or date.
- Create a borderless photobook map. Pan or zoom the preview and adjust place names, markers and connecting lines.

### Fixed

- Switching between timeline and locations keeps the selected trip. Map markers respect the selected area.

## [0.21.0] - 2026-11-27

### Improved

- Use place search on the map to find repeat destinations and select photos from a particular year.
- The trip timeline fits the map to the selection. Nearby stops share a marker that lets you open each stop individually.
- Open photobook design directly from the photo map. Start with a simple map page or choose a square format, a custom map area or an extra stop list.

### Fixed

- Isolated photos with uncertain capture times are less likely to split one trip into several suggestions.

## [0.20.0] - 2026-11-27

### New

- Find known people in a searchable portrait directory. Profiles show their photos and direct editing and correction actions.

### Improved

- Open assignments individually in Review and compare faces with confirmed photos. Use the separate selection mode for multiple suggestions.
- Rename, merge or remove a person from their profile. Open history to see recent changes.
- People shows suggestions and faces sooner in small windows, with common actions next to the selection.
- When matching shared folders, compare the two face crops directly and return to the case list.

### Fixed

- A People search no longer unexpectedly filters the list when switching review sections.
- Closing an original photo returns keyboard focus to its face. Direct links to dismissed false detections open the correct category.

## [0.19.0] - 2026-11-27

### New

- On Ubuntu, download updates and start installation directly in Face Manager.

### Improved

- Face Manager automatically removes update files it no longer needs.
- The top bar is simpler. Use the sidebar to switch sections.
- Map style, country labels, grid size and introductory tour status persist after a restart.
- Views open directly. Map photos, selections and the current framing survive background refreshes and reopening.
- Use the keyboard to skip directly to the main content.
- Status text in People is easier to read in light mode.
- Review face groups at full width in small windows and return directly to the group list.
- In small windows, switch directly between the photo map, photos and trip stops.
- Navigation and filters take up less room in small windows, bringing photos, files and settings into view sooner.

### Fixed

- The photo map opens again on Ubuntu.
- View history works after reloading even when browser storage is blocked.
- Confirming an assignment preserves remaining suggestions and your scroll position.

## [0.18.0] - 2026-11-26

### New

- Back and Forward revisit earlier views. Return to starting view explicitly resets the current page.
- Use Quick switch to find sections by terms such as “map” or “backup.”
- Undo and redo local name assignments and archive actions in People.

### Improved

- Photos and the map have more room. Labels, keyboard focus and status notices are easier to see.
- The photobook preview appears higher in narrow windows. Page selection stays available while it refreshes.
- Settings shows feedback beside the relevant action. Expand technical storage paths only when needed.

### Fixed

- First launch opens the library and offers an optional introduction.
- After changing photo filters, only photos in the current selection can be edited.
- Filenames keeps the selected page when the list refreshes.

## [0.17.1] - 2026-11-26

### New

- In Data and maintenance, inspect earlier backups and dismiss a face again if it was accidentally named.

### Improved

- Preview which library a backup contains before restoring it. Download the previous state afterward if needed.
- Preview final filenames and spot occupied destinations before renaming.
- Save photobook pages together as a ZIP and enter custom image dimensions in millimeters.
- Enter German-format dates on the map and see which photos were assigned to a stop by capture time.

### Fixed

- Name assignments apply only to selected faces or the open group. Opening the library resolves clear inconsistencies involving dismissed faces.
- Hardware information appears once and closes when switching sections.

## [0.17.0] - 2026-11-26

### New

- Create and fill photo albums from Photos or the map, then use them as filters.
- After updating, open model setup from the top bar when needed. Your photos stay in view.
- Use an offline satellite map or choose from the places where your photos were taken.
- View trip suggestions by day, include or exclude the outbound and return journeys, and save a trip album.
- Help includes a short introduction to Photos, People, the map, trip albums, photobooks and Activities.
- Mark a missing face directly on the open photo and assign it to a person. Optionally show possible face locations as suggestions.

### Improved

- Combine a date range and map area in the location timeline and find repeat visits more easily in the stop list.
- City and walk includes short movements and lets you zoom to neighborhood level.
- Customize photobook map colors, image dimensions, print resolution, typography and page layout.
- When designing a trip, see possible transport modes based on distance and elapsed time.
- Activities shows progress reading photo locations and capture times, checking folders and downloading updates.
- The top bar shows whether face recognition uses the graphics card or processor.
- Save a photobook draft in its album and continue designing later.
- The location timeline can match individual photos without locations to a stop. A capture-time label identifies them, and you can hide them.

### Fixed

- Scans keep an unknown capture time when only the digitization time is available.

## [0.16.0] - 2026-11-26

### New

- The location timeline shows stops and movements chronologically and suggests nearby places.
- The photo map includes a terrain view and optional country names.
- Open a map selection in a large gallery or use it to filter the photo library.
- Export map areas and location timelines as PNG images for a photobook. Choose the format, colors, framing and labels, and add transport icons for trip legs.

### Improved

- Import results distinguish unreadable photos from photos that could not be reached.
- For overly long filenames, the preview shortens the appended list of names while retaining the original filename portion.
- Country borders make the offline photo map easier to navigate.

### Fixed

- Face boxes appear reliably on older photos farther down large libraries.

## [0.15.0] - 2026-11-25

### Improved

- The Windows GPU edition can switch to the unified installer through the normal update process without losing the photo library.

### Fixed

- On Windows, network folders are checked in the background when queued, keeping the app responsive.
- Reimporting a Windows network folder reliably recognizes unchanged photos.

## [0.14.2] - 2026-11-24

### New

- The project page has an illustrated tour of the main views and a short demonstration video.

## [0.14.1] - 2026-11-24

### New

- Choose the size of the local preview cache in Settings or leave it unlimited.

### Improved

- Photo lists stay responsive on slow drives. Import creates previews that remain available even when the source is disconnected.
- Face Manager cleans up older photo and face previews in the background to keep the local cache within its limit.
- Retry canceled imports from history. Backup and restore feedback appears beside the relevant action.

### Fixed

- Open the gallery from photo tiles by mouse or touch. Assign people takes you directly to unnamed faces.
- A temporarily disconnected photo source stays in the library as a storage location.
- On Ubuntu, make the app window narrower. Enter a folder path manually if the folder picker fails.

## [0.14.0] - 2026-11-24

### New

- Install Face Manager as a desktop app on Ubuntu 26.04.

### Improved

- One Windows installer serves computers with or without a graphics card. Windows and Ubuntu prefer NVIDIA, then supported Intel graphics, and fall back to the CPU when needed.
- Windows GPU edition users can switch once to the unified installer from the release page.

## [0.13.0] - 2026-11-24

### New

- Select multiple photo folders in one step. Retry a failed folder on its own or together with other pending folders.

### Improved

- Photos and People remain directly accessible on narrow screens. The library introduction explains collecting photos and assigning faces.
- In person suggestions, view comparison photos, select individual faces or confirm several reviewed suggestions together. The view accommodates narrow windows.
- Preview the files affected before renaming, then see which renames succeeded and which files were skipped.

### Fixed

- The library also includes photos without detected faces. Originals remain in their existing locations.
- Rechecking preserves correct filenames. An unsuitable person name or separator no longer moves photos into other folders.
- Photos remain visible on small screens even when copies exist in many locations. Drag the map starting from a marker.
- Matching suggestions continue to prepare after import or confirmation. An outdated suggestion cannot assign faces added after it was shown.

## [0.12.3] - 2026-11-24

### Improved

- The photo grid loads smaller previews as you scroll. Fullscreen opens the original.
- Filenames finds suggestions faster in large libraries.

### Fixed

- Filenames respects the selected folder for photos with multiple locations and finds older suggestions reliably.
- People search handles umlauts and other special characters.
- Retry files changed during import. Detection errors are reported, and subsequent imports can continue after a failure.
- Switching libraries shows face previews from the current library’s photos.
- Dialogs retain keyboard focus. Retry loading settings after a failure.
- Retry opening a photo on the world map after a loading error.
- The photo grid, dialogs and import display also work with the older Android 12 WebView.
- The Windows GPU installer includes the files needed for acceleration. Hardware status reflects a fallback to CPU recognition.

## [0.12.2] - 2026-11-24

### Fixed

- A failed restore protects the current photo library and retains a recovery copy when needed.
- Photos and person assignments remain in the library if a photo drive is temporarily unavailable.
- Merging identical photos from older libraries preserves their face assignments.
- The fullscreen gallery stays on the open photo when the library changes in the background. An open map reflects new changes.
- Outdated group links no longer block selection. Filenames returns to a valid page after renaming, and release notes can be reloaded after an error.
- Hiding a completed task preserves any follow-up face grouping work.
- Retry Windows startup and failed update downloads reliably. Canceling installation on Android leaves the app usable.

## [0.12.1] - 2026-11-24

### Improved

- Map locations are grouped to suit the screen size so markers remain individually tappable on small screens.
- Keyboard navigation on the photo map is easier: select the visible area directly and reach the photo list faster.

### Fixed

- Locations and photos follow changes to the selected map area and date range. Markers near the international date line open the correct photos.
- Adding or removing photos while loading more no longer shifts the next page of results.
- Existing photos continue to be checked for map locations while the library is updating.
- Photo view shows a message if the image file cannot be opened.
- Old, unused photo previews are cleaned up gradually at startup.
- Successful person edits close the dialog even if the list cannot reload. Filenames shows each loading or action error only once.

## [0.12.0] - 2026-10-01

### New

- Face Manager is available as a standalone Android app. Manage photos and faces on your phone, use the world map and open the same views and tools as on desktop. Guidance covers photo access, notifications and updates.

## [0.11.0] - 2026-10-01

### New

- The world map shows where photos were taken and helps you find them by region and capture date range.

### Improved

- Navigation and controls remain accessible in narrow windows across all views.
- Dialogs and face selection are easier to use by keyboard, and frequent actions take fewer clicks.

### Fixed

- Photos and folders explain loading problems and can be reloaded without losing your selection.
- Unsuccessful person or group edits stay open for correction and explain the failure.
- Reopening a view avoids unnecessarily reloading recently used content.

## [0.10.2] - 2026-07-22

### Improved

- Large import time estimates are more stable and less affected by unusually fast or slow photos.

### Fixed

- Regrouping very large collections no longer stops early when many faces are still unassigned.
- Import handles very long Windows paths and slightly incomplete image files more reliably, while skipping files that are not images.

## [0.10.1] - 2026-07-22

### Fixed

- After an update, the desktop and Start menu show the current app icon rather than a cached older one.

## [0.10.0] - 2026-07-22

### New

- Missing photo files are checked and cleaned up while idle. Start a manual check at any time in Data and maintenance.

### Improved

- Large folders import faster. Known files are skipped sooner, and preview creation no longer slows down the import.

### Fixed

- Windows folder filters reliably include subfolders, even when paths contain spaces or special characters.
- A photo filter with no results keeps the library in view and offers to reset the filter instead of prompting for a first import.
- Open and select photos in Windows Explorer reliably, including network paths and names with spaces or special characters.

## [0.9.1] - 2026-07-22

### Improved

- Compact, recognizable icons make controls for running activities easier to distinguish and leave more space.
- Time estimates for large imports adjust more steadily and are less affected by individual slow photos or pauses.
- When adding photo folders, the installed Windows app shows only the native folder picker. Manual path entry remains available in the development environment.

## [0.9.0] - 2026-07-22

### New

- Pause, resume or cancel imports, regrouping and preview work. Remove completed tasks individually or clear the whole history.

### Fixed

- All views stay responsive during imports. New content arrives in batches without interrupting scrolling or selection.

## [0.8.0] - 2026-07-22

### New

- Photos and face groups refresh automatically during imports and regrouping without changing your position.
- Choose very small, small, medium or large photo tiles. The grid remembers your choice after restart.

### Improved

- Continue editing assignments during import. Manual changes take priority and newly detected faces are grouped reliably.
- Photo and file views arrange filters, sorting and display options more clearly, including in narrow windows.

### Fixed

- Opening a face group from a photo shows the correct group and its faces on the first attempt.

## [0.7.1] - 2026-07-22

### Improved

- A clearer app icon appears consistently in the window, browser tab and sidebar.

## [0.7.0] - 2026-07-22

### Improved

- After updating, see changes from every skipped version, not just the latest. Select the version number to open the full release history at any time.
- The interface stays more responsive during imports. Face previews become available sooner after imports and regrouping.

### Fixed

- Manually requested regrouping is queued during an import and starts automatically when the import finishes. The app shows that it is scheduled.

## [0.6.1] - 2026-07-20

### Fixed

- Complete Windows installer downloads are available again for new releases.

## [0.6.0] - 2026-07-20

### New

- A new review view brings together uncertain faces, possible false detections and suggestions for known people.
- Filter photos and renames by multiple people and folders, with a choice of sort order.
- Choose a light or dark appearance or follow the operating system.
- Export and restore database backups directly in Settings.
- The first launch after an update shows the main changes. Reopen them later from the version number.
- Face Manager checks GitHub for new versions hourly. It can download the appropriate Windows installer after a security check and launch it only at your request.

### Improved

- Browse all faces in the open group in fullscreen. See the person or category, the group and only the active face box, without a control that could accidentally remove the entire photo.
- Copy file paths or open them in Explorer or the file manager from photo, fullscreen and rename views. Each location remains separately selectable for photos with multiple paths.
- Navigation, headings, settings and dialogs use consistent language. Panels, highlights and shadows distinguish content from actions.
- Pages and settings sections have consistent addresses that survive refreshes. The current view and Back/Forward navigation work reliably in the browser and installed app.
- Face grouping is more cautious, considers confirmed people and can tune its sensitivity using existing assignments.
- The top bar groups import, activities and appearance in less space. Sidebar branding includes the version and available updates. Consistent sizing keeps background tasks visible without distracting from photos. Hover for details and recently finished work; combined time estimates account for simultaneous imports.
- Filenames focuses on selecting and renaming files, with a direct route to naming rules. Separate rules for appended names and multiple people are shown together in one preview.
- Face previews prepare in the background, making review and navigation faster in large libraries.
- Windows installers include consistent version and project information, verifiable checksums and provenance records.

### Fixed

- Edit a person’s name directly in Correct people without first opening the group rename action.
- Assignments and groups stay consistent during simultaneous imports, later corrections and automatic regrouping.
- Duplicate, moved or replaced files and older library databases are detected and repaired more reliably.
- Background work gives manual changes priority and keeps the interface available.
