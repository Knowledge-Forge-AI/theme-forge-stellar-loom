/**
 * License and notice text that both engines emit into generated packages.
 *
 * The notice and the commercial-license text name a product separately,
 * because Stellar Loom's commercial text currently names "Theme Forge
 * Stellar Burst" while its notice names Stellar Loom (spec C7).
 */
export { AGPL_3_LICENSE_TEXT } from "./agpl-text.js";

export const STEWARD = "Samuel Leighton Lair";
export const COMMERCIAL_CONTACT = "sam.lair@knowledge-forge.ai";

/** The first-party NOTICE text for a product, such as "Theme Forge Solar Sail". */
export function firstPartyNoticeText(product: string): string {
  return `# ${product} Notice

${product} is stewarded by ${STEWARD}.

Copyright (c) 2026 ${STEWARD} and ${product} contributors.

Unless a file states otherwise, this project is licensed under the GNU Affero General Public License v3.0 or later. See LICENSE.

Commercial licenses are available for proprietary terms. Commercial licensing contact: ${COMMERCIAL_CONTACT}.

Third-party material remains subject to its own license and notice terms. The project provenance policy records material source relationships and applicable notice requirements.
`;
}

/** The COMMERCIAL-LICENSE text naming the product whose releases it covers. */
export function commercialLicenseText(product: string): string {
  return `# Commercial Licensing

${product} releases are available under the GNU Affero General Public License v3.0 or later as the community license.

Commercial licenses are available for users who need proprietary terms that the AGPL-3.0-or-later community license does not provide.

Commercial-license use cases may include:

- closed-source embedding;
- private SaaS deployments with proprietary modifications;
- OEM redistribution;
- proprietary integration into commercial products;
- support commitments;
- warranty or indemnity terms; and
- custom procurement, compliance, or contract terms.

The commercial license is not merely permission for commercial use. The AGPL allows commercial use subject to its terms. Commercial licensing is for proprietary terms, closed-source distribution, private network-service modifications, and other negotiated obligations.

For commercial licensing, contact: ${COMMERCIAL_CONTACT}.
`;
}
