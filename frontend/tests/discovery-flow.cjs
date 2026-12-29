const assert = require("node:assert/strict");
module.exports = async function discovery(browser, errors, newPage, webBase) {
  const page = await newPage(browser, 1280, 800, errors);
  try {
    await page.goto(webBase + "/#/bilder");
    const start = page.getByRole("button", { name: "Entdecken", exact: true });
    const search = page.getByRole("searchbox", { name: "Fotos suchen" });
    await search.fill("Zeig mir meine fünf besten Bilder ohne Screenshots");
    await search.press("Shift+Enter");
    await page.getByText("Erkannt", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Treffer dieser Seite öffnen (5)" }).waitFor();
    await page.getByRole("button", { name: "Analyse pausieren" }).click();
    await page.getByRole("button", { name: "Analyse fortsetzen" }).waitFor();
    await page.getByRole("checkbox", { name: "Nur Dateiname" }).check();
    await page.getByText("Keine Treffer", { exact: false }).first().waitFor();
    await page.keyboard.press("Escape");
    await search.clear();
    await start.click();
    await page.getByRole("button", { name: "Analyse fortsetzen" }).click();
    await page.getByRole("button", { name: "Analyse pausieren" }).waitFor();
    const photos = page.locator(".discover__image");
    await photos.first().waitFor();
    await photos.first().click();
    await page.getByRole("button", { name: "Bevorzugen", exact: true }).click();
    await photos.filter({ hasText: "Bevorzugt" }).first().waitFor();
    await page.getByLabel("Bildquelle", { exact: true }).selectOption("highlights");
    await page.getByLabel("Maximale Anzahl Highlights").selectOption("5");
    await page.getByRole("button", { name: "Treffer dieser Seite öffnen (5)" }).waitFor();
    await page.getByRole("button", { name: "Smartes Album speichern", exact: true }).click();
    await page.getByText("Smartes Album gespeichert", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await start.click();
    await photos.first().waitFor();
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole("button", { name: "Filter & smarte Alben" }).click();
    await page.getByRole("button", { name: /^Gespeicherte Suche/ }).waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    await page.keyboard.press("Escape");
    await photos.first().waitFor();
    await page.locator(".discover__tile input").first().check();
    await page.getByRole("button", { name: "Auswahl öffnen (1)" }).click();
    await page.locator("[data-image-id]").first().waitFor();
    await page.waitForFunction(() => document.querySelectorAll("[data-image-id]").length === 1);
    console.log(
      "PASS discovery: preference, highlights, saved search, narrow filters and exact transfer",
    );
  } finally {
    await page.close();
  }
};
