#!/usr/bin/env node
/**
 * Phase 334 — Alternate supplier qualification, substitution feasibility,
 * capacity validation, and transition readiness audit.
 * Deterministic and read-only.
 */
import fs from "node:fs";

const arr = v => Array.isArray(v) ? v : [];
const text = v => typeof v === "string" && v.trim().length > 0;
const date = v => text(v) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null;

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new TypeError("nowValue must be a valid date");
  const policy = input?.policy ?? {};
  const maxAge = Number.isFinite(policy.validationMaxAgeDays) ? policy.validationMaxAgeDays : 365;
  const alternates = arr(input?.alternates);
  const issues = [];
  const add = (severity, code, id, message) => issues.push({severity, code, alternateId:id ?? null, message});
  if (!Array.isArray(input?.alternates)) add("BLOCKER","ALTERNATE_REGISTER_MISSING",null,"alternates must be an array.");

  const seen = new Set();
  for (const [i, a] of alternates.entries()) {
    if (!a || typeof a !== "object" || Array.isArray(a)) {
      add("BLOCKER","INVALID_ALTERNATE_RECORD",null,`alternates[${i}] must be an object.`);
      continue;
    }
    const id = text(a.alternateId) ? a.alternateId : null;
    if (!id) add("BLOCKER","ALTERNATE_ID_MISSING",null,`alternates[${i}] has no alternateId.`);
    else if (seen.has(id)) add("BLOCKER","DUPLICATE_ALTERNATE_ID",id,"alternateId must be unique.");
    else seen.add(id);
    if (!text(a.primaryDependencyId)) add("BLOCKER","PRIMARY_DEPENDENCY_LINK_MISSING",id,"Alternate is not linked to the primary dependency it is intended to replace.");
    if (!text(a.alternateSupplierId)) add("BLOCKER","ALTERNATE_SUPPLIER_ID_MISSING",id,"Alternate supplier identifier is missing.");
    if (a.qualificationStatus !== "approved") add("REVIEW","ALTERNATE_NOT_APPROVED",id,"Alternate supplier is not explicitly marked approved.");
    for (const field of ["dueDiligenceEvidenceId","capabilityEvidenceId","transitionPlanId"]) {
      if (!text(a[field])) add("REVIEW",`EVIDENCE_${field.toUpperCase()}_MISSING`,id,`${field} is not recorded.`);
    }
    if (a.compatibilityValidated !== true) add("REVIEW","SUBSTITUTION_COMPATIBILITY_UNVERIFIED",id,"Technical/operational compatibility is not explicitly validated.");
    if (a.regulatoryRequirementsValidated !== true) add("REVIEW","REGULATORY_REQUIREMENTS_UNVERIFIED",id,"Applicable regulatory and contractual requirements are not explicitly validated.");
    if (a.testingRequired === true && a.testingEvidenceId && !text(a.testingEvidenceId)) {
      add("REVIEW","SUBSTITUTION_TEST_EVIDENCE_MISSING",id,"Testing is required but supporting evidence is absent.");
    } else if (a.testingRequired === true && !text(a.testingEvidenceId)) {
      add("REVIEW","SUBSTITUTION_TEST_EVIDENCE_MISSING",id,"Testing is required but supporting evidence is absent.");
    }
    if (!Number.isFinite(a.capacityValidatedPct) || a.capacityValidatedPct < 0 || a.capacityValidatedPct > 100) {
      add("REVIEW","CAPACITY_VALIDATION_INVALID",id,"capacityValidatedPct must be a validated percentage from 0 to 100.");
    } else if (Number.isFinite(a.requiredCapacityPct) && a.capacityValidatedPct < a.requiredCapacityPct) {
      add("BLOCKER","ALTERNATE_CAPACITY_INSUFFICIENT",id,`Validated capacity ${a.capacityValidatedPct}% is below required capacity ${a.requiredCapacityPct}%.`);
    }
    if (!Number.isFinite(a.requiredCapacityPct) || a.requiredCapacityPct <= 0 || a.requiredCapacityPct > 100) {
      add("REVIEW","REQUIRED_CAPACITY_UNDEFINED",id,"requiredCapacityPct must be defined between 0 and 100.");
    }
    if (!Number.isFinite(a.transitionLeadTimeDays) || a.transitionLeadTimeDays < 0) {
      add("REVIEW","TRANSITION_LEAD_TIME_MISSING",id,"A non-negative transition lead time is required.");
    }
    if (!text(a.activationCriteria)) add("REVIEW","FALLBACK_ACTIVATION_CRITERIA_MISSING",id,"Fallback activation triggers are not documented.");
    if (!text(a.owner)) add("REVIEW","ALTERNATE_OWNER_MISSING",id,"No accountable alternate-supplier owner is recorded.");
    const validated = date(a.capacityValidatedAt);
    if (!validated) add("REVIEW","CAPACITY_VALIDATION_DATE_MISSING",id,"A valid capacityValidatedAt date is required.");
    else if (validated > now) add("REVIEW","CAPACITY_VALIDATION_DATE_FUTURE",id,"Capacity validation date is later than evaluation date.");
    else if (now - validated > maxAge * 86400000) add("REVIEW","CAPACITY_VALIDATION_STALE",id,`Capacity validation exceeds the ${maxAge}-day freshness window.`);
    if (a.transitionExerciseCompleted !== true) add("REVIEW","TRANSITION_EXERCISE_NOT_CONFIRMED",id,"No completed transition exercise is recorded.");
    if (a.status === "unavailable" || a.status === "disqualified") add("BLOCKER","ALTERNATE_UNAVAILABLE",id,"Alternate is recorded as unavailable or disqualified.");
  }
  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  return {
    schemaVersion:1, phase:334,
    audit:"alternate-supplier-qualification-substitution-feasibility-capacity-validation-transition-readiness",
    readOnly:true, mutated:false, evaluatedAt:new Date(now).toISOString(),
    status:blockers ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    issues,
    summary:{alternates:alternates.length,blockers,reviewItems:issues.length-blockers,validationMaxAgeDays:maxAge}
  };
}

function selfTest() {
  const valid = {alternates:[{
    alternateId:"alt-1",primaryDependencyId:"dep-1",alternateSupplierId:"sup-2",
    qualificationStatus:"approved",dueDiligenceEvidenceId:"dd-1",capabilityEvidenceId:"cap-1",
    transitionPlanId:"plan-1",compatibilityValidated:true,regulatoryRequirementsValidated:true,
    testingRequired:true,testingEvidenceId:"test-1",capacityValidatedPct:100,requiredCapacityPct:80,
    capacityValidatedAt:"2026-12-01T00:00:00Z",transitionLeadTimeDays:14,
    activationCriteria:"Primary supplier outage",owner:"continuity-lead",transitionExerciseCompleted:true,status:"ready"
  }]};
  if (evaluate(valid).status !== "PASS") throw new Error("complete alternate should PASS");
  const weak = evaluate({alternates:[{alternateId:"alt-2",capacityValidatedPct:20,requiredCapacityPct:80}]});
  if (weak.status !== "BLOCKED") throw new Error("insufficient alternate capacity should BLOCK");
  return {complete:"PASS",insufficientCapacity:weak.status};
}
function main(argv) {
  if (argv.includes("--self-test")) {
    process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n"); return;
  }
  const at=argv.indexOf("--input");
  if (at<0 || !argv[at+1]) { process.stderr.write("Usage: node phase334-...mjs --input alternates.json [--output report.json] [--self-test]\n"); process.exitCode=2; return; }
  const report=evaluate(JSON.parse(fs.readFileSync(argv[at+1],"utf8")));
  const out=JSON.stringify(report,null,2)+"\n", oi=argv.indexOf("--output");
  if (oi>=0 && argv[oi+1]) fs.writeFileSync(argv[oi+1],out); else process.stdout.write(out);
  if (report.status==="BLOCKED") process.exitCode=1;
}
if (process.argv[1] && import.meta.url===new URL(`file://${process.argv[1]}`).href) main(process.argv.slice(2));
