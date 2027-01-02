#!/usr/bin/env node
/** Phase 404 — Treatment Monitoring Cadence and Evidence Freshness Audit. Deterministic/read-only. */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const arr=v=>Array.isArray(v)?v:[];
const date=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null};
const nonneg=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const day=86400000;
export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new TypeError("nowValue must be a valid date");
 const issues=[],treatments=arr(input.treatments),plans=arr(input.monitoringPlans),observations=arr(input.observations),evidence=arr(input.evidence);
 const add=(severity,code,id,message)=>issues.push({severity,code,entityId:s(id)||null,message});
 const tm=new Map(),pm=new Map(),seenT=new Set(),seenP=new Set(),seenO=new Set(),seenE=new Set();
 for(const t of treatments){const id=s(t?.id);if(!id){add("BLOCKER","TREATMENT_ID_MISSING",null,"Treatment ID missing.");continue}if(seenT.has(id))add("BLOCKER","TREATMENT_ID_DUPLICATE",id,"Duplicate treatment ID.");seenT.add(id);tm.set(id,t)}
 for(const p of plans){const id=s(p?.id),tid=s(p?.treatmentId);if(!id){add("BLOCKER","PLAN_ID_MISSING",tid,"Monitoring plan ID missing.");continue}if(seenP.has(id))add("BLOCKER","PLAN_ID_DUPLICATE",id,"Duplicate monitoring plan ID.");seenP.add(id);pm.set(id,p);
  if(!tm.has(tid))add("BLOCKER","PLAN_TREATMENT_UNKNOWN",id,"Monitoring plan references an unknown treatment.");
  if(!s(p.owner))add("REVIEW","PLAN_OWNER_MISSING",id,"Monitoring plan owner missing.");
  if(!s(p.status))add("REVIEW","PLAN_STATUS_MISSING",id,"Monitoring plan status missing.");
  if(!nonneg(p.cadenceDays)||p.cadenceDays===0)add("REVIEW","CADENCE_INVALID",id,"Monitoring cadence must be a positive finite number of days.");
  if(!date(p.startedAt))add("REVIEW","PLAN_START_INVALID",id,"Monitoring plan start date missing or invalid.");
  if(date(p.startedAt)!==null&&date(p.startedAt)>now)add("REVIEW","PLAN_START_FUTURE",id,"Monitoring plan starts in the future.");
  if(p.enabled===true&&!date(p.nextDueAt))add("REVIEW","NEXT_DUE_MISSING",id,"Enabled monitoring plan has no valid nextDueAt.");
  if(p.enabled===true&&date(p.nextDueAt)!==null&&date(p.startedAt)!==null&&date(p.nextDueAt)<date(p.startedAt))add("REVIEW","NEXT_DUE_BEFORE_START",id,"Next monitoring due date precedes plan start.");
 }
 const observationsByPlan=new Map();
 for(const o of observations){const id=s(o?.id),pid=s(o?.planId);if(!id)add("BLOCKER","OBSERVATION_ID_MISSING",pid,"Observation ID missing.");else if(seenO.has(id))add("BLOCKER","OBSERVATION_ID_DUPLICATE",id,"Duplicate observation ID.");else seenO.add(id);
  if(!pm.has(pid)){add("BLOCKER","OBSERVATION_PLAN_UNKNOWN",id||pid,"Observation references an unknown monitoring plan.");continue}
  const list=observationsByPlan.get(pid)||[];list.push(o);observationsByPlan.set(pid,list);
  const at=date(o.observedAt);if(at===null)add("REVIEW","OBSERVATION_DATE_INVALID",id,"Observation date missing or invalid.");else if(at>now)add("REVIEW","OBSERVATION_FUTURE_DATED",id,"Observation is dated in the future.");
  if(!s(o.observer))add("REVIEW","OBSERVER_MISSING",id,"Observation owner/observer missing.");
  if(!s(o.outcome))add("REVIEW","OBSERVATION_OUTCOME_MISSING",id,"Observation outcome missing.");
  if(!s(o.evidenceRef))add("REVIEW","OBSERVATION_EVIDENCE_MISSING",id,"Observation evidence reference missing.");
 }
 const seenERefs=new Set();
 for(const e of evidence){const id=s(e?.id);if(!id)add("BLOCKER","EVIDENCE_ID_MISSING",null,"Evidence record ID missing.");else if(seenE.has(id))add("BLOCKER","EVIDENCE_ID_DUPLICATE",id,"Duplicate evidence record ID.");seenE.add(id);
  const ref=s(e.reference);if(!ref)add("REVIEW","EVIDENCE_REFERENCE_MISSING",id,"Evidence reference missing.");else if(seenERefs.has(ref))add("REVIEW","EVIDENCE_REFERENCE_DUPLICATE",id,"Duplicate evidence reference.");seenERefs.add(ref);
  if(!date(e.capturedAt))add("REVIEW","EVIDENCE_DATE_INVALID",id,"Evidence capture date missing or invalid.");
  if(date(e.capturedAt)!==null&&date(e.capturedAt)>now)add("REVIEW","EVIDENCE_FUTURE_DATED",id,"Evidence capture date is in the future.");
  if(!s(e.kind))add("REVIEW","EVIDENCE_KIND_MISSING",id,"Evidence kind missing.");
 }
 const planResults=[];
 for(const [id,p] of pm){const list=(observationsByPlan.get(id)||[]).filter(o=>date(o.observedAt)!==null&&date(o.observedAt)<=now).sort((a,b)=>date(b.observedAt)-date(a.observedAt)||s(a.id).localeCompare(s(b.id)));const latest=list[0]||null;
  const started=date(p.startedAt),due=date(p.nextDueAt),cadence=nonneg(p.cadenceDays)?p.cadenceDays:null,last=latest?date(latest.observedAt):null;
  if(p.enabled===true&&!latest)add("REVIEW","MONITORING_NOT_YET_OBSERVED",id,"Enabled monitoring plan has no completed observation.");
  if(p.enabled===true&&due!==null&&due<now)add("REVIEW","MONITORING_OVERDUE",id,"Enabled monitoring plan is past its next due date.");
  if(p.enabled===true&&cadence!==null&&last!==null&&now-last>cadence*day)add("REVIEW","OBSERVATION_STALE",id,"Latest observation is older than the configured monitoring cadence.");
  if(p.enabled===true&&cadence!==null&&started!==null&&last===null&&now-started>cadence*day)add("REVIEW","INITIAL_OBSERVATION_OVERDUE",id,"Monitoring plan has exceeded one cadence without an observation.");
  if(latest&&s(latest.evidenceRef)&&!seenERefs.has(s(latest.evidenceRef)))add("REVIEW","OBSERVATION_EVIDENCE_UNREGISTERED",s(latest.id),"Latest observation evidence reference has no matching evidence register entry.");
  if(p.enabled===true&&s(p.status).toUpperCase()==="CLOSED")add("REVIEW","CLOSED_PLAN_ENABLED",id,"Monitoring plan is marked closed but remains enabled.");
  planResults.push({planId:id,treatmentId:s(p.treatmentId)||null,enabled:p.enabled===true,cadenceDays:cadence,nextDueAt:due===null?null:new Date(due).toISOString(),latestObservationId:latest?s(latest.id)||null:null,latestObservedAt:last===null?null:new Date(last).toISOString(),overdue:p.enabled===true&&due!==null&&due<now,stale:p.enabled===true&&cadence!==null&&last!==null&&now-last>cadence*day});
 }
 const referenced=new Set(observations.map(o=>s(o.evidenceRef)).filter(Boolean));
 for(const ref of referenced)if(!seenERefs.has(ref))add("REVIEW","EVIDENCE_REFERENCE_UNREGISTERED",ref,"An observation references evidence absent from the evidence register.");
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:404,audit:"treatment-monitoring-cadence-and-evidence-freshness",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{treatments:tm.size,monitoringPlans:pm.size,enabledPlans:planResults.filter(x=>x.enabled).length,observations:observations.length,evidenceRecords:evidence.length,overduePlans:planResults.filter(x=>x.overdue).length,stalePlans:planResults.filter(x=>x.stale).length,blockers,reviews:issues.length-blockers},plans:planResults};
}
function selfTest(){
 const clean={treatments:[{id:"T1"}],monitoringPlans:[{id:"P1",treatmentId:"T1",owner:"ops",status:"ACTIVE",enabled:true,cadenceDays:7,startedAt:"2026-12-20T00:00:00Z",nextDueAt:"2027-01-05T00:00:00Z"}],observations:[{id:"O1",planId:"P1",observedAt:"2026-12-30T00:00:00Z",observer:"reviewer",outcome:"stable",evidenceRef:"EV1"}],evidence:[{id:"E1",reference:"EV1",capturedAt:"2026-12-30T00:00:00Z",kind:"inspection"}]};
 const a=evaluate(clean),b=evaluate(clean);if(a.status!=="PASS"||JSON.stringify(a)!==JSON.stringify(b)||a.mutated!==false)throw Error("clean deterministic fixture failed");
 const bad=evaluate({treatments:[{id:"T2"}],monitoringPlans:[{id:"P2",treatmentId:"T2",owner:"ops",status:"ACTIVE",enabled:true,cadenceDays:2,startedAt:"2026-12-01T00:00:00Z",nextDueAt:"2026-12-20T00:00:00Z"}],observations:[{id:"O2",planId:"P2",observedAt:"2026-12-10T00:00:00Z",observer:"ops",outcome:"degraded",evidenceRef:"MISSING"}]});
 for(const c of ["MONITORING_OVERDUE","OBSERVATION_STALE","EVIDENCE_REFERENCE_UNREGISTERED"])if(!bad.issues.some(x=>x.code===c))throw Error("negative fixture missed "+c);
 return {clean:a.status,negative:bad.status,assertions:7,deterministic:true,readOnly:true};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href){const args=process.argv.slice(2),i=args.indexOf("--input");if(i<0||!args[i+1]){process.stderr.write("Usage: node phase404-governance-treatment-monitoring-cadence-and-evidence-freshness-audit.mjs --input register.json [--output report.json] [--self-test]\n");process.exitCode=2}else{const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1}}}