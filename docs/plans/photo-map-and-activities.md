# Map, trips and background activity

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/photo-map-and-activities.md)

**Historical scope:** 0.17.0. Use the [current design plan](app-design-and-layout.md) for present navigation and layout.

### Finding and organizing photos

Combine time, area and album filters. Distinguish a fixed area from the current viewport and explicitly selected photos. Open locations from the library and return from the viewer without losing context. Keep repeat visits separate. Show missing or conflicting dates and coordinates; a person match is supporting evidence, not proof of location.

Let people review proposed trips day by day, including departure and return. Transport modes are suggestions until confirmed. Add photos to ordinary or trip albums from the grid, gallery or map. Preserve original metadata when editing a print draft. Support dimensions, colors, borders and saved layouts. See the [print plan](travel-photobook-map.md).

<a id="aktivitäten"></a>

### Activity and hardware

Include metadata and path checks, update downloads, imports, grouping, previews and shared folders. Distinguish idle hardware, model startup, a verified execution provider and fallback with a reason. Bound manual diagnostics; blocking native work may need process isolation. Measure decoding, inference and preview creation separately.

The original acceptance plan covered a 400-photo, nine-trip library, narrow layouts, keyboard use and installed Windows and Ubuntu builds. Verify GPU execution on actual hardware rather than inferring it from a device name or installed provider.

<a id="fotokarte-reiseauswahl-und-aktivitäten"></a>
<a id="fester-umfang-für-0170"></a>
<a id="verständliche-hilfe"></a>
<a id="einheitliche-bedienung-in-der-gesamten-anwendung"></a>
<a id="abnahme-und-leistung"></a>
<a id="auswahl-aus-der-fotobibliothek"></a>
<a id="bearbeitbare-reisevorschläge"></a>
<a id="fotoalben-und-reisealben"></a>
<a id="kartenebenen"></a>
<a id="hinweise-auf-verkehrsmittel"></a>
<a id="fehlende-und-widersprüchliche-fotodaten"></a>
<a id="personen-als-zusätzlicher-prüfhinweis"></a>
<a id="fehlende-gesichter-markieren"></a>
<a id="gpu-und-anzeige"></a>

### Mixed-source review

The desktop now offers [bounded lookup and reversible trip review](../reviews/mixed-source-trip-suggestions.md#integration-results-on-the-combined-branch). The timeline may show inferred photos. Only the measured core is initially selected for a trip. A saved album can contain additional photos with no map position. Broader device testing and reconciliation after anchor changes remain open.
