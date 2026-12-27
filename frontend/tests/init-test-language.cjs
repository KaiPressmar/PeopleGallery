// Match the application’s bundled language initialization for standalone label tests.
const i18next = require("i18next");
module.exports = function initTestLanguage(language = "de") {
  return i18next.init({
    lng: language,
    initAsync: false,
    defaultNS: "common",
    interpolation: { escapeValue: false },
    resources: Object.fromEntries(
      ["de", "en"].map((locale) => [
        locale,
        {
          common: require(`../src/i18n/common/${locale}.json`),
          workspace: require(`../src/i18n/workspace/${locale}.json`),
          review: require(`../src/i18n/review/${locale}.json`),
          tasks: require(`../src/i18n/tasks/${locale}.json`),
        },
      ]),
    ),
  });
};
