<a id="gestaltung-und-bedienung-in-face-manager-0220"></a>

# Usability review: Face Manager 0.22.0

The review followed import, face review and finding a photo at widths from 320 to 1440 px, in both themes, with keyboard, touch and native startup/export flows.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/app-ux-0220.md)

<a id="navigation-und-visuelle-hierarchie"></a>

## Navigation and visual hierarchy

Keep the photo or comparison in view. Navigation, filters and contextual actions must not compete for the same space. Verify the compact view separately: hiding controls behind a menu is not an improvement if the task can no longer be completed or focus is lost.

[Appearance](../screenshots/appearance.webp) · [Settings compact](../screenshots/settings-compact.webp).

<a id="bilder-alben-und-personen"></a>

## Photos, albums and people

Preserve selection, membership and focus when refreshing results or returning from fullscreen. A failed face-group request must not look like a completed review. Retry at the selected entry; invalidate stale details and pending requests after restore. The acceptance fixture used two libraries with identical group numbers and different photos.

[Photo library](../screenshots/photo-library.webp) · [People review compact](../screenshots/people-review-compact.webp).

<a id="import-und-aktivitäten"></a>

## Import and Activities

Long paths and nested scrolling hid recovery actions. Activities scrolls as one surface with a reachable close control and startup history. Show skipped files and folders with reasons; retry specific paths when the full list exists. Interrupted imports resume, paused and canceled states persist, and unfinished imports from a restored backup start paused.

[Activities](../screenshots/activities.webp).

<a id="karte-reisen-und-fotobuch"></a>

## Map, trips and photobooks

Moving details below the map raised its top edge by about 79 px at 390 px width. Pinch zoom uses the midpoint; taps on markers, panning and area selection remain distinct. Keep stop time evidence with the stop and export actions beside the preview. The first detailed production zoom level fell from about 391 kB compressed to 257 kB. Checks included offline and simulated online maps, multiple trip days, previews, PNG and ZIP.

[Photo map compact](../screenshots/photo-map-compact.webp) · [Photobook](../screenshots/photobook.webp) · [Photo map](../screenshots/photo-map.webp) · [Photobook zip](../screenshots/photobook-zip.webp).

<a id="dateinamen-und-wartung"></a>

## Filenames and maintenance

Put the selection count beside rename preview, enlarge row touch targets and allow retries inside the dialog. Show naming examples legibly and count missing originals before asking to remove entries. Restore preview identifies the backup file, date, scope and recovery path. At this release, the native startup screen used German messages and kept its log path readable in narrow windows.

[Filenames](../screenshots/filenames.webp) · [Settings compact](../screenshots/settings-compact.webp) · [Restore](../screenshots/restore.webp).

<a id="leistung-und-abnahme"></a>

## Performance and acceptance

With 40,000 synthetic photos and 20,000 assignments, median backend times for 40 entries were 149 ms for the first page, 249 ms from position 39,000 and 182 ms with a person filter (application cache cleared). A separate Chromium fixture simulated page responses: after about 2,000 photos had loaded, only 22 desktop or 24 compact tiles were in the DOM. These browser figures are not end-to-end timings of the backend fixture. Package and SMB interoperability checks are separate.

<a id="standortverlauf-und-reiseerkennung"></a>

## Location timeline and trip detection

The trip overview groups nearby observations relative to a stop’s first point (1 km, two hours); city mode uses 100 m and 45 minutes. Lines show observed transitions, not roads. A 524 km Berlin–Vienna jump in 20 minutes now omits the connection but retains both stops. Five commuter loops produced five suggestions; a two-day outing 23–35 km from home was missed by the 40 km radius. Repeated destinations and nights away are candidates for evaluation, not automatic vacation labels. Location inference must check conflicting observations outside the active album/date filter. Test proposed short gaps (two or three photos, anchors within 100 m and 15 minutes) separately and label inferred stops. Compare simpler stop centers and time patterns with ST-DBSCAN and PELT across commutes, local vacations, multi-destination trips, sparse days and time zones. GeoLife can test trajectories, not vacation intent; occasional photos do not support exact road reconstruction.

[Zheng et al., GPS stops and travel sequences](https://www.microsoft.com/en-us/research/publication/mining-interesting-locations-and-travel-sequences-from-gps-trajectories/) · [Birant and Kut, ST-DBSCAN](https://www.sciencedirect.com/science/article/pii/S0169023X06000218) · [Killick et al., PELT](https://research.lancaster-university.uk/en/publications/optimal-detection-of-changepoints-with-a-linear-computational-cos/) · [GeoLife](https://www.microsoft.com/en-us/download/details.aspx?id=52367) · [Newson and Krumm](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/12/map-matching-ACM-GIS-camera-ready.pdf).
