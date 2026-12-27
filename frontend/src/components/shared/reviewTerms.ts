import locale from "i18next";
/**
 * Central wording of the review areas (#321): the visible names and the one-sentence explanations the
 * „?“ buttons (`GlossaryHint`) show. Labels, help topics and the README use the same words; change them
 * here and keep README.md and helpTopics.ts in step.
 */
export interface ReviewTerm {
  /** Visible name of the area or control. */
  label: string;
  /** One or two plain sentences for people without technical background, shown by the „?“ button. */
  explanation?: string;
}

export const REVIEW_TERMS = {
  faceGroup: {
    get label() {
      return locale.t("workspace:faceGroupLabel");
    },
    get explanation() {
      return locale.t("workspace:facesThatLookAlikeUsuallyBelongTo");
    },
  },
  suggestions: {
    get label() {
      return locale.t("workspace:suggestions");
    },
    get explanation() {
      return locale.t("workspace:unnamedFacesThatResemblePeopleInYour");
    },
  },
  possibleErrors: {
    get label() {
      return locale.t("workspace:possibleMistakes");
    },
    get explanation() {
      return locale.t("workspace:checkAssignmentsThatMayBeWrongSuch");
    },
  },
  /** Person-scoped list of the same findings, in the profile navigation. */
  toReview: {
    get label() {
      return locale.t("workspace:toReview");
    },
    get explanation() {
      return locale.t("workspace:checkPossibleMistakesForThisPersonAnd");
    },
  },
  allToReview: {
    get label() {
      return locale.t("workspace:reviewAll");
    },
  },
  faceFit: {
    get label() {
      return locale.t("workspace:doesThisFaceMatch");
    },
    get explanation() {
      return locale.t("workspace:theseFacesLookLeastLikeTheOther");
    },
  },
  leastCertainFirst: {
    get label() {
      return locale.t("workspace:leastCertainFirst");
    },
  },
  archive: {
    get label() {
      return locale.t("workspace:setAside");
    },
    get explanation() {
      return locale.t("workspace:facesMarkedAsUnknownOrNotA");
    },
  },
  archivedFaces: {
    get label() {
      return locale.t("workspace:facesSetAside");
    },
  },
  removeFromSelection: {
    get label() {
      return locale.t("workspace:removeFromSelection");
    },
    get explanation() {
      return locale.t("workspace:removeSelectedFacesFromTheGroupMark");
    },
  },
  nameParts: {
    get label() {
      return locale.t("workspace:checkNameParts");
    },
    get explanation() {
      return locale.t("workspace:openThePersonAndCheckWhichPart");
    },
  },
  groupingPrecision: {
    get label() {
      return locale.t("workspace:howCloselyShouldFacesMatch");
    },
    get explanation() {
      return locale.t("workspace:moveRightToGroupOnlyCloseMatches");
    },
  },
} as const satisfies Record<string, ReviewTerm>;

export type ReviewTermKey = keyof typeof REVIEW_TERMS;
/** Terms that come with an explanation, i.e. that a „?“ button can explain. */
export type ExplainedTermKey = {
  [Key in ReviewTermKey]: (typeof REVIEW_TERMS)[Key] extends { explanation: string } ? Key : never;
}[ReviewTermKey];

/** „3 Gesichter, die nicht passen könnten“ */
export const facesThatMightNotFit = (count: number) =>
  count === 1
    ? locale.t("workspace:show1PossibleMismatch")
    : locale.t("workspace:valuePossibleMismatches", {
        value: count.toLocaleString(locale.language),
      });
