#!/usr/bin/env node
/**
 * Phase 353 — Access logging, anomaly detection and security monitoring audit.
 * Read-only metadata/control-design audit; does not query SIEM or inspect raw events.
 */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const d=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const a=v=>Array.isArray(v)?v:[];
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=d(nowValue);if(now===null)throw new Error("nowValue must be a valid date");
 const issues=[],sources=a(input?.logSources),rules=a(input?.monitoringRules),alerts=a(input?.securityAlerts),tests=a(input?.monitoringTests);
 const sourceIds=new Set(),ruleIds=new Set(),alertIds=new Set(),testIds=new Set(),sourceMap=new Map();
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 sources.forEach((x,i)=>{
  const p=`logSources[${i}]`,id=s(x?.id);
  if(!id)add("BLOCKER","LOG_SOURCE_ID_MISSING",p,"Log source requires a stable identifier.");
  else if(sourceIds.has(id))add("BLOCKER","LOG_SOURCE_ID_DUPLICATE",p,`Duplicate log source id: ${id}.`);
  else{sourceIds.add(id);sourceMap.set(id,x);}
  if(!s(x?.system)||!s(x?.eventTypes))add("REVIEW","LOG_COVERAGE_UNSPECIFIED",p,"Identify the system and event types expected to be logged.");
  if(!s(x?.owner))add("REVIEW","LOG_OWNER_MISSING",p,"Assign an accountable log-source owner.");
  if(!s(x?.destination))add("BLOCKER","LOG_DESTINATION_MISSING",p,"Identify the authoritative log destination.");
  if(x?.enabled!==true)add("BLOCKER","LOGGING_NOT_ENABLED",p,"Log source is not explicitly marked enabled.");
  if(!s(x?.timeSyncSource))add("REVIEW","TIME_SYNC_SOURCE_MISSING",p,"Record the authoritative time synchronization source.");
  if(x?.clockDriftSeconds!==undefined&&(!Number.isFinite(Number(x.clockDriftSeconds))||Number(x.clockDriftSeconds)<0))add("REVIEW","CLOCK_DRIFT_INVALID",p,"clockDriftSeconds must be a non-negative number.");
  else if(Number(x?.clockDriftSeconds)>300)add("BLOCKER","CLOCK_DRIFT_EXCESSIVE",p,"Recorded clock drift exceeds five minutes.");
  if(!Number.isFinite(Number(x?.retentionDays))||Number(x.retentionDays)<=0)add("REVIEW","LOG_RETENTION_UNDEFINED",p,"Set a positive log retention period.");
  if(x?.lastIngestAt&&d(x.lastIngestAt)===null)add("REVIEW","LAST_INGEST_INVALID",p,"lastIngestAt is not a valid timestamp.");
  if(x?.lastIngestAt&&d(x.lastIngestAt)<now-24*3600000)add("BLOCKER","LOG_INGEST_STALE",p,"Last recorded ingestion is older than 24 hours.");
  if(x?.integrityMonitoring!==true)add("REVIEW","LOG_INTEGRITY_MONITORING_MISSING",p,"Confirm monitoring for tampering, deletion and ingestion gaps.");
 });
 rules.forEach((r,i)=>{
  const p=`monitoringRules[${i}]`,id=s(r?.id);
  if(!id)add("BLOCKER","RULE_ID_MISSING",p,"Monitoring rule requires a stable identifier.");
  else if(ruleIds.has(id))add("BLOCKER","RULE_ID_DUPLICATE",p,`Duplicate rule id: ${id}.`);
  else ruleIds.add(id);
  if(!s(r?.name)||!s(r?.purpose))add("REVIEW","RULE_PURPOSE_MISSING",p,"Document the alert name and security purpose.");
  if(!s(r?.severity))add("REVIEW","RULE_SEVERITY_MISSING",p,"Assign an alert severity.");
  if(!s(r?.threshold))add("REVIEW","RULE_THRESHOLD_MISSING",p,"Document the detection threshold or trigger logic.");
  if(!s(r?.owner))add("REVIEW","RULE_OWNER_MISSING",p,"Assign a monitoring rule owner.");
  if(r?.enabled!==true)add("BLOCKER","RULE_DISABLED",p,"Security monitoring rule is not explicitly enabled.");
  if(r?.sourceId&&!sourceIds.has(s(r.sourceId)))add("BLOCKER","RULE_SOURCE_UNRESOLVED",p,"Monitoring rule references an unknown log source.");
  if(!s(r?.responseRunbookRef))add("REVIEW","RUNBOOK_MISSING",p,"Link the alert response runbook.");
 });
 alerts.forEach((e,i)=>{
  const p=`securityAlerts[${i}]`,id=s(e?.id);
  if(!id)add("BLOCKER","ALERT_ID_MISSING",p,"Security alert requires a stable identifier.");
  else if(alertIds.has(id))add("BLOCKER","ALERT_ID_DUPLICATE",p,`Duplicate alert id: ${id}.`);
  else alertIds.add(id);
  if(!s(e?.ruleId)||!ruleIds.has(s(e.ruleId)))add("BLOCKER","ALERT_RULE_UNRESOLVED",p,"Alert does not reference a known monitoring rule.");
  if(!s(e?.detectedAt)||d(e.detectedAt)===null)add("BLOCKER","ALERT_TIMESTAMP_INVALID",p,"Record a valid detection timestamp.");
  if(!s(e?.assignedTo))add("REVIEW","ALERT_OWNER_MISSING",p,"Assign an alert triage owner.");
  if(!s(e?.status))add("REVIEW","ALERT_STATUS_MISSING",p,"Record the alert status.");
  if(["open","investigating"].includes(s(e?.status).toLowerCase())&&e?.dueAt&&d(e.dueAt)!==null&&d(e.dueAt)<now)add("BLOCKER","ALERT_OVERDUE",p,"Open alert is past its response due date.");
  if(["closed","resolved"].includes(s(e?.status).toLowerCase())&&!s(e?.resolutionRef))add("REVIEW","ALERT_RESOLUTION_UNLINKED",p,"Resolved alert lacks an investigation or disposition reference.");
  if(e?.escalationRequired===true&&!s(e?.escalationRef))add("BLOCKER","ALERT_ESCALATION_MISSING",p,"Alert requires escalation but has no escalation reference.");
 });
 tests.forEach((t,i)=>{
  const p=`monitoringTests[${i}]`,id=s(t?.id);
  if(!id)add("BLOCKER","TEST_ID_MISSING",p,"Monitoring test requires a stable identifier.");
  else if(testIds.has(id))add("BLOCKER","TEST_ID_DUPLICATE",p,`Duplicate monitoring test id: ${id}.`);
  else testIds.add(id);
  if(!s(t?.ruleId)||!ruleIds.has(s(t.ruleId)))add("BLOCKER","TEST_RULE_UNRESOLVED",p,"Test does not reference a known monitoring rule.");
  if(!s(t?.testedAt)||d(t.testedAt)===null)add("REVIEW","TEST_DATE_INVALID",p,"Record a valid test date.");
  if(!s(t?.method))add("REVIEW","TEST_METHOD_MISSING",p,"Document how detection and alert routing were tested.");
  if(!["pass","fail"].includes(s(t?.result).toLowerCase()))add("REVIEW","TEST_RESULT_MISSING",p,"Record pass or fail.");
  if(s(t?.result).toLowerCase()==="fail"&&!s(t?.remediationRef))add("BLOCKER","FAILED_TEST_UNREMEDIATED",p,"Failed monitoring test lacks a remediation reference.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviewItems=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,phase:353,audit:"supplier-continuity-access-logging-anomaly-detection-security-monitoring",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviewItems?"REVIEW":"PASS",summary:{logSources:sources.length,monitoringRules:rules.length,securityAlerts:alerts.length,monitoringTests:tests.length,blockers,reviewItems},issues};
}
function selfTest(){
 const clean=evaluate({logSources:[],monitoringRules:[],securityAlerts:[],monitoringTests:[]});
 if(clean.status!=="PASS"||clean.mutated!==false)throw new Error("empty-register self-test failed");
 const bad=evaluate({logSources:[{id:"l1",enabled:true,lastIngestAt:"2020-01-01",retentionDays:30}]});
 if(bad.status!=="BLOCKED"||!bad.issues.some(x=>x.code==="LOG_INGEST_STALE"))throw new Error("stale-ingestion self-test failed");
 return {passed:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1])throw new Error("Usage: node phase353...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));
