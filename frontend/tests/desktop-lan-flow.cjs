const assert = require("node:assert/strict");

module.exports = async function desktopLanFlow(browser, errors, newPage, webBase) {
  const page = await newPage(browser, 390, 844, errors);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const network = {
    available: true,
    active: false,
    networkId: "private-network",
    networkLabel: "Home Wi-Fi",
    setupAvailable: true,
    public: false,
  };
  let status = { ...network, public: true };
  let failSetup = true;
  const calls = [];
  const invitation = (target, version = "current") => ({
    url: `https://example.test/connection#${version}`,
    target,
    expiresAt,
  });

  try {
    await page.exposeFunction("testLanControl", (command, payload) => {
      if (command === "status") return status;
      calls.push({ command, payload });
      if (command === "start") {
        if (failSetup && payload.setup) {
          failSetup = false;
          return { available: true, active: false, error: "setupFailed" };
        }
        const { people, locations, favorites, photoIds } = payload.options;
        status = {
          available: true,
          active: true,
          expiresAt,
          permissions: {
            people,
            locations,
            favorites,
            restricted: Boolean(photoIds),
            count: photoIds?.length ?? 0,
          },
          invitation: invitation(payload.target),
        };
      } else if (command === "invite") {
        status = { ...status, invitation: invitation(payload.target, "replacement") };
      } else if (command === "stop") {
        status = network;
        return { available: true, active: false };
      }
      return status;
    });
    await page.addInitScript(() => {
      window.pywebview = { api: { lan_access: (...args) => window.testLanControl(...args) } };
    });

    await page.goto(`${webBase}/#/bilder`);
    const { library_id: libraryId } = await (
      await page.request.get(webBase + "/api/library-identity")
    ).json();
    const toolbar = page.locator(".lan-access-trigger");
    const dialog = page.getByRole("dialog", { name: "Auf anderem Gerät öffnen" });
    const trust = dialog.getByRole("checkbox", { name: "Ich vertraue diesem Netzwerk" });
    const start = dialog.getByRole("button", { name: "Freigabe starten" });
    const stop = dialog.getByRole("button", { name: "Freigabe beenden" });
    const link = dialog.getByRole("textbox", { name: "Einladungslink" });
    await toolbar.click();
    await dialog.getByText(/^In öffentlichen Netzwerken ist keine Freigabe möglich/).waitFor();
    assert.equal(await start.count(), 0);
    await page.keyboard.press("Escape");
    await toolbar.and(page.locator(":focus")).waitFor();

    status = { ...network, blocked: true };
    await toolbar.click();
    await dialog
      .getByRole("alert")
      .filter({ hasText: /Windows blockiert/ })
      .waitFor();
    assert.equal(await start.count(), 0);
    await page.keyboard.press("Escape");
    status = network;
    await toolbar.click();
    await trust.waitFor();
    assert.equal(await start.isDisabled(), true);
    await dialog.getByText("Gesamte Fotobibliothek", { exact: true }).waitFor();
    await trust.check();
    status = { ...network, networkId: "other-network", networkLabel: "Other private Wi-Fi" };
    await dialog.getByText(/Other private Wi-Fi/).waitFor();
    assert.equal(await trust.isChecked(), false, "Trust must not carry over to another network");
    assert.equal(await start.isDisabled(), true);
    await trust.check();
    const setup = dialog.getByRole("checkbox", { name: /vorübergehende Erlaubnis/ });
    assert.equal(await setup.isChecked(), true);
    await start.click();
    assert.match(
      await dialog.getByRole("alert").innerText(),
      /vorübergehenden Zugriff nicht erlaubt/,
    );
    assert.deepEqual(calls.at(-1), {
      command: "start",
      payload: {
        libraryId,
        target: "#/bilder",
        networkId: "other-network",
        setup: true,
        options: { people: false, locations: false, favorites: false, minutes: 30 },
      },
    });
    await setup.uncheck();
    await start.click();
    await link.waitFor();
    await dialog.getByText("Schreibgeschützter Zugriff.", { exact: true }).waitFor();
    status = { ...status, invitation: invitation("#/weltkarte", "unrelated") };
    await link.waitFor({ state: "hidden" });
    await dialog.getByRole("button", { name: "Einladung für diese Ansicht ersetzen" }).click();
    await link.waitFor();
    assert.equal(await link.inputValue(), invitation("#/bilder", "replacement").url);
    await stop.click();
    await trust.waitFor();
    assert.equal(await trust.isChecked(), false, "Every new session requires explicit trust");
    await page.keyboard.press("Escape");

    const cards = page.locator("[data-image-id]");
    await cards.nth(1).waitFor();
    const first = cards.first();
    const photoId = Number(await first.getAttribute("data-image-id"));
    await first.getByRole("button", { name: /in Galerie öffnen$/ }).click();
    const gallery = page.getByRole("dialog", { name: "Bildansicht" });
    await gallery.getByRole("button", { name: "Bilddetails" }).click();
    const sharePhoto = gallery.getByRole("button", { name: "Auf anderem Gerät öffnen" });
    await sharePhoto.click();
    assert.equal(
      await dialog.getByRole("radio", { name: "Nur das ausgewählte Foto" }).isChecked(),
      true,
    );
    await dialog.getByRole("combobox", { name: "Dauer der Freigabe" }).selectOption("15");
    await setup.uncheck();
    await trust.check();
    await start.click();
    await link.waitFor();
    assert.deepEqual(calls.at(-1).payload, {
      libraryId,
      target: `#/bilder/foto/${photoId}`,
      networkId: network.networkId,
      setup: false,
      options: {
        people: false,
        locations: false,
        favorites: false,
        photoIds: [photoId],
        minutes: 15,
      },
    });
    await page.keyboard.press("Escape");
    await sharePhoto.and(page.locator(":focus")).waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await gallery.waitFor({ state: "hidden" });

    await page.getByRole("button", { name: "Fotos auswählen", exact: true }).click();
    for (const card of [first, cards.nth(1)]) {
      await card.getByRole("button", { name: / auswählen$/ }).click();
    }
    const selection = page.getByRole("group", { name: "Fotoauswahl", exact: true });
    const more = selection.getByRole("button", { name: "Mehr", exact: true });
    await more.click();
    await selection.getByRole("button", { name: "Auf anderem Gerät öffnen" }).click();
    await dialog.getByText(/^Die aktive Freigabe gilt für einen anderen Bereich/).waitFor();
    assert.equal(await link.count(), 0, "A different selection must not show the active QR");
    await stop.click();
    await trust.waitFor();
    assert.equal(
      await dialog.getByRole("radio", { name: "Nur die 2 ausgewählten Fotos" }).isChecked(),
      true,
    );
    await dialog.getByRole("radio", { name: "Gesamte Fotobibliothek" }).check();
    await dialog.getByRole("checkbox", { name: "Änderungen an Favoriten erlauben" }).check();
    await trust.check();
    await start.click();
    await link.waitFor();
    assert.deepEqual(calls.at(-1).payload.options, {
      people: false,
      locations: false,
      favorites: true,
      minutes: 30,
    });
    await stop.click();
    await trust.waitFor();
    await page.keyboard.press("Escape");
    await more.and(page.locator(":focus")).waitFor();
    await page.goto(webBase + "/?desktopLanguage=en#/weltkarte");
    await page
      .getByRole("group", { name: "Map view" })
      .getByRole("button", { name: "Photos", exact: true })
      .click();
    await page.getByRole("button", { name: "Select photos", exact: true }).click();
    const mapGallery = page.getByRole("dialog", { name: "Photos in the map selection" });
    const mapShare = mapGallery.getByRole("button", { name: "Open on another device" });
    assert.equal(await mapShare.isDisabled(), true);
    const tile = mapGallery.locator(".gps-page__photo-tile").first();
    await tile.getByRole("checkbox").check();
    const marked = Number(await tile.getAttribute("data-image-id"));
    await mapShare.click();
    const english = page.getByRole("dialog", { name: "Open on another device" });
    const mapTrust = english.getByRole("checkbox", { name: "I trust this network" });
    await mapTrust.check();
    await english.getByRole("button", { name: "Start sharing" }).click();
    await english.getByRole("button", { name: "Stop sharing" }).waitFor();
    assert.deepEqual(calls.at(-1).payload.options.photoIds, [marked]);
    assert.equal(calls.at(-1).payload.target, "#/bilder");
    await english.getByRole("button", { name: "Stop sharing" }).click();
    // Escape is disabled until the desktop bridge finishes stopping and refreshes the network.
    await mapTrust.and(page.locator(":enabled")).waitFor();
    assert.equal(await mapTrust.isChecked(), false, "Stopping map sharing must reset trust");
    await page.keyboard.press("Escape");
    await english.waitFor({ state: "hidden" });
    await mapShare.and(page.locator(":focus")).waitFor();
    console.log("PASS desktop sharing: trust, read-only defaults, photo and selection scopes");
  } finally {
    await page.close();
  }
};
