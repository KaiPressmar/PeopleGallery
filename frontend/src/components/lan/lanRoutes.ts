import type { LanPermissions } from "./lanApi";

export const pictures = "#/bilder";
export const people = "#/gesichter-pruefen/verzeichnis";
export const map = "#/weltkarte";

export interface LibraryRoute {
  area: "photos" | "people" | "map";
  person?: number;
  photo?: number;
}

function routeId(value: string | undefined) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export function parseRoute(hash: string): LibraryRoute {
  const photo = /^#\/(bilder|weltkarte)\/foto\/([1-9]\d*)$/.exec(hash);
  if (photo) return { area: photo[1] === "weltkarte" ? "map" : "photos", photo: routeId(photo[2]) };
  if (hash.startsWith("#/gesichter-pruefen")) {
    const profile = /^#\/gesichter-pruefen\/person\/([1-9]\d*)(?:\/foto\/([1-9]\d*))?$/.exec(hash);
    const person = routeId(profile?.[1]);
    return { area: "people", person, photo: person ? routeId(profile?.[2]) : undefined };
  }
  return { area: hash === map ? "map" : "photos" };
}

export function profilePath(person: number) {
  return `#/gesichter-pruefen/person/${person}`;
}

export function workspacePath(route: LibraryRoute) {
  if (route.area === "map") return map;
  if (route.area === "people") return route.person ? profilePath(route.person) : people;
  return pictures;
}
export function allowedRoute(route: LibraryRoute, permissions: LanPermissions): LibraryRoute {
  if (
    (route.area === "map" && !permissions.locations) ||
    (route.area === "people" && !permissions.people)
  )
    return { area: "photos" };
  return route;
}
