const assert = require("node:assert/strict");

module.exports = async function renameOutcomeFlow(browser, errors, newPage, webBase) {
  for (const locale of ["de", "en"]) {
    const labels = require(`../src/i18n/tasks/${locale}.json`);
    const page = await newPage(browser, 390, 844, errors, { locale });
    const items = Array.from({ length: 18 }, (_, index) => {
      const file = `result-${index + 1}`;
      return {
        image_id: index + 1,
        location_id: index + 1,
        directory: "/fixture",
        proposed_path: `/fixture/${file} Anna.jpg`,
        path: `/fixture/${file}.jpg`,
        current_filename: `${file}.jpg`,
        proposed_filename: `${file} Anna.jpg`,
        detected_person_names: ["Anna"],
        current_suffix_person_names: [],
      };
    });
    const ordinaryErrors = items.slice(0, 13).map(({ path }) => ({ path, reason: "Write failed" }));
    const recoveryPath = "/fixture/staging/result-14.jpg";
    let applyCount = 0;
    try {
      await page.route("**/api/image-renames/count?**", (route) =>
        route.fulfill({ json: { total: items.length } }),
      );
      await page.route("**/api/image-renames?**", (route) =>
        route.fulfill({
          json: {
            items,
            offset: 0,
            limit: 25,
            total: items.length,
            has_more: false,
            available_persons: ["Anna"],
          },
        }),
      );
      await page.route("**/api/image-renames/preview", (route) =>
        route.fulfill({
          json: {
            ready_count: items.length,
            skipped_count: 0,
            items: items.map(({ path, proposed_filename }) => ({
              path,
              target_path: `/fixture/${proposed_filename}`,
              reason: null,
              source_token: "e".repeat(64),
            })),
          },
        }),
      );
      await page.route("**/api/image-renames/apply", (route) => {
        applyCount += 1;
        const { confirmed_targets: targets } = route.request().postDataJSON();
        assert.deepEqual(
          Object.keys(targets),
          items.map(({ path }) => path),
        );
        return route.fulfill({
          json: {
            errors: [
              ...ordinaryErrors,
              { path: items[13].path, reason: "Interrupted", recovery_path: recoveryPath },
            ],
            skipped: [{ path: items[14].path, reason: "source_changed" }],
            renamed: [
              {
                image_id: items[15].image_id,
                from_path: items[15].path,
                to_path: `/fixture/${items[15].proposed_filename}`,
              },
            ],
            error_count: 14,
            skipped_count: 1,
            renamed_count: 2,
          },
        });
      });

      await page.goto(`${webBase}/#/dateinamen`);
      const fileList = page.getByRole("region", { name: labels.fileList });
      const checkboxes = fileList.getByRole("checkbox");
      await checkboxes.first().waitFor();
      for (const checkbox of await checkboxes.all()) await checkbox.check();
      await page.getByRole("button", { name: labels.reviewRename, exact: true }).click();
      const preview = page.getByRole("dialog", { name: labels.reviewNames });
      const renameButton = labels.apply_other.replace("{{count, number}}", "18");
      await preview.getByRole("button", { name: renameButton, exact: true }).click();

      const outcome = page.getByRole("region", { name: labels.outcome });
      const details = outcome.getByRole("list", { name: labels.fileMessages });
      await details
        .getByRole("listitem")
        .first()
        .getByText(recoveryPath, { exact: true })
        .waitFor();
      const unavailable = labels.fileDetailsUnavailable_one.replace("{{count, number}}", "1");
      await outcome.getByText(unavailable, { exact: true }).waitFor();
      const filter = outcome.getByRole("combobox", { name: labels.fileResultFilter });
      await filter.selectOption("errors");
      assert.equal(await details.getByRole("listitem").count(), 12);
      const pages = outcome.getByRole("navigation", { name: labels.fileResultPages });
      const next = pages.getByRole("button", { name: labels.next });
      await next.press("Enter");
      await details.getByText(items[12].path, { exact: true }).waitFor();
      assert.equal(await next.getAttribute("aria-disabled"), "true");
      await next.and(page.locator(":focus")).waitFor();
      await filter.selectOption("skipped");
      await details.getByText(items[14].path, { exact: true }).waitFor();
      await filter.selectOption("renamed");
      await details.getByText(items[15].path, { exact: true }).waitFor();
      await pages.waitFor({ state: "hidden" });
      assert.equal(applyCount, 1, "Browsing results repeated the rename");
    } finally {
      await page.close();
    }
  }
  console.log("PASS filename outcome: complete pages, status filters and recovery paths in EN/DE");
};
