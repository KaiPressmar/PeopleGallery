export const PERSON_SORTS = [{ value: "default" }, { value: "asc" }, { value: "desc" }] as const;

export type PersonSort = (typeof PERSON_SORTS)[number]["value"];
