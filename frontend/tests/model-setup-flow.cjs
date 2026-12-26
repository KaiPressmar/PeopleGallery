const assert = require("node:assert/strict");

module.exports = async function modelSetupFlow(browser, errors, newPage, webBase) {
  await upgradeSetup(browser, errors, newPage, webBase, false, true);
  await upgradeSetup(browser, errors, newPage, webBase, false, true, true);
  await upgradeSetup(browser, errors, newPage, webBase, false);
  await upgradeSetup(browser, errors, newPage, webBase, true);
  const page = await newPage(browser, 390, 844, errors, { freshModelSetup: true });
  const actions = [];
  let faceInstalled = false;
  let opencvInstalled = false;
  let semanticInstalled = false;
  let faceOperation;
  let downloadOperation;
  let finishFace, finishDownload;
  const faceTransfer = new Promise((resolve) => {
    finishFace = resolve;
  });
  const downloadTransfer = new Promise((resolve) => {
    finishDownload = resolve;
  });
  const receipt = (operation) => ({
    id: operation.id,
    request_id: operation.request_id,
    method: operation.method,
    state: "completed",
    finished_at: new Date().toISOString(),
  });
  const semanticStatus = () => ({
    enabled: false,
    paused: false,
    indexed: 0,
    total: 0,
    unavailable: 0,
    limit: 50000,
    state: "disabled",
    model_installed: semanticInstalled,
    model_health: semanticInstalled ? "ready" : "missing",
    model_bytes: 377366538,
    encoder_version: "fixture",
  });
  try {
    await page.route("**/api/updates/check?**", (route) =>
      route.fulfill({ json: { update_available: false } }),
    );
    await page.route("**/api/images?**", (route) =>
      route.fulfill({
        json: { items: [], total: 0, offset: 0, limit: 40, has_more: false, available_persons: [] },
      }),
    );
    await page.route("**/api/setup/face-model", (route) =>
      route.fulfill({
        json: {
          installed: faceInstalled || opencvInstalled,
          opencv_installed: opencvInstalled,
          download_bytes: 42000000,
          operation: faceOperation || downloadOperation,
        },
      }),
    );
    await page.route("**/api/setup/face-model/download", async (route) => {
      assert.equal(route.request().method(), "POST");
      assert.equal(route.request().headers()["x-model-setup"], "1");
      actions.push("opencv");
      downloadOperation = {
        id: "download-fixture",
        state: "running",
        method: "download",
        phase: "downloading",
        received_bytes: 2_000_000,
        total_bytes: 8_000_000,
      };
      await downloadTransfer;
      opencvInstalled = true;
      downloadOperation = receipt(downloadOperation);
      return route.fulfill({
        json: {
          installed: true,
          opencv_installed: true,
          selected_model: "opencv",
          operation: downloadOperation,
        },
      });
    });
    await page.route("**/api/semantic-search/status", (route) =>
      route.fulfill({ json: semanticStatus() }),
    );
    await page.route("**/api/semantic-search/model/download", (route) => {
      assert.equal(route.request().method(), "POST");
      actions.push("semantic");
      semanticInstalled = true;
      return route.fulfill({ json: semanticStatus() });
    });

    await page.goto(`${webBase}/#/bilder`);
    const dialog = page.getByRole("dialog", { name: "Fotosuche einrichten", exact: true });
    await dialog.waitFor();
    if (process.env.UI_SMOKE_SCREENSHOT_DIR)
      await page.screenshot({
        animations: "disabled",
        path: process.env.UI_SMOKE_SCREENSHOT_DIR + "/setup-compact.png",
      });
    assert.deepEqual(actions, [], "Merely opening the setup must not download a model.");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await dialog.getByText("Funktionen einzeln einrichten").click();
    assert.equal(await dialog.getByRole("region").count(), 3);
    await dialog
      .getByRole("button", { name: "Fotosuche und Personen einrichten · 419 MB" })
      .waitFor();
    assert.equal(await dialog.locator('input[type="file"], a[href$=".zip"]').count(), 0);
    await dialog.getByRole("button", { name: "OpenCV herunterladen" }).click();
    const faceCard = dialog.getByRole("region", { name: "Gesichtserkennung", exact: true });
    const faceProgress = faceCard.getByRole("progressbar", { name: "Modellübertragung" });
    await faceProgress.waitFor();
    assert.equal(await faceProgress.getAttribute("value"), "25");
    downloadOperation = {
      ...downloadOperation,
      phase: "verifying",
      received_bytes: null,
      total_bytes: null,
    };
    await faceCard.getByText("Modellpaket wird geprüft …", { exact: true }).waitFor();
    assert.equal(await faceProgress.count(), 0, "Verification is not a measured transfer");
    finishDownload();
    await faceCard.getByText("Modell installiert.", { exact: true }).waitFor();
    await dialog
      .getByRole("button", { name: "Modell herunterladen und installieren", exact: true })
      .click();
    await dialog
      .getByRole("region", { name: "Fotos nach Inhalt suchen" })
      .getByRole("button", { name: "Inhaltssuche aktivieren" })
      .waitFor();
    assert.deepEqual(actions, ["opencv", "semantic"]);
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/ui-preferences") &&
        response.request().method() === "PATCH" &&
        response.ok(),
    );
    await dialog.getByRole("button", { name: "Später einrichten" }).click();
    await dialog.waitFor({ state: "hidden" });
    await saved;

    opencvInstalled = false;
    await page.addInitScript(() => {
      const fetch = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const response = await fetch(input, init);
        if (typeof input === "string" && input.endsWith("/api/setup/face-model/download")) {
          throw new TypeError("Fixture: lost download response");
        }
        return response;
      };
    });
    await page.reload();
    await page.getByRole("heading", { name: "Deine Fotos an einem Ort" }).waitFor();
    assert.equal(await dialog.count(), 0, "Explicit dismissal must persist across reloads.");
    await page.goto(`${webBase}/#/einstellungen/modelle`);
    const face = page.getByRole("region", { name: "Gesichtserkennung", exact: true });
    await face.waitFor();
    await face.getByRole("button", { name: "OpenCV herunterladen" }).waitFor();
    // Settings is already observing an idle model when a second client starts work.
    faceOperation = {
      id: "external-face",
      state: "running",
      method: "download",
      phase: "verifying",
    };
    await page.getByRole("button", { name: /^Aktivitäten(?:$| \()/ }).click();
    const panel = page.getByRole("region", { name: "Aktivitäten", exact: true });
    const external = panel.locator('[data-activity-task="model-package:external-face"]');
    await external.getByText("Modellpaket wird geprüft …", { exact: true }).waitFor();
    faceOperation = {
      ...receipt(faceOperation),
      state: "failed",
      error: "Vorherige Einrichtung abgebrochen.",
    };
    await external.getByText("Nicht abgeschlossen", { exact: true }).waitFor();
    await panel.getByRole("button", { name: "Aktivitäten schließen" }).click();

    await page.route("**/api/setup/face-model/download", async (route) => {
      const request = route.request();
      assert.equal(request.method(), "POST");
      assert.equal(request.headers()["x-model-setup"], "1");
      assert.equal(request.postData(), null);
      const requestId = request.headers()["x-model-setup-request-id"];
      assert.match(requestId, /^[0-9a-f]{32}$/);
      actions.push("face");
      faceOperation = {
        id: "face-fixture",
        request_id: requestId,
        state: "running",
        method: "download",
        phase: "downloading",
        received_bytes: 4000,
        total_bytes: 8000,
      };
      await faceTransfer;
      return route.fulfill({ json: { installed: true } });
    });
    await face.getByRole("button", { name: "OpenCV herunterladen" }).click();
    await face.getByRole("progressbar", { name: "Modellübertragung" }).waitFor();
    await face.getByRole("button", { name: "In Aktivitäten ansehen", exact: true }).click();
    const activity = panel.locator('[data-activity-task="model-package:face-fixture"]');
    await activity.and(page.locator(":focus")).waitFor();
    assert.equal(await activity.getByRole("progressbar").getAttribute("aria-valuenow"), "50");
    assert.equal(
      await activity.getByRole("link", { name: "Modelleinstellungen öffnen" }).getAttribute("href"),
      "#/einstellungen/modelle",
    );
    faceOperation = {
      ...faceOperation,
      phase: "installing",
      received_bytes: null,
      total_bytes: null,
    };
    await activity.getByText("Modell wird installiert …", { exact: true }).waitFor();
    assert.equal(await activity.getByRole("progressbar").count(), 0);
    finishFace();
    const warning = face.getByText("Die Verbindung wurde unterbrochen.", { exact: false });
    await warning.waitFor();
    const confirmed = receipt(faceOperation);
    faceInstalled = true;
    faceOperation = { ...confirmed, id: "other-receipt", request_id: "0".repeat(32) };
    const otherReceipt = panel.locator('[data-activity-task="model-package:other-receipt"]');
    await otherReceipt.getByText("Installiert", { exact: true }).waitFor();
    assert.equal(
      await warning.isVisible(),
      true,
      "An unrelated successful receipt must not hide a transfer warning.",
    );
    faceOperation = confirmed;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await warning.waitFor({ state: "hidden" });
    await face.getByText("Modell installiert.", { exact: true }).waitFor();
    await activity.getByText("Installiert", { exact: true }).waitFor();
    assert.equal(await face.locator('input[type="file"]').count(), 0);
    assert.deepEqual(actions, ["opencv", "semantic", "face"]);
    console.log(
      "PASS model setup: download-only setup, persistent dismissal and transfer recovery",
    );
  } finally {
    finishFace();
    finishDownload();
    await page.close();
  }
};

// An existing collection with the previous prompt dismissed still gets one invitation.
async function upgradeSetup(
  browser,
  errors,
  newPage,
  webBase,
  existingSearch,
  fresh = false,
  existingFace = false,
) {
  const page = await newPage(browser, 1440, 900, errors);
  const preferences = { model_setup_v2_dismissed: true };
  const enabled = new Set(fresh ? [] : existingSearch ? ["semantic"] : ["semantic", "visual"]);
  const downloads = [];
  let finish;
  const transfer = new Promise((resolve) => {
    finish = resolve;
  });
  try {
    await page.route("**/api/ui-preferences", (route) => {
      if (route.request().method() === "PATCH")
        Object.assign(preferences, route.request().postDataJSON().values);
      return route.fulfill({ json: preferences });
    });
    if (fresh) {
      await page.route("**/api/setup/face-model", (route) =>
        route.fulfill({
          json: {
            installed: false,
            migration: {
              existing: true,
              required: true,
              pending: 0,
              unavailable: 0,
              complete: false,
            },
          },
        }),
      );
      await page.goto(webBase + "/#/bilder");
      await page.getByRole("button", { name: "Fotosuche entdecken", exact: true }).press("Enter");
      const offer = page.getByRole("complementary", { name: "Fotosuche entdecken" });
      await offer.getByRole("button", { name: "Einrichten" }).click();
      await page.getByRole("dialog", { name: "Fotosuche einrichten" }).waitFor();
      await page.unroute("**/api/setup/face-model");
      await page.goto("about:blank");
    }
    let migrated = existingFace;
    let searchReady = existingSearch;
    let removed = false;
    const faceState = () => ({
      installed: migrated,
      opencv_installed: migrated,
      legacy_cleanup_available: !removed,
      migration: {
        existing: !fresh,
        required: !fresh && !migrated,
        complete: migrated,
        pending: migrated ? 0 : 123,
        unavailable: 0,
      },
    });
    await page.route("**/api/setup/face-model", (route) => route.fulfill({ json: faceState() }));
    await page.route("**/api/setup/face-model/download", (route) => {
      assert.equal(route.request().headers()["x-model-setup"], "1");
      downloads.push("face");
      migrated = true;
      return route.fulfill({ json: faceState() });
    });
    await page.route("**/api/setup/face-model/cleanup", (route) => {
      assert.equal(route.request().headers()["x-model-setup"], "1");
      assert.equal(migrated, true);
      removed = true;
      return route.fulfill({ json: faceState() });
    });
    let cleaned = false;
    for (const kind of ["visual", "semantic"]) {
      const status = () => ({
        enabled: enabled.has(kind),
        paused: false,
        indexed: 0,
        total: 85,
        unavailable: 0,
        limit: 50000,
        state: enabled.has(kind) ? "pending" : "disabled",
        shared_index: true,
        migration_required: !fresh && !migrated,
        cleanup_available: enabled.size > 0 && !cleaned,
        legacy_bytes: 14000000,
        model_kind: "siglip",
        model_installed: searchReady,
        model_health: searchReady ? "ready" : "missing",
        model_bytes: 377366538,
        encoder_version: "fixture",
      });
      await page.route(`**/api/${kind}-search/status`, (route) => {
        if (route.request().method() === "PATCH") {
          assert.deepEqual(route.request().postDataJSON(), { enabled: true });
          enabled.add(kind);
        }
        return route.fulfill({ json: status() });
      });
      if (kind === "semantic")
        await page.route("**/api/semantic-search/cleanup", (route) => {
          assert.equal(route.request().headers()["x-model-setup"], "1");
          cleaned = true;
          return route.fulfill({ json: status() });
        });
      await page.route(
        kind === "visual"
          ? "**/api/setup/visual-model/download"
          : "**/api/semantic-search/model/download",
        async (route) => {
          downloads.push(kind);
          await transfer;
          searchReady = true;
          return route.fulfill({ json: kind === "visual" ? { installed: true } : status() });
        },
      );
    }
    if (existingFace) {
      await page.addInitScript(() => localStorage.setItem("face-manager.language", "en"));
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.goto(`${webBase}/#/bilder`);
    if (fresh) {
      const setup = page.getByRole("dialog", {
        name: existingFace ? "Set up photo search" : "Fotosuche einrichten",
      });
      await setup.waitFor();
      if (process.env.UI_SMOKE_SCREENSHOT_DIR)
        await page.screenshot({
          animations: "disabled",
          path:
            process.env.UI_SMOKE_SCREENSHOT_DIR +
            (existingFace ? "/setup-search.png" : "/setup.png"),
        });
      await setup
        .getByText(
          existingFace ? /^When downloading, GitHub receives/ : /^Beim Download erhält GitHub/,
        )
        .waitFor();
      const repair = setup.getByLabel(
        existingFace
          ? "Automatically download missing files in future"
          : "Fehlende Dateien künftig automatisch laden",
      );
      assert.equal(await repair.isChecked(), false);
      const search = setup.getByRole("button", {
        name: existingFace ? "Set up photo search · 377 MB" : "Fotosuche einrichten · 377 MB",
      });
      await search.waitFor();
      if (existingFace) {
        assert.equal(await setup.getByText(/416 MB/).count(), 0);
        await search.press("Enter");
        finish();
        await setup.waitFor({ state: "hidden" });
        assert.deepEqual(downloads, ["semantic"]);
        assert.equal(enabled.size, 2);
        assert.equal(preferences.automatic_model_downloads ?? "off", "off");
        console.log("PASS setup: installed faces, one-time search only");
        return;
      }
      await repair.check();
      await setup
        .getByRole("button", { name: "Fotosuche und Personen einrichten · 416 MB" })
        .click();
      finish();
      await setup.waitFor({ state: "hidden" });
      assert.deepEqual(downloads.sort(), ["face", "semantic"]);
      assert.equal(enabled.size, 2);
      assert.equal(preferences.automatic_model_downloads, "all");
      migrated = false;
      const repaired = page.waitForResponse((response) =>
        response.url().endsWith("/api/setup/face-model/download"),
      );
      await page.reload();
      await repaired;
      assert.deepEqual(downloads.sort(), ["face", "face", "semantic"]);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(webBase + "/#/einstellungen");
      const finder = page.getByRole("button", { name: "Einstellungen finden" });
      await finder.press("Enter");
      const query = page.getByRole("searchbox", { name: "Einstellungen finden" });
      await query.fill("Automatische Downloads");
      await query.press("Enter");
      await page.locator("#model-download-policy:focus").waitFor();
      await page.evaluate(() => {
        const original = window.fetch;
        window.fetch = function (input, init) {
          if (
            init?.method === "PATCH" &&
            String(input).includes("/ui-preferences") &&
            JSON.parse(init.body).values.automatic_model_downloads === "off"
          ) {
            window.fetch = original;
            return Promise.reject(new TypeError("Fixture: unavailable preference storage"));
          }
          return original.call(window, input, init);
        };
      });
      await page.getByLabel("Fehlende Modelle beim Start laden").selectOption("off");
      await page
        .getByText(/Die Auswahl für künftige Starts konnte nicht gespeichert werden/)
        .waitFor();
      assert.equal(preferences.automatic_model_downloads, "all");
      const saved = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/ui-preferences") && response.request().method() === "PATCH",
      );
      await page.getByRole("button", { name: "Auswahl erneut speichern" }).press("Enter");
      await saved;
      assert.equal(preferences.automatic_model_downloads, "off");
      await finder.press("Enter");
      assert.equal(await query.inputValue(), "Automatische Downloads");
      await page.keyboard.press("Escape");
      migrated = false;
      await page.reload();
      await page.getByRole("button", { name: "OpenCV herunterladen" }).waitFor();
      assert.equal(downloads.length, 3);
      console.log("PASS automatic setup: both modes, missing files only on restart, opt out");
      return;
    }
    const trigger = page.getByRole("button", { name: "Modelle aktualisieren", exact: true });
    const dialog = page.getByRole("complementary", { name: "Modelle aktualisieren" });
    assert.equal(await dialog.count(), 0, "Resting notification must leave photos unobscured");
    await trigger.press("Enter");
    await dialog.getByText(existingSearch ? /39 MB/ : /416 MB/).waitFor();
    assert.deepEqual(downloads, []);
    await page.keyboard.press("Escape");
    await trigger.and(page.locator(":focus")).waitFor();
    await trigger.press("Enter");
    assert.equal(await dialog.getByText("Alte Gesichtsmodelle entfernen").count(), 0);
    await dialog.getByRole("button", { name: "Später" }).click();
    await dialog.waitFor({ state: "hidden" });
    assert.notEqual(preferences.model_setup_v3_dismissed, true);
    await page.reload();
    await trigger.press("Enter");
    await dialog.getByRole("button", { name: "Automatisch aktualisieren" }).click();
    if (existingSearch) {
      await dialog.waitFor({ state: "hidden" });
      assert.deepEqual(downloads, ["face"]);
      assert.equal(preferences.automatic_model_downloads ?? "off", "off");
      assert.equal(enabled.size, 1);
      console.log("PASS upgrade: verified SigLIP reused for both searches");
      return;
    }
    await dialog.getByRole("button", { name: "Ausblenden" }).click();
    await dialog.waitFor({ state: "hidden" });
    finish();
    await page.goto(`${webBase}/#/einstellungen/modelle`);
    await page.getByText("Beide Suchen sind aktiviert").waitFor();
    assert.deepEqual(downloads.sort(), ["face", "semantic"]);
    assert.equal(enabled.size, 2);
    for (const label of ["Alte Gesichtsmodelle entfernen", "Alte Suchdaten entfernen"]) {
      const button = page.getByRole("button", { name: label });
      await button.click();
      await page.getByRole("button", { name: "Abbrechen", exact: true }).click();
      assert.equal(label === "Alte Gesichtsmodelle entfernen" ? removed : cleaned, false);
      await button.click();
      await page.getByRole("button", { name: "Jetzt entfernen", exact: true }).click();
      await button.waitFor({ state: "hidden" });
    }
    assert.ok(removed && cleaned);
    assert.equal(await page.getByRole("button", { name: "Bildindex löschen" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Inhaltsindex löschen" }).count(), 0);
    console.log(
      "PASS upgrade: session deferral, explicit combined migration, shared index and confirmed cleanup",
    );
  } finally {
    finish();
    await page.close();
  }
}
