import type { AppPage } from "../../utils/navigation";

export type HelpTopic =
  | "photos"
  | "people"
  | "map"
  | "journeys"
  | "photobook"
  | "files"
  | "settings"
  | "activities"
  | "albums";
export type HelpDestination = "import" | "review" | "map" | "activities";
export type HelpAdvance = "suggestions" | "unnamed" | "journey" | "choose-trip" | "maintenance";
export interface HelpMapAction {
  type: "journey" | "choose-trip";
  sequence: number;
}

type HelpKey = keyof typeof import("../../i18n/help/en.json");

interface HelpStep {
  title: HelpKey;
  text: HelpKey;
  anchors: readonly string[];
  note?: HelpKey;
  emptyLibraryNote?: HelpKey;
  action?: { destination: HelpDestination; label: HelpKey };
  advance?: { destination: HelpAdvance; label: HelpKey };
}

interface Topic {
  title: HelpKey;
  workspace?: AppPage;
  steps: readonly HelpStep[];
}

export const introduction: readonly HelpStep[] = [
  {
    title: "introduction_import_title",
    text: "introduction_import_text",
    anchors: ["import"],
    action: {
      destination: "import",
      label: "open_import",
    },
  },
  {
    title: "introduction_progress_title",
    text: "introduction_progress_text",
    anchors: ["activities"],
  },
  {
    title: "introduction_search_title",
    text: "introduction_search_text",
    anchors: ["photo-search", "photo-filters"],
  },
  {
    title: "introduction_faces_title",
    text: "introduction_faces_text",
    anchors: ["nav-people"],
    action: {
      destination: "review",
      label: "open_review",
    },
  },
  {
    title: "introduction_profile_title",
    text: "introduction_profile_text",
    anchors: ["nav-people"],
  },
  {
    title: "introduction_map_title",
    text: "introduction_map_text",
    anchors: ["nav-map"],
    action: {
      destination: "map",
      label: "open_map",
    },
  },
  {
    title: "introduction_settings_title",
    text: "introduction_settings_text",
    anchors: ["nav-settings", "nav-more"],
  },
];

export const helpTopics: Record<HelpTopic, Topic> = {
  photos: {
    title: "photosTitle",
    workspace: "people",
    steps: [
      {
        title: "photos_import_title",
        text: "photos_import_text",
        note: "photos_import_note",
        anchors: ["import"],
        action: {
          destination: "import",
          label: "open_import",
        },
      },
      {
        title: "photos_folders_title",
        text: "photos_folders_text",
        note: "photos_folders_note",
        anchors: ["folders"],
      },
      {
        title: "photos_period_title",
        text: "photos_period_text",
        emptyLibraryNote: "photos_period_emptyLibraryNote",
        anchors: ["photo-dates", "photo-filters"],
      },
      {
        title: "photos_search_title",
        text: "photos_search_text",
        emptyLibraryNote: "photos_search_emptyLibraryNote",
        anchors: ["photo-search"],
      },
      {
        title: "photos_faces_title",
        text: "photos_faces_text",
        note: "photos_faces_note",
        anchors: ["photo-filters"],
      },
      {
        title: "photos_box_title",
        text: "photos_box_text",
        note: "photos_box_note",
        anchors: ["photo-filters"],
      },
      {
        title: "photos_favorites_title",
        text: "photos_favorites_text",
        note: "photos_favorites_note",
        emptyLibraryNote: "photos_favorites_emptyLibraryNote",
        anchors: ["photo-favorites", "photo-search"],
      },
      {
        title: "photos_select_title",
        text: "photos_select_text",
        note: "photos_select_note",
        emptyLibraryNote: "photos_select_emptyLibraryNote",
        anchors: ["photo-search"],
      },
      {
        title: "photos_lan_title",
        text: "photos_lan_text",
        note: "photos_lan_note",
        anchors: ["lan-access"],
      },
      {
        title: "photos_similar_title",
        text: "photos_similar_text",
        note: "photos_similar_note",
        anchors: ["visual-photo-search", "photo-search"],
      },
      {
        title: "photos_video_title",
        text: "photos_video_text",
        anchors: ["photo-search"],
      },
    ],
  },
  people: {
    title: "peopleTitle",
    workspace: "review",
    steps: [
      {
        title: "people_overview_title",
        text: "people_overview_text",
        note: "people_overview_note",
        anchors: ["review-entry", "suggestions", "nav-people"],
        advance: {
          destination: "suggestions",
          label: "open_suggestions",
        },
      },
      {
        title: "people_suggestions_title",
        text: "people_suggestions_text",
        note: "people_suggestions_note",
        anchors: ["suggestions"],
        advance: {
          destination: "unnamed",
          label: "open_unnamed",
        },
      },
      {
        title: "people_assign_title",
        text: "people_assign_text",
        note: "people_assign_note",
        anchors: ["unnamed"],
      },
    ],
  },
  map: {
    title: "mapTitle",
    workspace: "map",
    steps: [
      {
        title: "map_locations_title",
        text: "map_locations_text",
        anchors: ["map-locations"],
      },
      {
        title: "map_time_title",
        text: "map_time_text",
        anchors: ["map-period", "map-filters"],
      },
      {
        title: "map_places_title",
        text: "map_places_text",
        anchors: ["map-search", "map-filters"],
      },
      {
        title: "map_area_title",
        text: "map_area_text",
        note: "map_area_note",
        anchors: ["map-area", "map-position"],
      },
    ],
  },
  journeys: {
    title: "journeysTitle",
    workspace: "map",
    steps: [
      {
        title: "journeys_timeline_title",
        text: "journeys_timeline_text",
        anchors: ["map-journey"],
        advance: {
          destination: "journey",
          label: "open_journey",
        },
      },
      {
        title: "journeys_choose_title",
        text: "journeys_choose_text",
        anchors: ["map-trips"],
        advance: {
          destination: "choose-trip",
          label: "open_choose-trip",
        },
      },
      {
        title: "journeys_save_title",
        text: "journeys_save_text",
        anchors: ["map-save-trip", "map-selection"],
      },
    ],
  },
  photobook: {
    title: "photobookTitle",
    workspace: "map",
    steps: [
      {
        title: "photobook_open_title",
        text: "photobook_open_text",
        anchors: ["photobook", "map-selection", "map-area", "map-journey"],
      },
      {
        title: "photobook_design_title",
        text: "photobook_design_text",
        note: "photobook_design_note",
        anchors: ["photobook"],
      },
    ],
  },
  files: {
    title: "filesTitle",
    workspace: "renaming",
    steps: [
      {
        title: "files_compare_title",
        text: "files_compare_text",
        anchors: ["rename-schema"],
      },
      {
        title: "files_review_title",
        text: "files_review_text",
        note: "files_review_note",
        anchors: ["rename-review"],
      },
    ],
  },
  settings: {
    title: "settingsTitle",
    workspace: "settings",
    steps: [
      {
        title: "settings_find_title",
        text: "settings_find_text",
        note: "settings_find_note",
        anchors: ["maintenance"],
        advance: {
          destination: "maintenance",
          label: "open_maintenance",
        },
      },
      {
        title: "settings_backup_title",
        text: "settings_backup_text",
        note: "settings_backup_note",
        anchors: ["backup"],
      },
      {
        title: "settings_models_title",
        text: "settings_models_text",
        note: "settings_models_note",
        anchors: ["models"],
      },
    ],
  },
  activities: {
    title: "activitiesTitle",
    steps: [
      {
        title: "activities_work_title",
        text: "activities_work_text",
        note: "activities_work_note",
        anchors: ["activities"],
        action: {
          destination: "activities",
          label: "open_activities",
        },
      },
      {
        title: "activities_navigation_title",
        text: "activities_navigation_text",
        anchors: ["help"],
      },
    ],
  },
  albums: {
    title: "albumsTitle",
    workspace: "albums",
    steps: [
      {
        title: "albums_find_title",
        text: "albums_find_text",
        note: "albums_find_note",
        anchors: ["album-search"],
      },
      {
        title: "albums_design_title",
        text: "albums_design_text",
        anchors: ["album-types"],
      },
    ],
  },
};
