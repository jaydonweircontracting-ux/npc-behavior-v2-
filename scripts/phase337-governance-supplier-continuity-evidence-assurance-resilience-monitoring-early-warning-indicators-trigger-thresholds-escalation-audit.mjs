#!/usr/bin/env node
/** Phase 337: supplier resilience monitoring and escalation audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const has=v=>typeof v==="string"&&v.trim().length>0;
const date=v=>has(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const indicators=arr(input?.indicators),events=arr(input?.events),issues=[];
 const maxAge=Number.isFinite(input?.policy?.maxObservationAgeDays)?input.policy.maxObservationAgeDays:30;
 const add=(severity,code,id,message)=>issues.push({severity,code,recordId:id??null,message});
 if(!Array.isArray(input?.indicators))add("BLOCKER","INDICATOR_REGISTER_MISSING",null,"indicators must be an array.");
 if(!Array.isArray(input?.events))add("REVIEW","EVENT_REGISTER_MISSING",null,"events should be an array.");
 const ids=new Set(),byId=new Map();
 for(const [i,x] of indicators.entries()){
  if(!x||typeof x!=="object"||Array.isArray(x)){add("BLOCKER","INVALID_INDICATOR",null,"Invalid indicator at index "+i);continue;}
  const id=has(x.indicatorId)?x.indicatorId:null;
  if(!id)add("BLOCKER","INDICATOR_ID_MISSING",null,"Indicator ID is missing.");
  else if(ids.has(id))add("BLOCKER","DUPLICATE_INDICATOR_ID",id,"Indicator ID is not unique.");
  else{ids.add(id);byId.set(id,x);}
  if(!has(x.supplierId))add("BLOCKER","SUPPLIER_LINK_MISSING",id,"Supplier link is missing.");
  if(!has(x.metricName)||!has(x.unit))add("REVIEW","METRIC_DEFINITION_INCOMPLETE",id,"Metric name and unit are required.");
  if(!Number.isFinite(x.warningThreshold)||!Number.isFinite(x.criticalThreshold))add("REVIEW","THRESHOLDS_MISSING",id,"Numeric warning and critical thresholds are required.");
  else if(x.warningDirection==="above"&&x.warningThreshold>x.criticalThreshold)add("BLOCKER","THRESHOLD_ORDER_INVALID",id,"Warning threshold exceeds critical threshold.");
  else if(x.warningDirection==="below"&&x.warningThreshold<x.criticalThreshold)add("BLOCKER","THRESHOLD_ORDER_INVALID",id,"Warning threshold is below critical threshold.");
  else if(!["above","below"].includes(x.warningDirection))add("REVIEW","THRESHOLD_DIRECTION_UNDEFINED",id,"Direction must be above or below.");
  if(!has(x.monitoringOwner))add("REVIEW","MONITORING_OWNER_MISSING",id,"Monitoring owner is missing.");
  if(!has(x.escalationRouteId))add("REVIEW","ESCALATION_ROUTE_MISSING",id,"Escalation route is missing.");
  if(!Number.isFinite(x.observedValue))add("REVIEW","OBSERVED_VALUE_MISSING",id,"Observed value is not numeric.");
  else if(Number.isFinite(x.warningThreshold)&&Number.isFinite(x.criticalThreshold)){
   const warn=x.warningDirection==="above"?x.observedValue>=x.warningThreshold:x.warningDirection==="below"?x.observedValue<=x.warningThreshold:false;
   const crit=x.warningDirection==="above"?x.observedValue>=x.criticalThreshold:x.warningDirection==="below"?x.observedValue<=x.criticalThreshold:false;
   if(crit)add("BLOCKER","CRITICAL_THRESHOLD_BREACHED",id,"Observed value reaches the critical threshold.");
   else if(warn)add("REVIEW","WARNING_THRESHOLD_BREACHED",id,"Observed value reaches the warning threshold.");
  }
  const observed=date(x.observedAt);
  if(!observed)add("REVIEW","OBSERVATION_DATE_MISSING",id,"Valid observedAt is required.");
  else if(observed>now)add("REVIEW","OBSERVATION_DATE_FUTURE",id,"Observation is in the future.");
  else if(now-observed>maxAge*86400000)add("REVIEW","OBSERVATION_STALE",id,"Observation exceeds freshness window.");
  if(x.trendStatus==="deteriorating"&&!has(x.trendAssessmentId))add("REVIEW","TREND_ASSESSMENT_MISSING",id,"Deteriorating trend has no assessment reference.");
 }
 const eventIds=new Set();
 for(const [i,e] of events.entries()){
  if(!e||typeof e!=="object"||Array.isArray(e)){add("REVIEW","INVALID_EVENT",null,"Invalid event at index "+i);continue;}
  const id=has(e.eventId)?e.eventId:null;
  if(!id)add("REVIEW","EVENT_ID_MISSING",null,"Event ID is missing.");
  else if(eventIds.has(id))add("BLOCKER","DUPLICATE_EVENT_ID",id,"Event ID is not unique.");else eventIds.add(id);
  if(!byId.has(e.indicatorId))add("REVIEW","EVENT_INDICATOR_UNRESOLVED",id,"Event indicator is not in the register.");
  if(!["warning","critical"].includes(e.triggerLevel))add("REVIEW","EVENT_TRIGGER_LEVEL_INVALID",id,"Trigger level must be warning or critical.");
  if(!date(e.detectedAt))add("REVIEW","EVENT_DETECTION_TIME_MISSING",id,"Valid detection timestamp is required.");
  if(e.triggered===true&&!has(e.escalationRecordId))add("BLOCKER","TRIGGER_WITHOUT_ESCALATION_RECORD",id,"Triggered event has no escalation record.");
  if(e.triggered===true&&e.acknowledged!==true)add("REVIEW","ESCALATION_NOT_ACKNOWLEDGED",id,"Triggered event is not acknowledged.");
  if(e.triggered===true&&!has(e.responseOwner))add("REVIEW","RESPONSE_OWNER_MISSING",id,"Triggered event has no response owner.");
  if(e.status==="open"&&!has(e.nextReviewAt))add("REVIEW","OPEN_EVENT_NEXT_REVIEW_MISSING",id,"Open event has no next review date.");
  if(e.status==="closed"&&!has(e.closureEvidenceId))add("REVIEW","EVENT_CLOSURE_EVIDENCE_MISSING",id,"Closed event has no closure evidence.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:337,audit:"resilience-monitoring-early-warning-trigger-thresholds-escalation",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{indicators:indicators.length,events:events.length,blockers,reviewItems:issues.length-blockers,maxObservationAgeDays:maxAge}};
}
function selfTest(){
 const healthy={indicators:[{indicatorId:"i1",supplierId:"s1",metricName:"availability",unit:"percent",warningDirection:"below",warningThreshold:99,criticalThreshold:95,observedValue:99.9,observedAt:"2027-01-01T00:00:00Z",monitoringOwner:"ops",escalationRouteId:"r1"}],events:[]};
 if(evaluate(healthy).status!=="PASS")throw new Error("Healthy indicator should PASS");
 const breached={indicators:[{indicatorId:"i2",supplierId:"s2",metricName:"latency",unit:"ms",warningDirection:"above",warningThreshold:100,criticalThreshold:200,observedValue:250,observedAt:"2027-01-01T00:00:00Z",monitoringOwner:"ops",escalationRouteId:"r2"}],events:[]};
 if(evaluate(breached).status!=="BLOCKED")throw new Error("Critical breach should BLOCK");
 return{healthy:"PASS",criticalBreach:evaluate(breached).status};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase337-...mjs --input monitoring.json [--output report.json]\n");process.exitCode=2;return;}
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);if(report.status==="BLOCKED")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));
