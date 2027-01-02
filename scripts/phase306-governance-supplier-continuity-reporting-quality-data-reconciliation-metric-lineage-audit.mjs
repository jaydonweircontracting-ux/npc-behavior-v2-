#!/usr/bin/env node
/**
 * Phase306 — Supplier Continuity Reporting Quality, Data Reconciliation and Metric Lineage Audit
 * Deterministic local audit; reads a JSON snapshot and never mutates source records.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const n=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
const dt=v=>{const x=Date.parse(v);return s(v)&&Number.isFinite(x)?x:null;};
const add=(issues,code,severity,path,message)=>issues.push({code,severity,path,message});

export function evaluate(input){
 const issues=[], sources=arr(input?.sourceRecords), values=arr(input?.reportedMetrics), reconciliations=arr(input?.reconciliations), exceptions=arr(input?.dataQualityExceptions);
 const sourceIds=new Set(), metricIds=new Set();
 sources.forEach((r,i)=>{
  const p=`sourceRecords[${i}]`,id=s(r?.id);
  if(!id)add(issues,"SOURCE_ID_MISSING","high",p,"Source record has no stable identifier.");
  else if(sourceIds.has(id))add(issues,"SOURCE_ID_DUPLICATE","high",p,"Duplicate source record identifier.");else sourceIds.add(id);
  if(!s(r?.system))add(issues,"SOURCE_SYSTEM_MISSING","high",p,"Source system is not identified.");
  if(!s(r?.recordLocator))add(issues,"SOURCE_LOCATOR_MISSING","high",p,"Source record locator is missing.");
  if(!dt(r?.extractedAt))add(issues,"SOURCE_EXTRACTION_DATE_INVALID","medium",p,"Extraction timestamp is missing or invalid.");
  if(!s(r?.owner))add(issues,"SOURCE_OWNER_MISSING","medium",p,"Source data owner is not recorded.");
  if(!s(r?.integrityReference))add(issues,"SOURCE_INTEGRITY_REFERENCE_MISSING","medium",p,"Integrity or provenance reference is missing.");
 });
 values.forEach((m,i)=>{
  const p=`reportedMetrics[${i}]`,id=s(m?.id);
  if(!id)add(issues,"REPORTED_METRIC_ID_MISSING","high",p,"Reported metric has no stable identifier.");
  else if(metricIds.has(id))add(issues,"REPORTED_METRIC_ID_DUPLICATE","high",p,"Duplicate reported metric identifier.");else metricIds.add(id);
  if(!s(m?.definitionVersion))add(issues,"METRIC_DEFINITION_VERSION_MISSING","high",p,"Metric definition/version is not recorded.");
  if(!s(m?.calculationMethod))add(issues,"METRIC_CALCULATION_METHOD_MISSING","high",p,"Calculation method is missing.");
  if(!Array.isArray(m?.sourceRecordIds)||m.sourceRecordIds.length===0)add(issues,"METRIC_SOURCE_LINEAGE_MISSING","high",p,"No source record links support the reported metric.");
  else m.sourceRecordIds.forEach((ref,j)=>{if(!sourceIds.has(s(ref)))add(issues,"METRIC_SOURCE_LINK_INVALID","high",`${p}.sourceRecordIds[${j}]`,"Referenced source record is absent from this register.");});
  if(m?.reportedValue===undefined||m?.reportedValue===null)add(issues,"METRIC_REPORTED_VALUE_MISSING","high",p,"Reported value is missing.");
  if(!dt(m?.reportingPeriodStart)||!dt(m?.reportingPeriodEnd)||dt(m?.reportingPeriodStart)>dt(m?.reportingPeriodEnd))add(issues,"METRIC_REPORTING_PERIOD_INVALID","high",p,"Reporting period is absent or invalid.");
  if(!s(m?.preparedBy)||!dt(m?.preparedAt))add(issues,"METRIC_PREPARATION_TRACE_MISSING","medium",p,"Preparer or preparation timestamp is missing.");
  if(!s(m?.reviewedBy)||!dt(m?.reviewedAt))add(issues,"METRIC_REVIEW_TRACE_MISSING","medium",p,"Reviewer or review timestamp is missing.");
 });
 reconciliations.forEach((r,i)=>{
  const p=`reconciliations[${i}]`;
  if(!s(r?.metricId)||!metricIds.has(s(r?.metricId)))add(issues,"RECONCILIATION_METRIC_LINK_INVALID","high",p,"Reconciliation is not linked to a reported metric.");
  if(!s(r?.sourceRecordId)||!sourceIds.has(s(r?.sourceRecordId)))add(issues,"RECONCILIATION_SOURCE_LINK_INVALID","high",p,"Reconciliation source record is not present.");
  if(n(r?.sourceValue)===null||n(r?.reportedValue)===null)add(issues,"RECONCILIATION_VALUES_MISSING","high",p,"Source and reported values must be finite numbers.");
  if(n(r?.tolerance)===null||r.tolerance<0)add(issues,"RECONCILIATION_TOLERANCE_INVALID","medium",p,"A non-negative numeric tolerance is required.");
  if(!s(r?.result))add(issues,"RECONCILIATION_RESULT_MISSING","high",p,"Reconciliation result is missing.");
  if(r?.result==="mismatch"&&!s(r?.resolutionRef))add(issues,"RECONCILIATION_MISMATCH_UNRESOLVED","high",p,"Mismatch has no resolution or exception reference.");
  if(!s(r?.performedBy)||!dt(r?.performedAt))add(issues,"RECONCILIATION_EXECUTION_TRACE_MISSING","medium",p,"Reconciliation performer or timestamp is missing.");
 });
 exceptions.forEach((e,i)=>{
  const p=`dataQualityExceptions[${i}]`;
  if(!s(e?.id))add(issues,"DATA_EXCEPTION_ID_MISSING","medium",p,"Data-quality exception has no identifier.");
  if(!s(e?.description))add(issues,"DATA_EXCEPTION_DESCRIPTION_MISSING","medium",p,"Exception description is missing.");
  if(!s(e?.severity))add(issues,"DATA_EXCEPTION_SEVERITY_MISSING","low",p,"Exception severity is not recorded.");
  if(!s(e?.owner)||!dt(e?.dueAt))add(issues,"DATA_EXCEPTION_ACCOUNTABILITY_MISSING","high",p,"Exception owner or due date is missing.");
  if(["open","in-progress"].includes(e?.status)&&!s(e?.containment))add(issues,"DATA_EXCEPTION_CONTAINMENT_MISSING","medium",p,"Open exception has no containment or impact statement.");
  if(e?.status==="closed"&&!s(e?.closureEvidence))add(issues,"DATA_EXCEPTION_CLOSURE_EVIDENCE_MISSING","high",p,"Closed exception has no closure evidence.");
 });
 const high=issues.filter(x=>x.severity==="high").length,medium=issues.filter(x=>x.severity==="medium").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:high?"BLOCKED":medium||issues.length?"REVIEW":"PASS",issues,
 summary:{sourceRecords:sources.length,reportedMetrics:values.length,reconciliations:reconciliations.length,dataQualityExceptions:exceptions.length,high,medium,low:issues.length-high-medium}};
}
function main(){
 const a=process.argv.slice(2);
 if(a.includes("--self-test")){const r=evaluate({sourceRecords:[],reportedMetrics:[],reconciliations:[],dataQualityExceptions:[]});if(r.status!=="PASS"||r.mutated!==false)process.exitCode=1;console.log(JSON.stringify(r,null,2));return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase306-...mjs --input register.json [--output report.json] | --self-test");process.exitCode=2;return;}
 const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),j=JSON.stringify(r,null,2)+"\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status!=="PASS")process.exitCode=1;
}
main();
