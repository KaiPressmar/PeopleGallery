# PeopleGallery

**Find photos of the people you care about on your PC.** PeopleGallery groups faces across folders, years and trips on Windows and Ubuntu. Give someone a name, confirm the matches and open their photos in one place. Face recognition runs locally without a separate server or cloud account.

Previously called **Face Manager**. [Version 0.34.0](https://github.com/KaiPressmar/face-manager/releases/tag/v0.34.0) is the first PeopleGallery release. Install PeopleGallery over your existing copy and choose **Keep current data and update the application** on Windows. The app opens the same library with your assignments and settings. The installer filenames and Ubuntu package keep their original identifiers.

If an older version cannot find updates after the repository move, [download the latest installer](https://github.com/KaiPressmar/PeopleGallery/releases/latest) once. Use the same user account and installation folder. Keep your existing data folder and any custom library location. Back up the library first and keep the original photos separately. PeopleGallery checks for subsequent updates automatically unless you have disabled update checks.

[Download](#download-and-install) · [First steps](#first-import) · [Illustrated tour](#app-tour) · [Privacy](#data-and-privacy) · [License](#license) · [Run from source](#run-from-source)

![Photos from a national park album on the map](docs/screenshots/photo-map.webp)

<a id="download-and-install"></a>

<a id="download-und-installation"></a>

## Download and installation

[Download the latest release](https://github.com/KaiPressmar/PeopleGallery/releases/latest). Under **Assets**, choose the installer for your operating system. SHA-256 checksums are provided alongside the packages.

| System                 | Package                                     | Installation                          |
| ---------------------- | ------------------------------------------- | ------------------------------------- |
| Windows 11 x64         | `FaceManager-Setup-X.Y.Z.exe`               | Open the installer.                   |
| Ubuntu 22.04 LTS amd64 | `face-manager_X.Y.Z_ubuntu-22.04_amd64.deb` | Install the downloaded file with APT. |
| Ubuntu 24.04 LTS amd64 | `face-manager_X.Y.Z_ubuntu-24.04_amd64.deb` | Install the downloaded file with APT. |
| Ubuntu 26.04 LTS amd64 | `face-manager_X.Y.Z_amd64.deb`              | Install the downloaded file with APT. |

On Ubuntu, open a terminal in your downloads folder and run `sudo apt install` with the filename for your release. To update manually, close PeopleGallery and repeat the command with the new file. If you upgrade Ubuntu, install the package built for your new Ubuntu release.

When you open a local `.deb`, Ubuntu App Center shows the package name `face-manager`, its short description and a generic package icon. After installation, look for the teal PeopleGallery icon with two stacked photos in the applications menu. [How App Center displays local packages](https://github.com/ubuntu/app-center/blob/203f985b128142350011a1a389b0087c257919d8/packages/app_center/lib/apps/app_title_bar.dart#L53-L64)

```bash
# Example for Ubuntu 22.04. Replace X.Y.Z with the downloaded version.
sudo apt install ./face-manager_X.Y.Z_ubuntu-22.04_amd64.deb
```

Open PeopleGallery from the applications menu. On first launch, **Set up photo search** appears in **Photos**; you can choose English or German right there. Photo search finds similar images and lets you search with words (about 377 MB). **Set up photo and people search** adds face recognition (about 416 MB in total). The dialog shows the size of the files you still need. PeopleGallery verifies the download and starts processing automatically. GitHub receives your IP address and request details, but your photos are analyzed on your computer.

The first download does not authorize future downloads. To opt in, select **Automatically download missing files in future**. Change this later under **Settings → Models and search → Download missing models at startup**, or choose **Manual only**. **Set up individual features** lets you install each model separately. New or damaged packages need an internet connection; verified packages work offline. The two searches can be enabled separately but share an index, so pausing one pauses indexing for both. Face recognition uses YuNet and SFace on your CPU (about 39 MB).

<a id="nach-einem-update"></a>

### After an update

1. Face recognition now uses OpenCV, and both photo searches use SigLIP 2. The old models no longer work. If a feature you used is missing files, open **Update models** in the top bar. **Update automatically** downloads those files once; it does not change your preference for future downloads. Choose **Later** to keep browsing.
2. PeopleGallery consolidates search data in the background. Compatible SigLIP features and image fingerprints are retained. Connect the drives holding your originals so the app can recalculate face features and any missing or unusable search data. Names, assignments and corrections stay intact. Follow progress in **Activities**.
3. Once migration finishes, **Settings → Models and search** lets you remove obsolete packages and old search indexes managed by the app. Deletion requires separate confirmation. Your own files and backups are kept.

![Model setup after an update](docs/screenshots/model-upgrade.webp)

[Update setup in a narrow window](docs/screenshots/model-upgrade-compact.webp)

You can import photos without installing a face model. Open them from **Activities → View photos**. Their face analysis remains pending until you set up the model and choose **Analyze faces** for that import. Even after a restart, only the outstanding work is processed.

To finish analysis, PeopleGallery needs a registered location for the unchanged original in the linked photo folder. If the folder moved, link its new location before resuming. Copies outside that folder are not used automatically; those photos remain pending.

![Choose search and face recognition features on first launch](docs/screenshots/model-setup.webp)

[First launch in a narrow window](docs/screenshots/model-setup-compact.webp) · [Download settings for search and face recognition models](docs/screenshots/settings-models.webp)

Check for a new release under **Settings → Updates → Check for updates now**. Choose **Download update**, then **Install update**. PeopleGallery verifies the update’s digital signature before installation. On Ubuntu, the app closes and you confirm installation in the terminal. If in-app installation is unavailable, choose **Open GitHub** to get the package.

When updating manually on Windows, choose **Keep current data and update the application (recommended)** if the installer asks. Windows SmartScreen may show a warning for the unsigned installer. [Release notes in English](CHANGELOG.en.md) · [German release notes](CHANGELOG.md)

<a id="first-import"></a>

<a id="erste-schritte"></a>

## First steps

1. Choose **Add photos** (the plus in the top bar), select one or more photo folders, then choose **Import folders**. Open **Activities** to follow progress.
2. Open **People → Unnamed**, choose a group and select the faces that belong together. Under **Suggestions**, compare proposed names with existing assignments.
3. In **Photos**, type in **Search photos**. Results update as you type; the magnifier or Enter applies the search immediately. Combine text with people, folders, albums or favorites. **Map** shows photos with recorded locations.

Open **Help** to start a seven-step tour that highlights the controls as you go. PeopleGallery remembers your place if you stop. Resume the introduction later, or choose **Show tips** to see help for the current view or a topic you select.

Choose **System**, **English** or **Deutsch** under **Settings → Appearance → Language**. The language is a preference for this device, not for the shared library. A paired browser has its own language selection. Names, paths and other library data are not translated.

In **Settings → Appearance**, choose **Date format** and **Decimal separator** independently of the language. The examples show the order for date filters in Photos and Map and the separator for photo book dimensions and coordinates. System follows the device. Changing the format keeps saved dates and measurements intact.

Choose **Collapse sidebar**, beside the history arrows, to hide its text labels. **Expand sidebar** brings them back. A navigation item opens that workspace’s default view; choose it again to reset details and filters. **Back** and **Forward** restore the filters and selections of earlier views. In narrow windows, **More** contains **Albums**, **Filenames** and **Settings**.

[Navigation menu in a narrow window](docs/screenshots/navigation-compact.webp)

Use the arrow keys to move between destinations in the sidebar. In narrow windows, use Left and Right across the navigation bar and Down to open **More**.

**Alt+K** opens keyboard shortcuts in Help, **Alt+A** toggles Activities, and **Alt+B** toggles the sidebar width. **Ctrl+Shift+F** opens filters in Photos, Map and Filenames. In a search field, **Esc** clears the text first.

**Ctrl+O** opens the importer. **Ctrl+F** focuses the current workspace’s visible search field. In the desktop app you can drag folders from your file manager into the importer. Review the list before starting the import.

<a id="app-tour"></a>

<a id="bebilderte-tour"></a>

## Illustrated tour

The screenshots show the English interface, mostly in dark mode. The landscape photos are from the U.S. National Park Service. [National park photo credits](docs/screenshots/photo-credits.md)

The portraits and trip photos in this earlier walkthrough, recorded under the Face Manager name, were generated with OpenAI. [Watch the silent video with English captions](docs/screenshots/face-manager-demo.mp4?raw=true)

<details>
<summary>Photos, gallery and import</summary>

Choose **Add photos** and select one or more folders. The import button shows how many you selected. While the import runs you can open newly added photos and review existing faces. In **Photos**, search filenames and folder paths, then narrow the results by person, folder or capture date. If you choose several people, all of them must appear in the same photo.

Open **Filters** to pick an album, folder or saved search. Expand **Media type** for photos or videos. Under **Filters → Date range**, choose a day, range or month. Pick the capture day for a day trip, both endpoints to include the first and last days of a vacation, or a calendar month to include every day in it.

Import JPEG (JPG, JPEG, JFIF), PNG, WebP, AVIF, GIF, TIFF (TIF, TIFF) and BMP images, or MP4, MOV, M4V and WebM videos. GIFs play in the gallery. Face detection uses the first frame of an animated image or the first page of a multipage TIFF. For formats that an older import skipped, open **Photos → Manage folders**, check for new files and import the newly found photos.

[Photo search options](docs/screenshots/photo-search-modes.webp) · [Filter photos by capture date](docs/screenshots/photo-filters.webp) · [Photo filters in a narrow window](docs/screenshots/photo-filters-compact.webp)

**Photos → Discover** opens a separate search across your library. It shows still images and animated images by capture time, with undated items last. Choose **Last import** for newly added photos from the most recent completed import, **Memories** for this month in previous years or **Highlights** for up to 5, 10, 20, 50 or 100 picks. The app checks the entire visible photo library in the background, including new imports. It saves results locally and resumes after restart. Check progress or pause and resume in Discover. Photos without a usable preview can still match metadata. The app retries missing previews after an hour or when their source returns. Refresh results once analysis completes. The grid shows up to 500 matches per page. Highlights draw from the full matching set.

![Choosing personal highlights](docs/screenshots/photo-discover.webp)

[Discover in a narrow window](docs/screenshots/photo-discover-compact.webp)

In the Photos search field, press **Shift+Enter** to interpret a description in Discover. Enter alone keeps filename and folder search. Try **Show me the five best photos of Lea and Sam at the beach last summer without screenshots**. Check **Interpreted as** before using the results. Use a full name to resolve ambiguity. Choose **Filename only** to search literally.

The local German and English interpreter extracts known people, alternatives, exclusions, dates, categories and counts. Smart albums resolve relative periods again when opened. Seasons follow the Northern Hemisphere calendar. Free descriptions use optional local content search to rank up to 200 indexed candidates within the filters. When unavailable, Discover indicates that it looks for the words in names and filenames instead. Check the interpretation for unfamiliar phrasing.

Use **Filters & smart albums** to require or exclude categories, dates missing from photos, favorites and more. With content search enabled, enter a subject to rank indexed matches. Save a smart album to rerun the criteria against the current library. Open or add a selection to an album to keep those exact photos. Select undated photos to look for matching trips in groups of up to 48.

Open a stack to compare frames, change a preference, separate a photo or correct a suggested category. The app uses available previews to estimate sharpness, exposure and similarity. These estimates can miss a good shot. Favorites and your explicit choices take priority. You can turn off learning from other choices for this search, reset individual decisions and revisit hidden picks in **All photos**. Original files stay unchanged.

HEIC and HEIF import reads the primary still. Live Photo detection looks for a matching Apple identifier in a still and a MOV in the same folder. Both files stay separate. Optional text search requires the local Tesseract executable on PATH and its English language data. It reads up to 12 images per batch. Recognized text is discarded after the search and these searches cannot be saved.

The **Timeline** jumps to a month using the file date by which the list is sorted; this can differ from the camera’s capture date. Back and Forward restore your selection and scroll position. In the Ubuntu desktop app, the side buttons on a mouse work too. Open a photo for the full-screen gallery. A preview appears while the original loads, if available. **Image details** shows locations and file actions beside the photo, or below it in a narrow window. In wide windows you can resize the details panel or choose whether it opens with the photo. **View** controls sorting and grid size.

In **View**, group photos by file year, month or day. Undated files appear under **No date**. When sorted by folder (A–Z or Z–A), use folder names as headings instead. PeopleGallery remembers the two grouping choices separately. Turn off grouping to return to a continuous grid.

In **View → Face markers**, show all faces, assigned faces only or no markers. The gallery and manual face marking share this setting. When several unnamed faces would obscure a photo, a single count such as “12 faces” opens that photo in the gallery.

Select a face in a photo or its portrait in **Image details** to assign or mark just that face as unknown. **Open face group** lets you work on the whole group. Editors opened from the grid follow the app’s color scheme; gallery editors retain the gallery’s dark background.

[Edit a face in the gallery](docs/screenshots/face-assignment.webp) · [Edit a face in the light photo grid](docs/screenshots/face-assignment-light.webp)

![Sorting, grouping, thumbnail size and face markers](docs/screenshots/photo-view.webp)

Select two photos and choose **Compare photos**. A profile comparison can also open the two originals directly. Zoom each photo separately or link zoom and position. Narrow windows let you switch between **A** and **B**. Open the three-dot menu on a photo to copy its path or open its folder. Right-click or press **Shift+F10** for actions on the current selection. Save recurring photo searches and review filters under **Saved filters**.

If an original is unavailable, the comparison loads its preview. The other photo remains usable. Retry just the affected image with **Reload original**.

![Compare two photos of Grace Hopper with independent or linked zoom](docs/screenshots/photo-comparison.webp)

[Photo comparison in a narrow window](docs/screenshots/photo-comparison-compact.webp)

Use **Select photos** to collect photos for an album. The selection toolbar replaces search and filters but keeps the active scope visible. Shift-click selects a range. Open an individual photo with its arrow, then return to the same selection. **Clear selection** clears the marks. The toolbar shows the selected count and total. Select all matches directly, including those still loading, or use **More** to select only loaded photos. Press **Escape** to exit selection. If there are more than 2,000 matches, the action selects the first 2,000 and says so. Cancel loading to keep your previous selection.

Use the heart on a tile or **Favorite** in the gallery; the **F** key also toggles a favorite in the gallery. To change several photos, select them and use the toolbar or right-click menu. **Favorites**, beside **Filters**, shows only favorites and combines with text, people, folders, date ranges and albums. Save that combination as a filter. Person profiles, the map and image or content searches can also show only favorites. Favorites are local to your library and are not synced through shared folders.

![Show favorites in the photo grid](docs/screenshots/photo-favorites.webp)

[Favorites in a narrow window](docs/screenshots/photo-favorites-compact.webp)

**Remove from album** removes the photo from that album only. **Remove from library** removes the photo and its assignments from PeopleGallery. Neither action deletes the original file.

![Confirm removal from an album without deleting the original photos](docs/screenshots/album-remove-confirmation.webp)

Under **Search options → Search by image**, select an example such as a crop from a chat, or choose **Similar photos** in the gallery to search from the open photo. The optional index is built in the background on your device. You can already search photos that have been processed. The first 24 matches appear initially; show more to see up to 200, or open all those results in **Photos**. Manage the index under **Models and search**.

Choose **Search options → Search photos by content** to describe a subject with words. Download and install the model from GitHub once, then enable content search. You can retry an interrupted download or replace a damaged package. Analysis is local. While it runs, the app shows how many photos in your search scope are ready. Results are ranked by similarity; show more for up to 200 matches.

**Search scope** shows the album, people, date range and favorites included in a search. If image or content search cannot use a current filter, such as a filename or map area, it identifies the filter and asks which scope to search.

During model setup, **View in Activities** shows the download, verification and installation. A percentage appears only when the total size is known. The activity links back to the search or to **Settings → Models and search**. You can keep using the app; closing the app can interrupt the download.

**Activities → Photo indexes** shows progress for both searches, the current phase and why work is waiting. You can temporarily speed up indexing. When you search from a photo that has not yet been indexed, PeopleGallery processes it first.

Under **Activities → Background options**, you can allow background work to speed up after 90 seconds without input. When you use PeopleGallery again, it schedules new work at the normal rate. Available processor cores and free memory are taken into account.

![Photo search results grouped by year](docs/screenshots/photo-library.webp)

![Year headings in a narrow photo grid](docs/screenshots/photo-library-compact.webp)

![Compare an example image with a library photo](docs/screenshots/visual-photo-search.webp)

[Image comparison in a narrow window](docs/screenshots/visual-photo-search-compact.webp)

![Content search results for desert arches](docs/screenshots/semantic-photo-search.webp)

[Content search in a narrow window](docs/screenshots/semantic-photo-search-compact.webp)

![Select photo folders for import](docs/screenshots/import-sources.webp)

<a id="videos-abspielen-und-einzelbilder-sichern"></a>

### Play videos and save still frames

Videos appear alongside photos, with a play icon and clip duration. Use **Filters** to show videos only. Open a clip, pause at the frame you want, then copy that frame to the clipboard or save a PNG at the frame’s original resolution. These actions also work with animated GIFs.

When a face model is installed, PeopleGallery analyzes selected frames locally. A video match in face review opens the clip at the matching time. A brief appearance between sampled frames may not be detected. Videos and their assignments are available in the desktop library. The paired browser shows a thumbnail; shared folders sync assignments for photos.

Gallery playback depends on the codecs on your system. Even if a clip cannot play, you can still view and save available frames. **Open file location** takes you to the original for use in your own video player.

![Paused video with a timeline, face markers and frame controls](docs/screenshots/video-frame.webp)

[Save a video frame in a narrow window](docs/screenshots/video-frame-compact.webp)

![Photo gallery with image details](docs/screenshots/photo-gallery.webp)

**Photos → Manage folders** lists photo folders even after you clear import history. Add a folder to import it now or remember it for later. On desktop, open its location in the file manager. Check a folder for new photos and subfolders, then import them or enable automatic import. You can enable automatic checks for folders carried over from older import history.

Under **Subfolders and exceptions**, choose a known subfolder or enter its relative path if it is offline. Excluding a branch prevents future imports from that branch, even where import folders overlap. Include it again to remove the exception. Existing photos and originals stay intact. If files have been permanently deleted, preview the location check for the folder or subfolder. It identifies missing locations and photos that would lose their last location. Confirm before removing orphaned library entries. PeopleGallery never deletes originals here and does not treat an offline drive as a deleted folder. Settings also offers a library-wide check.

Hide a branch from the library to hide its already imported photos from library views. The preview counts affected photos and those still visible through other locations. Show the branch again to reverse the change. Neither action changes import rules, deletes files or removes assignments.

If a drive is missing at startup, look for its location in **Activities**. Reconnect or mount the drive using your file manager. PeopleGallery checks again automatically. If the drive is connected but the folder is missing, it reports an unreachable photo folder. You can also trigger a check immediately. Once the source is verified, the warning disappears and the open gallery retries failed previews. If the folder moved, change its location under **Photos → Manage folders**.

If you intentionally disconnected a drive, choose **Hide warning** in Activities. Checks continue. Restore the warning with **Show storage warnings again**.

On Linux, PeopleGallery also remembers recognized drives mounted inside a photo folder. If one goes offline, its imports wait and path cleanup preserves the corresponding locations.

If a folder moved, **Change location** checks the new path. Review verified, ambiguous and missing photos. Apply the new location if correct; inspect ambiguous matches if several files could fit. Regular folder checking becomes available again once you apply or discard the preview.

![Manage folders, check file locations and import new photos](docs/screenshots/photo-sources.webp)

![Folder management in a narrow window](docs/screenshots/photo-sources-compact.webp)

</details>

<details>
<summary>People and face groups</summary>

In **People**, switch between the directory, **Suggestions**, **Unnamed**, **Possible mistakes** and **Set aside**. **Review sync** appears if you have configured a shared folder. The highlighted section is current. Left and Right move focus; Enter opens a section. In narrow windows, the current section’s name opens the list of other sections.

[Choose a people or review section in a narrow window](docs/screenshots/people-sections-compact.webp)

**Suggestions** counts groups with a suggested name; suggestions to set a face aside have a separate count. **Unnamed** includes all open groups, including those with suggestions. A group contains faces the app considers similar. To review a particular import, use **Activities → Review new faces**; reset the source filter to see all open groups again.

<details>
<summary>People directory, profiles and management</summary>

Search for a person and open their profile. **Sort order** offers name or face count and marks the active choice. Under **View**, set portrait, suggestion preview and profile photo sizes separately. In narrow windows, arrows indicate sorting and a grid indicates view options. The profile opens with photos. Review assignments or, under **More reviews**, look for matching faces, possible mistakes and unusual faces for that person. **All people** returns to the directory search. Open the person’s photos in the library to browse them in **Photos**.

[Sort the people directory](docs/screenshots/people-order.webp)

Use **Manage person** to edit given names (including middle names), surname or nickname, merge duplicate people or remove an entry. If a nickname matches several people, select the intended profile from the list with the arrow keys and press Enter. Before merging or removing someone, the app shows what will happen to their faces.

Short names use the nickname or first given name. If that is ambiguous, PeopleGallery adds enough of the surname to distinguish people, for example “Anna M.” and “Anna S.”. The full name remains in the profile, pickers and tooltip. When older names are first split into given and family names, ambiguous results are flagged for review in the directory. Names you type yourself, such as “Tante Berta”, are not flagged.

![People directory with names and portraits](docs/screenshots/people-directory.webp)

![Eileen’s profile with photos and review options](docs/screenshots/people-profile.webp)

[Person profile in a narrow window](docs/screenshots/people-profile-compact.webp)

![Edit a name and preview how it will appear](docs/screenshots/people-management.webp)

</details>

<details>
<summary>Suggestions</summary>

**Suggestions** includes proposed names and faces to set aside. In **Batch review by person**, scroll through the crops and deselect any that do not belong. The main action applies only to selected faces you have actually seen. To include unseen crops, use the separate action for the whole selection and check the unseen count before saving. **X** deselects the current group, **J/K** move between groups and **Enter** assigns the reviewed selection. Rejecting a suggestion prevents that face from being proposed again for this person; restore it under the person’s rejected suggestions. Skipping does not reject a suggestion.

Use person search and sorting to find suggestions by given name, surname or nickname.

Open a suggestion to compare its faces with confirmed photos. The counts distinguish loaded from marked faces. While images are loading, choose just the loaded faces to review and assign them immediately. Other faces remain under **Unnamed**. The additional actions let you open the group or dismiss the suggestion.

For an uncertain suggestion, compare portraits and select the faces that match. Confirm that selection, choose a different person or create a person. Batch confirmation excludes uncertain suggestions. From an original photo, accepting a suggestion affects only the open face; you can also enter another name there.

To accept well-supported suggestions together, enter multiple selection and choose suggestions for a person. Select all available recommendations to include displayed recommendations whose previews have loaded. You can deselect faces or show more person suggestions. If there is a conflict, jump to the first conflicting crop in either individual or batch review. Resolve that selection before assigning the remainder. Review individual lookalikes in detail. For manual assignment, browse all names or narrow them by typing. After the first assignment, continue to other matching faces. You can undo confirmed suggestions in local change history.

You can act on valid suggestions while an import runs and move straight to the next valid one after confirmation. PeopleGallery batches group updates after consecutive assignments. Suggestions refresh in the background and explain temporary locks.

During an import, open processed faces in **Activities** to inspect, select, assign or set aside individual crops. Refresh the list to load more without selecting them. When the import finishes, **Review new faces** opens the groups for that import.

![Review suggestions for Eileen and Grace](docs/screenshots/people-review.webp)

[Suggestions in a narrow window](docs/screenshots/people-suggestions-compact.webp)

![Review several suggestions for Eileen at once](docs/screenshots/people-suggestion-batch.webp)

[Batch review in a narrow window](docs/screenshots/people-suggestion-batch-compact.webp)

![Confirm the selected suggestions](docs/screenshots/people-suggestion-batch-confirm.webp)

![Inspect a suggested assignment](docs/screenshots/people-suggestion-detail.webp)

</details>

<details>
<summary>Unnamed</summary>

Open an unnamed group to see just its faces. Use the arrows or **J/K** to move through the current results without saving. When a group is fully reviewed, the next matching group opens. In a narrow window, return to the group list to see the overview.

Assigning a person without making a selection affects the entire group. If one suggestion covers all faces, accept it or choose another person. To restrict the action, enter selection mode and mark individual crops. Outside selection mode, click a crop to open its original. There, assigning or setting aside affects only the framed face, and the original stays open after assignment. For either a selection or the whole group, faces can be set aside as an unknown person or a false detection. Setting aside a whole group requires confirmation.

Under **Filters**, choose a source, ordering and group size. Select groups in the overview to act on several together; clicking a row in selection mode marks it rather than opening it. In name search, Enter accepts a single matching existing name but never creates a person. Use the explicit create button for a new person. Undo an eligible assignment in the success message or with **Ctrl+Z**.

![Review an unnamed face group](docs/screenshots/people-unnamed.webp)

[Assign a face while checking the original photo](docs/screenshots/people-original-assignment.webp)

![Unnamed groups in a narrow window](docs/screenshots/people-unnamed-list-compact.webp)

![Assign or set aside faces in a narrow window](docs/screenshots/people-review-compact.webp)

![Review two new faces alongside three earlier ones](docs/screenshots/people-import-review.webp)

![Newly imported faces in a narrow desktop window](docs/screenshots/people-import-review-narrow.webp)

</details>

<details>
<summary>Correct existing assignments</summary>

In the profile, open **Review assignments** and mark wrongly assigned faces. Move them to another person or return them for review. **People → Possible mistakes** shows findings across the entire library.

Under **More reviews → Unusual faces**, inspect faces or groups that may not belong to the person. Open a group’s crops, then select just the faces you want to reassign, leave unnamed, or set aside as false detections. If there is no confirmed reference yet, the app identifies the examples currently used for comparison. Manual and confirmed assignments are labeled, not preselected, and require confirmation before changing.

![Review faces that look different from the rest of the profile](docs/screenshots/people-outliers.webp)

[Review possible mismatches in a narrow window](docs/screenshots/people-outliers-compact.webp)

Under **People → Possible mistakes**, PeopleGallery checks locally during idle time for cases such as two separate crops of the same person in one photo, unexpected similarities or outliers. Backup evidence is listed under previous archive status in review options. Search for a person to see all of their findings, or sort the whole list by person. In the profile review, confirm clear reference photos or correct faces from several groups together. Open the originals for context and select the affected faces. Moving them to **Unnamed** keeps them visible for later naming; setting them aside as unknown moves them to the archive.

Confirm reference photos from different ages and angles, or with and without glasses, to make later comparisons easier.

**Possible mistakes** counts outstanding findings from completed checks. A dash means the total is not yet known. **Comparison limits** explains incomplete results. The set-aside count refers to faces, not groups.

[Overview of possible assignment mistakes](docs/screenshots/people-findings.webp)

The overview indicates unfinished checks and partial comparisons. Open a crop to inspect its original. When you start from a photo, comparison faces stay visible and the face you came from is selectable. Confirm an assignment as a reference to use it in later checks. Hiding a finding dismisses its card. Eligible corrections and confirmations show **Undo** in the feedback.

![Review highlighted faces in a profile](docs/screenshots/people-assignment-review.webp)

Use **Review options** to compare subgroups from the same person’s profile. Both sides show face counts and examples. Open originals to compare age, angle or context. When history is available, select individual faces from either subgroup to confirm or correct them. Back from the person’s profile returns to the open comparison.

![Compare two groups within the same profile](docs/screenshots/people-profile-comparison.webp)

[Group comparison in a narrow window](docs/screenshots/people-profile-comparison-compact.webp)

Review unnamed groups to examine pairs with little supporting evidence or separate crops from the same original or an exact copy. Inspect the originals. For a low-evidence pair, select both faces and confirm the group or split it into two single faces. Either decision can be undone. Hiding a finding does not require selecting faces.

![Review two selected faces in an unnamed group](docs/screenshots/people-weak-pair-review.webp)

In **Image details**, open assignment review beside the person’s name. Add an older backup to check previous archive status. If the library supports local history, you can undo confirmed face corrections.

![Correct a face assignment](docs/screenshots/people-corrections.webp)

![Overview of available corrections](docs/screenshots/people-correction-overview.webp)

</details>

<details>
<summary>Set aside</summary>

Choose unknown people or false detections first. Each category shows its own total. Search the groups below or identify one by its preview. Reopen selected faces for review to move them back to **Unnamed**.

![Browse faces set aside for later](docs/screenshots/people-archive.webp)

![Faces marked as unknown](docs/screenshots/people-archive-unknown.webp)

![Detections marked as not a face](docs/screenshots/people-archive-not-face.webp)

</details>

<details>
<summary>Review sync</summary>

If you have configured a shared folder, compare crops here when assignments differ. With write access, you can apply this device’s decision or the shared decision. Return to the case list to leave the conflict unresolved.

![Resolve conflicting face assignments from two devices](docs/screenshots/people-shared-review.webp)

</details>

<details>
<summary>Change history and manual face marking</summary>

**Change history** lists recent changes, including batch confirmations, with previews and the previous person when known. Load more to see up to 50 entries. Supported actions, such as renaming or merging people, can be undone and redone while the affected people and faces remain unchanged. In a narrow window, these actions are under **History** in the dialog.

![Change history with face previews and previous assignments](docs/screenshots/people-history.webp)

[Change history in a narrow window](docs/screenshots/people-history-compact.webp)

If a face box is misplaced, select the face in the image or its details and edit the box. Drag its center to move it or a corner to resize it. Arrow keys move the box; Shift with an arrow key resizes it. Reset to start over before saving.

Saving a box keeps its person and group assignments. The original does not change, and the corrected crop survives reimport. OpenCV checks the crop in the background. If exactly one suitable face is detected, it can improve future suggestions. A small or ambiguous face still retains its manual assignment.

![Adjust a face box using the four corner handles](docs/screenshots/face-correction.webp)

To add a missing face, open the photo, choose **Mark face**, and drag a box or tap two opposite corners. Choose the person; each box should contain one face. Confirmed examples from different ages are useful for children and older photos. If only the name is wrong, correct it on the photo without redrawing the box.

![Draw a face box around Eileen Collins](docs/screenshots/manual-face-marking.webp)

</details>

The sample portraits are from NASA and the U.S. Navy. [NASA portrait in scikit image](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut) · [Grace Hopper in the Matplotlib sample data](https://github.com/matplotlib/matplotlib/blob/main/lib/matplotlib/mpl-data/sample_data/grace_hopper.jpg)

</details>

<details>
<summary>Filenames</summary>

Under **Settings → Filenames**, choose full name, first name, or nickname with first name as fallback. This keeps full names in the library while allowing filenames such as “IMG_1234 Anna, Tom.jpg”. If two people in the photo share a first name, PeopleGallery adds enough of each surname to distinguish them. Switching name formats replaces an earlier suffix rather than appending a second one. This includes older single-name, abbreviated, “und”-joined and underscore-separated formats. Check the preview and choose **Save filename rules** (**Save** in smaller windows). **Discard change** restores the saved selection. Saving filename rules leaves pending log changes untouched.

![Filename rules and preview](docs/screenshots/settings-filenames.webp)

[Filename settings in a narrow window](docs/screenshots/settings-filenames-compact.webp)

In **Filenames**, select files by checkbox or filename. Select the current page to add its rows to the selection. **Review renaming** compares current and proposed names and separates blocked files from those already correct. The final button counts only files that will change. Sorting and changing page size retain the selection; if changing filters resets it, the app tells you.
After renaming, open **File details** and use **File status** to find errors, skipped files or renamed files. Recovery paths appear first. Browse the remaining pages without repeating the rename.

After an interruption, PeopleGallery checks pending renames. Under **Interrupted renames**, copy affected paths or retry the check.
Renames from a different library backup list the recorded paths for manual review. You can continue using the current library while you check them.

If the status of interrupted renames cannot be loaded, choose **Reload status**.

![Preview new filenames before applying them](docs/screenshots/filenames.webp)

[Review filenames in a narrow window](docs/screenshots/filenames-compact.webp)

</details>

<details>
<summary>Photo map, trips and albums</summary>

<a id="fotos-eines-ortes-aus-einem-bestimmten-jahr-ansehen"></a>

### View photos of a place in a particular year

From a photo with coordinates, choose **Show on map**. Switch to the timeline beside the title; searching for trips around the capture date also considers nearby dates beyond this location. **Back to photo** restores the original gallery. If you arrived from an album in Photos, the arrow beside its name restores the original selection; the × only clears the album filter. In narrow windows the return action is at the title. From the album directory, **Back to albums** returns there instead.

![Show a photo’s location on the map](docs/screenshots/photo-map-from-gallery.webp)

The map starts without an empty photo panel. Choose a photo location to see its photos, or open **Trips** directly without selecting a place.

![Map overview with place markers](docs/screenshots/photo-map-overview.webp)

Choose **Fit photo locations** to zoom in on the photos in view. **Previous view** takes you back. In the overview, **View photos here** opens the gallery and leaves the area free to move. Only fixing an area or selecting a place limits the results as you pan.

![Map zoomed to the locations of the matching photos](docs/screenshots/photo-map-fitted.webp)

Open **Map → Places** and search by location, day or trip. Combine a place and year, for example “Moab 2025”. In narrow windows the magnifier opens search. Use the day calendar or choose trip search, enter “Paris 2025” and press Enter. Enter opens the highlighted place. Use ↑ and ↓ to move between matches and ← and → to compare years at a place. Choose a year beside a place to apply both filters. The date range also accepts a capture year or custom dates.

![Find photos taken at a place across several years](docs/screenshots/photo-map-place-years.webp)

Active filters sit above the map. The result count appears beside the photos on wide screens and above the map in narrow windows. Results follow the visible area when the map comes to rest unless you have selected a fixed area. The photo list loads more as you scroll. **Gallery** opens the results without leaving the map. Use the check mark to select individual photos. The three-dot menu lets you open the map results in **Photos** for further filtering or add them to an album.

Shift-drag a rectangle to select an area; **Esc** cancels. With the map focused, use the arrow keys to pan and **Shift+Enter** to fix the visible area. You can also fix the current view or draw a rectangle from the toolbar. If the fixed area moves out of view, use the button above the map to bring it back. Release the area to let results follow the map again. Show the selected photos’ locations to center the map; in narrow windows this also returns focus to the map. Switch from **Places** to the timeline to see stops in time order. It uses the chosen place or fixed area first, otherwise the visible map (the whole map at world scale). Date, album and favorites filters stay active. For a restricted area you can include matching photos without coordinates. Return to **Places** for the previous view. Favorites also restrict the timeline and photo books made from it.

![Photos from the selected location](docs/screenshots/photo-map-place-selection.webp)

<a id="mehrere-besuche-am-selben-ort-unterscheiden"></a>

### Distinguish multiple visits to the same place

Choose a place or draw an area. If several photos match, **Visits** beside **Gallery** opens matching photo days and album suggestions. In a narrow window switch to **Photos** first. Choose a year and month, then a view such as outings or events. Choosing a photo day narrows the map to that date without clearing the place.

A suggestion represents a whole event. “8 of 28 photos in the selection” means eight match the current map filters; the other 20 belong to the same suggested event. Review the selection before saving. Previously saved suggestions open the existing album.

![Visits at the selected place](docs/screenshots/photo-map-visits.webp)

Under **Albums → Suggestions**, use recurring places to find separate visits in a particular year. Show open suggestions to exclude ones you already saved. You can save a day trip as a trip and use its map action to continue to the timeline or photo book.

<a id="wiederkehrende-stopps-und-einzelne-reisen-finden"></a>

### Find recurring stops and individual trips

The timeline orders stops by capture time. A **×3** marker, for example, represents three stops in the same map area. Open it and choose a visit by date. Return to the stop list to choose another. For short distances, use the city-and-walking option under stop spacing. Photos without GPS that match a stop by time are identified and can be hidden.

![Separate stops at the same place on a trip](docs/screenshots/photo-map-repeat-stops.webp)

![Photos from one stop](docs/screenshots/photo-map-stop-photos.webp)

Open trip discovery to search by place and trip year, then choose the order of suggestions. The trip shows its date range, stop order and straight-line distances, not the route actually traveled. Wide windows show map and stops side by side; narrow windows let you switch between them. Return to trips to pick another suggestion. Choose a trip day and optionally include outward or return travel. Fit the route to bring every stop into view. Create a trip album to save the selection and then open the album or photo book. Find it again under **Albums → Trip albums** or the map’s album picker. Add further photos from the gallery or map.

![Selected trip with a route and chronological stops](docs/screenshots/photo-map-selected-journey.webp)

![Trip details on a laptop](docs/screenshots/photo-map-selected-journey-laptop.webp)

![Trip details in a narrow window](docs/screenshots/photo-map-selected-journey-compact.webp)

![Create an album from a trip](docs/screenshots/travel-album.webp)

<a id="alben-wiederfinden-und-erstellen"></a>

### Find and create albums

Open **Albums** in the sidebar or under **More** in a narrow window. Search by part of the title or trip name and either the first or last year of the trip. Manage albums to rename or delete one. Filter to trip albums or photo book drafts. The cover opens the album’s photos, the map action opens its stops, and the draft action opens the editor. Back restores your filtered directory. Use **Photos → Filters → Album filter** to narrow the current search. On small screens open **All albums** for the collection picker.

![Browse photo and trip albums](docs/screenshots/albums.webp)

![Albums in a narrow window](docs/screenshots/albums-compact.webp)

In **Albums → Suggestions**, filter events and trips by type and year. Open a trip to review its photos. Extra matches start unchecked. **Why this photo?** explains missing information, possible clock differences and other matching trips. Choose **Save choices** to keep your edits for later or **Undo** to take back a decision. A rejected trip can be restored. Choose an album name and category before creating it. Saving a trip never changes capture times, coordinates or face assignments.

To start with photos that have no date, select up to 48 in **Photos** and choose **Add to album → Find matching trips**. Search can find copies across years. Visual search can help when its local index is available. You can also add photos to an album yourself if no trip fits.

![Suggested albums based on places and dates](docs/screenshots/album-suggestions.webp)

![Album suggestion in a narrow window](docs/screenshots/album-suggestion-compact.webp)

**Open selection in Photos** takes the selected group into the normal grid, where you can filter by person or favorites. You can also reach the picker from Photos filters (choose an event, trip or vacation) or trip discovery on the map.

For an empty album, choose **Albums → New album**, enter a name and confirm. Close or Escape returns to the same point in the album list. Creating an album from the directory opens its photos. After adding photos elsewhere, use **View album** in the confirmation.

![Create an album from selected photos](docs/screenshots/album-erstellen.webp)

![Create an album in a narrow window](docs/screenshots/album-erstellen-kompakt.webp)

<a id="karte-in-einem-kleinen-fenster-oder-mit-mehr-details-nutzen"></a>

### Use the map in a small window or show more detail

In a wide window, use the layout button next to **Map filters** to move photos beside or below the map. Your filters and map position stay in place. In a narrow window switch between the map and **Photos** or **Stops**. The strip below the map opens individual photos; the grid shows all matches. Map filters control date, album and favorites. Zoom, positioning, appearance and area selection sit below the map. The layers button previews each style. At regional zoom, the standard map uses the finer local relief and labels nearby places where space permits. The three-dot menu beside the check mark opens further photo actions. Switch between places and the timeline beside the title. **Actions** includes trip albums and photo book design. Opening a stop’s photos shows only that stop; return to its stop list for the trip. Select individual results to open just those photos in **Photos** or add them to an album.

![Map in a narrow window](docs/screenshots/photo-map-compact.webp)

![Photos from the selected area in a narrow window](docs/screenshots/photo-map-compact-photos.webp)

**Position map** lets you move to a country. In narrow windows it also contains the map-area options. Changing position does not change a fixed filter area.

Markers show a preview and photo count. Dense groups of markers initially show counts only. You can turn off previews in **Map appearance**.

**Map appearance** offers Standard, Terrain and Satellite with an offline overview. Online details are enabled by default; zooming requests streets, buildings and finer terrain or satellite imagery. Providers receive the requested area and your IP address. Disable online details in the layer menu to use only local maps; the choice persists. Zoom with +, double-click, Ctrl+mouse wheel or a two-finger pinch. Outside the map, Ctrl+wheel changes app zoom and Ctrl+0 resets it. Satellite details have a resolution of about ten meters per pixel. The street map shows main roads first, then smaller roads, paths, labels and buildings at higher zoom.

![Satellite view with photo locations](docs/screenshots/satellite.webp)

</details>

<details>
<summary>Design a photo book image</summary>

<a id="format-und-layout-wählen"></a>

### Choose a format and layout

On the map, select photos or a trip and choose the photo book design action above the map, or under **Actions** in a narrow window. Compact mode switches between preview and design controls. Under **Format**, choose a 28 × 21 cm or 21 × 28 cm photo book page, A4, a square format or a custom size in millimeters or pixels. Match the area that the image will occupy in the book. The preview shows physical dimensions, resolution and pixel size.

Use **100%** to inspect place labels and route details at full resolution. Fit the image or press Escape to return to the whole page. The crop shortcut jumps to crop controls; preview zoom itself does not change the exported file.

A new draft starts with one landscape page, the Sand & Sage palette and a 28 × 21 cm print at 300 dpi. A north arrow and scale help orient the reader. Dashed lines connect photo locations in time order; they do not represent the actual route traveled.

A **56 × 21 cm double-page spread** exports as one continuous image at up to 300 dpi. Save the draft in its album to retain the fold-zone settings. The editor warns about markers near the fold; the fold guide appears only in the preview.

![Two-page photobook spread](docs/screenshots/photobook-spread.webp)

Under **Layout**, choose a single-page map with space for a title, a borderless map that fills the page, or a trip map with a numbered stop list.

![Create a printable trip map](docs/screenshots/photobook.webp)

Choose **Atlas** for cream paper, ochre land, blue water and copper routes. The color samples reflect your custom colors. Save the draft to keep the palette. Sand remains the default. Softer terrain shading helps the route stand out, and stop captions take priority over street and country names.

![Photobook route in the Atlas palette](docs/screenshots/photobook-atlas.webp)

<a id="ausschnitt-und-beschriftung-gestalten"></a>

### Adjust the crop and captions

Frame the whole selection to include every chosen stop, or start with the visible map area. Adjust the crop with the preview zoom and arrows. The text below the preview tells you how many photos or stops are in frame. Reset the crop to restore the initial framing.

![Adjust the printed map area](docs/screenshots/photobook-crop.webp)

Appearance controls set the map style, markers, place labels and connecting lines. Ink & Paper uses a restrained palette. In stop labeling, search for a stop, rename it, correct its position using a place suggestion or coordinates, or hide it from the book. Changes affect only this draft. Stop numbers follow the timeline; hiding a stop also hides the lines to its neighbors.

![Customize stop labels and positions](docs/screenshots/photobook-stop-overrides.webp)

For each leg of the route, choose car, motorcycle, train, plane, walking, bicycle or ship. Suggestions compare straight-line distance with the time between photos; several modes can fit the same observations. Only your choice is saved. The single-page map summarizes legs by transport mode in a legend; short legs may have no room for an icon. On a stop-list page, the mode appears beside the destination.

![Choose a travel mode for each leg](docs/screenshots/photobook-transport.webp)

Terrain uses the included detailed relief. In appearance settings you can disable it, embed roads and buildings, or request higher-resolution details for the satellite style. The crop and map pixel dimensions determine the detail level. The preview matches the PNG and indicates missing tiles or limits of the source imagery. The offline map remains visible under missing tiles, and source credits appear in the map.

![Satellite imagery settings for print](docs/screenshots/photobook-satellite-settings.webp)

![Shaded relief in the print preview](docs/screenshots/photobook-print-relief.webp)

<a id="als-png-oder-zip-speichern"></a>

### Save as PNG or ZIP

Save the finished image as PNG and place it in your photo book software, such as CEWE or Müller. Check size, trim and fold in that software’s preview. If a stop list spans several pages, browse the preview and save the current page as a PNG or all pages as a ZIP of PNG files. Saving a draft in its album keeps the editable design separately. You can also save and close, then reopen the draft from Albums with its crop intact.

![Photobook settings in a narrow window](docs/screenshots/photobook-compact.webp)

![Save numbered pages in a ZIP file](docs/screenshots/photobook-zip.webp)

</details>

<details>
<summary>Help, activities and hardware</summary>

**Help** starts with a topic for the current view. Choose **Show tips** to see its controls step by step, start the tour for a broader introduction, or resume a tour you interrupted. **All topics** returns to the topic list.

![Resume an interrupted tour from Help](docs/screenshots/help-resume.webp)

In trip-album help, **Open timeline and continue** opens the appropriate map view. Choose a suggested trip from your photos; the guide then points directly to the action for creating a trip album.

Activities lists running tasks and progress first. Open the queue for pending work and the recently finished section for results. Browse photos already available in an import, then review its new faces when ready. Pause background work; cancel only imports. If a manual assignment temporarily interrupts regrouping, its status explains the pause and automatic continuation. Background grouping skips faces you just changed. The import result names skipped formats such as HEIC and camera RAW. The affected-paths view lists unreachable or damaged files, decoder crashes and files whose analysis was stopped twice. These are skipped until reviewed; once all affected entries are visible you can retry them specifically. Before clearing history, the confirmation distinguishes one entry from the whole history. A paused import yields its slot after finishing the current photo safely. Resuming keeps existing photos and outstanding reviews.

Reconnect or mount a missing photo drive, then choose **Check again now** if needed. Activities shows the check in progress. The warning clears once PeopleGallery can verify the originals. During face grouping, saving and preparing results follow the stage that checks individual faces.

Activities distinguishes queued from running face suggestions and links directly to the relevant review. Backups, restores and batch renames also appear while they run. After exporting a photo book, you can return to its existing saved draft. File selection stays in the corresponding dialog; for browser downloads, the app reports that the download started, not a confirmed location.

If suggestions are waiting for one specific import, open that import’s progress from Activities. When several imports are pending, the message does not single one out. A missing-original warning links to its folder only when the source can still be identified.

Possible mistakes shows whether PeopleGallery is waiting or checking faces, both in review and in Activities. Existing findings stay available while the next check runs.

OpenCV face recognition runs on the CPU. PeopleGallery verifies the model files against known checksums. If they are missing or have changed, download OpenCV again under **Settings → Models and search**.

If photo preparation stops unexpectedly, the import pauses. Read its notice in **Activities** and choose **Resume** to continue.

![Guided help highlights the action for creating a trip album](docs/screenshots/help.webp)

![Guided help in a narrow window](docs/screenshots/help-compact.webp)

![Active work and recent results](docs/screenshots/activities.webp)

![Photo search preparation and progress in Activities](docs/screenshots/photo-index-activities.webp)

[Search preparation in a narrow window](docs/screenshots/photo-index-activities-compact.webp)

![Import waiting for a disconnected folder](docs/screenshots/photo-source-unavailable.webp)

![Unavailable folder in a narrow window](docs/screenshots/photo-source-unavailable-compact.webp)

![Hardware status and diagnostics](docs/screenshots/hardware.webp)

</details>

<details>
<summary>Settings and shared folders</summary>

Choose a task on the left or use **Find settings**. Try “dark mode” or “change language”. Press **Ctrl+F** to search, then use the arrow keys to browse results. Enter opens a single match. In narrow windows, the magnifier also opens the search. A dot marks sections with unsaved edits. In narrow windows their names appear above the section picker. Settings starts with **Appearance**, then **Models and search**, **Filenames**, **Face recognition and grouping**, **Updates**, and **Data and maintenance**. The last section groups library management, search and diagnostics.

In **Face recognition and grouping**, **Optimize automatically** adapts grouping and person suggestions in the background as you confirm photos of different people. New libraries start in automatic mode. A previous manual setting stays in effect until you enable the option. Turn it off to adjust precision yourself. In manual mode, expand **How does grouping work?** for details. Regrouping existing faces requires confirmation because it can take minutes to hours in a large library.

In automatic mode, PeopleGallery samples confirmed photos across your library, including earlier years. Rejected matches can prevent similar suggestions. Capture dates, nearby places and familiar companions can help sort existing suggestions. PeopleGallery leaves confirmed assignments in place. There is nothing to configure.

Open **Recognition quality** to see the last check and find people who could benefit from another confirmed photo. [See the result](docs/screenshots/recognition-quality.webp) or [view a narrow window](docs/screenshots/recognition-quality-compact.webp).

![Grouping precision and controls for existing groups](docs/screenshots/settings-grouping.webp)

Choose **Light**, **Dark** or **System** from the top-bar theme menu or **Settings → Appearance**. In a narrow window, open **More → App color scheme**. System follows the operating system.

The optional holiday theme adds a string of lights and an interactive winter village. Snow collects on the ground, and browsing may reveal a shooting star, dancing hat or sleigh. Move the pointer across the village to blow the snow. Click three times or press Space three times on the village to build a snowman. On small screens, use the village in the preview.

**Pause snow** stops animations and stays paused after a restart. Enable reduced motion in your operating system to keep the landscape still and skip animations when switching workspaces or opening menus. Turn the holiday theme off from the color scheme menu or Appearance settings; your existing colors are preserved.

![Holiday theme with a snowy village](docs/screenshots/winter-village.webp)

[Holiday theme in a narrow window](docs/screenshots/winter-village-compact.webp)

In **Settings → Appearance**, choose an accent preset or pick a custom color. The preview shows its use on buttons, selections and keyboard focus. PeopleGallery adapts the chosen color to both light and dark themes.

![Settings organized by task](docs/screenshots/settings-tasks.webp)

[Search settings for model downloads](docs/screenshots/settings-find.webp)

Back up your library under **Data and maintenance → Backup**. On desktop, select a destination in the file dialog; after saving, open the backup folder directly. The library folder action opens the active library’s location; diagnostics can open the log folder. Library status shows the last backup export. Locations and previews lets you set the local preview cache size. The location check counts unreachable originals. Review cleanup to see affected photos, face assignments and album memberships before confirming removal.

Under **Data and maintenance → Diagnostics**, PeopleGallery shows the latest local checks. While idle it repairs incorrect file search entries and retries failed preview cleanup within your chosen limit. Library access checks cover availability and schema compatibility. Keep regular backups. Performance and recognition checks need comparable observations, so some results may stay pending. **Preview report** shows exactly what you can copy or save as text. It contains only the app version and check results. PeopleGallery sends no diagnostic data.

![Local checks and report preview](docs/screenshots/local-health.webp)
[View the compact layout](docs/screenshots/local-health-compact.webp)

**Shared folders** are available as a developer preview for syncing assignments through a configured share. In the desktop app you can open the photo folder or sync folder in your file manager. [Preview status and setup](docs/shared-library-design.md)

![Choose system, light or dark appearance](docs/screenshots/appearance.webp)

[Appearance controls in a narrow window](docs/screenshots/appearance-compact.webp)

![Preview and apply a custom accent color](docs/screenshots/appearance-accent.webp)

![Settings navigation in a narrow window](docs/screenshots/settings-compact.webp)

![Preview the impact of removing missing file locations](docs/screenshots/cleanup-preview.webp)

![Settings overview](docs/screenshots/settings.webp)

![Review a backup before restoring it](docs/screenshots/restore.webp)

![Shared folder access and synchronization](docs/screenshots/shared-library.webp)

![Available update with release notes and download action](docs/screenshots/updates.webp)

Select the version number in the sidebar to read the complete release history in your chosen language. If PeopleGallery cannot save your acknowledgment of release notes, the notice remains available. Choose **Try again** to save the acknowledgment.

On Ubuntu, if one terminal cannot be started for an update, PeopleGallery tries the next supported terminal. **Settings → Updates** shows the last installation outcome even after the terminal closes.

</details>

<details>
<summary>Open PeopleGallery on another device</summary>

Choose **Open on another device** in the desktop toolbar, in a photo’s details or for selected photos. A photo or selection starts with just those photos, not your whole library. Review the scope, duration and home network. Photos are read-only by default. Allow people’s names, map locations or changes to favorites separately. Filenames can contain names or places, so they appear as photo numbers unless both permissions are enabled. These choices apply to every device in this session. To change them, stop sharing and start again.

Confirm only a network you trust. On supported Ubuntu installations with UFW, leave temporary access selected and approve the system prompt for this session. On Windows use a private network and allow PeopleGallery on private networks only if Windows asks. Windows may retain this decision after sharing stops. A managed computer can block incoming connections. No router port forwarding is required.

Start sharing, scan the QR code within five minutes and grant local-network access in the browser if asked. Compare the codes on both devices before choosing **Allow** on the computer. Keep the computer awake, unlocked and on the same network. **Connected devices** lets you disconnect one browser; **Stop sharing** ends access for all. Revoking access cannot erase pictures already seen or saved by someone else.

![Invite another device and manage connected browsers](docs/screenshots/wlan-access.webp)

[Device access in a narrow window](docs/screenshots/wlan-access-compact.webp) · [Map and photos on a paired phone](docs/screenshots/wlan-mobile.webp)

The browser loads the connection page from GitHub Pages over the internet; [GitHub logs the IP address](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection). After pairing, photos, names, map locations and changes travel directly between your devices over an encrypted connection on your home network. You do not need a domain of your own or changes to your FRITZ!Box. Use a current Chrome on Android, or Safari on iOS/iPadOS 26.4 or later. An isolated guest network or the computer’s firewall can block access. If you reload the browser tab, open a fresh link from the computer. [Browser connection page](https://kaipressmar.github.io/PeopleGallery/) · [Technical design and acceptance](docs/plans/wlan-browser-access.md#automatisches-https-im-fritzbox-heimnetz)

</details>

<a id="data-and-privacy"></a>

<a id="daten-und-datenschutz"></a>

## Data and privacy

Photo analysis runs on your device. PeopleGallery stores names, assignments and detected facial features in a local library that references your photo folders. It recovers missing metadata from verifiable originals and rebuilds enabled search indexes and the preview cache in the background. If you move a folder, link the new path under **Photos → Manage folders → Change location**.

Facial features used to uniquely identify a person can be biometric data under [GDPR Articles 4(14) and 9](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=de). Outside purely personal or household use, the operator must assess the requirements for processing or sharing this data. Local processing does not in itself create an exemption. Do not post libraries, backups or identifiable screenshots in GitHub issues.

Before a new version updates your library, PeopleGallery creates a copy under `pre-migration-backups` in the data directory. It keeps the three most recent copies. An older version will not open or modify a library already saved by a newer version; install the current version instead.

Use **Settings → Data and maintenance** to back up the library or restore a previous backup. The preview shows the number of photos, people and albums in the file. Appearance settings come from the backup; the preview cache size remains a device preference. After confirmation, you can save the previous library. Resume outstanding imports from the restored backup in **Activities**. Back up your original photos separately.

If PeopleGallery detects a damaged library while running, it does not replace it with an empty library.

If the rollback copy is missing after an interrupted restore, **Open recovery** lets you select an external backup. Check the preview and confirm the restore. PeopleGallery keeps the interrupted operation’s files in the data directory.

<details>
<summary>Recover without a rollback copy</summary>

![Restore an external backup when the rollback copy is unavailable](docs/screenshots/settings-recovery.webp)

![Library recovery in a narrow window](docs/screenshots/settings-recovery-compact.webp)

</details>

Use **Review discarded faces** to compare earlier backups, or add another backup of the same library. Matches also appear among possible mistakes for the affected person. The backup shows the previous archive status; choose only the faces for which you want to restore that status.

The map, trip timeline and photo book export include local map and satellite data. With **Online map details** enabled (the default), zooming requests tiles from EOX and OpenFreeMap. You can turn this off in **Map appearance**. Street and satellite detail for photo book printing requires separate consent for that design session. Tile providers receive the requested area and your IP address, not your photos, photo IDs or capture times. Optional update checks and model downloads contact GitHub, which receives connection details such as your [IP address](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Your photos, example images and search indexes stay on your device. [Map data and sources](frontend/src/components/map/world-land.LICENSE.md) · [Data exchanged in the shared-folder preview](docs/shared-library-design.md)

<a id="license"></a>

<a id="lizenz"></a>

## License

PeopleGallery’s own source code is covered by the [MIT License](LICENSE). Third-party libraries, models, maps and photos have their own terms; see the [third-party notices](THIRD_PARTY_NOTICES.md).

**Face recognition.** The OpenCV Zoo licenses are MIT for YuNet and Apache 2.0 for SFace. PeopleGallery neither bundles nor downloads the previously used InsightFace weights.

<a id="run-from-source"></a>

<a id="aus-dem-quellcode-starten"></a>

## Run from source

On Ubuntu 22.04 or later, or in WSL2, run the development setup:

```bash
git clone https://github.com/KaiPressmar/PeopleGallery.git
cd PeopleGallery
./scripts/setup-dev.sh
```

**With VS Code:** Open the repository root. On Windows, open it in Ubuntu WSL (`code .` from the project directory). Install the recommended extensions. **Setup: Development environment** runs the same setup script. **Full Stack: Dev servers** restarts the backend and frontend; **Full Stack: Debug** clears previous servers before debugging. **Full Stack: Stop dev servers** stops both. These tasks only manage servers belonging to this checkout on the expected ports. Other services are left alone. If VS Code is using an interpreter from an earlier session, choose this checkout’s `backend/.venv` under **Python: Select Interpreter**.

**Without VS Code:** Run `backend/.venv/bin/python scripts/dev-stack.py` to restart both servers. Press Ctrl+C to stop them, or run the command again with `--stop-only`. To use separate terminals, run `./scripts/dev-backend.sh` in one and `npm --prefix frontend run dev` in the other, from the project root. Both servers are local by default. To allow access from a trusted test network, set `FACE_MANAGER_DEV_HOST` explicitly. [Open the app](http://127.0.0.1:5173) · [API documentation](http://127.0.0.1:8000/docs) · [Development and contributing](CONTRIBUTING.md)

<a id="build-desktop-installers"></a>

<details>
<summary>Tests and desktop installers</summary>

Run `./scripts/check-all.sh` to validate changes. Build a Windows installer with `./packaging/windows/build-release.ps1`, or build on the target Ubuntu LTS release (22.04, 24.04 or 26.04) with `./scripts/package-linux.sh`. [Requirements and release process](CONTRIBUTING.md) · [Build configuration](.github/workflows/release.yml) · [Map, albums and activities plan](docs/plans/photo-map-and-activities.md)

</details>
