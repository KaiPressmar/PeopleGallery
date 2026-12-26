const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { existsSync, mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium, devices } = require("playwright");

const root = resolve(__dirname, "../..");
const python = process.env.PYTHON_BIN || join(root, "backend/.venv/bin/python");

async function retry(check, timeout = 12000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await delay(100);
  }
  throw new Error("Timed out waiting for the WLAN workflow");
}

async function main() {
  const tmp = mkdtempSync(join(tmpdir(), "face-manager-wlan-test."));
  let browser;
  let fixture;
  try {
    const data = join(tmp, "data");
    const ready = join(tmp, "ready");
    execFileSync(python, ["scripts/ui-fixture.py", data], { cwd: root, stdio: "inherit" });
    fixture = spawn(python, ["-m", "scripts.lan-ui-fixture", ready], {
      cwd: root,
      env: { ...process.env, FACE_MANAGER_DATA_DIR: data },
      stdio: "inherit",
    });
    const origin = await retry(async () => {
      if (fixture.exitCode !== null) throw new Error(`WLAN fixture exited (${fixture.exitCode})`);
      if (!existsSync(ready)) return null;
      const url = readFileSync(ready, "ascii");
      return (await fetch(`${url}/_test/lan/status`).catch(() => null))?.ok ? url : null;
    });
    const control = async (command, method = "POST", options) => {
      const response = await fetch(`${origin}/_test/lan/${command}`, {
        method,
        ...(options && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(options),
        }),
      });
      assert.equal(response.status, 200);
      return response.json();
    };
    browser = await chromium.launch({ args: ["--no-proxy-server"] });
    const first = await browser.newPage({ locale: "de-DE", ...devices["Pixel 7"] });
    const second = await browser.newPage({
      locale: "de-DE",
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    for (const page of [first, second]) page.on("pageerror", (error) => errors.push(error.message));

    async function approve(page) {
      try {
        await page.getByRole("heading", { name: "Gerät am Computer bestätigen" }).waitFor();
      } catch (error) {
        throw new Error(
          `Phone did not ask for approval: ${await page.locator("main").textContent({ timeout: 1_000 })}`,
          {
            cause: error,
          },
        );
      }
      assert(!page.url().includes("einladung="));
      assert.equal(
        await page.evaluate(() =>
          [localStorage, sessionStorage].some((storage) =>
            Object.values(storage).some((value) => /einladung=|resumeToken|[\w-]{43}/.test(value)),
          ),
        ),
        false,
      );
      const pending = await retry(async () => (await control("status", "GET")).pending?.[0]);
      await page.getByLabel(`Vergleichscode ${pending.code}`).waitFor();
      await control(`approve/${pending.id}`);
      await page.getByText("Über WLAN verbunden").waitFor();
    }
    async function pair(page, url) {
      await page.goto(url);
      await approve(page);
    }

    const opening = await control("start");
    assert(opening.invitation, opening.error || "Missing WLAN invitation");
    await pair(first, opening.invitation.url);
    await first.getByRole("heading", { name: "Bilder", exact: true }).waitFor();
    await first.locator(".lan-photo-preview img").first().waitFor();
    await first.waitForFunction(
      () => document.querySelector(".lan-photo-preview img")?.naturalWidth > 0,
    );

    const favorite = first.getByRole("button", { name: /^Favorit:/ }).first();
    const photoName = (await favorite.getAttribute("aria-label")).replace("Favorit: ", "");
    await favorite.tap();
    await first.waitForFunction(
      (name) =>
        Array.from(document.querySelectorAll("button")).some(
          (button) =>
            button.getAttribute("aria-label") === `Favorit: ${name}` &&
            button.getAttribute("aria-pressed") === "true",
        ),
      photoName,
    );
    await retry(async () => {
      const filters = new URLSearchParams({ all_photos: "true", search: photoName });
      const result = await fetch(`${origin}/desktop/api/images?${filters}`);
      const body = await result.json();
      return body.items?.some((photo) => photo.filename === photoName && photo.is_favorite);
    });

    const firstDevice = (await control("status", "GET")).devices[0];
    const secondInvite = await control("invite");
    await pair(second, secondInvite.invitation.url);
    await second.getByRole("combobox", { name: "Sprache" }).selectOption("en");
    await first.getByRole("heading", { name: "Bilder", exact: true }).waitFor();
    await second.getByRole("heading", { name: "World map" }).waitFor();
    assert.equal((await control("status", "GET")).devices.length, 2);

    await first.getByRole("link", { name: "Personen", exact: true }).click();
    await first.locator('.lan-person-list a[href="#/gesichter-pruefen/person/1"]').click();
    const profile = first.getByRole("heading", { name: /^Anna\b/ });
    await profile.waitFor();
    const profilePhoto = first.locator(".lan-photo-link").first();
    await profilePhoto.click();
    const backToProfile = first.getByRole("link", { name: "Zum Profil", exact: true });
    const preview = first.getByRole("img", { name: "Fotovorschau", exact: true });
    await preview.waitFor();
    assert(await backToProfile.evaluate((link) => document.activeElement === link));
    const profileViewer = new URL(first.url()).hash;
    assert.match(profileViewer, /^#\/gesichter-pruefen\/person\/1\/foto\/\d+$/);
    await first.goBack();
    await profile.waitFor();
    assert(await profilePhoto.evaluate((button) => document.activeElement === button));
    await profilePhoto.click();
    await first.getByRole("link", { name: "Nächstes Foto", exact: true }).click();
    assert.notEqual(new URL(first.url()).hash, profileViewer);
    assert.equal(await backToProfile.getAttribute("href"), "#/gesichter-pruefen/person/1");
    await backToProfile.click();
    await profile.waitFor();

    await first.evaluate((id) => {
      location.hash = `#/bilder/foto/${id}`;
    }, profileViewer.split("/").at(-1));
    await first.getByRole("link", { name: "Zur Übersicht", exact: true }).waitFor();
    await preview.waitFor();

    await first.evaluate((hash) => {
      location.hash = hash;
    }, profileViewer);
    await backToProfile.waitFor();
    await preview.waitFor();
    await control(`revoke/${firstDevice.id}`);
    const accessEnded = first.getByRole("heading", { name: "WLAN-Zugriff beendet" });
    await accessEnded.waitFor();
    assert.equal(await first.locator(".lan-photo-preview img").count(), 0);
    await first.reload();
    await accessEnded.waitFor();
    assert.equal(new URL(first.url()).hash, profileViewer);
    assert.equal(await preview.count(), 0);
    assert.equal(await backToProfile.count(), 0);
    await first.goBack();
    await accessEnded.waitFor();
    await second.getByRole("heading", { name: "World map" }).waitFor();
    assert.equal((await control("status", "GET")).devices.length, 1);
    await second.getByRole("button", { name: "Disconnect" }).click();
    await second.getByRole("heading", { name: "Wi-Fi access ended" }).waitFor();
    assert.equal((await control("stop")).active, false);

    const shared = await control("start?target=%23%2Fweltkarte", "POST", {
      photoIds: [Number(profileViewer.split("/").at(-1))],
    });
    assert(shared.invitation, shared.error || "Missing restricted WLAN invitation");
    const restricted = await browser.newPage({ locale: "de-DE", ...devices["Pixel 7"] });
    restricted.on("pageerror", (error) => errors.push(error.message));
    await restricted.addInitScript(() => {
      const nativeTransport = window.WebTransport;
      window.WebTransport = function () {
        throw new Error("Network temporarily unavailable");
      };
      window.restoreTransport = () => {
        window.WebTransport = nativeTransport;
      };
    });
    await restricted.goto(shared.invitation.url);
    await restricted
      .getByRole("heading", { name: "Verbindung zum Computer nicht möglich" })
      .waitFor();
    await restricted.evaluate(() => window.restoreTransport());
    await restricted.getByRole("button", { name: "Erneut versuchen" }).click();
    await approve(restricted);
    await restricted.getByText("1 freigegebenes Foto", { exact: true }).waitFor();
    const restrictedHeading = restricted.getByRole("heading", { name: "Bilder", exact: true });
    await restrictedHeading.waitFor();
    await restricted.locator(".lan-photo-link").first().waitFor();
    assert.equal(await restricted.locator(".lan-photo-link").count(), 1);
    assert.equal(await restricted.getByRole("link", { name: /Personen|Weltkarte/ }).count(), 0);
    assert.equal(await restricted.getByRole("button", { name: /^Favorit:/ }).count(), 0);
    await restricted.evaluate(() => {
      location.hash = "#/gesichter-pruefen/person/1";
    });
    await restricted.waitForFunction(() => location.hash === "#/bilder");
    await restricted.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
    );
    await restrictedHeading.waitFor({ state: "hidden" });
    await restricted.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
    );
    await restrictedHeading.waitFor();
    await control("stop");
    await restricted.getByRole("heading", { name: "WLAN-Zugriff beendet" }).waitFor();
    // A replacement invitation in the same tab can use a new listener port.
    const replacement = await control("start");
    assert(replacement.invitation);
    await pair(first, replacement.invitation.url);
    const endpoint = new URL(replacement.invitation.url);
    const params = new URLSearchParams(endpoint.hash.slice(1));
    const policies = await first
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .evaluateAll((nodes) => nodes.map((node) => node.content));
    assert(policies.includes(`connect-src https://${params.get("host")}:${params.get("port")}`));
    await control("stop");
    await accessEnded.waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS WLAN browser: two approvals, profile viewer and direct links, desktop favorite, revoke and stop",
    );
  } finally {
    if (browser) await browser.close();
    if (fixture && fixture.exitCode === null) {
      fixture.kill("SIGTERM");
      await Promise.race([new Promise((resolve) => fixture.once("exit", resolve)), delay(3000)]);
      if (fixture.exitCode === null) fixture.kill("SIGKILL");
    }
    rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
