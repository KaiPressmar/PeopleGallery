import de from "../../i18n/settings/de.json";

type Settings = { enabled: boolean; paused: boolean };

export function searchConfigured(installed: boolean, status?: Settings) {
  return Boolean(installed && status?.enabled && !status.paused);
}

// Model files belong to the device, but enabling an index affects the current library.
// Keep this sequence independent of the lifetime of the dialog that started it.
export async function setupSearch(
  installed: boolean,
  status: Settings,
  download: () => Promise<boolean>,
  update: (change: { enabled: true } | { paused: false }) => Promise<boolean>,
  sameLibrary: () => boolean,
  libraryChangedMessage = de.packageStatus.libraryChanged,
) {
  if (!installed && !(await download())) return false;
  if (!sameLibrary()) {
    throw new Error(libraryChangedMessage);
  }
  if (!status.enabled) return update({ enabled: true });
  if (status.paused) return update({ paused: false });
  return true;
}
