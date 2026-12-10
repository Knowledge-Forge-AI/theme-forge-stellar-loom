# Parent acceptance: Stellar Loom 0.6.0 legal profile

Accepted by the session that prepared the change, after reading the
producer receipt and both rounds of the independent review.

- The producer ran on a fresh clone of 0cf6abae6463d6d5413c8caadba0128605e24ee2
  with `npm ci --ignore-scripts` and `npm run build`; two runs gave identical
  output (`repeatedOutputEqual: true`).
- LICENSE and NOTICE equal the 0.5.0 profile. COMMERCIAL-LICENSE.md differs
  only in "Theme Forge Stellar Loom releases are available", which the
  maintainer chose on December 10, 2026 to replace the Stellar Burst wording,
  matching the repository's own COMMERCIAL-LICENSE.md.
- The independent review's round-1 failure (check 6) was the deliberate
  split between the source commit and this fixture commit; round 2 accepts
  the combined change, including the npm dependency hash.
- Scope: test expectation and profile fixture only. This is not release,
  native or publication qualification.
