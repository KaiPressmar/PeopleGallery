import type { IconName } from "../shared/Icon";
import type { AppPage } from "../../utils/navigation";

interface WorkspaceDestination {
  page: AppPage;
  icon: IconName;
}

export const PRIMARY_ITEMS: WorkspaceDestination[] = [
  { page: "people", icon: "photos" },
  { page: "review", icon: "people" },
  { page: "map", icon: "map" },
];

export const COLLECTION_ITEM: WorkspaceDestination = {
  page: "albums",
  icon: "album",
};

export const MANAGEMENT_ITEMS: WorkspaceDestination[] = [
  { page: "renaming", icon: "rename" },
  { page: "settings", icon: "settings" },
];

export const SECONDARY_ITEMS = [COLLECTION_ITEM, ...MANAGEMENT_ITEMS];
