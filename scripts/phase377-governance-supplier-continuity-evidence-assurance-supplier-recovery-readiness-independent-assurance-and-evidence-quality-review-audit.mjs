#!/usr/bin/env node
/**
 * Phase 377 — Independent Assurance and Evidence Quality Review.
 * Deterministic, read-only metadata checks; no evidence artifact is opened or authenticated.
 */
import fs from "node:fs";

const has = v => v !== undefined && v !== null && String(v).trim() !== "";
const dateOK = v => typeof v === "string" && v.trim() !== "" && Number.isFinite(Date.parse(v));
const add = (issues, severity, code, path, message) => issues.push({severity, code, path, message});

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  if (!dateOK(nowValue)) throw new Error("nowValue must be a valid ISO date");
  const now = Date.parse(nowValue);
  const issues = [];
  const data = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  if (data !== input) add(issues, "BLOCKER", "INVALID_REGISTER", "$", "Input must be a JSON object.");

  const reviews = Array.isArray(data.assuranceReviews) ? data.assuranceReviews : [];
  const evidence = Array.isArray(data.evidenceItems) ? data.evidenceItems : [];
  const samples = Array.isArray(data.sampleSelections) ? data.sampleSelections : [];
  const exceptions = Array.isArray(data.qualityExceptions) ? data.qualityExceptions : [];
  const actions = Array.isArray(data.remediationActions) ? data.remediationActions : [];
  const evidenceIds = new Set();
  const reviewIds = new Set();

  reviews.forEach((r, i) => {
    const p = `assuranceReviews[${i}]`;
    if (!has(r?.id)) add(issues, "BLOCKER", "REVIEW_ID_MISSING", p, "Assurance review requires an id.");
    else if (reviewIds.has(r.id)) add(issues, "BLOCKER", "REVIEW_ID_DUPLICATE", p, "Assurance review id is duplicated.");
    else reviewIds.add(r.id);
    for (const field of ["scope", "reviewer", "reviewerOrganization", "independenceDeclaration", "startedAt", "completedAt", "methodology", "conclusion"]) {
      if (!has(r?.[field])) add(issues, "REVIEW", "ASSURANCE_REVIEW_FIELD_MISSING", `${p}.${field}`, `Review field ${field} is missing.`);
    }
    if (has(r?.startedAt) && !dateOK(r.startedAt)) add(issues, "BLOCKER", "REVIEW_START_DATE_INVALID", `${p}.startedAt`, "Review start date is invalid.");
    if (has(r?.completedAt) && !dateOK(r.completedAt)) add(issues, "BLOCKER", "REVIEW_COMPLETION_DATE_INVALID", `${p}.completedAt`, "Review completion date is invalid.");
    if (dateOK(r?.startedAt) && dateOK(r?.completedAt) && Date.parse(r.completedAt) < Date.parse(r.startedAt)) {
      add(issues, "BLOCKER", "REVIEW_CHRONOLOGY_INVALID", p, "Review completion precedes its start.");
    }
    if (r?.conclusion === "unqualified" && !has(r?.conclusionRationaleRef)) {
      add(issues, "REVIEW", "UNQUALIFIED_CONCLUSION_RATIONALE_MISSING", p, "Unqualified conclusion has no rationale reference.");
    }
    if (r?.reviewerIsControlOwner === true || r?.reviewerIsEvidencePreparer === true) {
      add(issues, "BLOCKER", "REVIEWER_INDEPENDENCE_CONFLICT", p, "Reviewer is also recorded as a control owner or evidence preparer.");
    }
    if (r?.independenceStatus === "exception" && !has(r?.independenceExceptionApprovalRef)) {
      add(issues, "BLOCKER", "INDEPENDENCE_EXCEPTION_UNAPPROVED", p, "Independence exception has no approval reference.");
    }
  });

  evidence.forEach((e, i) => {
    const p = `evidenceItems[${i}]`;
    if (!has(e?.id)) add(issues, "BLOCKER", "EVIDENCE_ID_MISSING", p, "Evidence item requires an id.");
    else if (evidenceIds.has(e.id)) add(issues, "BLOCKER", "EVIDENCE_ID_DUPLICATE", p, "Evidence item id is duplicated.");
    else evidenceIds.add(e.id);
    for (const field of ["reviewId", "description", "sourceSystem", "sourceOwner", "collectedAt", "evidenceRef", "integrityReference", "periodCovered", "qualityStatus"]) {
      if (!has(e?.[field])) add(issues, "REVIEW", "EVIDENCE_METADATA_MISSING", `${p}.${field}`, `Evidence metadata field ${field} is missing.`);
    }
    if (has(e?.reviewId) && !reviewIds.has(e.reviewId)) add(issues, "BLOCKER", "EVIDENCE_REVIEW_UNLINKED", p, "Evidence item is not linked to a known assurance review.");
    if (has(e?.collectedAt) && !dateOK(e.collectedAt)) add(issues, "BLOCKER", "EVIDENCE_COLLECTION_DATE_INVALID", `${p}.collectedAt`, "Evidence collection date is invalid.");
    else if (dateOK(e?.collectedAt) && Date.parse(e.collectedAt) > now) add(issues, "REVIEW", "EVIDENCE_FUTURE_DATED", p, "Evidence collection date is after the audit clock.");
    if (e?.qualityStatus === "rejected" && !has(e?.rejectionReason)) add(issues, "REVIEW", "REJECTED_EVIDENCE_REASON_MISSING", p, "Rejected evidence has no recorded reason.");
    if (e?.qualityStatus === "stale" && !has(e?.refreshDueAt)) add(issues, "REVIEW", "STALE_EVIDENCE_REFRESH_DATE_MISSING", p, "Stale evidence has no refresh due date.");
    if (has(e?.refreshDueAt) && !dateOK(e.refreshDueAt)) add(issues, "BLOCKER", "EVIDENCE_REFRESH_DATE_INVALID", `${p}.refreshDueAt`, "Evidence refresh due date is invalid.");
    if (e?.integrityStatus === "failed") add(issues, "BLOCKER", "EVIDENCE_INTEGRITY_FAILURE_RECORDED", p, "Evidence integrity metadata reports failure.");
  });

  samples.forEach((s, i) => {
    const p = `sampleSelections[${i}]`;
    for (const field of ["reviewId", "populationDescription", "populationSize", "sampleSize", "selectionMethod", "selectionRationale", "selectedEvidenceIds"]) {
      if (s?.[field] === undefined || s?.[field] === null || (typeof s[field] === "string" && !s[field].trim())) {
        add(issues, "REVIEW", "SAMPLE_METADATA_MISSING", `${p}.${field}`, `Sample field ${field} is missing.`);
      }
    }
    if (!reviewIds.has(s?.reviewId)) add(issues, "BLOCKER", "SAMPLE_REVIEW_UNLINKED", p, "Sample selection is not linked to a known assurance review.");
    if (!Number.isInteger(s?.populationSize) || s.populationSize < 0 || !Number.isInteger(s?.sampleSize) || s.sampleSize < 0) {
      add(issues, "BLOCKER", "SAMPLE_SIZE_INVALID", p, "Population and sample sizes must be non-negative integers.");
    } else if (s.sampleSize > s.populationSize) add(issues, "BLOCKER", "SAMPLE_EXCEEDS_POPULATION", p, "Sample size exceeds the stated population.");
    if (Array.isArray(s?.selectedEvidenceIds)) {
      const unique = new Set(s.selectedEvidenceIds);
      if (unique.size !== s.selectedEvidenceIds.length) add(issues, "BLOCKER", "SAMPLE_DUPLICATE_SELECTION", p, "Sample contains duplicate evidence identifiers.");
      s.selectedEvidenceIds.forEach(id => {
        if (!evidenceIds.has(id)) add(issues, "BLOCKER", "SAMPLE_EVIDENCE_UNKNOWN", p, `Selected evidence id ${id} is not in the evidence register.`);
      });
      if (s.sampleSize !== undefined && s.sampleSize !== s.selectedEvidenceIds.length) {
        add(issues, "REVIEW", "SAMPLE_COUNT_MISMATCH", p, "Declared sample size differs from selected evidence identifier count.");
      }
    }
  });

  exceptions.forEach((x, i) => {
    const p = `qualityExceptions[${i}]`;
    for (const field of ["id", "reviewId", "evidenceId", "issue", "severity", "disposition", "owner"]) {
      if (!has(x?.[field])) add(issues, "REVIEW", "QUALITY_EXCEPTION_FIELD_MISSING", `${p}.${field}`, `Quality exception field ${field} is missing.`);
    }
    if (!reviewIds.has(x?.reviewId)) add(issues, "BLOCKER", "EXCEPTION_REVIEW_UNLINKED", p, "Quality exception is not linked to a known assurance review.");
    if (!evidenceIds.has(x?.evidenceId)) add(issues, "BLOCKER", "EXCEPTION_EVIDENCE_UNLINKED", p, "Quality exception is not linked to a known evidence item.");
    if (x?.severity === "critical" && x?.status !== "closed" && !has(x?.escalationRef)) {
      add(issues, "BLOCKER", "CRITICAL_EXCEPTION_NOT_ESCALATED", p, "Open critical evidence-quality exception has no escalation reference.");
    }
  });

  actions.forEach((a, i) => {
    const p = `remediationActions[${i}]`;
    for (const field of ["id", "exceptionId", "owner", "dueAt", "status"]) {
      if (!has(a?.[field])) add(issues, "REVIEW", "REMEDIATION_FIELD_MISSING", `${p}.${field}`, `Remediation field ${field} is missing.`);
    }
    if (!exceptions.some(x => x?.id === a?.exceptionId)) add(issues, "BLOCKER", "REMEDIATION_EXCEPTION_UNLINKED", p, "Remediation action is not linked to a known quality exception.");
    if (has(a?.dueAt) && !dateOK(a.dueAt)) add(issues, "BLOCKER", "REMEDIATION_DUE_DATE_INVALID", `${p}.dueAt`, "Remediation due date is invalid.");
    else if (dateOK(a?.dueAt) && Date.parse(a.dueAt) < now && a?.status !== "closed") add(issues, "BLOCKER", "REMEDIATION_OVERDUE", p, "Remediation action is overdue and remains open.");
    if (a?.status === "closed" && !has(a?.closureEvidenceRef)) add(issues, "REVIEW", "REMEDIATION_CLOSURE_EVIDENCE_MISSING", p, "Closed remediation action has no closure evidence reference.");
  });

  if (reviews.length === 0) add(issues, "REVIEW", "NO_ASSURANCE_REVIEWS", "assuranceReviews", "No independent assurance reviews were supplied.");
  if (evidence.length === 0) add(issues, "REVIEW", "NO_EVIDENCE_ITEMS", "evidenceItems", "No evidence metadata was supplied.");
  if (samples.length === 0) add(issues, "REVIEW", "NO_SAMPLE_SELECTIONS", "sampleSelections", "No sampling records were supplied.");

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviewItems = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1,
    phase: 377,
    audit: "supplier-recovery-readiness-independent-assurance-evidence-quality-review",
    readOnly: true,
    mutated: false,
    evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviewItems ? "REVIEW" : "PASS",
    issues,
    summary: {
      assuranceReviews: reviews.length,
      evidenceItems: evidence.length,
      sampleSelections: samples.length,
      qualityExceptions: exceptions.length,
      remediationActions: actions.length,
      blockers,
      reviewItems
    }
  };
}

function selfTest() {
  const good = evaluate({
    assuranceReviews: [{id:"AR1",scope:"recovery controls",reviewer:"External assessor",reviewerOrganization:"Independent Co",independenceDeclaration:"Declared",startedAt:"2026-12-01T00:00:00Z",completedAt:"2026-12-10T00:00:00Z",methodology:"sample test",conclusion:"qualified"}],
    evidenceItems: [{id:"E1",reviewId:"AR1",description:"test record",sourceSystem:"ticketing",sourceOwner:"Ops",collectedAt:"2026-12-09T00:00:00Z",evidenceRef:"ref1",integrityReference:"hashref",periodCovered:"2026-Q4",qualityStatus:"accepted"}],
    sampleSelections: [{reviewId:"AR1",populationDescription:"recovery tests",populationSize:10,sampleSize:1,selectionMethod:"random",selectionRationale:"coverage",selectedEvidenceIds:["E1"]}],
    qualityExceptions: [], remediationActions: []
  });
  if (good.status !== "PASS") throw new Error("complete fixture should PASS");
  const conflict = evaluate({assuranceReviews:[{id:"AR2",reviewerIsControlOwner:true}]});
  if (!conflict.issues.some(x => x.code === "REVIEWER_INDEPENDENCE_CONFLICT")) throw new Error("independence conflict must be flagged");
  return {passed:2};
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const args = process.argv.slice(2), idx = args.indexOf("--input");
  if (idx < 0 || !args[idx + 1]) {
    process.stderr.write("Usage: node phase377-...mjs --input register.json [--output report.json] [--self-test]\n");
    process.exitCode = 2;
  } else {
    const report = evaluate(JSON.parse(fs.readFileSync(args[idx + 1], "utf8")));
    const json = JSON.stringify(report, null, 2) + "\n", out = args.indexOf("--output");
    if (out >= 0 && args[out + 1]) fs.writeFileSync(args[out + 1], json);
    else process.stdout.write(json);
    if (report.status === "BLOCKED") process.exitCode = 1;
  }
}
