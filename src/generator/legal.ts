// First-party legal constants for emitted theme packages. The texts come from
// the vendored Theme Forge Odysseus library, named for Theme Forge Stellar Loom.
import {
  AGPL_3_LICENSE_TEXT,
  commercialLicenseText,
  firstPartyNoticeText,
} from "../vendor/odysseus/legal.js";

const PRODUCT = "Theme Forge Stellar Loom";

export { AGPL_3_LICENSE_TEXT };
export const FIRST_PARTY_NOTICE_TEXT = firstPartyNoticeText(PRODUCT);
export const COMMERCIAL_LICENSE_TEXT = commercialLicenseText(PRODUCT);
