import type guide from "./guide/en.json";
import "i18next";
import type { resources } from "./resources";
import type common from "./common/en.json";
import type lan from "./lan/en.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: typeof resources.en & {
      common: typeof common;
      lan: typeof lan;
      guide: typeof guide;
    };
  }
}
