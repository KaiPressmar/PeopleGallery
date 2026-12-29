export type Kind =
  | "screenshot"
  | "document"
  | "chat"
  | "blurry"
  | "dark"
  | "bright"
  | "portrait"
  | "lowres"
  | "live"
  | "undated"
  | "noLocation"
  | "noAlbum"
  | "favorite"
  | "stacked";
export interface Photo {
  id: number;
  filename: string;
  captured: string | null;
  kinds: Kind[];
  stack: number;
  stack_kind: "burst" | "variant" | "copy" | "";
  quality: number;
  preferred: boolean;
  dismissed: boolean;
  favorite: boolean;
  split: boolean;
  people: string[];
}
export interface Query {
  literal: boolean;
  subject: string;
  text: string;
  include: Kind[];
  exclude: Kind[];
  scope: "all" | "import" | "memories" | "highlights";
  count: number;
  offset: number;
  ocr: boolean;
  personalized: boolean;
}
export const initialQuery: Query = {
  literal: false,
  subject: "",
  text: "",
  include: [],
  exclude: [],
  scope: "all",
  count: 10,
  offset: 0,
  ocr: false,
  personalized: true,
};
export interface Interpretation {
  start: string | null;
  end: string | null;
  months: number[];
  include: Kind[];
  exclude: Kind[];
  people: string[];
  any_people: string[];
  without_people: string[];
  without_terms: string[];
  ambiguous: string[];
  subject: string;
  literal: string;
  count: number | null;
  highlights: boolean;
  fallback: boolean;
}
export interface Result {
  interpretation: Interpretation | null;
  photos: Photo[];
  total: number;
  scanned: number;
  semanticAvailable: boolean;
  ocrAvailable: boolean;
  ocrFailed: number;
  hasMore: boolean;
  reviewed: number;
  corrected: number;
  preferred: number;
  dismissed: number;
}
export type Action =
  "prefer" | "dismiss" | "split" | "reset" | "screenshot" | "document" | "chat" | "personal";
export interface PhoneProps {
  query: Query;
  onQuery: (q: Query) => void;
  result?: Result;
  loading: boolean;
  error: boolean;
  saved: Query[];
  onSave: (q: Query) => void;
  onRemove: (q: Query) => void;
  onAction: (id: number, action: Action) => void;
  onClose: () => void;
  onOpen: (ids: number[]) => void;
  onAlbum: (ids: number[]) => void;
  onTrips: (ids: number[]) => void;
}
