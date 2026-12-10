# Independent review: Stellar Loom 0.6.0 legal profile

Reviewer: a separate Claude Code subagent with no part in writing the change,
given the source commit, a clean built clone of it, and the receipt files.
Two rounds. Digests are abbreviated as the reviewer wrote them.

## Round 1: source commit 0cf6aba and the producer receipt

Verdict: REJECT, on check 6 only.

1. Diff and vendoring: PASS. legal.ts builds its three texts from the
   vendored Odysseus `legal.ts`, whose SHA-256 (`1b3de5e6…f29bc7`) matches
   VENDOR.json; `agpl-text.ts` matches too; the vendor tree is unchanged.
2. Legal bytes against the 0.5.0 profile: PASS. LICENSE (34460,
   `62eef07f…afb62`) and NOTICE (608, `a7cef97f…1a0a`) equal the 0.5.0
   rows. COMMERCIAL-LICENSE.md (941, `0cbd6165…4e12`) names Stellar Loom
   once and Burst nowhere; swapping the one phrase back gives 942,
   `63ddf934…1747`, the 0.5.0 row.
3. Re-run of producer.mjs: PASS. Output byte-identical; run.json digests
   match.
4. Source fields: PASS. Commit, tree, version, package.json and legal.ts
   digests match the clean clone, whose status is clean.
5. freeze-v1-baseline.mjs projection: PASS. Only the one product phrase in
   COMMERCIAL-LICENSE.md and the existing single contact substitution may
   change; `--check` passes.
6. Commit consistency: FAIL. The changelog names the 0.6.0 profile and
   `legalProfileSourceAmendment`, which the commit does not contain; the
   qualification record still pins legal.ts at `e71b5c1b…`; tests expecting
   0.5.0 and the old legal hash fail. The npm dependency hash change was not
   yet verified.

## Round 2: the second half (fixture, amendment and test updates)

Verdict: ACCEPT for 0cf6aba plus the second half, provided this file and
the parent acceptance are added with real digests and the second-half
commit contains exactly the reviewed working tree.

a. Qualification chain: PASS. `legalProfileSourceAmendment` covers only
   legal.ts, chaining `e71b5c1b…` to `631c3ceb…`; the source row matches.
   The checker keeps the contact checks, adds exact-shape and chaining
   checks and no overlap with the Odysseus or recovery amendments; four new
   negative controls.
b. v060 fixture: PASS. Receipt files byte-identical to the producer's
   output and bound by digest; manifest values match producer-result.json;
   `historicalReference.manifestSha256` (`411ce1d6…`) is the 0.5.0
   manifest's SHA-256, and its other values equal that manifest's fields.
c. Test changes: PASS, nothing weakened. The v1-profile comparison became
   a chain 0.6.0 → 0.5.0 (pinned) → v1 profile; added receipt binding,
   changed-rows and product-swap checks; v1-regression compares current
   rows to the 0.6.0 profile and adds fail-closed product-swap tests;
   other files changed only constants.
d. Full suite: PASS. 515 of 516 in a clone of the working tree; the one
   failure was this file's absence. With that read removed, the legal test
   passed 4 of 4; `--check` passes.
e. npm dependency hash: PASS. prefetch-npm-deps gives `fDCs0GE5…HPG8=` for
   the new lockfile and the old `spYJ6KrT…SQ4=` for the parent's, so the
   root version changes the hash and the bump is required.
f. RS9 workflow still naming 0.5.0: no problem; it qualifies the pinned
   0.5.0 artifact and moves after publication, as for Solar Sail.
