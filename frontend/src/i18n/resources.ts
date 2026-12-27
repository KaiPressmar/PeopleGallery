import deWorkspace from "./workspace/de.json";
import enWorkspace from "./workspace/en.json";
import deTasks from "./tasks/de.json";
import enTasks from "./tasks/en.json";
import deHelp from "./help/de.json";
import enHelp from "./help/en.json";
import deMedia from "./media/de.json";
import enMedia from "./media/en.json";
import deMap from "./map/de.json";
import enMap from "./map/en.json";
import deSettings from "./settings/de.json";
import enSettings from "./settings/en.json";
import deReview from "./review/de.json";
import enReview from "./review/en.json";
import deShell from "./shell/de.json";
import enShell from "./shell/en.json";

export const resources = {
  en: {
    workspace: enWorkspace,
    tasks: enTasks,
    help: enHelp,
    media: enMedia,
    map: enMap,
    settings: enSettings,
    review: enReview,
    shell: enShell,
  },
  de: {
    workspace: deWorkspace,
    tasks: deTasks,
    help: deHelp,
    media: deMedia,
    map: deMap,
    settings: deSettings,
    review: deReview,
    shell: deShell,
  },
};
