// #321-D settings order, grouping guidance and recluster confirmation; address-bar section edits; #320 heading focus;
// #321 preselected person in the address.
const assert = require("node:assert/strict");

const SECTION_ORDER = ["darstellung", "modelle", "dateinamen", "erkennung", "updates", "daten"];

async function settingsOrder(browser, errors, newPage, webBase) {
  const page = await newPage(browser, 1440, 900, errors);
  const reclusters = [];
  try {
    await page.route("**/api/clusters/recluster", (route) => {
      reclusters.push(route.request().method());
      return route.fulfill({ status: 202, json: { scheduled: true, status: "running" } });
    });
    let libraryId;
    await page.route("**/api/maintenance/local-health", async (route) => {
      const response = await route.fetch();
      const health = await response.json();
      libraryId = health.library_id;
      await route.fulfill({
        response,
        json: {
          ...health,
          version: "/PRIVATE/photo.jpg",
          checks: {
            database: "ok",
            search: "repaired",
            imports: "repeated",
            hardware: "PRIVATE",
            PRIVATE: "ok",
          },
          log: "PRIVATE",
        },
      });
    });
    await page.goto(`${webBase}/#/einstellungen`);
    await page.getByRole("heading", { name: "Einstellungen", exact: true }).waitFor();
    await page.locator("#settings-darstellung").waitFor();
    const nav = page.getByRole("navigation", { name: "Bereiche" });
    assert.deepEqual(
      await page
        .locator(".settings-sections > .settings-group")
        .evaluateAll((nodes) => nodes.map((node) => node.id.replace("settings-", ""))),
      SECTION_ORDER,
      "The sections are not in navigation order",
    );
    const labels = await nav.getByRole("button").allTextContents();
    assert.match(labels[0], /^Darstellung$/);
    assert.equal(labels[1], "Modelle und Suche");
    assert.equal(labels[3], "Erkennung und Gruppierung");
    await nav
      .getByRole("button", { name: "Darstellung", exact: true })
      .and(page.locator('[aria-current="location"]'))
      .waitFor();
    const automatic = page.getByRole("checkbox", { name: "Automatisch optimieren" });
    const slider = page.getByRole("slider", { name: "Genauigkeit der Gruppierung" });
    await automatic.waitFor();
    assert.ok(await automatic.isChecked());
    assert.equal(await slider.count(), 0);
    const quality = page.locator(".recognition-quality");
    assert.equal(await quality.getAttribute("open"), null);
    await quality.locator("summary").press("Enter");
    await quality.locator("strong").waitFor();
    assert.equal(await quality.locator("input,select").count(), 0);
    await quality.locator("summary").press("Enter");

    const taskSearch = page.getByRole("searchbox", { name: "Einstellungen finden" });
    const findSetting = page.getByRole("button", { name: "Einstellungen finden", exact: true });
    const finder = page.getByRole("navigation", { name: "Daten und Wartung" });
    await finder.getByRole("list", { name: "Bibliothek verwalten" }).waitFor();
    await finder.getByRole("list", { name: "Suche und Diagnose" }).waitFor();
    await page.keyboard.press("Control+f");
    await taskSearch.and(page.locator(":focus")).waitFor();
    for (const [query, target] of [
      ["Dunkler Modus", "darstellung"],
      ["Sprache ändern", "settings-language"],
      ["Datumsformat", "settings-language"],
      ["decimal separator", "settings-language"],
      ["automatic updates", "updates"],
      ["Personenerkennung", "erkennung"],
      ["face detection", "modelle"],
    ]) {
      await taskSearch.fill(query);
      await page.locator(`.settings-index__targets [data-settings-target="${target}"]`).waitFor();
    }
    await page.setViewportSize({ width: 390, height: 640 });
    await findSetting.and(page.locator(":focus")).waitFor();
    await findSetting.press("Enter");
    await taskSearch.and(page.locator(":focus")).waitFor();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".settings-index input").waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await taskSearch.and(page.locator(":focus")).waitFor();
    assert.equal(await taskSearch.inputValue(), "");
    await taskSearch.fill("aehnliche Fotos");
    await taskSearch.press("ArrowDown");
    await page.locator('.settings-index [data-settings-target="modelle"]:focus').waitFor();
    await taskSearch.fill("Bildähnlichkeit herunterladen");
    await taskSearch.press("Enter");
    await page.locator("#settings-modelle h2:focus").waitFor();
    assert.match(page.url(), /#\/einstellungen\/modelle$/);
    await taskSearch.fill("Fehlerprotokoll");
    await taskSearch.press("Enter");
    await page.locator("#settings-diagnostics:focus").waitFor();
    const health = page.locator(".settings-local-health");
    await health.getByRole("listitem").filter({ hasText: "Importe" }).waitFor();
    const preview = health.locator("summary");
    await preview.press("Enter");
    const report = await health.locator("pre").innerText();
    assert.match(report, /^PeopleGallery [0-9]+\.[0-9]+\.[0-9]+/);
    assert.match(report, /Dateisuche — Automatisch repariert/);
    assert.match(report, /Hardwarebeschleunigung — Noch kein Ergebnis/);
    assert.ok(libraryId && !(await health.innerText()).includes(libraryId));
    assert.doesNotMatch(await health.innerText(), /PRIVATE/);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      health.getByRole("button", { name: "Als Text speichern" }).press("Enter"),
    ]);
    assert.equal(download.suggestedFilename(), "peoplegallery-report.txt");
    assert.equal(await require("node:fs/promises").readFile(await download.path(), "utf8"), report);
    await preview.press("Enter");
    await taskSearch.fill("Backup");
    await taskSearch.press("Enter");
    await page
      .getByRole("heading", { name: "Daten sichern und wiederherstellen" })
      .and(page.locator(":focus"))
      .waitFor();
    assert.match(page.url(), /#\/einstellungen\/sicherung$/);

    assert.equal(await taskSearch.inputValue(), "Backup");
    await taskSearch.fill("");

    // Editing the section in the address bar while on the page scrolls there (it used to be ignored).
    await page.evaluate(() => {
      location.hash = "#/einstellungen/dateinamen";
    });
    await nav
      .getByRole("button", { name: "Dateinamen", exact: true })
      .and(page.locator('[aria-current="location"]'))
      .waitFor();
    await page.waitForFunction(() => {
      const scroller = document.querySelector(".page-pane--active .page-content");
      const top =
        document.getElementById("settings-dateinamen").getBoundingClientRect().top -
        scroller.getBoundingClientRect().top;
      return top >= -2 && top < 140;
    });
    await page.evaluate(() => {
      location.hash = "#/einstellungen/daten";
    });
    await nav
      .getByRole("button", { name: "Daten und Wartung", exact: true })
      .and(page.locator('[aria-current="location"]'))
      .waitFor();

    // The recluster needs a confirmation and says how long it can take.
    await page.evaluate(() => {
      location.hash = "#/einstellungen/erkennung";
    });
    const recluster = page.getByRole("button", {
      name: "Gesichtsgruppen jetzt neu ordnen",
      exact: true,
    });
    await recluster.click();
    const dialog = page.getByRole("dialog", {
      name: "Gesichtsgruppen jetzt neu ordnen?",
      exact: true,
    });
    await dialog.waitFor();
    await dialog.getByText(/Minuten bis Stunden/).waitFor();
    assert.deepEqual(reclusters, [], "The recluster started before the confirmation");
    await dialog.getByRole("button", { name: "Abbrechen", exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
    assert.deepEqual(reclusters, []);
    await recluster.and(page.locator(":focus")).waitFor();
    await recluster.click();
    await dialog.getByRole("button", { name: "Jetzt neu ordnen", exact: true }).click();
    await page
      .getByText("Die Gesichtsgruppen werden jetzt neu geordnet.", { exact: true })
      .waitFor();
    assert.deepEqual(reclusters, ["POST"]);

    // A fresh load of a lower section highlights exactly that section, also in the compact layout.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${webBase}/#/einstellungen/daten`);
    const switcher = page.getByRole("combobox", { name: "Einstellungsbereich" });
    await switcher.waitFor();
    await page.waitForTimeout(600);
    assert.equal(
      await switcher.inputValue(),
      "daten",
      "A fresh load of #/einstellungen/daten highlights another section",
    );
    const maintenance = page.getByRole("navigation", { name: "Daten und Wartung" });
    const library = maintenance.getByRole("list", { name: "Bibliothek verwalten" });
    const analysis = maintenance.getByRole("list", { name: "Suche und Diagnose" });
    assert.ok((await library.boundingBox()).y < (await analysis.boundingBox()).y);
    await analysis.getByRole("button", { name: "Inhaltssuche" }).click();
    await page.locator("#settings-inhaltssuche:focus").waitFor();
    assert.match(page.url(), /#\/einstellungen\/inhaltssuche$/);
    assert.ok(
      (await page.locator("#settings-inhaltssuche").boundingBox()).y >=
        (await switcher.boundingBox()).y + (await switcher.boundingBox()).height,
    );
    await page.waitForFunction(
      () => document.querySelector(".settings-navigation select")?.value === "modelle",
    );
    const switcherBefore = await switcher.boundingBox();
    await page.keyboard.press("Control+f");
    await taskSearch.and(page.locator(":focus")).waitFor();
    await taskSearch.fill("existiert nicht");
    const findDialog = page.getByRole("dialog", { name: "Einstellungen finden" });
    await findDialog
      .getByRole("status")
      .getByText("Keine passende Einstellung gefunden.")
      .waitFor();
    assert.deepEqual(await switcher.boundingBox(), switcherBefore);
    await page.keyboard.press("Escape");
    assert.equal(await taskSearch.inputValue(), "", "Escape clears the search before closing");
    await taskSearch.and(page.locator(":focus")).waitFor();
    await page.keyboard.press("Escape");
    await findDialog.waitFor({ state: "hidden" });
    await findSetting.and(page.locator(":focus")).waitFor();
    await findSetting.press("Enter");
    await taskSearch.fill("Backup");
    await taskSearch.press("Enter");
    await page
      .getByRole("heading", { name: "Daten sichern und wiederherstellen" })
      .and(page.locator(":focus"))
      .waitFor();
    await findSetting.press("Enter");
    await findDialog
      .getByRole("button", { name: "Sicherung", exact: true })
      .and(page.locator(":focus"))
      .waitFor();
    assert.equal(await taskSearch.inputValue(), "Backup");
    await page.keyboard.press("Escape");
    await page.goto(`${webBase}/#/einstellungen`);
    await page.reload();
    await page.getByRole("combobox", { name: "Einstellungsbereich" }).waitFor();
    assert.equal(
      await page.getByRole("combobox", { name: "Einstellungsbereich" }).inputValue(),
      "darstellung",
    );

    // „Wie genau soll gruppiert werden?“ explains itself with „?“, also at 320 px (#321).
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`${webBase}/#/einstellungen/erkennung`);
    await page
      .getByRole("heading", { name: "Wie genau soll gruppiert werden?", exact: true })
      .waitFor();
    const precision = page.getByRole("button", {
      name: "Was bedeutet „Wie genau soll gruppiert werden?“?",
    });
    await precision.press("Enter");
    const precisionText = page.locator(`[id="${await precision.getAttribute("aria-controls")}"]`);
    await precisionText.getByText(/nur sehr ähnliche Gesichter/).waitFor();
    const precisionBox = await precisionText.boundingBox();
    assert.ok(
      precisionBox && precisionBox.x >= 0 && precisionBox.x + precisionBox.width <= 320,
      "The explanation leaves a 320 px window",
    );
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "The explanation scrolls a 320 px window sideways",
    );
    await page.keyboard.press("Escape");
    await precisionText.waitFor({ state: "hidden" });
    await automatic.press("Space");
    await slider.waitFor();
    await page.getByText(/Wenn unterschiedliche Personen in einer Gruppe landen/).waitFor();
    assert.equal(await quality.count(), 0);
    const rules = page.locator(".settings-clustering-details");
    assert.equal(await rules.getAttribute("open"), null);
    await rules.locator("summary").press("Enter");
    await rules.getByText(/Bei Unsicherheit bleibt das Gesicht/).waitFor();
    await rules.locator("summary").press("Enter");

    await slider.press("Home");
    await slider.press("ArrowRight");
    await slider.press("Tab");
    await page.locator('.settings-grouping-toggle input[aria-disabled="false"]').waitFor();
    await page.reload();
    await slider.waitFor();
    assert.equal(Number(await slider.inputValue()), 0.01);
    assert.equal(await automatic.isChecked(), false);
    await automatic.press("Space");
    await slider.waitFor({ state: "detached" });
    await page.reload();
    await automatic.waitFor();
    assert.ok(await automatic.isChecked());
    assert.equal(await slider.count(), 0);
    console.log(
      "PASS settings: Darstellung first, grouping guidance, recluster confirmation, address-bar sections and grouping explanation",
    );
  } finally {
    await page.close();
  }
}

async function headingFocus(browser, errors, newPage, webBase) {
  const page = await newPage(browser, 1440, 900, errors);
  try {
    await page.goto(`${webBase}/#/bilder`);
    await page.getByRole("heading", { name: "Bilder", exact: true }).waitFor();
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const heading = document.querySelector(".page-pane--active h1");
      heading.tabIndex = -1;
      heading.focus();
      return getComputedStyle(heading).outlineStyle;
    });
    assert.equal(outline, "none", "A programmatically focused page heading is boxed");
    // Real controls keep their visible keyboard focus ring.
    await page.getByRole("button", { name: "Hilfe", exact: true }).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert.notEqual(
      await page
        .getByRole("button", { name: "Hilfe", exact: true })
        .evaluate((button) => getComputedStyle(button).outlineStyle),
      "none",
    );
    console.log(
      "PASS accessibility: programmatic heading focus is unobtrusive, controls keep their focus ring",
    );
  } finally {
    await page.close();
  }
}

async function settingsDrafts(browser, errors, newPage, webBase) {
  const page = await newPage(browser, 390, 844, errors);
  try {
    const response = await page.request.get(`${webBase}/api/settings`);
    assert.ok(response.ok());
    const settings = {
      ...(await response.json()),
      file_log_level: "WARNING",
      file_log_level_default: "ERROR",
      filename_person_name_form: "full",
    };
    let finishWrite;
    const pending = new Promise((resolve) => {
      finishWrite = resolve;
    });
    const writes = [];
    await page.route("**/api/settings", async (route) => {
      if (route.request().method() === "PUT") {
        const changes = route.request().postDataJSON();
        // Appearance is an independent, immediate preference write.
        if (!("ui_theme" in changes)) {
          writes.push(changes);
          await pending;
        }
        if (changes.file_log_level) {
          return route.fulfill({
            status: 503,
            json: { detail: "Test: Protokoll nicht verfügbar" },
          });
        }
        Object.assign(settings, changes);
      }
      return route.fulfill({ json: settings });
    });
    const unloadWarns = async () =>
      !(await page.evaluate(() =>
        window.dispatchEvent(new Event("beforeunload", { cancelable: true })),
      ));

    await page.goto(`${webBase}/#/einstellungen/darstellung`);
    const theme = page.getByRole("radiogroup", { name: "Darstellung" });
    await theme.getByRole("radio", { name: "Hell", exact: true }).click();
    assert.equal(await unloadWarns(), false, "An immediate appearance change warns on unload");

    const nameForms = page.getByRole("group", { name: "Namensform im Dateinamen" });
    const first = nameForms.getByRole("button", { name: /^Vorname/ });
    const section = page.getByRole("combobox", { name: "Einstellungsbereich" });
    await section.selectOption("dateinamen");
    await first.click();
    const fileRules = page.locator("#settings-dateinamen");
    const saveFilename = fileRules.getByRole("button", { name: "Dateinamen-Regeln speichern" });
    const bounds = await saveFilename.boundingBox();
    assert.ok(bounds.y > 0 && bounds.y + bounds.height <= 844, "Draft action is in view");
    await fileRules.getByRole("button", { name: "Änderung verwerfen" }).press("Enter");
    await nameForms.locator('[aria-pressed="true"]:focus').waitFor();
    assert.equal(await unloadWarns(), false);
    await first.click();
    assert.equal(await unloadWarns(), true);
    const logLevel = page.getByRole("combobox", { name: "Detailgrad", exact: true });
    await logLevel.selectOption("DEBUG");
    assert.match(await section.getAttribute("aria-description"), /Dateinamen.*Diagnose/);
    await page.setViewportSize({ width: 320, height: 568 });
    const largeText = await page.addStyleTag({ content: "html { font-size: 20px !important; }" });
    for (const id of ["erkennung", "daten", "dateinamen"]) {
      await section.selectOption(id);
      const heading = page.locator(`#settings-${id} h2:focus`);
      await heading.waitFor();
      await page.waitForFunction(() => {
        const nav = document.querySelector(".settings-navigation");
        return (
          document.activeElement.getBoundingClientRect().top >=
          nav.getBoundingClientRect().bottom - 1
        );
      });
    }
    await largeText.evaluate((node) => node.remove());
    await page.setViewportSize({ width: 390, height: 844 });
    await saveFilename.click();
    await fileRules.getByRole("button", { name: "Speichern…" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Speichern…" }).count(), 1);
    finishWrite();
    await page.getByText("Einstellungen für Personennamen im Dateinamen gespeichert.").waitFor();
    assert.equal(writes.length, 1);
    assert.deepEqual(Object.keys(writes[0]).sort(), [
      "filename_person_block_separator",
      "filename_person_joiner",
      "filename_person_name_form",
    ]);
    assert.equal(await section.getAttribute("aria-description"), "Ungespeichert · Diagnose");
    assert.equal(await logLevel.inputValue(), "DEBUG");
    assert.equal(await unloadWarns(), true, "Saving filename rules cleared the log draft warning");

    const diagnostics = page.locator("#settings-diagnostics").locator("..");
    await diagnostics.getByRole("button", { name: "Detailgrad speichern" }).click();
    await diagnostics.getByRole("alert").getByText("Test: Protokoll nicht verfügbar").waitFor();
    assert.equal(await logLevel.inputValue(), "DEBUG", "Failed save discarded the draft");
    assert.equal(await unloadWarns(), true);
    await diagnostics.getByRole("button", { name: "Standard-Detailgrad wählen" }).click();
    assert.equal(await logLevel.inputValue(), "ERROR");
    assert.equal(await unloadWarns(), true, "Choosing the default persisted it prematurely");
    await diagnostics.getByRole("button", { name: "Änderung verwerfen" }).click();
    assert.equal(await logLevel.inputValue(), "WARNING", "Discard did not restore the saved value");
    await logLevel.and(page.locator(":focus")).waitFor();
    assert.equal(await unloadWarns(), false);
    console.log("PASS settings drafts: separate saves, failed save, default, discard and unload");
  } finally {
    await page.close();
  }
}

async function personAddress(browser, errors, newPage, webBase) {
  const page = await newPage(browser, 1440, 900, errors);
  try {
    const persons = await (await page.request.get(`${webBase}/api/persons`)).json();
    assert.ok(persons.length > 0, "The fixture has no person");
    const { name } = persons[0];
    await page.goto(`${webBase}/#/bilder/person/${encodeURIComponent(name)}`);
    const chip = page.locator("[data-remove-filter]").filter({ hasText: name });
    await chip.waitFor();
    await chip.click();
    await chip.waitFor({ state: "hidden" });
    assert.equal(new URL(page.url()).hash, "#/bilder", "The removed person stayed in the address");
    await page.reload();
    await page.getByRole("heading", { name: "Bilder", exact: true }).waitFor();
    await page.locator("[data-image-id]").first().waitFor();
    assert.equal(
      await page.locator("[data-remove-filter]").filter({ hasText: name }).count(),
      0,
      "A reload applied the removed person again",
    );
    console.log("PASS photos: a preselected person leaves the address with its chip");
  } finally {
    await page.close();
  }
}

module.exports = async function settingsOrderFlow(browser, errors, newPage, webBase) {
  await settingsOrder(browser, errors, newPage, webBase);
  await settingsDrafts(browser, errors, newPage, webBase);
  await headingFocus(browser, errors, newPage, webBase);
  await personAddress(browser, errors, newPage, webBase);
};
