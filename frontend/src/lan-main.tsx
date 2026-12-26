import { initializeLanguage } from "./i18n/init";
import en from "./i18n/lan/en.json";
import de from "./i18n/lan/de.json";
import enMap from "./i18n/map/en.json";
import deMap from "./i18n/map/de.json";
import React from "react";
import ReactDOM from "react-dom/client";
import LanApp, { takeInvitation } from "./components/lan/LanApp";
import { applyTheme, watchSystemTheme } from "./utils/theme";

import "./styles/theme.css";
import "./styles/global.css";
import "./styles/neon.css";
import "./styles/responsive.css";

initializeLanguage("lan", { en: { lan: en, map: enMap }, de: { lan: de, map: deMap } });
const invitation = takeInvitation();
applyTheme("system", null);
watchSystemTheme();
ReactDOM.createRoot(document.getElementById("root")!).render(<LanApp invitation={invitation} />);
