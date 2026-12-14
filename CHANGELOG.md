# Changelog

## Unreleased

## 0.6.0 — 2026-12-14

- Add optional math and code editor features to code-track and catalog
  themes: `"features": { "math": true, "editor": true }`. Math renders TeX
  with Temml through an Astro integration the theme plugin registers, and
  invalid TeX fails the build; the editor ships a CodeMirror 6 theme whose
  colors match the theme's code blocks. Themes without `features` generate
  exactly what they did before.
- Vendor Theme Forge Odysseus `e438013` and use its shared Temml assets and
  generated editor module instead of Loom's own copies; generated packages
  are unchanged.
- Re-vendor Theme Forge Odysseus at `3f59cac`, matching Solar Sail, which adds
  the optional `material` group to the vendored `tf-paired-profile-v2` types
  and validator. Loom doesn't read paired profiles or export the vendored
  paired-v2 code, so generated packages are unchanged; exchange candidate
  digests change because they bind the shipped executable bytes.
- Add the RS9 release configuration (`.rs9/`: GitHub Release plus npm, with
  the `npm-package-archive.v1alpha1` evidence profile) and
  `tools/release-assets.mjs`, which assembles the release from a clean tag
  checkout and the promotion's CI evidence: the CI-packed npm tarball, the
  source archive, SBOMs and receipts, `PROVENANCE.json`, `NOTICE` and
  `SHA256SUMS`.
- Generated packages' `COMMERCIAL-LICENSE.md` names Theme Forge Stellar Loom
  instead of Theme Forge Stellar Burst, matching the repository's own
  commercial license. `generator/legal.ts` now builds its texts from the
  vendored Odysseus library; `NOTICE` and `LICENSE` bytes are unchanged.
  A recorded 0.6.0 legal profile (`test/fixtures/current-legal-profile-v060`)
  succeeds the 0.5.0 profile, and `legalProfileSourceAmendment` qualifies
  the new `legal.ts`.
- Move the v2, code, exchange-v2 and exchange-code canonical forms, the v2
  package member path check and the executable identity encoding onto the
  vendored Odysseus library. `protocol/catalog-source-qualification.json`
  records this as a third amendment, `odysseusSourceAmendment`, chained after
  the historical pins and the recovery amendment.
- Vendor Theme Forge Odysseus 0.1.0 into `src/vendor/odysseus`, pinned by
  `VENDOR.json`, and use it for contrast math, the v1 compiler, catalog and
  exchange-v1 canonical forms, v1 package member path checks and the syntax
  palette types and validation. Generated packages, digests and error
  messages are unchanged.
- The closed executable inventory grows from 101 to 117 members with the
  vendored modules, and `protocol/catalog-source-qualification.json` lists
  the new and changed sources. Historical catalog pins and the recorded
  amendments are unchanged, so files they freeze still hold their own copies
  of this code. The producer package digest in exchange packets changes,
  because it covers every built file.

## 0.5.0

- Assign version 0.5.0 for the coordinated Theme Forge release.

## 0.4.0 — Unreleased source candidate

- Assign the TFSB71 source-build and distribution changes to a new release version.
- Release artifacts and installation qualification remain pending.

Version 0.3.0 is published on npm. The following entry retains its historical
pre-publication wording.

## 0.3.0 — Unreleased candidate

- Reading layout preset: `--reading-layout` (CLI) and `readingLayout: true` (`GenerateCatalogPackageOptions`) emitting `--sl-content-margin-inline: auto` and centered content measure within `@layer tfsl.overrides`.
- Distribution-safe TypeScript package emission: `--language typescript` generating typed `src/index.ts`, `tsconfig.json`, and pre-compiled `./dist/index.js` / `./dist/index.d.ts` exports.
- Expressive Code syntax styling derivation: automatic palette mapping for code blocks, editor frames, tab bars, copy buttons, line highlights, and diff markers with zero `!important` declarations.
- Book-chrome layout presets: `.tfsl-book-chrome`, chapter navigation badges, side arrows, and horizontal-scroll-aware keyboard navigation.
- Cross-framework paired profile qualification with Theme Forge Solar Sail.
- Strictly preserves catalog-1 frozen capability digests (`HISTORICAL_CATALOG_DIGEST`, `EXPECTED_CATALOG_RUNTIME_DIGEST`).

## 0.2.0 — Released

Theme v2 adds the five-layer CSS compiler, semantic catalog identity, component
and code presentation envelopes, accents, font policy and exchange-v2 local
recompilation. Theme v1 remains supported. Invalid structural choices fail closed.
The accepted installed target is Astro 7.3.1 with Starlight 0.42.0.

## 0.1.0 — Released

The initial public release provides Theme v1, the library compiler and the `tfsl`
and `tfsl-batch` command-line interfaces. See the public `v0.1.0` release for its
immutable source and package identity.
