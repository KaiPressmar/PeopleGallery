# Photo favorites

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/photo-favorites.md)

**Baseline:** develop after PR 251. A favorite belongs to a library photo, not to an individual file location. Copies of the same photo share a heart. Keep the mark local to the library and separate from recognition and person assignments.

### Storage and selection

Migrate existing libraries without inventing favorites. Merge marks into the canonical photo when resolving duplicates. Include lost marks in cleanup previews. Respect the shared-sync boundary. Write under the library lock with a generation check; publish a dedicated `favorites` event after success.

Carry `favorites_only` through the photo selection contract, saved filters, map totals, trips, photobooks, content search and similarity search. Preserve it in navigation history rather than changing address semantics. Do not silently extend the filenames filter.

### Interaction and recovery

Use a shared heart and store across grids and galleries. Keep the accessible name stable, expose pressed and busy states and guard shortcuts in text inputs. Align the lower-right control with the shared color token. A failed write must reconcile against the library. For batch changes report confirmed and unconfirmed counts separately.

Verify an older library, duplicate merging, last-location cleanup, library replacement during a write, partial batches, zero results, saved filters, keyboard access and return from a gallery. Keep help and screenshots aligned with the actual controls.

<a id="favoriten-für-fotos"></a>
<a id="grundsätze"></a>
<a id="datenmodell-backend"></a>
<a id="dienst-ereignis-und-schnittstellen-backend"></a>
<a id="frontend"></a>
<a id="grundlagen"></a>
<a id="bedienstellen-für-das-herz"></a>
<a id="filter-in-der-bilder-ansicht-peoplepage-libraryfilterbar"></a>
<a id="aktualisierung"></a>
<a id="dokumentation-und-hilfe"></a>
<a id="tests"></a>
<a id="abnahme"></a>
<a id="nicht-teil-dieses-umfangs"></a>
<a id="review-ergebnis"></a>
