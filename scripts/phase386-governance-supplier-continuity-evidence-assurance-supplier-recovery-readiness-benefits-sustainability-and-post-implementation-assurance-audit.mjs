#!/usr/bin/env node
/**
 * Phase 386 — Benefits Sustainability and Post-Implementation Assurance.
 * Deterministic, read-only register audit. Metadata checks do not prove operational outcomes.
 */
import fs from "node:fs";

const iso = value => {
  if (typeof value !== "string" || !value.trim()) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
};
const nonblank = value => typeof value === "string" && value.trim().length > 0;
const arr = value => Array.isArray(value) ? value : [];
const add = (issues, severity, code, path, message) =>
  issues.push({ severity, code, path, message });

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = iso(nowValue);
  if (now === null) throw new Error("nowValue must be a valid ISO date");
  const issues = [];
  const benefits = arr(input?.benefits);
  if (!Array.isArray(input?.benefits)) add(issues, "BLOCKER", "BENEFITS_REGISTER_MISSING", "benefits", "A benefits array is required.");

  const ids = new Set();
  let sustainable = 0, dueReviews = 0, expired = 0, unowned = 0, adoptionGaps = 0, regressions = 0;
  for (let i = 0; i < benefits.length; i++) {
    const b = benefits[i] ?? {};
    const p = `benefits[${i}]`;
    if (!nonblank(b.id)) add(issues, "BLOCKER", "BENEFIT_ID_MISSING", p + ".id", "Benefit needs a stable identifier.");
    else if (ids.has(b.id)) add(issues, "BLOCKER", "BENEFIT_ID_DUPLICATE", p + ".id", "Benefit identifier is duplicated.");
    else ids.add(b.id);

    if (!nonblank(b.owner)) { unowned++; add(issues, "REVIEW", "OWNER_MISSING", p + ".owner", "No accountable post-implementation benefit owner is recorded."); }
    if (!nonblank(b.operationalOwner)) add(issues, "REVIEW", "OPERATIONAL_OWNER_MISSING", p + ".operationalOwner", "Operational control ownership transfer is not evidenced.");
    if (b.adoptionStatus !== "adopted") { adoptionGaps++; add(issues, "REVIEW", "ADOPTION_NOT_CONFIRMED", p + ".adoptionStatus", "Operational adoption is not recorded as adopted."); }

    const baseline = Number(b.baseline), target = Number(b.target), actual = Number(b.latestActual);
    if (![baseline, target, actual].every(Number.isFinite)) {
      add(issues, "REVIEW", "BENEFIT_MEASURE_INCOMPLETE", p, "Baseline, target, and latestActual must be finite numbers.");
    } else {
      const direction = b.direction === "lower" ? "lower" : b.direction === "higher" ? "higher" : null;
      if (!direction) add(issues, "REVIEW", "BENEFIT_DIRECTION_INVALID", p + ".direction", "Direction must be higher or lower.");
      else if ((direction === "higher" && actual >= target) || (direction === "lower" && actual <= target)) sustainable++;
      else add(issues, "REVIEW", "TARGET_NOT_MAINTAINED", p + ".latestActual", "Latest actual does not meet the stated target.");
    }

    const reviewDue = iso(b.nextReviewAt);
    if (!reviewDue) add(issues, "REVIEW", "REVIEW_DATE_MISSING", p + ".nextReviewAt", "A valid next review date is required.");
    else if (reviewDue <= now) { dueReviews++; add(issues, "REVIEW", "POST_IMPLEMENTATION_REVIEW_DUE", p + ".nextReviewAt", "Scheduled benefit review is due or overdue."); }

    const expiry = b.expiresAt == null ? null : iso(b.expiresAt);
    if (b.expiresAt != null && expiry === null) add(issues, "REVIEW", "EXPIRY_DATE_INVALID", p + ".expiresAt", "Benefit expiry date is invalid.");
    else if (expiry !== null && expiry <= now) { expired++; add(issues, "REVIEW", "BENEFIT_EXPIRED", p + ".expiresAt", "Benefit has reached or passed its recorded expiry."); }

    const observations = arr(b.observations).map(o => ({ at: iso(o?.at), value: Number(o?.value), evidence: o?.evidence }));
    if (observations.length < 2) add(issues, "REVIEW", "SUSTAINABILITY_HISTORY_THIN", p + ".observations", "At least two dated observations are needed to assess persistence.");
    for (let j = 0; j < observations.length; j++) {
      const o = observations[j];
      if (o.at === null || !Number.isFinite(o.value)) add(issues, "REVIEW", "OBSERVATION_INVALID", `${p}.observations[${j}]`, "Observation needs a valid date and numeric value.");
      if (!nonblank(o.evidence)) add(issues, "REVIEW", "OBSERVATION_EVIDENCE_MISSING", `${p}.observations[${j}].evidence`, "Observation has no evidence reference.");
    }
    const valid = observations.filter(o => o.at !== null && Number.isFinite(o.value)).sort((a,b) => a.at-b.at);
    if (valid.length >= 2 && b.direction === "higher" && valid.at(-1).value < valid[0].value) {
      regressions++; add(issues, "REVIEW", "BENEFIT_REGRESSION", p + ".observations", "Latest recorded observation is below the earliest observation.");
    }
    if (valid.length >= 2 && b.direction === "lower" && valid.at(-1).value > valid[0].value) {
      regressions++; add(issues, "REVIEW", "BENEFIT_REGRESSION", p + ".observations", "Latest recorded observation is above the earliest observation.");
    }
    if (!nonblank(b.revalidationEvidence)) add(issues, "REVIEW", "REVALIDATION_EVIDENCE_MISSING", p + ".revalidationEvidence", "No post-implementation revalidation evidence reference is recorded.");
    if (!nonblank(b.regressionTrigger)) add(issues, "REVIEW", "REGRESSION_TRIGGER_MISSING", p + ".regressionTrigger", "No measurable regression trigger is recorded.");
  }

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviews = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1, phase: 386, audit: "benefits-sustainability-post-implementation-assurance",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviews ? "REVIEW" : "PASS",
    summary: { benefits: benefits.length, sustainableAgainstLatestTarget: sustainable, dueReviews, expiredBenefits: expired, unownedBenefits: unowned, adoptionGaps, regressionSignals: regressions, blockers, reviews },
    issues
  };
}

function selfTest() {
  const clean = { benefits: [{ id:"B-1", owner:"Benefits lead", operationalOwner:"Ops lead", adoptionStatus:"adopted", baseline:10, target:15, latestActual:16, direction:"higher", nextReviewAt:"2027-02-01", expiresAt:"2027-12-31", observations:[{at:"2026-10-01",value:15,evidence:"E-1"},{at:"2026-12-01",value:16,evidence:"E-2"}], revalidationEvidence:"E-3", regressionTrigger:"actual < 15" }] };
  const pass = evaluate(clean).status === "PASS";
  const bad = evaluate({ benefits: [{ id:"X", direction:"higher", baseline:1, target:2, latestActual:0, nextReviewAt:"2026-01-01", observations:[] }] });
  if (!pass || bad.status !== "REVIEW" || bad.summary.dueReviews !== 1) throw new Error("Phase 386 self-test failed");
  return { pass: true, cases: 2 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { console.log(JSON.stringify(selfTest(), null, 2)); return; }
  const inputIndex = args.indexOf("--input");
  if (inputIndex < 0 || !args[inputIndex + 1]) throw new Error("Usage: node phase386...mjs --input register.json [--output report.json] [--self-test]");
  const input = JSON.parse(fs.readFileSync(args[inputIndex + 1], "utf8"));
  const report = evaluate(input);
  const outputIndex = args.indexOf("--output");
  const json = JSON.stringify(report, null, 2) + "\n";
  if (outputIndex >= 0 && args[outputIndex + 1]) fs.writeFileSync(args[outputIndex + 1], json);
  else process.stdout.write(json);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (import.meta.url === `file://${process.argv[1]}`) main();
