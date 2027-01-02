# Phase46 — Population Causal Closure

Scripts/docs only. This phase does not change the game runtime.

## Question

Can the #1169 versus #1162 population difference be tied to a repeatable first event, affected NPC identities, a reconciled population ledger and a reviewed owner/write path?

The currently reported totals (+1 year: #1169 alive 7, deaths 0, reserve 2099, intervals 1943; +10 years: #1169 alive 7, deaths 2, births 3 versus #1162 alive 14, deaths 1, births 9) establish a regression signal, not its cause.

## Input contract

Provide at least three independent matched replicate records. Each contains:
- identity: rawLabel, expectedBuild, servedBuild, servedBlob, expectedBlob;
- pageErrors and unhandledRejections arrays, both empty;
- firstDivergence: earliest Phase44 event, with kind and candidate/baseline event; include minute, sequence, type/operation, symbol, caller, ownerFunction and affected personId(s);
- populationLedger: Phase45 report status and anomalies;
- owner: exact symbol, ownerScope, ownerFunction, reviewed=true, writeSitesVerified=true, and non-empty writeSites.

Use identical seed, horizon, scenario and input across builds. Record the compared build IDs and artifact/run IDs in the evidence wrapper. Do not combine runs from different runtime blobs.

## Decision rules

- `REPEATED_POPULATION_OWNER_PATH_CONFIRMED`: the same first-divergence signature repeats across three replicates; all identities pass; each population ledger reconciles; exact owner and write sites are reviewed; and the event explicitly affects people through removal/death or reproduction/birth gating with person IDs captured.
- `POPULATION_CAUSAL_CANDIDATE`: a population-affecting divergence is visible, but the closure gates are incomplete.
- `PARTIAL_UNVERIFIABLE`: no confirmed population-affecting divergence and required evidence is missing or invalid.
- `NO_POPULATION_CAUSAL_PATH_ESTABLISHED`: complete supplied evidence does not establish the hypothesized path.

Confirmed findings take precedence over partial-evidence labels. A confirmed owner path does not automatically mean the behavior is a defect; compare the owner policy with intended simulation semantics before proposing a fix.

## Run

```bash
node --check scripts/phase46-population-causal-closure.mjs
node scripts/phase46-population-causal-closure.mjs --self-test
node scripts/phase46-population-causal-closure.mjs --input artifacts/phase46-evidence.json
```

Missing input is handled as PARTIAL_UNVERIFIABLE with exit 2. No runtime repair, RNG modification, scheduler change or automatic policy change is permitted by this phase.
