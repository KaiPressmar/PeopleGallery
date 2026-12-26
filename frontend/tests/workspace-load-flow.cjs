const assert = require("node:assert/strict");

module.exports = async function workspaceLoadFlow(browser, errors, newPage, webBase) {
  const failures = [];
  const page = await newPage(browser, 1366, 768, failures);
  try {
    const moduleUrl = /\/renaming\/ImageRenamePage\.tsx(?:\?.*)?$/;
    await page.route(moduleUrl, (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'throw new Error("fixture workspace unavailable");',
      }),
    );
    await page.goto(webBase + "/#/dateinamen");
    const alert = page.locator(".page-error");
    await alert.getByText(/ungespeicherte Änderungen/).waitFor();
    assert.match(await alert.locator("code").textContent(), /fixture workspace unavailable/);
    await page.unroute(moduleUrl);
    await alert.getByRole("button", { name: "Anwendung neu laden" }).click();
    await page.getByRole("heading", { name: "Dateinamen", exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, "#/dateinamen");
  } finally {
    await page.close();
    errors.push(
      ...failures.filter(
        (message) =>
          !/fixture workspace unavailable|The above error occurred in (?:one of your React components|the <Lazy> component)/.test(
            message,
          ),
      ),
    );
  }
};
