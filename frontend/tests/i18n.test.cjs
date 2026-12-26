const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const i18next = require("i18next");
const load = require("./load-typescript.cjs");
const { preference, resolveLocale } = load("src/i18n/locale.ts");

test("unsupported preferences use system languages, then English", () => {
  assert.equal(resolveLocale(preference(null), ["fr", "de-AT"]), "de-AT");
  assert.equal(resolveLocale(preference("invalid"), ["bad_tag", "fr"]), "en");
  assert.equal(resolveLocale("en", ["de-DE", "en-GB"]), "en-GB");
  assert.equal(resolveLocale("de", ["en"]), "de");
});

function signature(value) {
  if (typeof value === "string")
    return [...value.matchAll(/{{\s*([^,}\s]+)/g)].map((match) => match[1]).sort();
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, signature(entry)]));
}

test("all bundled catalogs have the same keys and interpolation parameters without fallback", () => {
  const root = path.join(__dirname, "../src/i18n");
  for (const dir of fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())) {
    const read = (language) => require(path.join(root, dir.name, language + ".json"));
    assert.deepEqual(signature(read("de")), signature(read("en")), dir.name);
  }
});

test("photo counts use the selected language and grouping", () => {
  const i18n = i18next.createInstance();
  i18n.init({
    initAsync: false,
    fallbackLng: false,
    resources: {
      de: { translation: require("../src/i18n/map/de.json") },
      en: { translation: require("../src/i18n/map/en.json") },
    },
  });
  for (const [lng, expected] of [
    ["de", ["0 Fotos", "1 Foto", "2 Fotos", "12.345 Fotos"]],
    ["en", ["0 photos", "1 photo", "2 photos", "12,345 photos"]],
  ]) {
    assert.deepEqual(
      [0, 1, 2, 12345].map((count) => i18n.t("photoCount", { lng, count })),
      expected,
    );
  }
});
