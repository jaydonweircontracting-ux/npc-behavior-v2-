#!/usr/bin/env node
/**
 * Phase 384 — Sustainment Exception Trend and Systemic Control Improvement
 * Deterministic, read-only register audit. No source records are modified.
 */
import fs from "node:fs";

const rows = value => Array.isArray(value) ? value : [];
const s = value => typeof value === "string" ? value.trim() : "";
const date = value => value == null || value === "" ? NaN : Date.parse(value);
const finding = (issues,severity,code,id,message) => issues.push({severity,code,recordId:id||null,message});

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new Error("nowValue must be a valid date");
  const issues = [];
  const exceptions = rows(input?.exceptions);
  const improvements = rows(input?.improvements);
  const windows = input?.trendWindowDays == null ? 90 : Number(input.trendWindowDays);
  if (!Number.isInteger(windows) || windows <= 0) throw new Error("trendWindowDays must be a positive integer");
  const cutoff = now - windows * 86400000;
  const exceptionIds = new Set();
  const improvementIds = new Set();
  const recentByCategory = new Map();
  const recentByControl = new Map();

  for (const ex of exceptions) {
    const id = s(ex?.id);
    if (!id || exceptionIds.has(id)) finding(issues,"BLOCKER","EXCEPTION_ID_MISSING_OR_DUPLICATE",id,"Exception ID is missing or duplicated.");
    exceptionIds.add(id);
    const detected = date(ex?.detectedAt);
    if (!Number.isFinite(detected)) finding(issues,"BLOCKER","DETECTION_DATE_INVALID",id,"Exception detection date is missing or invalid.");
    else if (detected > now) finding(issues,"REVIEW","DETECTION_DATE_IN_FUTURE",id,"Exception detection date is in the future.");
    if (!s(ex?.category)) finding(issues,"REVIEW","ROOT_CAUSE_CATEGORY_MISSING",id,"A normalized systemic cause category is required for trend analysis.");
    if (!s(ex?.controlId)) finding(issues,"REVIEW","CONTROL_LINK_MISSING",id,"Exception is not linked to an affected control.");
    if (Number.isFinite(detected) && detected >= cutoff && detected <= now) {
      const category=s(ex?.category)||"UNCLASSIFIED";
      const control=s(ex?.controlId)||"UNLINKED";
      recentByCategory.set(category,(recentByCategory.get(category)||0)+1);
      recentByControl.set(control,(recentByControl.get(control)||0)+1);
    }
  }

  for (const imp of improvements) {
    const id=s(imp?.id);
    if (!id || improvementIds.has(id)) finding(issues,"BLOCKER","IMPROVEMENT_ID_MISSING_OR_DUPLICATE",id,"Improvement ID is missing or duplicated.");
    improvementIds.add(id);
    const category=s(imp?.category);
    if (!category) finding(issues,"REVIEW","IMPROVEMENT_CATEGORY_MISSING",id,"Improvement lacks a normalized systemic cause category.");
    const linked=rows(imp?.exceptionIds).map(s).filter(Boolean);
    if (!linked.length) finding(issues,"REVIEW","IMPROVEMENT_EXCEPTION_LINKS_MISSING",id,"Improvement is not linked to source exceptions.");
    for (const ref of linked) if (!exceptionIds.has(ref)) finding(issues,"REVIEW","IMPROVEMENT_EXCEPTION_UNKNOWN",id,"Improvement references unknown exception "+ref+".");
    if (!s(imp?.owner)) finding(issues,"BLOCKER","IMPROVEMENT_OWNER_MISSING",id,"No accountable improvement owner is recorded.");
    if (!s(imp?.controlId)) finding(issues,"REVIEW","IMPROVEMENT_CONTROL_LINK_MISSING",id,"Improvement is not linked to a target control.");
    if (!s(imp?.target)) finding(issues,"REVIEW","MEASURABLE_TARGET_MISSING",id,"No measurable reduction or control-performance target is specified.");
    if (!date(imp?.dueAt) || !Number.isFinite(date(imp?.dueAt))) finding(issues,"REVIEW","IMPROVEMENT_DUE_DATE_INVALID",id,"Improvement due date is missing or invalid.");
    else if (date(imp.dueAt)<now && imp?.status!=="completed") finding(issues,"BLOCKER","IMPROVEMENT_OVERDUE",id,"Improvement is overdue and not marked completed.");
    if (imp?.status==="completed" && (!s(imp?.validationEvidenceRef)||!s(imp?.validatedBy)||!Number.isFinite(date(imp?.validatedAt)))) finding(issues,"BLOCKER","IMPROVEMENT_VALIDATION_INCOMPLETE",id,"Completed improvement lacks validation evidence, validator, or validation date.");
    if (imp?.status==="completed" && imp?.recurrenceReduced!==true && imp?.effectiveness!=="effective") finding(issues,"REVIEW","REDUCTION_NOT_DEMONSTRATED",id,"Completed improvement has no demonstrated recurrence reduction or effective outcome.");
    const observed=Number(imp?.observedRecurrence);
    const baseline=Number(imp?.baselineRecurrence);
    if (Number.isFinite(observed) && Number.isFinite(baseline) && observed>baseline) finding(issues,"REVIEW","RECURRENCE_WORSENED",id,"Observed recurrence exceeds the recorded baseline.");
  }

  const hotCategories=[...recentByCategory.entries()].filter(([,count])=>count>=2).map(([category,count])=>({category,count}));
  const hotControls=[...recentByControl.entries()].filter(([,count])=>count>=2).map(([controlId,count])=>({controlId,count}));
  for (const item of hotCategories) {
    const covered=improvements.some(x=>s(x?.category)===item.category && x?.status!=="cancelled");
    if (!covered) finding(issues,"REVIEW","REPEATED_CATEGORY_WITHOUT_IMPROVEMENT",item.category,"Repeated category in the trend window has no linked systemic improvement.");
  }
  for (const item of hotControls) {
    const covered=improvements.some(x=>s(x?.controlId)===item.controlId && x?.status!=="cancelled");
    if (!covered) finding(issues,"REVIEW","REPEATED_CONTROL_FAILURE_WITHOUT_IMPROVEMENT",item.controlId,"Repeated control exceptions have no linked improvement record.");
  }

  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {
    schemaVersion:1,phase:384,audit:"sustainment-exception-trend-and-systemic-control-improvement",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),trendWindowDays:windows,
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
    trends:{categories:hotCategories,controls:hotControls},
    summary:{exceptions:exceptions.length,improvements:improvements.length,recentExceptions:[...recentByCategory.values()].reduce((a,b)=>a+b,0),repeatedCategories:hotCategories.length,repeatedControls:hotControls.length,blockers,reviews:issues.length-blockers},
    limitations:["Trend counts use supplied category/control labels and detection timestamps only.","The audit does not establish causality, inspect evidence, validate control operation, or prove that an improvement reduced recurrence."]
  };
}

function selfTest(){
  const clean=evaluate({});
  if(clean.status!=="PASS"||clean.mutated!==false) throw new Error("empty-register test failed");
  const bad=evaluate({
    trendWindowDays:90,
    exceptions:[
      {id:"E1",category:"training",controlId:"C1",detectedAt:"2026-12-20"},
      {id:"E2",category:"training",controlId:"C1",detectedAt:"2026-12-21"}
    ],
    improvements:[{id:"I1",category:"training",controlId:"C1",status:"completed",owner:"",dueAt:"2026-12-01"}]
  });
  for(const code of ["REPEATED_CONTROL_FAILURE_WITHOUT_IMPROVEMENT","IMPROVEMENT_OWNER_MISSING","IMPROVEMENT_VALIDATION_INCOMPLETE"]) {
    if(!bad.issues.some(x=>x.code===code)) throw new Error("expected finding missing: "+code);
  }
  return {passed:2};
}

if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
  const args=process.argv.slice(2);
  if(args.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");process.exit(0);}
  const at=args.indexOf("--input");
  if(at<0||!args[at+1]){console.error("Usage: node phase384-...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
  const report=evaluate(JSON.parse(fs.readFileSync(args[at+1],"utf8")));
  const out=JSON.stringify(report,null,2)+"\n";
  const outAt=args.indexOf("--output");
  if(outAt>=0&&args[outAt+1])fs.writeFileSync(args[outAt+1],out);else process.stdout.write(out);
  process.exit(report.status==="BLOCKED"?2:report.status==="REVIEW"?1:0);
}
