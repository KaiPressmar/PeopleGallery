import locale from "i18next";
import { useTranslation } from "react-i18next";
import type { UbuntuInstallResult } from "../../utils/api";

const OUTCOMES = {
  get pending() {
    return locale.t("workspace:checkTheTerminalInstallationHasntReportedA");
  },
  get installed() {
    return locale.t("workspace:aptCompletedTheInstallation");
  },
  get shutdown_timeout() {
    return locale.t("workspace:faceManagerDidntCloseInTime");
  },
  get checksum_failed() {
    return locale.t("workspace:theTerminalCouldntVerifyTheInstaller");
  },
  get apt_failed() {
    return locale.t("workspace:aptCouldntInstallThePackageOrInstallation");
  },
} satisfies Record<UbuntuInstallResult["status"], string>;

export default function UbuntuUpdateOutcome({ result }: { result?: UbuntuInstallResult | null }) {
  const { t: copy } = useTranslation("workspace");

  if (!result) return null;
  const failed = result.status !== "installed" && result.status !== "pending";
  return (
    <p role={failed ? "alert" : "status"}>
      {copy("lastUbuntuInstallationAttemptForVersion")} {result.version}. {OUTCOMES[result.status]}{" "}
      {result.status === "apt_failed" && copy("aptStatus", { code: result.exit_code })}
    </p>
  );
}
