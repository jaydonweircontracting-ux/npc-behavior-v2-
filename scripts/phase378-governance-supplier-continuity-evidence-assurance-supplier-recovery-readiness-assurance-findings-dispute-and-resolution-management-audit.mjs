#!/usr/bin/env node
/**
 * Phase 378 — Assurance Findings Dispute and Resolution Management.
 * Deterministic, read-only metadata audit; it does not adjudicate disputes.
 */
import fs from "node:fs";

const has = v => v !== undefined && v !== null && String(v).trim() !== "";
const validDate = v => typeof v === "string" && v.trim() !== "" && Number.isFinite(Date.parse(v));
const add = (issues, severity, code, path, message) => issues.push({severity, code, path, message});

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  if (!validDate(nowValue)) throw new Error("nowValue must be a valid ISO date");
  const now = Date.parse(nowValue);
  const issues = [];
  const data = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  if (data !== input) add(issues, "BLOCKER", "INVALID_REGISTER", "$", "Input must be a JSON object.");

  const findings = Array.isArray(data.assuranceFindings) ? data.assuranceFindings : [];
  const disputes = Array.isArray(data.findingDisputes) ? data.findingDisputes : [];
  const responses = Array.isArray(data.reviewerResponses) ? data.reviewerResponses : [];
  const decisions = Array.isArray(data.adjudications) ? data.adjudications : [];
  const appeals = Array.isArray(data.appeals) ? data.appeals : [];
  const actions = Array.isArray(data.resolutionActions) ? data.resolutionActions : [];
  const findingIds = new Set();
  const disputeIds = new Set();

  findings.forEach((f, i) => {
    const p = `assuranceFindings[${i}]`;
    if (!has(f?.id)) add(issues, "BLOCKER", "FINDING_ID_MISSING", p, "Assurance finding requires an id.");
    else if (findingIds.has(f.id)) add(issues, "BLOCKER", "FINDING_ID_DUPLICATE", p, "Assurance finding id is duplicated.");
    else findingIds.add(f.id);
    for (const field of ["reviewId", "title", "severity", "status", "raisedAt", "owner"]) {
      if (!has(f?.[field])) add(issues, "REVIEW", "FINDING_FIELD_MISSING", `${p}.${field}`, `Finding field ${field} is missing.`);
    }
    if (has(f?.raisedAt) && !validDate(f.raisedAt)) add(issues, "BLOCKER", "FINDING_DATE_INVALID", `${p}.raisedAt`, "Finding raised date is invalid.");
  });

  disputes.forEach((d, i) => {
    const p = `findingDisputes[${i}]`;
    if (!has(d?.id)) add(issues, "BLOCKER", "DISPUTE_ID_MISSING", p, "Dispute requires an id.");
    else if (disputeIds.has(d.id)) add(issues, "BLOCKER", "DISPUTE_ID_DUPLICATE", p, "Dispute id is duplicated.");
    else disputeIds.add(d.id);
    for (const field of ["findingId", "raisedBy", "raisedAt", "challengeGrounds", "challengedEvidenceRefs", "requestedOutcome", "status", "resolutionDueAt"]) {
      if (d?.[field] === undefined || d?.[field] === null || (typeof d[field] === "string" && !d[field].trim())) {
        add(issues, "REVIEW", "DISPUTE_FIELD_MISSING", `${p}.${field}`, `Dispute field ${field} is missing.`);
      }
    }
    if (!findingIds.has(d?.findingId)) add(issues, "BLOCKER", "DISPUTE_FINDING_UNLINKED", p, "Dispute does not reference a known assurance finding.");
    if (has(d?.raisedAt) && !validDate(d.raisedAt)) add(issues, "BLOCKER", "DISPUTE_RAISED_DATE_INVALID", `${p}.raisedAt`, "Dispute raised date is invalid.");
    if (has(d?.resolutionDueAt) && !validDate(d.resolutionDueAt)) add(issues, "BLOCKER", "DISPUTE_DUE_DATE_INVALID", `${p}.resolutionDueAt`, "Dispute resolution due date is invalid.");
    else if (validDate(d?.resolutionDueAt) && Date.parse(d.resolutionDueAt) < now && !["resolved", "withdrawn", "rejected"].includes(d?.status)) {
      add(issues, "BLOCKER", "DISPUTE_OVERDUE", p, "Dispute resolution deadline has passed while the dispute remains open.");
    }
    if (d?.status === "resolved" && !decisions.some(a => a?.disputeId === d.id && has(a?.decisionRecordRef))) {
      add(issues, "BLOCKER", "RESOLVED_DISPUTE_WITHOUT_DECISION", p, "Dispute is marked resolved without a linked adjudication record.");
    }
  });

  responses.forEach((r, i) => {
    const p = `reviewerResponses[${i}]`;
    for (const field of ["disputeId", "responder", "respondedAt", "position", "rationale", "supportingEvidenceRefs"]) {
      if (r?.[field] === undefined || r?.[field] === null || (typeof r[field] === "string" && !r[field].trim())) {
        add(issues, "REVIEW", "REVIEWER_RESPONSE_FIELD_MISSING", `${p}.${field}`, `Reviewer response field ${field} is missing.`);
      }
    }
    if (!disputeIds.has(r?.disputeId)) add(issues, "BLOCKER", "RESPONSE_DISPUTE_UNLINKED", p, "Reviewer response is not linked to a known dispute.");
    if (has(r?.respondedAt) && !validDate(r.respondedAt)) add(issues, "BLOCKER", "RESPONSE_DATE_INVALID", `${p}.respondedAt`, "Reviewer response date is invalid.");
  });

  decisions.forEach((a, i) => {
    const p = `adjudications[${i}]`;
    for (const field of ["disputeId", "authority", "decisionMaker", "decidedAt", "decision", "rationale", "decisionRecordRef"]) {
      if (!has(a?.[field])) add(issues, "REVIEW", "ADJUDICATION_FIELD_MISSING", `${p}.${field}`, `Adjudication field ${field} is missing.`);
    }
    if (!disputeIds.has(a?.disputeId)) add(issues, "BLOCKER", "ADJUDICATION_DISPUTE_UNLINKED", p, "Adjudication is not linked to a known dispute.");
    if (has(a?.decidedAt) && !validDate(a.decidedAt)) add(issues, "BLOCKER", "ADJUDICATION_DATE_INVALID", `${p}.decidedAt`, "Adjudication date is invalid.");
    if (a?.decision === "upheld" && !has(a?.upheldFindingStatus)) add(issues, "REVIEW", "UPHELD_OUTCOME_UNSPECIFIED", p, "Upheld decision does not record the resulting finding status.");
    if (a?.decision === "amended" && !has(a?.amendedFindingRef)) add(issues, "REVIEW", "AMENDED_OUTCOME_UNLINKED", p, "Amended decision has no revised finding reference.");
  });

  appeals.forEach((a, i) => {
    const p = `appeals[${i}]`;
    for (const field of ["id", "disputeId", "appellant", "raisedAt", "grounds", "status", "appealAuthority"]) {
      if (!has(a?.[field])) add(issues, "REVIEW", "APPEAL_FIELD_MISSING", `${p}.${field}`, `Appeal field ${field} is missing.`);
    }
    if (!disputeIds.has(a?.disputeId)) add(issues, "BLOCKER", "APPEAL_DISPUTE_UNLINKED", p, "Appeal is not linked to a known dispute.");
    if (has(a?.raisedAt) && !validDate(a.raisedAt)) add(issues, "BLOCKER", "APPEAL_DATE_INVALID", `${p}.raisedAt`, "Appeal date is invalid.");
    if (a?.status === "decided" && (!has(a?.decision) || !has(a?.decisionRecordRef) || !has(a?.decidedAt))) {
      add(issues, "BLOCKER", "APPEAL_DECISION_INCOMPLETE", p, "Decided appeal lacks a decision, date, or decision record reference.");
    }
  });

  actions.forEach((a, i) => {
    const p = `resolutionActions[${i}]`;
    for (const field of ["id", "disputeId", "description", "owner", "dueAt", "status"]) {
      if (!has(a?.[field])) add(issues, "REVIEW", "RESOLUTION_ACTION_FIELD_MISSING", `${p}.${field}`, `Resolution action field ${field} is missing.`);
    }
    if (!disputeIds.has(a?.disputeId)) add(issues, "BLOCKER", "ACTION_DISPUTE_UNLINKED", p, "Resolution action is not linked to a known dispute.");
    if (has(a?.dueAt) && !validDate(a.dueAt)) add(issues, "BLOCKER", "ACTION_DUE_DATE_INVALID", `${p}.dueAt`, "Resolution action due date is invalid.");
    else if (validDate(a?.dueAt) && Date.parse(a.dueAt) < now && a?.status !== "closed") add(issues, "BLOCKER", "RESOLUTION_ACTION_OVERDUE", p, "Resolution action is overdue and remains open.");
    if (a?.status === "closed" && !has(a?.closureEvidenceRef)) add(issues, "REVIEW", "RESOLUTION_CLOSURE_EVIDENCE_MISSING", p, "Closed resolution action has no closure evidence reference.");
  });

  if (findings.length === 0) add(issues, "REVIEW", "NO_ASSURANCE_FINDINGS", "assuranceFindings", "No assurance findings were supplied.");
  if (disputes.length === 0) add(issues, "REVIEW", "NO_FINDING_DISPUTES", "findingDisputes", "No dispute records were supplied.");
  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviewItems = issues.filter(x => x.severity === "REVIEW").length;
  const openDisputes = disputes.filter(d => !["resolved", "withdrawn", "rejected"].includes(d?.status)).length;
  return {
    schemaVersion: 1,
    phase: 378,
    audit: "supplier-recovery-readiness-assurance-findings-dispute-resolution-management",
    readOnly: true,
    mutated: false,
    evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviewItems ? "REVIEW" : "PASS",
    issues,
    summary: {
      assuranceFindings: findings.length,
      findingDisputes: disputes.length,
      openDisputes,
      reviewerResponses: responses.length,
      adjudications: decisions.length,
      appeals: appeals.length,
      resolutionActions: actions.length,
      blockers,
      reviewItems
    }
  };
}

function selfTest() {
  const good = evaluate({
    assuranceFindings: [{id:"F1",reviewId:"AR1",title:"Evidence gap",severity:"major",status:"open",raisedAt:"2026-12-01T00:00:00Z",owner:"Control owner"}],
    findingDisputes: [{id:"D1",findingId:"F1",raisedBy:"Supplier",raisedAt:"2026-12-02T00:00:00Z",challengeGrounds:"Evidence period disputed",challengedEvidenceRefs:["e1"],requestedOutcome:"reassess",status:"resolved",resolutionDueAt:"2026-12-20T00:00:00Z"}],
    reviewerResponses: [{disputeId:"D1",responder:"Reviewer",respondedAt:"2026-12-05T00:00:00Z",position:"partially accepted",rationale:"scope clarified",supportingEvidenceRefs:["e2"]}],
    adjudications: [{disputeId:"D1",authority:"Independent panel",decisionMaker:"Panel chair",decidedAt:"2026-12-10T00:00:00Z",decision:"amended",rationale:"Finding narrowed",decisionRecordRef:"decision1",amendedFindingRef:"F1-R1"}],
    appeals: [], resolutionActions: []
  });
  if (good.status !== "PASS") throw new Error("complete resolved fixture should PASS");
  const overdue = evaluate({
    assuranceFindings:[{id:"F2"}],
    findingDisputes:[{id:"D2",findingId:"F2",raisedBy:"x",raisedAt:"2026-01-01T00:00:00Z",challengeGrounds:"x",challengedEvidenceRefs:[],requestedOutcome:"x",status:"open",resolutionDueAt:"2026-01-02T00:00:00Z"}]
  });
  if (!overdue.issues.some(x => x.code === "DISPUTE_OVERDUE")) throw new Error("overdue dispute must be flagged");
  return {passed:2};
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const args = process.argv.slice(2), idx = args.indexOf("--input");
  if (idx < 0 || !args[idx + 1]) {
    process.stderr.write("Usage: node phase378-...mjs --input register.json [--output report.json] [--self-test]\n");
    process.exitCode = 2;
  } else {
    const report = evaluate(JSON.parse(fs.readFileSync(args[idx + 1], "utf8")));
    const json = JSON.stringify(report, null, 2) + "\n", out = args.indexOf("--output");
    if (out >= 0 && args[out + 1]) fs.writeFileSync(args[out + 1], json);
    else process.stdout.write(json);
    if (report.status === "BLOCKED") process.exitCode = 1;
  }
}
