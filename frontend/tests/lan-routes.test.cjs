const assert = require("node:assert/strict");
const test = require("node:test");
const loadTypeScript = require("./load-typescript.cjs");

const { allowedRoute, parseRoute, profilePath, workspacePath } = loadTypeScript(
  "src/components/lan/lanRoutes.ts",
);

test("a profile viewer derives its origin from the route without in-memory state", () => {
  const route = parseRoute("#/gesichter-pruefen/person/12/foto/34");
  assert.deepEqual(route, { area: "people", person: 12, photo: 34 });
  assert.equal(workspacePath(route), profilePath(12));
});

test("disabled sections cannot be opened through a manually entered address", () => {
  const permissions = {
    people: false,
    locations: false,
    favorites: false,
    restricted: true,
    count: 1,
  };
  for (const hash of [
    "#/weltkarte",
    "#/weltkarte/foto/34",
    "#/gesichter-pruefen/verzeichnis",
    "#/gesichter-pruefen/person/12/foto/34",
  ]) {
    assert.deepEqual(allowedRoute(parseRoute(hash), permissions), { area: "photos" });
  }
  const direct = parseRoute("#/bilder/foto/34");
  assert.equal(allowedRoute(direct, permissions), direct);
});

test("direct photo links do not require a profile origin", () => {
  for (const [hash, area] of [
    ["#/bilder", "photos"],
    ["#/weltkarte", "map"],
  ]) {
    const route = parseRoute(`${hash}/foto/34`);
    assert.deepEqual(route, { area, photo: 34 });
    assert.equal(workspacePath(route), hash);
  }
});

test("a profile viewer rejects invalid or unsafe route IDs", () => {
  for (const person of ["0", "-1", "9007199254740992", "%31", "https:"]) {
    const route = parseRoute(`#/gesichter-pruefen/person/${person}/foto/34`);
    assert.equal(route.photo, undefined);
    assert.equal(workspacePath(route), "#/gesichter-pruefen/verzeichnis");
  }
  assert.equal(parseRoute("#/gesichter-pruefen/person/12/foto/9007199254740992").photo, undefined);
});
