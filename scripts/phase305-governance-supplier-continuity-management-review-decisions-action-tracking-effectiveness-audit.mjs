#!/usr/bin/env node
/**
 * Phase305 — Supplier Continuity Management Review Decisions, Action Tracking and Effectiveness Audit
 * Local, deterministic, read-only register inspection.
 */
import fs from "node:fs";

const arr = v => Array.isArray(v) ? v : [];
const str = v => typeof v === "string" ? v.trim() : "";
const time = v => { const n = Date.parse(v); return str(v) && Number.isFinite(n) ? n : null; };
const add = (issues, code, severity, path, message) => issues.push({code,severity,path,message});

export function evaluate(input, nowValue = new Date().toISOString()) {
  const issues = [];
  const reviews = arr(input?.reviews);
  const actions = arr(input?.actions);
  const evidence = arr(input?.effectivenessEvidence);
  const now = time(nowValue);
  const reviewIds = new Set();
  const actionIds = new Set();
  const linkedReviews = new Set();

  if (!now) add(issues,"AUDIT_CLOCK_INVALID","high","now","Evaluation timestamp is invalid.");

  reviews.forEach((r,i) => {
    const p = `reviews[${i}]`;
    const id = str(r?.id);
    if (!id) add(issues,"REVIEW_ID_MISSING","high",p,"Review has no stable identifier.");
    else if (reviewIds.has(id)) add(issues,"REVIEW_ID_DUPLICATE","high",p,`Duplicate review identifier: ${id}.`);
    else reviewIds.add(id);
    if (!time(r?.heldAt)) add(issues,"REVIEW_DATE_INVALID","high",p,"Review date is missing or invalid.");
    if (!str(r?.scope)) add(issues,"REVIEW_SCOPE_MISSING","medium",p,"Review scope is not recorded.");
    if (!str(r?.attendees)) add(issues,"REVIEW_ATTENDEES_MISSING","low",p,"Attendees or an explicit attendance record is absent.");
    if (!str(r?.chair)) add(issues,"REVIEW_CHAIR_MISSING","medium",p,"Review chair is missing.");
    if (!str(r?.inputsConsidered)) add(issues,"REVIEW_INPUTS_MISSING","high",p,"Continuity metrics, incidents, changes, tests, and exceptions considered are not identified.");
    if (!str(r?.decisions)) add(issues,"REVIEW_DECISIONS_MISSING","high",p,"Decisions or an explicit no-change rationale are missing.");
    if (!str(r?.minutesRef)) add(issues,"REVIEW_MINUTES_MISSING","high",p,"Minutes or decision evidence reference is missing.");
    if (r?.followUpRequired === true && !str(r?.followUpActionIds))
      add(issues,"REVIEW_FOLLOWUP_UNLINKED","high",p,"Review requires follow-up but does not identify action records.");
    if (id) linkedReviews.add(id);
  });

  actions.forEach((a,i) => {
    const p = `actions[${i}]`;
    const id = str(a?.id);
    if (!id) add(issues,"ACTION_ID_MISSING","high",p,"Action has no stable identifier.");
    else if (actionIds.has(id)) add(issues,"ACTION_ID_DUPLICATE","high",p,`Duplicate action identifier: ${id}.`);
    else actionIds.add(id);
    if (!str(a?.reviewId) || !reviewIds.has(str(a?.reviewId)))
      add(issues,"ACTION_REVIEW_LINK_INVALID","high",p,"Action is not linked to a review in this register.");
    if (!str(a?.description)) add(issues,"ACTION_DESCRIPTION_MISSING","medium",p,"Action description is missing.");
    if (!str(a?.owner)) add(issues,"ACTION_OWNER_MISSING","high",p,"Action owner is missing.");
    const due = time(a?.dueAt);
    if (!due) add(issues,"ACTION_DUE_DATE_INVALID","high",p,"Action due date is missing or invalid.");
    if (!str(a?.priority)) add(issues,"ACTION_PRIORITY_MISSING","low",p,"Action priority is not recorded.");
    if (!str(a?.status)) add(issues,"ACTION_STATUS_MISSING","medium",p,"Action status is missing.");
    if (due && now && due < now && !["complete","cancelled","accepted-risk"].includes(a?.status))
      add(issues,"ACTION_OVERDUE","high",p,"Action is past due and remains unresolved.");
    if (a?.status === "complete" && !str(a?.completionEvidence))
      add(issues,"ACTION_COMPLETION_EVIDENCE_MISSING","high",p,"Completed action has no completion evidence.");
    if (a?.status === "accepted-risk" && (!str(a?.riskAcceptanceOwner) || !str(a?.riskAcceptanceRationale) || !time(a?.riskAcceptanceExpiry)))
      add(issues,"ACTION_RISK_ACCEPTANCE_INCOMPLETE","high",p,"Accepted-risk action lacks approver, rationale, or expiry.");
    if (a?.effectivenessRequired === true && a?.status === "complete" && !str(a?.effectivenessEvidenceIds))
      add(issues,"ACTION_EFFECTIVENESS_UNLINKED","high",p,"Completed action requires effectiveness evidence but has no evidence links.");
  });

  evidence.forEach((e,i) => {
    const p = `effectivenessEvidence[${i}]`;
    if (!str(e?.id)) add(issues,"EFFECTIVENESS_ID_MISSING","medium",p,"Evidence record has no stable identifier.");
    if (!str(e?.actionId) || !actionIds.has(str(e?.actionId)))
      add(issues,"EFFECTIVENESS_ACTION_LINK_INVALID","high",p,"Effectiveness evidence is not linked to an action in this register.");
    if (!time(e?.testedAt)) add(issues,"EFFECTIVENESS_DATE_INVALID","medium",p,"Test or validation date is missing or invalid.");
    if (!str(e?.method)) add(issues,"EFFECTIVENESS_METHOD_MISSING","medium",p,"Effectiveness method is not described.");
    if (!str(e?.expectedOutcome)) add(issues,"EFFECTIVENESS_EXPECTATION_MISSING","medium",p,"Expected outcome or acceptance criterion is missing.");
    if (!str(e?.observedOutcome)) add(issues,"EFFECTIVENESS_OBSERVATION_MISSING","high",p,"Observed outcome is missing.");
    if (!["effective","ineffective","inconclusive"].includes(e?.result))
      add(issues,"EFFECTIVENESS_RESULT_INVALID","high",p,"Result must be effective, ineffective, or inconclusive.");
    if (["ineffective","inconclusive"].includes(e?.result) && !str(e?.retestOrEscalation))
      add(issues,"EFFECTIVENESS_FOLLOWUP_MISSING","high",p,"Ineffective or inconclusive result has no retest or escalation plan.");
    if (!str(e?.evidenceRef)) add(issues,"EFFECTIVENESS_REFERENCE_MISSING","high",p,"Supporting evidence reference is missing.");
    if (!str(e?.reviewer)) add(issues,"EFFECTIVENESS_REVIEWER_MISSING","medium",p,"Effectiveness reviewer is missing.");
  });

  const high = issues.filter(x=>x.severity==="high").length;
  const medium = issues.filter(x=>x.severity==="medium").length;
  return {schemaVersion:1,readOnly:true,mutated:false,status:high?"BLOCKED":medium||issues.length?"REVIEW":"PASS",
    issues,summary:{reviews:reviews.length,actions:actions.length,effectivenessEvidence:evidence.length,
      high,medium,low:issues.length-high-medium}};
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    const result = evaluate({reviews:[],actions:[],effectivenessEvidence:[]});
    if (result.status !== "PASS" || result.mutated !== false) process.exitCode=1;
    console.log(JSON.stringify(result,null,2)); return;
  }
  const at=args.indexOf("--input");
  if(at<0||!args[at+1]) { console.error("Usage: node phase305-...mjs --input register.json [--output report.json] | --self-test"); process.exitCode=2; return; }
  const input=JSON.parse(fs.readFileSync(args[at+1],"utf8"));
  const result=evaluate(input);
  const oi=args.indexOf("--output"), json=JSON.stringify(result,null,2)+"\n";
  if(oi>=0&&args[oi+1]) fs.writeFileSync(args[oi+1],json); else process.stdout.write(json);
  if(result.status!=="PASS") process.exitCode=1;
}
main();
