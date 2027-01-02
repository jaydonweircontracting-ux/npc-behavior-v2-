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
 for(const k of ["releases","rollbackPlans","dependencies","drills","recoveryEvents"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const releases=a(d.releases),plans=a(d.rollbackPlans),deps=a(d.dependencies),drills=a(d.drills),events=a(d.recoveryEvents);
 const index=(rows,section)=>{const m=new Map();rows.forEach((x,i)=>{const id=s(x?.id);if(!id)add("ID_MISSING","BLOCKER",`${section}[${i}].id`,"Stable id required.");else if(m.has(id))add("ID_DUPLICATE","BLOCKER",`${section}[${i}].id`,"Duplicate id.");else m.set(id,x);});return m;};
 const rm=index(releases,"releases"),pm=index(plans,"rollbackPlans"),dm=index(drills,"drills"),em=index(events,"recoveryEvents");
 plans.forEach((p,i)=>{const at=`rollbackPlans[${i}]`;
  if(!rm.has(s(p?.releaseId)))add("ROLLBACK_RELEASE_ORPHAN","BLOCKER",`${at}.releaseId`,"Rollback plan references unknown release.");
  for(const k of ["owner","triggerCriteria","procedureReference","targetRecoveryPoint","communicationPlan"])if(!s(p?.[k]))add("ROLLBACK_PLAN_FIELD_MISSING","BLOCKER",`${at}.${k}`,`Rollback plan requires ${k}.`);
  if(!Number.isFinite(ts(p?.lastReviewedAt)))add("ROLLBACK_REVIEW_TIME_INVALID","BLOCKER",`${at}.lastReviewedAt`,"lastReviewedAt must be UTC ISO-8601.");
  if(!Number.isFinite(Number(p?.maxRecoveryMinutes))||Number(p.maxRecoveryMinutes)<=0)add("RECOVERY_TARGET_INVALID","BLOCKER",`${at}.maxRecoveryMinutes`,"maxRecoveryMinutes must be positive.");
  if(!["ready","needs_review","not_ready"].includes(s(p?.readiness)))add("ROLLBACK_READINESS_INVALID","BLOCKER",`${at}.readiness`,"Readiness must be ready, needs_review or not_ready.");
  if(p?.readiness==="ready"&&!s(p?.validatedBy))add("ROLLBACK_VALIDATOR_MISSING","BLOCKER",at,"Ready plan requires validatedBy.");
 });
 deps.forEach((x,i)=>{const at=`dependencies[${i}]`,pid=s(x?.rollbackPlanId);
  if(!pm.has(pid))add("ROLLBACK_DEPENDENCY_PLAN_ORPHAN","BLOCKER",`${at}.rollbackPlanId`,"Dependency references unknown rollback plan.");
  if(!s(x?.dependency)||!s(x?.version)||!s(x?.availabilityEvidence))add("ROLLBACK_DEPENDENCY_TRACE_MISSING","BLOCKER",at,"Dependency, version and availabilityEvidence required.");
  if(x?.available!==true)add("ROLLBACK_DEPENDENCY_UNAVAILABLE","BLOCKER",at,"Rollback dependency is not confirmed available.");
  if(!Number.isFinite(ts(x?.checkedAt)))add("ROLLBACK_DEPENDENCY_CHECK_TIME_INVALID","BLOCKER",`${at}.checkedAt`,"checkedAt must be UTC ISO-8601.");
 });
 drills.forEach((x,i)=>{const at=`drills[${i}]`,pid=s(x?.rollbackPlanId),p=pm.get(pid);
  if(!p)add("ROLLBACK_DRILL_PLAN_ORPHAN","BLOCKER",`${at}.rollbackPlanId`,"Drill references unknown rollback plan.");
  if(!Number.isFinite(ts(x?.executedAt)))add("ROLLBACK_DRILL_TIME_INVALID","BLOCKER",`${at}.executedAt`,"executedAt must be UTC ISO-8601.");
  for(const k of ["environment","operator","evidenceReference","observedRecoveryMinutes"])if(x?.[k]===undefined||x?.[k]===null||x?.[k]==="")add("ROLLBACK_DRILL_FIELD_MISSING","BLOCKER",`${at}.${k}`,`Drill requires ${k}.`);
  if(!["pass","fail","inconclusive"].includes(s(x?.result)))add("ROLLBACK_DRILL_RESULT_INVALID","BLOCKER",`${at}.result`,"Invalid drill result.");
  if(p&&Number.isFinite(Number(x?.observedRecoveryMinutes))&&Number(x.observedRecoveryMinutes)>Number(p.maxRecoveryMinutes))add("ROLLBACK_DRILL_RTO_EXCEEDED","BLOCKER",at,"Observed recovery duration exceeds the plan's target.");
 });
 events.forEach((e,i)=>{const at=`recoveryEvents[${i}]`;
  if(!rm.has(s(e?.releaseId)))add("RECOVERY_EVENT_RELEASE_ORPHAN","BLOCKER",`${at}.releaseId`,"Recovery event references unknown release.");
  if(!pm.has(s(e?.rollbackPlanId)))add("RECOVERY_EVENT_PLAN_ORPHAN","BLOCKER",`${at}.rollbackPlanId`,"Recovery event references unknown plan.");
  if(!Number.isFinite(ts(e?.startedAt))||!Number.isFinite(ts(e?.completedAt))||ts(e.completedAt)<=ts(e.startedAt))add("RECOVERY_EVENT_WINDOW_INVALID","BLOCKER",at,"Recovery event requires valid start and completion chronology.");
  if(!s(e?.initiatedBy)||!s(e?.outcome)||!s(e?.evidenceReference))add("RECOVERY_EVENT_TRACE_INCOMPLETE","BLOCKER",at,"Recovery event requires initiator, outcome and evidence.");
  if(!["successful","failed","partial"].includes(s(e?.outcome)))add("RECOVERY_EVENT_OUTCOME_INVALID","BLOCKER",`${at}.outcome`,"Outcome must be successful, failed or partial.");
  if(!Number.isFinite(Number(e?.observedRecoveryMinutes))||Number(e.observedRecoveryMinutes)<0)add("RECOVERY_DURATION_INVALID","BLOCKER",`${at}.observedRecoveryMinutes`,"Observed recovery duration must be non-negative.");
  const p=pm.get(s(e?.rollbackPlanId));if(p&&Number.isFinite(Number(e?.observedRecoveryMinutes))&&Number(e.observedRecoveryMinutes)>Number(p.maxRecoveryMinutes))add("RECOVERY_EVENT_RTO_EXCEEDED","BLOCKER",at,"Recovery event exceeded the plan's recovery target.");
 });
 for(const [id,r] of rm){
  const ps=plans.filter(p=>s(p.releaseId)===id);
  if(["ready","promoted"].includes(s(r.status))&&ps.length===0)add("RELEASE_ROLLBACK_PLAN_MISSING","BLOCKER",`releases[${id}]`,"Ready/promoted release requires rollback plan.");
  for(const p of ps){
   const ds=deps.filter(x=>s(x.rollbackPlanId)===s(p.id));
   const rs=drills.filter(x=>s(x.rollbackPlanId)===s(p.id));
   if(p.readiness==="ready"&&ds.length===0)add("READY_ROLLBACK_WITHOUT_DEPENDENCY_CHECKS","BLOCKER",`rollbackPlans[${p.id}]`,"Ready plan has no dependency validation records.");
   if(p.readiness==="ready"&&ds.some(x=>x.available!==true))add("READY_ROLLBACK_HAS_UNAVAILABLE_DEPENDENCY","BLOCKER",`rollbackPlans[${p.id}]`,"Ready plan has unavailable dependency.");
   if(p.readiness==="ready"&&!rs.some(x=>x.result==="pass"))add("READY_ROLLBACK_WITHOUT_PASSING_DRILL","BLOCKER",`rollbackPlans[${p.id}]`,"Ready plan requires at least one passing rollback drill.");
   if(rs.some(x=>x.result==="fail")&&p.readiness==="ready")add("FAILED_DRILL_PLAN_MARKED_READY","BLOCKER",`rollbackPlans[${p.id}]`,"Plan cannot remain ready after a failed drill without retest evidence.");
  }
 }
 const blockers=findings.filter(x=>x.severity==="BLOCKER").length,warnings=findings.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_RELEASE_ROLLBACK_READINESS_AND_RECOVERY_ASSURANCE_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{releaseCount:releases.length,rollbackPlanCount:plans.length,dependencyCount:deps.length,drillCount:drills.length,recoveryEventCount:events.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function safe(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const f={schemaVersion:1,releases:[{id:"r1",status:"ready"}],rollbackPlans:[{id:"p1",releaseId:"r1",owner:"ops",triggerCriteria:"health threshold",procedureReference:"runbook",targetRecoveryPoint:"snapshot",communicationPlan:"notify ops",lastReviewedAt:"2027-01-01T00:00:00Z",maxRecoveryMinutes:30,readiness:"ready",validatedBy:"reviewer"}],dependencies:[{id:"d1",rollbackPlanId:"p1",dependency:"snapshot",version:"v1",availabilityEvidence:"EV-D",available:true,checkedAt:"2027-01-01T00:01:00Z"}],drills:[{id:"dr1",rollbackPlanId:"p1",executedAt:"2027-01-01T00:02:00Z",environment:"staging",operator:"ops",evidenceReference:"EV-DR",observedRecoveryMinutes:12,result:"pass"}],recoveryEvents:[]};
 if(evaluate(f).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(f);bad.dependencies[0].available=false;if(evaluate(bad).status!=="BLOCKED")throw new Error("Unavailable dependency should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase258-governance-rollback-recovery-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(safe(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(safe(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}
