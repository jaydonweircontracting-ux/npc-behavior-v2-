#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ISO=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const ts=v=>typeof v==="string"&&ISO.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const s=v=>typeof v==="string"?v.trim():"";
const a=v=>Array.isArray(v)?v:[];
export function evaluate(input){
 const findings=[],add=(code,severity,at,message)=>findings.push({code,severity,path:at,message});
 const d=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
 if(d.schemaVersion!==1)add("SCHEMA_VERSION_UNSUPPORTED","BLOCKER","schemaVersion","Expected schemaVersion 1.");
 for(const k of ["services","objectives","measurementWindows","measurements","alerts"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const services=a(d.services),objectives=a(d.objectives),windows=a(d.measurementWindows),measurements=a(d.measurements),alerts=a(d.alerts);
 const index=(rows,section)=>{const m=new Map();rows.forEach((x,i)=>{const id=s(x?.id);if(!id)add("ID_MISSING","BLOCKER",`${section}[${i}].id`,"Stable id required.");else if(m.has(id))add("ID_DUPLICATE","BLOCKER",`${section}[${i}].id`,"Duplicate id.");else m.set(id,x);});return m;};
 const sm=index(services,"services"),om=index(objectives,"objectives"),wm=index(windows,"measurementWindows"),mm=index(measurements,"measurements");
 services.forEach((x,i)=>{const at=`services[${i}]`;if(!s(x?.name)||!s(x?.owner)||!s(x?.criticality))add("SERVICE_PROFILE_INCOMPLETE","BLOCKER",at,"Service name, owner and criticality required.");if(!["tier1","tier2","tier3"].includes(s(x?.criticality)))add("SERVICE_CRITICALITY_INVALID","BLOCKER",`${at}.criticality`,"Criticality must be tier1, tier2 or tier3.");});
 objectives.forEach((o,i)=>{const at=`objectives[${i}]`;if(!sm.has(s(o?.serviceId)))add("OBJECTIVE_SERVICE_ORPHAN","BLOCKER",`${at}.serviceId`,"Objective references unknown service.");if(!s(o?.name)||!s(o?.metric)||!s(o?.operator)||!Number.isFinite(Number(o?.target)))add("OBJECTIVE_DEFINITION_INCOMPLETE","BLOCKER",at,"Objective requires name, metric, operator and numeric target.");if(!["<","<=" ,">",">="].includes(s(o?.operator)))add("OBJECTIVE_OPERATOR_INVALID","BLOCKER",`${at}.operator`,"Unsupported objective comparison operator.");if(!Number.isFinite(Number(o?.windowMinutes))||Number(o.windowMinutes)<=0)add("OBJECTIVE_WINDOW_INVALID","BLOCKER",`${at}.windowMinutes`,"windowMinutes must be positive.");if(!Number.isFinite(Number(o?.errorBudgetPercent))||Number(o.errorBudgetPercent)<0||Number(o.errorBudgetPercent)>100)add("ERROR_BUDGET_INVALID","BLOCKER",`${at}.errorBudgetPercent`,"Error budget percent must be between 0 and 100.");});
 windows.forEach((w,i)=>{const at=`measurementWindows[${i}]`;if(!om.has(s(w?.objectiveId)))add("WINDOW_OBJECTIVE_ORPHAN","BLOCKER",`${at}.objectiveId`,"Window references unknown objective.");if(!Number.isFinite(ts(w?.startedAt))||!Number.isFinite(ts(w?.endedAt))||ts(w.endedAt)<=ts(w.startedAt))add("MEASUREMENT_WINDOW_INVALID","BLOCKER",at,"Window requires valid UTC start/end chronology.");if(!s(w?.sourceReference))add("WINDOW_SOURCE_REFERENCE_MISSING","BLOCKER",at,"Window requires sourceReference.");});
 measurements.forEach((m,i)=>{const at=`measurements[${i}]`;if(!wm.has(s(m?.windowId)))add("MEASUREMENT_WINDOW_ORPHAN","BLOCKER",`${at}.windowId`,"Measurement references unknown window.");if(!Number.isFinite(Number(m?.observedValue))||!Number.isFinite(ts(m?.measuredAt)))add("MEASUREMENT_VALUE_OR_TIME_INVALID","BLOCKER",at,"Measurement requires numeric observedValue and UTC measuredAt.");if(!s(m?.sourceReference))add("MEASUREMENT_SOURCE_MISSING","BLOCKER",at,"Measurement requires sourceReference.");});
 alerts.forEach((x,i)=>{const at=`alerts[${i}]`;if(!om.has(s(x?.objectiveId)))add("SLO_ALERT_OBJECTIVE_ORPHAN","BLOCKER",`${at}.objectiveId`,"Alert references unknown objective.");if(!s(x?.severity)||!s(x?.state)||!s(x?.owner))add("SLO_ALERT_TRACE_INCOMPLETE","BLOCKER",at,"Alert requires severity, state and owner.");if(!Number.isFinite(ts(x?.triggeredAt)))add("SLO_ALERT_TIME_INVALID","BLOCKER",`${at}.triggeredAt`,"triggeredAt must be UTC ISO-8601.");if(x?.state==="resolved"&&(!Number.isFinite(ts(x?.resolvedAt))||!s(x?.resolutionEvidence)))add("SLO_ALERT_RESOLUTION_INCOMPLETE","BLOCKER",at,"Resolved alert requires resolvedAt and resolutionEvidence.");if(x?.state!=="open"&&x?.state!=="resolved"&&x?.state!=="acknowledged")add("SLO_ALERT_STATE_INVALID","BLOCKER",`${at}.state`,"Alert state must be open, acknowledged or resolved.");});
 for(const [id,o] of om){
  const ws=windows.filter(w=>s(w.objectiveId)===id);
  if(ws.length===0)add("OBJECTIVE_WITHOUT_MEASUREMENT_WINDOW","BLOCKER",`objectives[${id}]`,"Objective has no measurement window.");
  for(const w of ws){
   const rows=measurements.filter(m=>s(m.windowId)===s(w.id));
   if(rows.length===0)add("WINDOW_WITHOUT_MEASUREMENTS","BLOCKER",`measurementWindows[${w.id}]`,"Measurement window has no observations.");
   if(rows.some(m=>ts(m.measuredAt)<ts(w.startedAt)||ts(m.measuredAt)>ts(w.endedAt)))add("MEASUREMENT_OUTSIDE_WINDOW","BLOCKER",`measurementWindows[${w.id}]`,"Measurement timestamp falls outside its declared window.");
   const vals=rows.map(m=>Number(m.observedValue)).filter(Number.isFinite);
   if(vals.length&&Number.isFinite(Number(o.target))){
    const breaches=vals.filter(v=>o.operator==="<"?v>=o.target:o.operator==="<="?v>o.target:o.operator===">"?v<=o.target:v<o.target).length;
    const ratio=breaches/vals.length*100;
    if(ratio>Number(o.errorBudgetPercent))add("ERROR_BUDGET_EXCEEDED","WARNING",`measurementWindows[${w.id}]`,`Observed breach sample ratio ${ratio.toFixed(2)}% exceeds configured budget ${o.errorBudgetPercent}%.`);
   }
  }
 }
 const blockers=findings.filter(x=>x.severity==="BLOCKER").length,warnings=findings.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_SERVICE_LEVEL_OBJECTIVE_MEASUREMENT_AND_ERROR_BUDGET_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{serviceCount:services.length,objectiveCount:objectives.length,measurementWindowCount:windows.length,measurementCount:measurements.length,alertCount:alerts.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function safe(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const f={schemaVersion:1,services:[{id:"s1",name:"API",owner:"ops",criticality:"tier1"}],objectives:[{id:"o1",serviceId:"s1",name:"availability",metric:"uptime",operator:">=",target:99.9,windowMinutes:60,errorBudgetPercent:5}],measurementWindows:[{id:"w1",objectiveId:"o1",startedAt:"2027-01-01T00:00:00Z",endedAt:"2027-01-01T01:00:00Z",sourceReference:"monitor-1"}],measurements:[{id:"m1",windowId:"w1",observedValue:99.95,measuredAt:"2027-01-01T00:30:00Z",sourceReference:"metric-1"}],alerts:[]};
 if(evaluate(f).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(f);bad.measurements[0].windowId="missing";if(evaluate(bad).status!=="BLOCKED")throw new Error("Orphan measurement should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase259-governance-slo-error-budget-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(safe(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(safe(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}
