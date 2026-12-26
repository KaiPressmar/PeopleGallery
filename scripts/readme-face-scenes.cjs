/** Capture the photo-level face editor without committing an assignment or changing a face box. */
module.exports = function faceScenes({ newPage, open, capture, DESKTOP, COMPACT, fixture }) {
  async function openEditor(browser, { light = false, group = "eileen-open-0" } = {}) {
    const page = await newPage(browser, light ? COMPACT : DESKTOP);
    if (light) {
      // Keep other screenshot scenes on their original theme. Use the actual light
      // styles without persisting an appearance change to the shared fixture.
      await page.emulateMedia({ colorScheme: "light" });
      await page.route("**/api/settings", async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...(await response.json()), ui_theme: "system" } });
      });
    }
    await open(page, "#/bilder");
    const filename = fixture.group_photos[group][0];
    const search = page.getByRole("searchbox", { name: "Fotos suchen", exact: true });
    await search.fill(filename);
    await search.press("Enter");
    const card = page.locator(`[data-image-id="${fixture.photos[filename]}"]`);
    let surface = card;
    if (light) {
      await page.locator('html[data-color-scheme="light"]').waitFor({ state: "attached" });
    } else {
      await card.locator(".image-gallery-card__open").click({ position: { x: 8, y: 8 } });
      surface = page.getByRole("dialog", { name: "Bildansicht" });
    }
    await surface.locator(".hologram-label").first().click();
    const editor = page.getByRole("dialog", { name: "Dieses Gesicht bearbeiten" });
    await editor.getByRole("combobox").waitFor();
    return { page, editor };
  }

  return {
    async "face-assignment"(browser) {
      const { page } = await openEditor(browser);
      await capture(page, "face-assignment");
    },
    async "face-assignment-light"(browser) {
      const { page } = await openEditor(browser, { light: true });
      await capture(page, "face-assignment-light");
    },
    async "face-correction"(browser) {
      const { page, editor } = await openEditor(browser, { group: "grace-1" });
      await editor.getByRole("button", { name: "Rahmen bearbeiten" }).click();
      const frame = page.getByRole("dialog", { name: "Gesichtsrahmen bearbeiten" });
      await frame.locator(".manual-face-rectangle").waitFor();
      await capture(page, "face-correction");
    },
  };
};
