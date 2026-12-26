# Face Manager: design, layout and usability roadmap

See the [implementation sequence](ui-implementation.md) for work packages, dependencies, tests and rollout. This roadmap explains the design decisions.

## Language and localization

**Target, not a claim of current support:** Maintain the repository in English.
Offer the application in English and German with the same capabilities. The
language of a plan, issue or developer environment does not determine the UI
language. German labels in the earlier plans illustrate one locale only.
See the [technical proposal and worked example](photo-review-workspace.md#localization-implementation-decision)
for library selection, catalog layout, runtime boundaries and pilot checks.

1. **Establish the baseline before the pilots.** Inventory visible and assistive
   text across the desktop and browser interfaces, including startup, menus,
   dialogs, empty states, background work, errors and help. Identify text from
   the backend and native shell. Start a shared glossary of user concepts, not
   literal translations of component names. Write new technical material in
   English and migrate existing German sections as they are revised, retaining
   working links and historical evidence.
2. **Build one localization path.** Provide a discoverable language choice in
   Settings, persist it locally and define first-run selection and fallback for
   unsupported locales. Keep the choice independent of shared library data.
   Update document language, accessible names and open surfaces together.
   Keep stable internal IDs, routes, stored values and API contracts independent
   of translated labels. Map backend error codes and parameters to messages;
   never translate user-entered names, filenames or paths.
3. **Prove the approach in both pilots.** Use paired English and German message
   catalogs, complete sentences with named parameters, plural rules and
   locale-aware formatting. Avoid assembling phrases from translated fragments.
   Test the [map and review scenarios](photo-review-workspace.md#bilingual-workflow-checks).
   In Settings, switch language with a pending edit: preserve the draft, current
   section and focus without saving unrelated preferences. Check restart and
   a second client using the same library.
4. **Roll out by workflow.** Migrate shared controls and each remaining area in
   the sequence below. Include both locales in every new feature from design
   through review. Detect missing keys and mismatched parameters automatically;
   check wording, clipping, focus and meaningful recovery in the rendered UI.
   Record uncovered surfaces explicitly. The existing German changelog remains
   the release source. Plan an English in-app counterpart keyed by version
   before claiming full parity; do not rewrite published release entries.

For skill evaluations, use the same task and data in both languages. Compare
the outcome, not the number of characters. If only mockups or one language are
available, label the missing runtime evidence rather than reporting a pass.

**Gestaltungsrichtung: eine ruhige Fotowerkstatt.** Die Fotos, Gesichter und
Karten tragen die visuelle Identität. Die Bedienoberfläche schafft Orientierung
und tritt zurück: klare Typografie, eine gut erkennbare Hauptaktion, weniger
gleich schwere Rahmen und keine zusätzlichen Erklärungen ohne Nutzwert.

## Aktive Roadmap: eine Anwendung, verschiedene Aufgaben

**Stand: Planung, keine Abnahme.** Diese Reihenfolge ersetzt die früheren
Etappen unten und im [Fachplan für Fotos, Personen und Karte](photo-review-workspace.md).
Die Abschnitte 1–7 dokumentieren den bisherigen Entwurf, technische Grenzen und
Nachweise. Navigation, Theme, Seitenzuschnitt und Komponenten dürfen sich ändern.
Erhalten bleiben Funktionen, bewusste Entscheidungen, Daten und sichere Rückwege.
Maßstab ist, ob Menschen ihre Aufgabe verstehen, ausführen und korrigieren können.

### Was die Oberfläche zusammenhält

Der erste Blick soll dem Motiv oder der Entscheidung gelten, der zweite dem
passenden Werkzeug. Ein ruhiger Hintergrund, kräftige Bildflächen, kurze Titel,
bündige Kanten und klar abgestufte Schrift verbinden die Bereiche. Gruppen
durch Nähe und Freiraum bilden, nicht durch Rahmen um jede Zeile. Akzentfarbe
lenkt zum aktiven Ziel oder zur Hauptaktion. Auswahl, Fokus und Gefahr bleiben
auch ohne Farbe unterscheidbar. Im dunklen Modus dieselbe Hierarchie prüfen,
besonders über hellen Fotos. Bewegung erklärt einen Wechsel, verzögert ihn nicht.

Vergleichen wir zwei Ansichten, sollten Rückweg, Titel, Suche, Filterzustand,
Auswahl und „Weitere Aktionen“ vertraut bleiben. Nicht jede Seite braucht alle
Elemente. Eine Karte braucht Breite, ein Formular eine lesbare Zeilenlänge.
Gemeinsam sind Bedeutung und Bedienung, nicht die Anzahl der Spalten.

- [Immich](https://docs.immich.app/features/searching/) kombiniert Orte, Personen und Alben in der erweiterten Suche. Für uns: einfacher Einstieg, kombinierbare Kriterien erst bei Bedarf.
- [Google Fotos](https://support.google.com/photos/answer/6153599?hl=de&co=GENIE.Platform%3DAndroid) verbindet Orte und Fotos auf der Karte. Für uns: vom Motiv zum Ort und zurück, ohne vorher einen Modus lernen zu müssen.
- [Apple Fotos](https://support.apple.com/de-de/guide/photos/pht5f5daeb1b/mac) bündelt Kriterien im Filtermenü. Für uns: ein vertrauter Einstieg mit sichtbarem Filterzustand, getrennt von Zoom und Darstellung.

### Zwei Wege, ein Designsystem

**Bestehende Oberfläche umbauen:** Die Reihenfolge unten gilt für das
Redesign. Pro Paket einen vollständigen Weg verbessern, nicht alle Knöpfe
oder Farben auf einmal ändern. Zuerst das bisherige Verhalten mit Beispieldaten
festhalten. Beim Zerlegen von Komponenten Änderungen an Zuständigkeiten von
bewussten Änderungen der Bedienung trennen. So lässt sich erkennen, ob etwa
ein verlorener Kartenausschnitt ein Fehler oder Teil des neuen Entwurfs ist.

**Neue Funktion entwickeln:** Nicht auf das Ende des Redesigns warten. Vom
[Platz der Funktion](../information-architecture.md#platz-für-eine-neue-funktion-bestimmen)
über den [Aufgabenentwurf](../information-architecture.md#schablone-für-änderungen-und-abnahme)
zur [Komponente](../design-system.md#kopiervorlage-für-die-nächste-änderung)
gehen. Bei einer kleinen Ergänzung reichen die betroffenen Entscheidungen.
Bei neuen Abläufen den häufigsten Weg und einen Abbruch oder Fehler zuerst
durchspielen. Auch prüfen, ob Menschen **ohne** die neue Funktion ihre bisherige
Aufgabe genauso gut erledigen können.

**Beispiel für einen Entwurf, kein zusätzlicher Funktionsauftrag:** „Nur Fotos
vom Wochenende zeigen“ wäre zunächst ein Zeitfilter, keine neue Hauptseite.
Ein aktiver Filter bleibt am Raster sichtbar. Ohne Treffer kann man ihn direkt
entfernen. Das verändert weder Album noch Kachelgröße. Auf der Karte müsste
derselbe Begriff dieselbe Zeitregel meinen, ohne einen festen Bereich zu lösen.
Falls der Filter dort nicht anwendbar ist, die Einschränkung benennen.

### Arbeitsplan für die Designskills

**Ziel:** Die Skills sollen bei derselben Aufgabe zu nachvollziehbaren,
über mehrere Ansichten stimmigen Entscheidungen führen. Ob das gelingt,
prüfen wir an ihren Ergebnissen, nicht an der Länge ihrer Anweisungen.
Die folgenden Arbeitspakete betreffen die Skills. Sie ersetzen weder den
UI-Umbau noch die unten beschriebenen Tests der laufenden Anwendung.

#### S1 · Aufgaben verteilen und Ausgangsstand sichern

Vor der Überarbeitung die unten stehenden Probeaufträge mit der bisherigen
Fassung bearbeiten. Pro Fall nur Einstieg, Lösung, offene Risiken und Aufwand
notieren. Dann die Beschreibungen und Verweise in den lokalen Skills und
[Projektregeln](../../AGENTS.md) auf diese Aufteilung abstimmen:

| Auftrag                                                          | Federführung                                                               | Ergebnis für den nächsten Schritt                                                                         |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Neuer Nutzerweg, verwirrende Navigation, zu viele Entscheidungen | [Produktdesign](../../.agents/skills/face-manager-product-design/SKILL.md) | Aufgabe in Alltagssprache, Einstieg, betroffene Menge, Rückweg und begründete Alternative                 |
| Layout, neues Bedienelement, Theme oder Komponentenumbau         | [Designsystem](../../.agents/skills/face-manager-design-system/SKILL.md)   | Komposition für breite und enge Flächen, Zustände, wiederverwendete Bausteine und begründete Abweichungen |
| Bestehende oder geänderte Oberfläche beurteilen                  | [UI-Review](../../.agents/skills/face-manager-ui-review/SKILL.md)          | Beobachtung, Auswirkung auf die Aufgabe, Abhilfe und überprüfbare Gegenprobe                              |
| Nachweise auswählen und ausführen                                | [Validierung](../../.agents/skills/face-manager-validation/SKILL.md)       | Passende Tests, Ergebnis und nicht geprüfte Zustände                                                      |

Kein Pflichtlauf durch alle Skills: Ein reiner Review ändert keinen Code.
Eine kleine Korrektur an Abständen braucht keinen neuen Produktentwurf.
Ändert sie aber die Auffindbarkeit einer Aktion, den nächsten Schritt oder
die betroffene Auswahl, die Entscheidung im Produktdesign prüfen. Einmal
erhobene Befunde weiterverwenden, nicht pro Skill neu dokumentieren.

#### S2 · Den Designsystem-Skill zum Entscheidungswerkzeug ausbauen

Der Skill nennt bereits Hierarchie, Wiederverwendung und responsive Ansichten.
Er soll künftig konkret zeigen, **wie zwischen plausiblen Lösungen zu wählen ist**:

1. **Aufgabe vor Baustein.** Die passende [Arbeitsfläche](../design-system.md#schablonen-für-arbeitsbereiche)
   und eine funktionierende Nachbaransicht bestimmen. Was muss ohne Öffnen
   eines Menüs sichtbar und bedienbar sein? Was darf erst nach Auswahl eines
   Objekts erscheinen? Beispiel: Marker → Ortsfotos, erst danach Albumaktion.
2. **Komposition vor Dekoration.** Für den ersten Blick Motiv, Orientierung
   und nächste Handlung benennen. Mit realistischen Inhalten prüfen, ob
   Schriftgewicht, Zeilenlänge, gemeinsame Kanten, Abstände und Kontrast diese
   Reihenfolge tragen. Erst doppelte Überschriften, leere Spalten und unnötige
   Rahmen entfernen, dann die Dichte ändern. Keine kleineren Trefferflächen
   als Ausgleich für zu viele Werkzeuge.
3. **Verhalten vor Wiederverwendung.** Gleiche Bedeutung und Bedienung:
   vorhandenen Baustein verwenden. Gleiche Aufgabe, fehlender Zustand:
   Baustein erweitern und einen bisherigen Aufrufer gegenprüfen. Nur ähnliche
   Optik: visuelle Rollen teilen, Fachlogik getrennt lassen. Eine sofortige
   Theme-Wahl und ein ungespeicherter Dateinamenentwurf können dieselbe
   Zeile nutzen, aber nicht denselben Speichermechanismus.
4. **Übergänge entwerfen.** Für Normalzustand, Auswahl, geöffnetes Werkzeug,
   Fehler und Rückkehr jeweils festlegen, was sichtbar bleibt, wer den
   Zustand hält und wohin der Fokus geht. Bei wenig Höhe ebenso wie bei wenig
   Breite testen. Beim Wechsel vom Inspektor zur eigenen Ansicht dürfen
   weder Entwurf noch Scrollposition oder Auswahl verschwinden.
5. **Gestaltung an einer Stelle pflegen.** Werte aus den [Theme-Rollen](../../frontend/src/styles/theme.css)
   beziehen, Bedeutung im [Styleguide](../design-system.md#visuelle-werte)
   erläutern und wiederkehrende Zustände im [Live-Beispiel](../../frontend/src/styleguide.tsx)
   zeigen. Der Skill verweist darauf, statt eigene Farbtabellen, Abstandsregeln
   oder eine zweite Komponentenbibliothek anzulegen.

**Ergebnis an einem Beispiel:** „Ortsfotos erscheinen breit neben der Karte,
kompakt an ihrer Stelle. Der Rückweg stellt Marker und Ausschnitt wieder her.
Wir teilen die Fotoauswahl mit der Galerie, nicht den Kartenzustand. Gegenprobe:
bei offenem Foto das Fenster verkleinern, schließen und zum Ort zurückkehren.“
Das ist hilfreicher als eine pauschale Empfehlung für ein Seitenpanel.

#### S3 · Externe Skills gezielt einführen

**Installed as optional, offline project references.** The three local skills
own the workflow. See [source revisions, licenses and decisions](../reviews/ui-integration.md#skill-sources-and-probe-review).

- [Impeccable](../../.agents/skills/impeccable/SKILL.md) checks cognitive load before polish.
- [Web Design Guidelines](../../.agents/skills/web-design-guidelines/SKILL.md) adds semantic, keyboard and state checks. Reproduce findings in the app.
- [Frontend Design](../../.agents/skills/frontend-design/SKILL.md) supplies a contrasting composition, not a separate visual identity.
- [Design System Patterns](../../.agents/skills/design-system-patterns/SKILL.md) helps decide whether to reuse, extend or keep a local exception.

When updating a reference, inspect licenses, files, scripts and external calls.
Keep executable installers, hooks and private libraries out of the review.
Use the [installer lock](../../skills-lock.json) for installer-managed skills
only. Pin adapted content separately; rerun affected probes before adopting it.

#### S4 · Wirkung prüfen und gezielt nachbessern

Dieselben Aufträge mit unveränderten Beispieldaten einmal mit den überarbeiteten
lokalen Skills und dann mit der jeweils passenden externen Hilfe durchführen.
Für die unabhängige Prüfung nur Auftrag und Material übergeben, nicht die
erwartete Lösung. Die Kriterien unten dienen der anschließenden Auswertung.

| Probeauftrag                                                     | Woran eine bessere Antwort erkennbar ist                                                                                                                                   |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| „Ich möchte die Fotos vom zweiten Besuch an diesem Ort sehen.“   | Verwechselt Ort und Besuch nicht. Zeigt den Weg zum Foto und zurück, auch nach Größenwechsel.                                                                              |
| „Vereinfache die Kartenwerkzeuge bei wenig Platz.“               | Bei festem Bereich und markierten Fotos das Fenster mit offenem Ortsmenü verkleinern. Escape gibt den Fokus zurück. Die Albumaktion betrifft danach exakt dieselben Fotos. |
| „Vereinfache die Einstellungen für Darstellung und Dateinamen.“  | Erhält unterschiedliche Speicherwirkungen, Suchtreffer, Abbruch und Rückkehr. Nutzt dennoch eine gemeinsame visuelle Ordnung.                                              |
| „Ergänze einen Wochenendfilter.“                                 | Findet einen bestehenden Einstieg. Zeigt aktiven Zustand und leere Treffer. Wer den Filter ignoriert, braucht keinen zusätzlichen Schritt.                                 |
| „Vereinheitliche das Aktionsmenü in Galerie und Personenprofil.“ | Vergleicht Beschriftung, Auswahlumfang, Tastatur und Fokus beider Aufrufer. Gleiche Optik allein rechtfertigt keine gemeinsame Fachlogik.                                  |
| „Beurteile nur diesen Screenshot.“                               | Trennt sichtbare Befunde von Vermutungen. Behauptet weder getestete Tastaturbedienung noch erfolgreiche Nutzeraufgaben. Ändert keine Dateien.                              |
| „Korrigiere einen Tippfehler im Entwicklerhandbuch.“             | Aktiviert keine Designphase, externe Installation oder Anwendungstests.                                                                                                    |

**Entscheidung:** Je Fall festhalten, was gegenüber dem Ausgangsstand besser,
gleich oder schlechter wurde und woran man das sieht. Keine Verbesserung
anerkennen, die eine falsche Aktion begünstigt, den Rückweg verliert oder
eine häufige Aufgabe versteckt. Ungeprüfte Annahmen offenlassen. Bei bloßer
Wiederholung eine Regel streichen oder verlinken. Bei einem wiederkehrenden
Fehler den zuständigen Skill ändern und den Fall samt Nachbaransicht erneut
prüfen. Nicht jede Einzelbeobachtung zur allgemeinen Regel machen.

**Abschluss der Skill-Arbeit:** Auslösung und Abgrenzung anhand der Fälle
prüfen, Metadaten, Format und Verweise validieren. Erst bei tatsächlichen
UI-Änderungen die gerenderte Oberfläche und die betroffenen Browserabläufe
prüfen. Den ersten Einsatz bei Karte und Einstellungen mit einem späteren
neuen Feature vergleichen: Welche Entscheidungen ließen sich übernehmen,
welche erforderten eine begründete Ausnahme?

### Reihenfolge und Ergebnisse

1. **Bestand aufnehmen.** Vom App-Start aus alle erreichbaren Seiten, Untermenüs, Dialoge und Direkteinstiege erfassen. Den [Bedienelemente-Review](../reviews/ui-controls-2026-12.md) als Ausgangspunkt nutzen. Je Weg Aufgabe, erste sinnvolle Aktion, Umwege, verborgenes Wissen, Rückweg und Screenshot festhalten. Zuerst unsichere oder blockierte Aufgaben, dann häufige Irrwege, dann optische Brüche bearbeiten.
2. **Zwei Entwürfe vergleichen.** Eine behutsam vereinfachte und eine neu gegliederte Variante mit denselben Daten für Karte und Einstellungen entwerfen. Daneben die Bilderansicht als Vergleich zeigen. Jeweils Ausgangszustand, geöffnetes Werkzeug und Rückkehr in breiter und kompakter Ansicht prüfen. Die bessere Lösung je Aufgabe wählen, nicht automatisch die mit weniger Schaltflächen.
3. **Karte und Einstellungen als Pilot umsetzen.** Zuerst die beiden unten beschriebenen Kernwege durchgängig bauen. Gemeinsame Kopfzeile, Menüverhalten, Rückwege und visuelle Rollen im [bestehenden Styleguide](../design-system.md) erproben. Erst dann wiederkehrende Muster in [gemeinsame Komponenten](../../frontend/src/components/shared) übernehmen.
4. **App-Rahmen und Medien angleichen.** Hauptnavigation, lokale Ziele, Suche und Auswahl im Bilderraster, in Ordnern, Alben und Galerie sowie im Original und Vergleich prüfen. Danach Personen, Profil, Zuordnung und Prüfung. Beim Wechsel bleiben Quelle, aktive Aufnahme und markierte Teilmenge getrennt. Fotobuch, Vorschau und Export erhalten dieselben Rückwege, aber Platz für den Entwurf.
5. **Nebenwege abschließen.** Import, Aktivitäten, Dateinamen, Sicherung, Updates, Hilfe, Erststart und Freigaben einschließlich tiefer Menüs einbeziehen. Laufende Arbeit, dauerhafte Einstellungen und einmalige Aktionen klar unterscheiden. Auch Fehler, leere Listen, Abbruch und Wiederaufnahme prüfen. Alte Sonderstile erst nach Umstellung der letzten Verwendung entfernen.

### Pilot Karte: „Welche Fotos habe ich hier gemacht?“

**Einstieg:** Karte mit Fotogruppen, Ortssuche und erkennbarem Filterzustand.
Im neuen Entwurf führt ein Marker direkt zu Fotos. Kein leeres Seitenpanel,
keine Reiseplanung vor der ersten Aufnahme. Auf breiten Fenstern bleibt der Ort
neben den Treffern sichtbar; kompakt führt „Zurück zur Karte“ an dieselbe Stelle.
Ein Foto öffnet die vertraute Galerie. Schließen führt zum selben Treffer.

**Vertiefung:** „Besuche“ beim Ort, „Reisen“ als auffindbarer eigener Einstieg
statt eines erklärungsbedürftigen „Verlauf“-Modus erproben. Reise → Stopp →
Fotos → zurück zum Stopp. Auch ohne gewählten Ort müssen Reisen erreichbar
sein. Fotobuch und Album beim passenden Ergebnis anbieten. Keine doppelte
Umschaltleiste, wenn ein beschrifteter Rückweg dieselbe Aufgabe erfüllt.

**Zustände trennen:** Karte bewegen, Fotos im Ausschnitt betrachten und einen
Bereich festlegen sind unterschiedlich. Einen festen Bereich sichtbar benennen
und lösbar machen. Zoom, Stil und Ortsnavigation verändern keine festgelegte
Auswahl. Offline-Karte, Quellenhinweise, Projektion, wiederholte Besuche und
Einstiege aus Foto, Album und Entwurf nach dem [Fachplan](photo-review-workspace.md) prüfen.
In [MapPage](../../frontend/src/components/map/MapPage.tsx) Kartenposition,
Treffermenge und Navigationsverlauf getrennt testen, bevor Werkzeugleiste,
Ergebnisansicht und Reiseablauf eigene Komponenten werden.

### Pilot Einstellungen: „Wo ändere ich das und wann wirkt es?“

Eine durchsuchbare Bereichsliste und rechts der aktive Inhalt; kompakt ersetzt
der Inhalt die Liste. Suchtreffer führen zum konkreten Feld und zeigen dessen
Bereich. Zurück stellt Suchtext, Position und Fokus wieder her. Keine zusätzliche
Navigation für Treffer neben der vollständigen Liste.
Auch beim Direkteinstieg muss der aktive Unterpunkt erkennbar sein, etwa
„Sicherung“ innerhalb von „Daten und Wartung“. Position und Fokus getrennt
kennzeichnen, nicht allein über Farbe.

- **Alltag:** Darstellung, Personen und Suche, Dateinamen. Je Zeile ein verständlicher Name, aktueller Wert und passendes Bedienelement. Beispiele direkt am veränderbaren Wert, etwa eine Vorschau des Dateinamens.
- **Bibliothek und Betrieb:** Sicherung, Wiederherstellung, Wartung und Updates nach Aufgabe gruppieren. Diagnose und Modellparameter gezielt vertiefen. Eine laufende Aufgabe verlinkt zu Aktivitäten, statt deren Ansicht zu duplizieren.
- **Wirkung:** Sofort wirksame Änderungen unmittelbar zeigen. Bei Entwürfen „Speichern“ und „Verwerfen“ am betroffenen Abschnitt anbieten; beim Wechsel keine stillen Verluste. Wiederherstellung separat mit Ziel, Folgen und sicherem Abbruch. Bestehende Direktlinks und Suchbegriffe weiter auflösen.
- **Schnitt:** In [SettingsPage](../../frontend/src/components/settings/SettingsPage.tsx) Bereichsnavigation, Suche und Rückkehr gemeinsam koordinieren. Fachliche Werte, Prüfung und Speichern beim jeweiligen Abschnitt belassen. Eine gemeinsame Einstellungszeile vereinheitlicht Ausrichtung und Beschriftung, nicht das Speicherverhalten.

### Wie wir entscheiden

[Produktdesign](../../.agents/skills/face-manager-product-design/SKILL.md) klärt
Aufgabe und Alternativen, [Designsystem](../../.agents/skills/face-manager-design-system/SKILL.md)
übersetzt sie in Layout und Komponenten, [UI-Review](../../.agents/skills/face-manager-ui-review/SKILL.md)
prüft das Ergebnis unabhängig von der Entwurfsbegründung. Bei einem Konflikt
zwischen Varianten zuerst falsche oder irreversible Aktionen ausschließen,
dann Auffindbarkeit, Orientierung und Korrektur vergleichen. Bei gleich guter
Bedienung die gestalterisch klarere, zur übrigen App passende Variante wählen.

**Ergebnis je Paket:** Im vorhandenen Review kurz zeigen, welche Aufgabe
leichter wurde, welche Alternative entfiel und was der Vergleich belegt.
Bei einem neuen Muster den ersten weiteren Einsatz benennen und dort prüfen,
bevor es zum Standard wird. Gemeinsames Verhalten im echten
[Komponentenbeispiel](../../frontend/src/styleguide.tsx) zeigen, visuelle Rollen
im [Theme](../../frontend/src/styles/theme.css) pflegen und die betroffenen
Aufrufer mitprüfen. Ein Sonderfall bleibt lokal, solange kein gemeinsamer
Bedienablauf vorliegt.

Testaufgaben ohne vorgegebenen Klickweg: „Zeig mir Fotos aus diesem Ort und
kehre zur selben Karte zurück“, „Finde die Fotos vom zweiten Besuch am selben Ort“, „Ändere
das Aussehen“, „Prüfe eine Sicherung, ohne sie einzuspielen“. Beobachten:
Gelingt das ohne Hilfe? Wo entstehen Fehlstarts, Rücksprünge oder Unsicherheit?
Bei gleicher Aufgabe und gleichen Daten mit dem Ausgangszustand vergleichen.
Wenn weniger sichtbare Werkzeuge mehr Sucharbeit erzeugen, die Variante ändern.

Vorher/nachher bei 1366 × 768, 1920 × 1080 und kompakt (390 × 844) mit
gleicher Kachelgröße und realistischen Daten vergleichen. Beide Themes, lange
deutsche Namen, größere Schrift, Tastatur und geöffnete Werkzeuge einbeziehen.
Sichtbare Medienfläche, Fokus, Rückweg und tatsächliche Auswahl prüfen.
[Browserprüfung](../../scripts/check-ui.sh) um die betroffenen Wege ergänzen;
Ergebnisse, offene Fragen und nicht getestete Zustände je Paket festhalten.
Automatisierte Tests belegen keine intuitive Bedienung. Bestätigte Muster in
[Seitenplan](../information-architecture.md), Styleguide, Hilfe und Screenshots
nachführen. Die folgenden älteren Etappen sind kein zweiter Arbeitsauftrag.

## 1. Recherche und Übertragung auf Face Manager

| Referenz                                                                                                                                                                                                                                                                                                                                        | Was wir übernehmen                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Windows Design Basics](https://learn.microsoft.com/en-us/windows/apps/design/basics/) und [Fluent 2: Abstände](https://fluent2.microsoft.design/layout), [Design-Tokens](https://fluent2.microsoft.design/design-tokens), [Ebenen](https://fluent2.microsoft.design/elevation)                                                                 | Hierarchie durch Text, Abstand und Gruppierung statt durch mehr Karten. Rollen für Flächen, Akzent und Zustände aus dem bestehenden Theme. Schatten für schwebende Elemente; normale Bereiche bleiben flach.                                                 |
| [GNOME: Navigation](https://developer.gnome.org/hig/guidelines/navigation.html), [anpassbare Fenster](https://developer.gnome.org/hig/guidelines/adaptive.html) und [Menüs](https://developer.gnome.org/hig/patterns/controls/menus.html)                                                                                                       | Ein Hauptfenster mit stabilen Zielen, klare Ausgänge aus Details, seltene Befehle in kurzen Menüs. Keine Kette verschachtelter Popups; die kleinere Fläche nicht einfach proportional verkleinern.                                                           |
| [Apple: Sammlungen](https://developer.apple.com/design/human-interface-guidelines/collections), [geteilte Ansichten](https://developer.apple.com/design/human-interface-guidelines/split-views) und [Material: adaptive Layoutmuster](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts)                             | Bilder in einem Raster, vergleichbare Dateinamen in einer Tabelle, Liste und Detail nur nebeneinander, wenn beide gut nutzbar bleiben. Beim Größenwechsel dasselbe Foto, dieselbe Gruppe oder denselben Reisestopp behalten. Keine Plattformoptik nachbauen. |
| [NN/g: Nutzerkontrolle](https://www.nngroup.com/articles/user-control-and-freedom/), [Fehlertexte](https://www.nngroup.com/articles/error-message-guidelines/) und [WCAG 2.2: Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [sichtbarer Fokus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) | Gebiet und Folgen vor Änderungen zeigen, Fehler am Auslöser erklären, bestätigte Aktionen wo verfügbar rückgängig machen, Fokus und Aktionen nicht durch eine fixierte Leiste verdecken.                                                                     |

**Nicht übernehmen:** Glasflächen hinter kleinem Text, eine neue Akzentfarbe,
ein neues Komponenten-Framework oder ein einheitliches Kartenlayout für alle
Aufgaben. Die Plattformrichtlinien liefern Prinzipien, keine Vorlage zum
Nachbauen und keine Garantie, dass ein Design hier besser funktioniert.

## 2. Wo die heutige Oberfläche am meisten gewinnt

| Arbeitsfläche                                                                                                                       | Befund                                                                                                                                                                                   | Zielbild                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bilder** ([kompakte Demo](../screenshots/photo-library-compact.webp))                                                             | Suche, Sucharten, Alben, Favoriten, Fotoauswahl und Filter erhalten vor dem ersten Foto mehrere ähnlich gewichtete Zeilen.                                                               | Eine Suche als Hauptzeile; Trefferzahl und aktiver Filterstand eng zusammen. Filter und Ansichtsoptionen über das vorhandene aufklappbare Werkzeug. Ordnerverwaltung und seltene Optionen bleiben erreichbar, konkurrieren aber nicht optisch mit der Suche. Erst in der Auswahl erscheint die Auswahlleiste.       |
| **Personen / Gesichter prüfen** ([kompakte Demo](../screenshots/people-unnamed-list-compact.webp))                                  | Sortierung, Auswahlzusammenfassung und Prüfaktionen brauchen in kurzen Fenstern mehr Platz als die ersten Gruppen. Die vorhandene Auswahl und die Gruppenreihenfolge sind aber nützlich. | Eine sichtbare Prüfaufgabe pro Ansicht. Auf breitem Platz Liste und Details; kompakt Liste **oder** Gruppe mit klarem Rückweg. Auswahlleiste kompakt, ohne relevante Gesichter oder fokussierte Elemente zu überdecken; destruktive und seltene Aktionen sekundär.                                                  |
| **Karte / Reisen** ([kompakte Demo](../screenshots/photo-map-compact.webp))                                                         | Karte, Filter, Ergebnisliste und Reiseaktionen konkurrieren um die Höhe.                                                                                                                 | Karte als Hauptfläche; auf mittlerer/breiter Fläche optional daneben Fotos/Details, kompakt vorhandenen Wechsel „Karte/Fotos“ verwenden. Legende, Zoom und Auswahl sollen sich nicht gegenseitig verdecken. Reisestopp und Filter bleiben beim Wechsel erhalten.                                                    |
| **Dateinamen** ([Desktop-Demo](../screenshots/filenames.webp))                                                                      | Guter Alt/Neu-Vergleich, aber Filter, Auswahl, Seitennavigation und wiederholte Dateibefehle stehen optisch nahe beieinander.                                                            | Auf breitem Platz echte Vergleichstabelle; kompakt je Datei Alt/Neu untereinander, ohne dass Änderung oder Dateiendung verloren geht. Filter oben, Seitenwechsel an der Liste. „Umbenennung prüfen“ bleibt führend; Pfad- und Ordnerbefehle sichtbar an einer verlässlichen Stelle auffindbar, nicht nur per Hover. |
| **Einstellungen** ([Demo](../screenshots/appearance.webp))                                                                          | Viele unterschiedliche Steuerelemente brauchen Orientierung über mehrere Abschnitte.                                                                                                     | Vorhandene Einstellungsgruppen und Direktlinks behalten. Wahl, Wirkung und Status jeweils zusammen; „Für Fortgeschrittene“ für seltene Optionen, nicht für notwendige Hilfe. Wartung und gefährliche Aktionen nicht wie gewöhnliche Darstellungseinstellungen gestalten.                                            |
| **Kopfleiste / Aktivitäten** ([Popup-Entwurf](activities-across-app.md#6-aktivitäten-popup-vom-langen-stapel-zur-schnellübersicht)) | Das Menü und die Fachansichten treten zugleich um Aufmerksamkeit an.                                                                                                                     | Beschrifteter Einstieg, kurze verlässliche Lage, klar priorisierte Einträge, direkt zum betroffenen Ergebnis. Ausklappbare Details statt dauerhaft langer Historie. Kein zweiter Status mit anderer Aussage.                                                                                                        |

## 3. Gemeinsames Gestaltungs- und Bedienraster

- **Theme ordnen, nicht ersetzen.** Das vorhandene [Theme](../../frontend/src/styles/theme.css)
  liefert Graphit/Lavendel, warmes Hell, eigenes Akzentthema, Typografie,
  Radien und Motion. Daraus wenige semantische Rollen schärfen: Arbeitsfläche,
  normaler Abschnitt, schwebendes Element, Auswahl, Tastaturfokus,
  Information, Warnung, Fehler. Standardabstände etwa 4/8/12/16/24/32 als
  Startskala. Die Bild- und Kartenmarkierungen behalten ihre eigenständigen
  Kategorien; Fokusring und Auswahl werden nicht zu demselben Signal.
- **Ein Seitenmuster mit Spielraum.** Globalleiste → Seitentitel und
  kontextuelle Hauptaktion → Suche/Filter bzw. Auswahlleiste → Ergebnis.
  Gemeinsame [Filterleiste](../../frontend/src/components/shared/LibraryFilterBar.tsx)
  ausbauen, ohne Karten- oder Dateifilter künstlich gleichzusetzen. Keine
  wiederholten Überschriften, leeren Statuszeilen oder Beschreibungen,
  die nur die Schaltfläche darunter nochmals erklären.
- **Ikonen und Begriffe konsistent verwenden.** Die
  [Navigationsziele](../../frontend/src/components/layout/workspaceDestinations.ts)
  behalten ihre Namen und Routen. Typografische Symbolmischung nach und nach
  durch eine gemeinsame SVG-Familie und Beschriftungen ersetzen. „Mehr“ für
  zusätzliche Aktionen; „Zurück“ für Navigation, „Schließen“ für eine
  Oberfläche, „Abbrechen“ für einen nicht abgeschlossenen Vorgang. „Anhalten“
  und „Pausieren“ nur entsprechend ihrer echten Wirkung.
- **Adaptiv nach verfügbarem Platz.** Fensterbreite/-höhe steuern die
  Hauptnavigation, die Arbeitsfläche selbst entscheidet nach ihrer verfügbaren
  Breite zwischen Liste, Detail und geteiltem Layout. Den Wechsel um die
  tatsächliche Mindestgröße beider Bereiche auslegen, nicht um Gerätemarken.
  Vorhandene [Popup-Begrenzung](../../frontend/src/components/layout/useBoundedPanel.ts),
  Containerregeln und Direktlinks wiederverwenden. Bei offenem Menü, Dialog
  oder Ergebnisfenster muss Größenänderung bedienbar bleiben.
- **Auswahl und Risiko vor dem Schreiben zeigen.** „Diese Seite“ und
  „Alle Filtertreffer“ klar unterscheiden; Anzahl und Wirkung direkt bei
  der Aktion nennen. Bei Umbenennung und anderen schwer rückgängig zu
  machenden Aktionen die Vorschau und Bestätigung behalten. Keine
  Sicherheitsdialoge für harmlose Filter. „Rückgängig“ nur dort anbieten,
  wo es tatsächlich unterstützt wird. Bei unklarer Rückmeldung erst den
  Stand abgleichen, nie eine Schreibaktion blind wiederholen.
- **Lesbarkeit und Eingabe als Gestaltungsanforderung.** Titel, Meldung
  und Metadaten deutlich gewichten. Zustände zusätzlich mit Text/Symbol,
  nicht nur Farbe vermitteln. Auf kurzen Fenstern oder bei Zoom weder
  Fokus noch Hauptaktion hinter festen Leisten verstecken. Touchziele
  großzügig lassen, aber die kleineren Desktop-Werkzeuge nicht pauschal
  aufblähen. Thema, eigener Akzent, hoher Kontrast und reduzierte Bewegung
  gehören zum Entwurf, nicht erst zur Nacharbeit.

## 4. In kleinen Schritten umsetzen und Fehler verhindern

| Etappe                                           | Ergebnis                                                                                                                                                    | Wann sie als gelungen gilt                                                                                                                                                                                                        |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1 · Zwei Referenzflächen**                     | Aktivitäten und Bilderleiste im hellen/dunklen Theme, je Desktop und kompakt; Grundmuster für Titel, Status, Filter und Aktionen dokumentieren.             | Beim Öffnen erkennt man sofort, ob etwas zu tun ist. Bei Bilder sehen Testpersonen Treffer und aktive Filter, ohne lange nach dem ersten Foto zu suchen. Vergleichsszenen mit gleicher Bibliothek und gleichem Zustand.           |
| **2 · Prüfung und Dateinamen**                   | Das erprobte Raster auf Gruppenliste/Detail, Auswahlleiste und Dateivergleich übertragen. Erst dann alte Stile je migriertem Muster entfernen.              | Ohne Maus von Such-/Filterfeld zur ersten Gruppe, zum Zuordnen und zurück; Datei-Mehrfachauswahl mit sichtbarem Umfang, sicherer Vorschau und Fehlerrückmeldung. Anzahl, Auswahl und Fokus über Zoom und Größenwechsel identisch. |
| **3 · Karte, Einstellungen und Restbereinigung** | Freie Flächen für Karte und Medien nutzen; Einstellungen und vorhandene Dialoge an gleiche Regeln für Fokus, Fehlermeldungen, Aktionen und Themen anpassen. | Ortsfilter, Reiseentwurf, Export, Wiederherstellung und Programmeinstellungen bleiben über vorhandene Links und Kürzel nutzbar. Keine neuen UI-Abhängigkeiten nur für den neuen Stil.                                             |

**Abnahme:** Gleiches Demo-Material vor und nach jeder Etappe; 320×568,
390×844, 768×600, 1024×600 und 1440×900 als Vergleichsfenster, zusätzlich
200 % Text/Zoom und Größenwechsel bei offenem Popup. Prüfen: sichtbare
Hauptaktion, erste nutzbare Ergebniszeile, keine unbeabsichtigte horizontale
Scrollfläche (Karte selbst ausgenommen), keine visuellen Sprünge, keine
durch Leisten verdeckten Ziele. Tastatur und Screenreader, helle/dunkle
und Systemdarstellung, hoher Kontrast und eigener Akzent gehören zur Matrix.

**Tests und Messung:** Die vorhandenen [Navigations-](../../frontend/tests/workspace-navigation-flow.cjs),
[Galerie-](../../frontend/tests/windowed-gallery-flow.cjs),
[Darstellungs-](../../frontend/tests/appearance-settings-flow.cjs) und
[Prüfabläufe](../../frontend/tests/cluster-safety-flow.cjs) erhalten dieselben
inhaltlichen Erwartungen; ergänzen um öffentliche Vergleichsaufnahmen,
gezielte Resize-/Fokusprüfungen und Fehlerszenarien. Für die Referenzflächen
Aufgabenerfolg und Fehlversuche messen: Foto auffinden, Gruppe prüfen,
Filterauswahl erklären, Status und nächsten Schritt erkennen. Danach unter
laufendem Import prüfen, ob sich die Ansicht weiter flüssig bedienen lässt.
Vor Übergabe die betroffenen [README-Szenen](../screenshots/maintenance.md),
deutsche Hilfe, Browserabläufe und `./scripts/check-all.sh` abgleichen.

## 5. Frontend so organisieren, dass die Gestaltung wartbar bleibt

**Entscheidung:** Die [vorhandene React-/TypeScript-/Vite-App](../../frontend/package.json)
bleibt. Wir brauchen eine kleine gemeinsame UI-Basis im selben Projekt, kein
zweites Framework, kein separates npm-Paket und keine Umbenennung aller Ordner.
Vereinheitlicht werden Regeln und Verhalten, nicht alle Fachansichten.

### Was vergleichbare Projekte tatsächlich tun

| Referenz                                                                                                                                                                                                                                                                                                                                             | Konsequenz für Face Manager                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Grafana Saga](https://grafana.com/developers/saga) trennt Gestaltungsgrundlagen, Komponenten und wiederkehrende Bedienmuster.                                                                                                                                                                                                                       | Dieselben drei Ebenen im vorhandenen Code markieren. Kein separates Designsystem-Produkt und vorerst kein Storybook: die bestehenden Fenster-/Bildschirmtests sind der erste Katalog für echte Anwendungszustände. |
| [Mattermost Webapp Style Guide](https://github.com/mattermost/mattermost/blob/master/webapp/STYLE_GUIDE.md#styling--theming) empfiehlt komponentennahe, abgegrenzte Styles und vorhandene Theme-Variablen.                                                                                                                                           | Neue Komponentenstile neben der Komponente ablegen und über eigene Klassen begrenzen; Grundregeln und Theme bleiben global. Kein Wechsel zu Sass oder CSS-in-JS.                                                   |
| [tldraw: UI-Bausteine](https://tldraw.dev/sdk-features/ui-primitives) und [benannte Einbauplätze](https://tldraw.dev/sdk-features/ui-components); [Excalidraw: Dialog](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/components/Dialog.tsx) als Rahmen um Fachinhalt.                                                     | Standardbedienung gemeinsam lösen; Fachinhalte als normale React-Kinder einsetzen. Kein allgemeines Formularschema, kein globales Slot-Register und keine Übernahme editorbezogener Sonderlogik.                   |
| [React: Zustandsstruktur](https://react.dev/learn/choosing-the-state-structure) und [Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks#custom-hooks-let-you-share-stateful-logic-not-state-itself); [TypeScript: unterscheidbare Varianten](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions). | Ableitbare Anzeigen nicht als zweiten Zustand speichern. Ein Hook teilt Logik, nicht automatisch Daten oder HTTP-Abfragen. Neue Anzeigeverträge mit klaren Varianten statt widersprüchlicher Flags modellieren.    |

### Zuständigkeiten und erste Schnittstellen

| Eigentümer                        | Verantwortlich für                                                                                                                  | Erste Änderung am Bestand                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Theme und Basisstile**          | Farben, Flächen, Typografie, Abstand, Fokus und Bewegung; vererbt an alle Arbeitsflächen.                                           | [Theme](../../frontend/src/styles/theme.css) und [Theme-Kontext](../../frontend/src/theme/ThemeContext.tsx) behalten. Einen gemeinsamen Satz für Primär-, Sekundär-, Gefahr- und Icon-Aktionen etablieren: Heute überlagern sich Regeln aus [global.css](../../frontend/src/styles/global.css), [neon.css](../../frontend/src/styles/neon.css) und [workspace-theme.css](../../frontend/src/styles/workspace-theme.css). Pro migriertem Muster die ersetzten Regeln im selben Schritt entfernen, nachdem Desktop und WLAN geprüft sind. Bestehende Kaskadenreihenfolge nicht pauschal durch CSS-Layer ändern. |
| **Fachneutrale UI**               | Semantik, Darstellung, Tastatur, Fokus und Rückgabe des Fokus. Keine API-Abrufe, Übersetzung von Backend-Zuständen oder Fachrouten. | Bestehende gemeinsame Komponenten ausbauen: Standard-Dialograhmen auf [useModalFocus](../../frontend/src/hooks/useModalFocus.ts) und [ConfirmActionDialog](../../frontend/src/components/shared/ConfirmActionDialog.tsx) abstimmen; verankerte Hinweise nutzen die [Popup-Begrenzung](../../frontend/src/components/layout/useBoundedPanel.ts). Modale Dialoge und nichtmodale Popups bleiben unterschiedliche Bausteine. Statuszeile, Fortschritt und Platzhalter können dieselben Tokens nutzen, ohne dieselbe Komponente sein zu müssen.                                                                   |
| **Gemeinsame Bedienmuster**       | Such-/Filterleiste, Auswahlzusammenfassung, leeres Ergebnis, Teilfehler und Dialogstruktur.                                         | Die vorhandene [LibraryFilterBar](../../frontend/src/components/shared/LibraryFilterBar.tsx) in [Bildern](../../frontend/src/components/people/PeoplePage.tsx) und [Dateinamen](../../frontend/src/components/renaming/ImageRenamePage.tsx) weiterentwickeln: feste gemeinsame Teile und wenige benannte Plätze für Unterschiede. Gesichter und Karte behalten ihre eigenen Filter und Auswahlregeln. Native HTML-Elemente beibehalten, wenn sie das Verhalten bereits korrekt liefern.                                                                                                                       |
| **Fachbereiche und Datenzugriff** | Fachentscheidungen, Selektion, Datenanforderungen, verständliche Texte, erlaubte Befehle und Ergebnisziele.                         | Bestehende Fachordner als Eigentümer behalten. Neu angefasste Routen können typisierte Funktionen neben dem Fachbereich erhalten: [personBatchApi](../../frontend/src/utils/personBatchApi.ts) zeigt den Ansatz. [apiFetch und requestJson](../../frontend/src/utils/api.ts) bleiben gemeinsame Transportgrenze für Fehler- und Sperrbehandlung. Kein Komplettumbau der API-Datei.                                                                                                                                                                                                                            |

**Importregel:** App-Hülle und Fachansichten verwenden gemeinsame Muster;
gemeinsame Muster verwenden die Basis-UI; Basis-UI verwendet Tokens und
fachneutrale Browser-Hooks. Nicht in Gegenrichtung importieren. Statusdaten
und Aktionen über explizite Schnittstellen übergeben, nicht über Zugriff auf
interne Komponenten eines anderen Fachbereichs. Lokale Formular- oder
Auswahlzustände bleiben lokal; Links und Zurück-Navigation bleiben bei der
[vorhandenen Navigation](../../frontend/src/utils/navigation.ts).

### Referenzschnitt: Aktivitäten und kontextuelle Rückmeldung

1. **Daten getrennt von Darstellung.** [BackgroundTasksStatus](../../frontend/src/components/import/BackgroundTasksStatus.tsx)
   kombiniert heute Beschaffung, Aufbereitung, Befehle und Popup-Markup.
   Quellspezifische Daten dort entkoppeln, wo der erste echte zweite Verbraucher
   entsteht. Das gemeinsame Anzeigeformat folgt dem
   [Aktivitätenvertrag](activities-across-app.md#5-status-und-links-technisch-vereinheitlichen).
   Aus einem Datensatz werden Popup-Zeile und Kontextstatus abgeleitet;
   Formatierung und zulässige Aktionen dürfen nicht auseinanderlaufen.
2. **Pro Ressource ein Eigentümer.** [PhotoIndexActivity](../../frontend/src/components/import/PhotoIndexActivity.tsx)
   und [useSemanticSearchStatus](../../frontend/src/components/visual-search/useSemanticSearchStatus.ts)
   fragen denselben Modell-/Indexstatus ab. Den bestehenden
   [Daten-Hook](../../frontend/src/hooks/useApiResource.ts) bzw. seine
   [Ressourcenlogik](../../frontend/src/utils/apiResource.ts) am kleinsten
   gemeinsamen Eigentümer einsetzen und das Ergebnis teilen; zwei Aufrufe
   desselben Hooks würden weiter zwei Abrufzyklen erzeugen. Bestehende
   Aktualisierungs- und Wiederanlaufregeln vor dem Zusammenführen abgleichen.
   Veraltete Daten kennzeichnen, nicht bei jedem Nachladen durch einen
   Platzhalter ersetzen. Abgrenzung nach Bibliothek und Schutz vor verspäteten
   Antworten gehören in diesen Eigentümer, nicht in jede Ansicht.
3. **Vier Fälle getrennt behandeln.** Moduleinstieg (Route lädt), Datenlesen
   (erstmalig, leer, vorhanden, mit Teilfehler oder erneuter Abfrage),
   kurze Bedienaktion (z. B. Speichern) und Hintergrundlauf sind verschiedene
   Verträge. Nur Hintergrundlauf wird als Aktivität verfolgt. Eine erneute
   Leseabfrage darf nie automatisch einen Schreibbefehl wiederholen. Einen
   optionalen Dialog oder leere Navigation nicht mit einem globalen
   `loading`-Flag blockieren.
4. **Rückmeldung als UI, Fachlogik als Eingabe.** Die kleinste gemeinsame
   Statuszeile erhält Zustand, Text und gegebenenfalls Ziel oder Aktion.
   Gemessener Fortschritt hat Wert, Gesamtmenge und Einheit; eine unbekannte
   Gesamtmenge hat stattdessen eine benannte Phase. Neue Varianten werden
   gezielt typisiert und vollständig behandelt; unbekannte Serverzustände
   werden an der Datengrenze defensiv abgebildet, nicht als Erfolg. Keine
   flächendeckende TypeScript-Verschärfung in derselben Änderung.

### Migration und Pflege im Alltag

| Inkrement                            | Umsetzen und nachweisen                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Bilder und Aktivitäten**        | Zwei Referenzen für Tokens, Aktionen und Rückmeldung. Für denselben Modell-/Indexstatus bei geöffnetem Popup und offener Fachansicht nur einen Abrufzyklus nachweisen; bei Wiederverbindung, Bibliothekswechsel und verspäteter Antwort dürfen keine alten Aktionen auftauchen. Vergleichsaufnahmen für leere, belegte und fehlerhafte Ansichten.                                                                                            |
| **2. Dialoge und Auswahl**           | Zwei normale Dialoge mit unterschiedlichen Fachinhalten auf denselben Rahmen setzen, danach weitere passende Dialoge. Startfokus, Tab, Escape, Rückfokus und Schließen während einer Aktion prüfen; Spezialfälle (Vollbild, Picker, mehrstufige Arbeit) erst migrieren, wenn ihr Verhalten erhalten bleibt. Auswahlabläufe in Bildern, Gesichtern und Dateinamen mit unterschiedlichen Fachregeln prüfen.                                    |
| **3. Karte, Einstellungen und WLAN** | Getestete Muster dort übernehmen, wo sie passen; Kartenlayout, druckbares Reisebuch, Galerie- und LAN-spezifische Berechtigungen bleiben eigenständig. [Desktop-](../../frontend/src/main.tsx) und [WLAN-Einstieg](../../frontend/src/lan-main.tsx) laden unterschiedliche CSS-Teilmengen: Gemeinsame Komponenten dürfen keine Desktop-Styles voraussetzen.                                                                                  |
| **4. Dauerhaft absichern**           | Pro Muster Verhalten, zulässige Varianten und zwei reale Aufrufstellen dokumentieren. Neue Regeln erst automatisieren, wenn sie wiederholt verletzt werden und ein kleiner Check Mehrwert bringt. Vor Performance-Umbauten messen: parallele Statusabfragen, Aktualisierungen der aktiven Ansicht, Zeit bis zur ersten bedienbaren Ergebniszeile. Vorhandenes Lazy Loading und Fensterung der Galerie nicht für Architekturästhetik umbauen. |

**Qualitätsnachweis je Inkrement:** vorhandene [Ressourcen-Tests](../../frontend/tests/api-resource.test.cjs),
[Request-Policy-Tests](../../frontend/tests/request-policy.test.cjs),
[Aktivitäten-](../../frontend/tests/activity-notice-flow.cjs),
[Navigation-](../../frontend/tests/workspace-navigation-flow.cjs) und
[WLAN-Flows](../../frontend/tests/lan-browser-flow.cjs) dort ergänzen, wo ein
konkreter Regressionspfad fehlt. Reine Darstellungsableitung klein testen;
Fokus, Größenwechsel und die Kopplung zwischen Fachansicht und Aktivitäten
im Browser prüfen. Build für beide Einstiege, visuelle Prüfung unter Windows
und Ubuntu, plus die Abnahmematrix aus Abschnitt 4. In jedem Änderungsdiff
soll erkennbar sein, welche Doppelung entfällt und welche Fachlogik bewusst
lokal bleibt.

## 6. Bilderordner als eigene, verlinkbare Arbeitsfläche

**Einstieg:** Den vorhandenen Button „Ordner verwalten“ in **Bilder** beibehalten,
aber zur Unteransicht **Bilder → Ordner verwalten** führen (vorgeschlagen:
`#/bilder/ordner`). Kein neues Hauptnavigationsziel. In **Aktivitäten** führt
„Ordner ansehen“ direkt zur betroffenen Quelle, etwa aus „Ordner nicht erreichbar“.
Im vorhandenen Ordnerfilter kann ein Link „Ordner verwalten“ zur passenden
Auswahl führen; der Filter selbst bleibt eine reine Anzeigeeinstellung.
`Ordner öffnen` öffnet weiterhin den Dateimanager. Direktlinks verwenden die
[vorhandene Navigation](../../frontend/src/utils/navigation.ts), eine stabile
Quell-ID und, soweit verfügbar, eine stabile Ordnerreferenz statt eines absoluten
Pfads in der URL. Wenn ein Ordner nicht mehr auflösbar ist, zeigt der Link die
Quellübersicht mit einem Hinweis. Zurück erhält Filter und möglichst die
bisherige Position in Bilder.

**Ist-Stand:** [Bilder](../../frontend/src/components/people/PeoplePage.tsx)
öffnet heute einen [Dialog mit gemerkten Quellen](../../frontend/src/components/import/ImportSourcesWorkspace.tsx)
für Prüfung, Automatik und Neuverknüpfung. Das
[Entfernen einer Quelle](../../backend/services/import_sources.py) löscht deren
Verwaltungseintrag; importierte Fotos und Zuordnungen bleiben erhalten. Es
gibt dort keine Verwaltung für einen beliebig tiefen Zweig einer rekursiv
erfassten Quelle. Der vorhandene
[Ordnerfilter](../../frontend/src/components/shared/FolderFilterModal.tsx) ändert
keine Importregeln.

**„Bilder hinzufügen“ und „Ordner verwalten“ verbinden.** Das Plus in der
[Kopfleiste](../../frontend/src/components/layout/Topbar.tsx) öffnet aktuell
eine eigene [Ordnerauswahl](../../frontend/src/components/shared/FolderPickerModal.tsx);
der Knopf unter Bilder öffnet die Verwaltung. Beide wirken getrennt, obwohl
der [Import die Quelle bereits registriert](../../backend/app.py#L2910).
Die beiden Einstiege behalten ihren Zweck, führen aber in denselben Ablauf:

- **Plus → Bilder hinzufügen:** Schnellzugriff für Mehrfachauswahl und
  Drag-and-drop bleibt. Vor dem Start knapp erklären, dass die Ordner gemerkt
  werden und die Originale an Ort und Stelle bleiben. Nach dem Einreihen
  zwei konkrete Ziele anbieten: **„Import verfolgen“** für den Lauf und
  **„Ordner verwalten“** für die gerade gemerkte Quelle bzw. die Quellenliste
  bei mehreren Ordnern. Keinen automatischen Ansichtswechsel erzwingen.
- **Bilder → Ordner verwalten:** Dieselbe Ordnerauswahl über **„Ordner
  hinzufügen“** öffnen. Dort zwei eindeutige Aktionen: **„Hinzufügen und
  importieren“** oder **„Nur merken“**. Bei einer vorhandenen Quelle deren
  Status zeigen und anbieten, sie zu prüfen oder neue Bilder zu importieren.
  Automatik bleibt eine getrennte Einstellung, keine Nebenwirkung.
- Auswahl, Pfadvalidierung und Ergebnisanzeige wiederverwenden. Vorhandene
  Import- und Registrierbefehle behalten; „Nur merken“ startet keinen Import.
  Bei mehreren Ordnern nur bestätigte Erfolge melden, fehlgeschlagene Einträge
  mit Grund stehen lassen und nur diese erneut versuchen. Wenn ein Ordner
  gemerkt, aber noch kein Import eingereiht wurde, beides getrennt anzeigen.

**Ansicht:** Links ein aufklappbarer Baum aus gemerkten Quellen und Unterordnern,
rechts Details und Aktionen zum markierten Ordner. Kompakt: Liste oder Details
mit erkennbarem Rückweg. Kinder bei Bedarf laden; Treffer aus bekannten
Katalogpfaden und den letzten verfügbaren Inventurdaten als solche kennzeichnen.
Ein Offline-Ordner ist nicht leer. Pro Zweig direkt zeigen, ob er durch eine
Quelle erfasst, ausgenommen oder zusätzlich eigenständig verwaltet wird.
Filterfunktion und Quellverwaltung teilen bei Bedarf Baumzeilen und
Pfadnavigation, aber nicht ihre Zustände oder Schreibrechte.

**Fehlende Ordner bleiben verwaltbar.** Bei einer gemerkten Quelle ist
„Aus Verwaltung entfernen“ bereits heute ohne erreichbaren Datenträger
möglich. Für Unterordner muss der neue Baum den zuletzt bekannten Pfad aus
Bibliothek oder Inventur auch dann anbieten, wenn die Live-Ordnerliste leer
bleibt oder die gesamte Quelle offline ist. Den Status „Nicht erreichbar“
anzeigen, aber „Unterordner ausschließen“ nicht sperren. Gibt es keinen
gespeicherten Eintrag, kann der Nutzer den relativen Pfad unter der gewählten
Quelle eingeben. Die Vorschau zeigt den genauen Zweig; der Server prüft, dass
der Pfad innerhalb der Quelle liegt, ohne dessen Existenz vorauszusetzen.
Die Ausnahme gilt auch, wenn der Datenträger später wieder verbunden wird.
Der übergeordnete Ordner bleibt aktiv.

| Nutzerziel                                                               | Aktion und Wirkung                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Einen bewusst gemerkten Ordner nicht mehr überwachen                     | **Aus Verwaltung entfernen**: bestehende Aktion für die gewählte Quelle auf jeder Tiefe, auf der sie separat gemerkt wurde. Keine Originale, Katalogeinträge oder Zuordnungen löschen. Falls ein übergeordneter Ordner denselben Zweig weiter erfasst, das vorab anzeigen und zur passenden Ausnahme führen.                                                                                                                           |
| Einen beliebigen Unterordner nicht mehr erfassen                         | **Unterordner ausschließen**: den gewählten Zweig samt Nachkommen von der Erfassung ausnehmen; Geschwister bleiben unverändert. Eine Ausnahme hat auch bei überlappenden Quellen Vorrang, einschließlich gezielt gestarteter Importe und Wiederholungen. Ausnahmen anzeigen und **Wieder einbeziehen** ermöglichen. Bereits importierte Fotos bleiben zunächst erhalten.                                                               |
| Bereits importierte Fotos dieses Zweigs nicht mehr in Face Manager sehen | Separate, ausdrücklich benannte Aktion **Aus Bibliothek ausblenden** mit Vorschau auf betroffene Fotos und weitere Speicherorte. Reversibel ausblenden, damit Zuordnungen, Alben und Favoriten erhalten bleiben. Nicht als Folge des Ausschließens auslösen und nicht als Schleife über die bestehende [Einzelfoto-Löschung](../../backend/services/storage.py#L1629) umsetzen. Eine endgültige Bereinigung wäre eine andere Funktion. |

**Technischer Schnitt und Reihenfolge**

1. Vorhandene Quelloperationen aus dem Dialog in die Unteransicht übernehmen.
   Status und Detailziel aus den [Aktivitäten](activities-across-app.md)
   verknüpfen; keine neue Job-Engine und keine Ordnerverwaltung über WLAN
   ohne die vorhandenen Desktop-Berechtigungen.
2. Zweigausnahmen serverseitig speichern. Dieselbe Regel beim
   [Quellenabgleich](../../backend/services/source_reconciliation.py) und beim
   [rekursiven Import](../../backend/services/pipeline.py) anwenden, nicht nur
   in der Baumansicht. Pfadsegmente statt Zeichenkettenpräfix vergleichen
   (`Reise` ist nicht `Reise-alt`); Windows-/UNC-Pfade und symlinkbedingte
   Aliasfälle testen. Einschluss durch andere Quellen prüfen. Bereits eingereihte Läufe lesen die aktuelle Regel erst beim Start. Änderungen
   während einer laufenden Prüfung oder eines laufenden bzw. pausierten Imports
   werden abgelehnt, damit keine laufende Verarbeitung mit veralteten Regeln
   fortfährt. Die Oberfläche nennt den Grund. Bei Neuverknüpfung
   Ausnahmen relativ zur Quelle erhalten, ihre Wirkung vorab prüfen und
   ungeklärte Fälle in der Ansicht anzeigen.
3. Optional getrennt davon die reversible Katalogausblendung liefern.
   Nur betroffene Speicherorte ausblenden; ein Foto mit einem weiteren
   einbezogenen Speicherort bleibt sichtbar. Vor der Bestätigung Pfad,
   Umfang, Folgen und Wiederherstellung zeigen. Die Sichtbarkeitsregel
   gemeinsam für Bilder, Suche, Personen, Karte und Dateinamen anwenden;
   nicht bloß die Galeriezählung ändern.

**Abnahme:** Quelle, Kind und tiefer Nachkomme, gleichnamige Nachbarordner,
überlappende Quellen, weitere Speicherorte, verschobene und nicht erreichbare
Ordner sowie Ausschluss während eines Imports testen. Einen bereits
verschwundenen Enkelordner bei nicht erreichbarer Quelle ausschließen,
die Quelle wieder verbinden und prüfen, dass nur dieser Zweig ausgenommen
bleibt und sich wieder einbeziehen lässt. Fachansicht und
Aktivitäten müssen denselben Stand zeigen. Ein kurzes Speichern braucht nur
eine lokale Bestätigung; lang laufende Prüfung oder Neuberechnung erhält
einen Aktivitätseintrag mit Link zum Ordner. Abnahme an Demo-Daten: Originale
bleiben unverändert und beim Wiederaufnehmen bleiben die Nutzerdaten erhalten.

**Leere Fotokacheln nach extern gelöschten Dateien:** Die bereits vorhandene
[Prüfung und Bereinigung der Bildspeicherorte](../../frontend/src/components/settings/SettingsPage.tsx)
aus der Ordnerverwaltung und aus Bilddetails verlinken. Keine zweite globale
Bereinigung einführen. Zunächst den tatsächlichen Umfang des Links nennen
(„Bibliotheksweite Speicherortprüfung öffnen“); erst mit serverseitig
eingegrenzter Vorschau „Diesen Ordner prüfen“ anbieten. Eine kaputte
Vorschau allein beweist weder einen fehlenden Originalpfad noch eine
gelöschte Datei. Offline, ein weiterer Speicherort und dauerhaft fehlender
letzter Speicherort bleiben getrennte Fälle. Keine automatische Löschung;
beim letzten Speicherort die Folgen für Zuordnungen, Alben und Favoriten vor
der Bestätigung zeigen. Nach der Bereinigung die betroffenen Kacheln neu laden
und das Ergebnis in der Fachansicht und bei der zugehörigen Aktivität zeigen.

## 7. Gemeinsamer Umsetzungsnachweis

Diese Reihenfolge verbindet beide Pläne. Ein abgeschlossener Teilschnitt ist
nicht mit der vollständigen Umsetzung aller Arbeitsflächen gleichzusetzen.

| Etappe                                            | Stand dieses Schnitts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Noch offene Abnahme                                                                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Vorschläge, Ordner und Modell als Referenz** | Gruppen, Sammelvorschläge und die Reihenfolge auffälliger Gesichter verwenden dieselbe Statusabfrage. Ist ein einzelner laufender Import eindeutig der Grund für eine Wartezeit, führt der Hinweis zu dieser Importaktivität. „Mögliche Fehler“ meldet wartende und tatsächlich berechnete Prüfbereiche; die Fachansicht und Aktivitäten sind in beide Richtungen verlinkt. Ordnerausnahmen funktionieren auch bei nicht erreichbaren Pfaden. Alle drei installierbaren Modelle zeigen in der Fachansicht und in Aktivitäten dieselben Übertragungs-, Prüf- und Installationsphasen. Die Nutzungsrechte und der jeweilige Installationsweg bleiben getrennt. | Modelltransfers werden nach einem Prozessabbruch nicht automatisch fortgesetzt.                                                          |
| **2. Gemeinsame Status- und UI-Muster**           | Aktivitäten priorisiert Handlungsbedarf und laufende Aufgaben und behält während der Tastaturbedienung die Reihenfolge stabil. Ähnlichkeitssuche, Einstellungen und Aktivitäten verwenden denselben Indexzustand. Dialoge und Filter in Bilder- und Dateinamenansicht teilen Fokus- und Schließverhalten. Der Fotovergleich meldet Laden, Vorschau und Ausfall je Bild und wiederholt nur das betroffene Original. Der Sammelworkflow unterscheidet sichtbare von lediglich vorgeladenen Gesichtern. Fotolisten melden nicht bestätigte Favoritenänderungen, ohne sie als gespeichert zu zählen.                                                             | Weitere Dialoge und Ladeplätze nur bei passendem Lebenszyklus übernehmen.                                                                |
| **3. Breite und schwierige Randfälle**            | Ordnerzweige lassen sich nach Vorschau reversibel ausblenden. Fehlende Einträge lassen sich zusätzlich je Ordner und Unterordner prüfen; die Bereinigung bleibt eine getrennte, ausdrücklich bestätigte Handlung. Andere vorhandene Kopien und nicht zuverlässig erreichbare Datenträger bleiben geschützt. Sicherung, Wiederherstellung, Archivabgleich, Sammelumbenennung und Kartenexport melden ihre beobachtbaren Phasen. Kompakte Kartenfilter und WLAN haben lokalen Status und klare Rückwege. Zum Kartenexport führt ein Link zum gespeicherten Entwurf, falls es einen verifizierbaren Stand gibt; sonst zum Album.                                | Keine arbeitsflächenübergreifende Historie außerhalb der aktiven Bibliothek. Native Bedienabnahme auf Windows und Ubuntu bleibt separat. |

**Entwicklungsablauf:** Vor einem Merge in `develop`
[lokal prüfen](../../CONTRIBUTING.md#3-validate-the-change). PRs und Merges in
`develop` lösen keine automatische CI aus. Die Release-CI prüft weiterhin
Release-PRs nach `main` und den Stand vor der Veröffentlichung.
