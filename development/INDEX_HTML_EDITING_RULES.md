# Safe editing rules for index.html

`index.html` is the canonical live runtime. It contains the simulation, persistence, UI, and build identity in one large file. A historical snapshot is evidence for a targeted comparison, not a replacement source.

## Mandatory rule: never whole-file replace from a stale snapshot

**Never replace the current `index.html` wholesale with a historical/local/stale copy.** This rule applies even when the older file appears cleaner or when recovering a previous build.

For every runtime change:

1. Fetch the latest `main` version of `index.html` immediately before editing and retain its current blob SHA.
2. Make the smallest targeted function/block edit against that fetched version. For recovery, compare the historical and current function/block first; transplant only the missing behavior.
3. Preserve unrelated current fixes. Never assume that a later-looking build number or commit in history means its runtime code is present.
4. Run `node scripts/regression-guard.mjs --self-test` before committing. The guard checks critical functions, behavior sentinels, and matching header/menu/`MY_BUILD` values. Its self-test deliberately removes a required sentinel and corrupts the build identity; both mutations must be rejected.
5. Re-fetch `main` after committing and verify the exact runtime blob, commit SHA, and build identity. Record actual test results and distinguish static tests from browser/Muse acceptance.

If a large refactor is unavoidable, split it into small reviewable commits, and prove each commit preserves the regression sentinels. Do not use a historical full-file upload as a shortcut.

## Required guard

Run from the repository root:

```sh
node scripts/regression-guard.mjs --self-test
```

The script uses only Node.js built-ins. It exits nonzero if any critical function/sentinel is missing or if the HTML header, menu subtitle, and `MY_BUILD` disagree. CI runs the same command on pushes to `main` and pull requests.


## Large index.html changes: evidence override only

The CI guard compares the changed `index.html` with the parent commit (push) or merge base (pull request). It blocks when deleted lines exceed `max(200, 2.5% of previous lines)` or declared top-level functions drop by more than `max(3, 2% of previous function count)`. These are OR conditions: either threshold is sufficient to block.

A legitimate large refactor is permitted only when `development/INDEX_HTML_CHANGE_OVERRIDE.md` is created or updated in the **same commit/change** as `index.html`, and contains all of these non-placeholder fields:

```text
override: approved
base_commit: <exact parent SHA or PR merge-base SHA>
reason: <why a large refactor is necessary>
scope: <specific runtime regions changed>
reviewer: <responsible reviewer>
tests: <specific tests run and results>
risk_review: <regression risks examined and disposition>
```

The base SHA must match the exact comparison base. A stale override file, a file not changed in the same commit, a mismatched base SHA, or missing/placeholder evidence does not authorize the change. Remove the override file in a later cleanup commit after the refactor is accepted.

The guard currently checks **all 299 declared runtime functions** in the source snapshot, including world generation, terrain, pathfinding, needs, social behavior, family/death/succession, persistence, rendering, and supporting utility functions. New functions added later should be added to the required list when they are introduced; the parent-commit function-count comparison provides a second, independent regression signal.
