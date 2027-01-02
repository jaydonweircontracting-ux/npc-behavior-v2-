#!/usr/bin/env node
/**
 * Phase 383 — Sustainment Monitoring Exception and Reopening Governance
 * Read-only deterministic metadata audit; no operational records are mutated.
 */
import fs from "node:fs";

const list = value => Array.isArray(value) ? value : [];
const text = value => typeof value === "string" ? value.trim() : "";
const time = value => value == null || value === "" ? null : Date.parse(value);
const issue = (issues, severity, code, id, message) => issues.push({severity, code, recordId:id || null, message});

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new Error("Invalid audit clock");
  const issues = [];
  const actions = list(input?.actions);
  const exceptions = list(input?.exceptions);
  const reopenings = list(input?.reopenings);
  const actionIds = new Set(actions.map(x => text(x?.id)).filter(Boolean));
  const exceptionIds = new Set();
  const reopeningIds = new Set();

  for (const ex of exceptions) {
    const id = text(ex?.id);
    if (!id || exceptionIds.has(id)) issue(issues,"BLOCKER","EXCEPTION_ID_MISSING_OR_DUPLICATE",id,"Exception identifier is missing or duplicated.");
    exceptionIds.add(id);
    const actionId = text(ex?.actionId);
    if (!actionIds.has(actionId)) issue(issues,"BLOCKER","EXCEPTION_ACTION_UNKNOWN",id,"Exception references an unknown preventive action.");
    if (!text(ex?.type)) issue(issues,"REVIEW","EXCEPTION_TYPE_MISSING",id,"Exception type or monitoring failure category is missing.");
    if (!["low","moderate","high","critical"].includes(ex?.severity)) issue(issues,"BLOCKER","EXCEPTION_SEVERITY_INVALID",id,"Severity must be low, moderate, high, or critical.");
    if (!time(ex?.detectedAt) || !time(ex?.detectedAt) <= now) {
      // Invalid/future dates are handled explicitly below; this branch only flags invalid values.
      if (!Number.isFinite(time(ex?.detectedAt))) issue(issues,"BLOCKER","EXCEPTION_DETECTION_DATE_INVALID",id,"Detection timestamp is missing or invalid.");
    }
    if (Number.isFinite(time(ex?.detectedAt)) && time(ex.detectedAt) > now) issue(issues,"REVIEW","EXCEPTION_DETECTION_DATE_FUTURE",id,"Detection timestamp is in the future.");
    if (!text(ex?.detectedBy)) issue(issues,"REVIEW","EXCEPTION_DETECTOR_MISSING",id,"No detecting person or monitoring process is identified.");
    if (!text(ex?.impactAssessmentRef)) issue(issues,"REVIEW","IMPACT_ASSESSMENT_MISSING",id,"Impact assessment reference is absent.");
    if (!text(ex?.containmentActionRef)) issue(issues,"BLOCKER","CONTAINMENT_ACTION_MISSING",id,"No containment action reference is recorded.");
    if (!text(ex?.owner)) issue(issues,"BLOCKER","EXCEPTION_OWNER_MISSING",id,"No accountable exception owner is assigned.");
    const deadline = time(ex?.escalationDueAt);
    if (!Number.isFinite(deadline)) issue(issues,"BLOCKER","ESCALATION_DEADLINE_MISSING",id,"A valid escalation deadline is required.");
    else if (deadline < now && !time(ex?.escalatedAt)) issue(issues,"BLOCKER","ESCALATION_OVERDUE",id,"Escalation deadline passed without an escalation timestamp.");
    if (["high","critical"].includes(ex?.severity) && !time(ex?.escalatedAt)) issue(issues,"BLOCKER","HIGH_SEVERITY_NOT_ESCALATED",id,"High or critical exception has no escalation timestamp.");
    if (ex?.status !== "closed" && !text(ex?.resolutionPlanRef)) issue(issues,"REVIEW","RESOLUTION_PLAN_MISSING",id,"Open exception lacks a resolution plan reference.");
    if (ex?.status === "closed" && (!time(ex?.closedAt) || !text(ex?.closureEvidenceRef) || !text(ex?.closureApprovedBy))) issue(issues,"BLOCKER","EXCEPTION_CLOSURE_INCOMPLETE",id,"Closed exception requires closure date, evidence, and approver.");
  }

  for (const reopening of reopenings) {
    const id = text(reopening?.id);
    if (!id || reopeningIds.has(id)) issue(issues,"BLOCKER","REOPENING_ID_MISSING_OR_DUPLICATE",id,"Reopening identifier is missing or duplicated.");
    reopeningIds.add(id);
    const actionId = text(reopening?.actionId);
    if (!actionIds.has(actionId)) issue(issues,"BLOCKER","REOPENING_ACTION_UNKNOWN",id,"Reopening references an unknown preventive action.");
    if (!text(reopening?.triggerEvidenceRef)) issue(issues,"BLOCKER","REOPENING_TRIGGER_EVIDENCE_MISSING",id,"Reopening lacks a trigger evidence reference.");
    if (!text(reopening?.authorizedBy) || !time(reopening?.authorizedAt)) issue(issues,"BLOCKER","REOPENING_AUTHORIZATION_INCOMPLETE",id,"Reopening requires an identified authority and valid timestamp.");
    if (!text(reopening?.replacementControlRef) && reopening?.status !== "pending") issue(issues,"REVIEW","REPLACEMENT_CONTROL_MISSING",id,"Reopened action has no replacement or interim control reference.");
    if (!text(reopening?.owner)) issue(issues,"BLOCKER","REOPENED_ACTION_OWNER_MISSING",id,"Reopened work has no accountable owner.");
    if (reopening?.status === "returned-to-sustainment" && (!text(reopening?.verificationEvidenceRef) || !text(reopening?.returnApprovedBy) || !time(reopening?.returnApprovedAt))) issue(issues,"BLOCKER","RETURN_TO_SUSTAINMENT_UNVERIFIED",id,"Return to sustainment requires verification evidence and approval.");
  }

  const unresolved = exceptions.filter(x => x?.status !== "closed").length;
  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const status = blockers ? "BLOCKED" : issues.length ? "REVIEW" : "PASS";
  return {
    schemaVersion:1, phase:383,
    audit:"sustainment-monitoring-exception-and-reopening-governance",
    readOnly:true, mutated:false, evaluatedAt:new Date(now).toISOString(),
    status, issues,
    summary:{actions:actions.length, exceptions:exceptions.length, unresolvedExceptions:unresolved, reopenings:reopenings.length, blockers, reviews:issues.length-blockers},
    limitations:["Evaluates supplied register metadata and references only.","Does not authenticate evidence, prove escalation occurred, test replacement controls, or establish that return-to-sustainment is safe."]
  };
}

function selfTest() {
  const clean = evaluate({});
  if (clean.status !== "PASS" || clean.mutated !== false) throw new Error("empty-register test failed");
  const bad = evaluate({
    actions:[{id:"A1"}],
    exceptions:[{id:"E1",actionId:"UNKNOWN",severity:"critical",status:"open",escalationDueAt:"2026-01-01"}],
    reopenings:[{id:"R1",actionId:"UNKNOWN",status:"returned-to-sustainment"}]
  });
  for (const code of ["EXCEPTION_ACTION_UNKNOWN","ESCALATION_OVERDUE","HIGH_SEVERITY_NOT_ESCALATED","REOPENING_ACTION_UNKNOWN","RETURN_TO_SUSTAINMENT_UNVERIFIED"]) {
    if (!bad.issues.some(x=>x.code===code)) throw new Error("expected finding missing: "+code);
  }
  return {passed:2};
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1],"file:").href) {
  const args=process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n"); process.exit(0); }
  const at=args.indexOf("--input");
  if (at<0 || !args[at+1]) { console.error("Usage: node phase383-...mjs --input register.json [--output report.json] [--self-test]"); process.exit(2); }
  const report=evaluate(JSON.parse(fs.readFileSync(args[at+1],"utf8")));
  const out=JSON.stringify(report,null,2)+"\n";
  const outAt=args.indexOf("--output");
  if (outAt>=0 && args[outAt+1]) fs.writeFileSync(args[outAt+1],out); else process.stdout.write(out);
  process.exit(report.status==="BLOCKED"?2:report.status==="REVIEW"?1:0);
}
