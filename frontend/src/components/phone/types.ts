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
export interface Result {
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
