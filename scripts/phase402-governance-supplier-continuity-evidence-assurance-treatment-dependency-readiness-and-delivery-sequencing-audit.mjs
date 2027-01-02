#!/usr/bin/env node
/** Phase 402 — Treatment Dependency Readiness and Delivery Sequencing Audit. Deterministic/read-only. */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null};
const arr=v=>Array.isArray(v)?v:[];
const add=(issues,severity,code,message,refs=[])=>issues.push({severity,code,message,refs});
export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(now===null)throw new TypeError("nowValue must be a valid date");
 const issues=[],tasks=arr(input.treatments),resources=arr(input.resourceAssignments),milestones=arr(input.milestones);
 const policy=input.policy&&typeof input.policy==="object"?input.policy:{};
 const grace=Math.max(0,Number.isFinite(policy.overdueGraceDays)?policy.overdueGraceDays:0);
 const maxLag=Math.max(0,Number.isFinite(policy.maxMilestoneLagDays)?policy.maxMilestoneLagDays:0);
 const map=new Map(),ids=new Set();
 for(let i=0;i<tasks.length;i++){
  const x=tasks[i],id=s(x?.id)||`treatment-${i+1}`;
  if(ids.has(id))add(issues,"BLOCKER","DUPLICATE_TREATMENT_ID",`Duplicate treatment id ${id}`,[id]);ids.add(id);
  const start=dt(x?.plannedStartAt),due=dt(x?.dueAt),done=dt(x?.completedAt),status=s(x?.status).toLowerCase()||"unspecified";
  if(!due)add(issues,"REVIEW","DUE_DATE_MISSING",`Treatment ${id} has no valid dueAt.`,[id]);
  if(!s(x?.owner))add(issues,"REVIEW","OWNER_MISSING",`Treatment ${id} has no owner.`,[id]);
  if(start&&due&&start>due)add(issues,"REVIEW","INVALID_TREATMENT_WINDOW",`Treatment ${id} starts after its due date.`,[id]);
  if(start&&start>now&&!["planned","queued","not_started"].includes(status))add(issues,"REVIEW","STATUS_BEFORE_PLANNED_START",`Treatment ${id} has active status before planned start.`,[id]);
  const closed=["closed","completed","validated","cancelled"].includes(status);
  const overdue=!!due&&due+grace*86400000<now&&!closed;
  if(overdue)add(issues,"REVIEW","TREATMENT_OVERDUE",`Treatment ${id} is overdue.`,[id]);
  if(done&&due&&done>due+grace*86400000)add(issues,"REVIEW","TREATMENT_COMPLETED_LATE",`Treatment ${id} completed after its due date.`,[id]);
  map.set(id,{id,owner:s(x?.owner),status,due,start,done,dependencies:arr(x?.dependsOn).map(s).filter(Boolean)});
 }
 for(const x of map.values())for(const dep of x.dependencies)if(!map.has(dep))
  add(issues,"REVIEW","UNKNOWN_PREREQUISITE",`Treatment ${x.id} depends on unknown prerequisite ${dep}.`,[x.id,dep]);
 const color=new Map(),stack=[],cycles=[];
 const visit=id=>{
  color.set(id,1);stack.push(id);
  for(const dep of map.get(id)?.dependencies||[]){
   if(!map.has(dep))continue;
   if(color.get(dep)===1){const at=stack.indexOf(dep),cycle=[...stack.slice(at),dep];cycles.push(cycle);}
   else if(!color.has(dep))visit(dep);
  }
  stack.pop();color.set(id,2);
 };
 for(const id of map.keys())if(!color.has(id))visit(id);
 const cycleKeys=new Set();
 for(const c of cycles){const key=[...new Set(c)].sort().join("|");if(cycleKeys.has(key))continue;cycleKeys.add(key);add(issues,"BLOCKER","DEPENDENCY_CYCLE",`Treatment dependency cycle detected: ${c.join(" -> ")}.`,c);}
 const readiness=[];
 for(const x of map.values()){
  const prereqs=x.dependencies.map(id=>map.get(id)).filter(Boolean);
  const incomplete=prereqs.filter(p=>!["closed","completed","validated"].includes(p.status));
  const missing= x.dependencies.filter(id=>!map.has(id));
  const blocked=incomplete.length>0||missing.length>0||cycles.some(c=>c.includes(x.id));
  const latestPrereqCompletion=prereqs.map(p=>p.done).filter(Number.isFinite).reduce((m,n)=>Math.max(m,n),null);
  if(latestPrereqCompletion!==null&&x.start!==null&&latestPrereqCompletion>x.start)
   add(issues,"REVIEW","PREREQUISITE_COMPLETES_AFTER_START",`Treatment ${x.id} is scheduled to start before a prerequisite completes.`,[x.id,...prereqs.filter(p=>p.done===latestPrereqCompletion).map(p=>p.id)]);
  readiness.push({treatmentId:x.id,ready:!blocked,blockedBy:incomplete.map(p=>p.id).concat(missing),dependencyCycle:cycles.some(c=>c.includes(x.id))});
 }
 const assignmentIds=new Set(),assignmentRows=[];
 for(let i=0;i<resources.length;i++){
  const r=resources[i],id=s(r?.id)||`resource-${i+1}`,taskId=s(r?.treatmentId),resource=s(r?.resourceId),from=dt(r?.startAt),to=dt(r?.endAt),units=Number(r?.units);
  if(assignmentIds.has(id))add(issues,"BLOCKER","DUPLICATE_RESOURCE_ASSIGNMENT_ID",`Duplicate resource assignment id ${id}`,[id]);assignmentIds.add(id);
  if(!map.has(taskId))add(issues,"REVIEW","RESOURCE_ASSIGNMENT_UNKNOWN_TREATMENT",`Resource assignment ${id} references unknown treatment ${taskId}.`,[id,taskId]);
  if(!resource)add(issues,"REVIEW","RESOURCE_ID_MISSING",`Resource assignment ${id} has no resourceId.`,[id]);
  if(!from||!to||from>to)add(issues,"REVIEW","INVALID_RESOURCE_WINDOW",`Resource assignment ${id} has an invalid start/end window.`,[id]);
  if(!Number.isFinite(units)||units<=0)add(issues,"REVIEW","INVALID_RESOURCE_UNITS",`Resource assignment ${id} requires positive units.`,[id]);
  assignmentRows.push({id,treatmentId:taskId||null,resourceId:resource||null,startAt:from?new Date(from).toISOString():null,endAt:to?new Date(to).toISOString():null,units:Number.isFinite(units)?units:null});
 }
 const byResource=new Map();
 for(const r of assignmentRows)if(r.resourceId&&r.startAt&&r.endAt&&r.units!==null){
  if(!byResource.has(r.resourceId))byResource.set(r.resourceId,[]);
  byResource.get(r.resourceId).push(r);
 }
 for(const [resource,list] of byResource){
  list.sort((a,b)=>a.startAt.localeCompare(b.startAt)||a.id.localeCompare(b.id));
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length&&list[j].startAt<list[i].endAt;j++){
   if(list[i].treatmentId!==list[j].treatmentId)
    add(issues,"REVIEW","RESOURCE_TIME_CONFLICT",`Resource ${resource} has overlapping assignments for ${list[i].treatmentId} and ${list[j].treatmentId}; capacity is not inferred.`,[list[i].id,list[j].id]);
  }
 }
 const milestoneIds=new Set(),milestoneRows=[];
 for(let i=0;i<milestones.length;i++){
  const m=milestones[i],id=s(m?.id)||`milestone-${i+1}`,taskId=s(m?.treatmentId),planned=dt(m?.plannedAt),actual=dt(m?.actualAt);
  if(milestoneIds.has(id))add(issues,"BLOCKER","DUPLICATE_MILESTONE_ID",`Duplicate milestone id ${id}`,[id]);milestoneIds.add(id);
  if(!map.has(taskId))add(issues,"REVIEW","MILESTONE_UNKNOWN_TREATMENT",`Milestone ${id} references unknown treatment ${taskId}.`,[id,taskId]);
  if(!planned)add(issues,"REVIEW","MILESTONE_PLAN_DATE_MISSING",`Milestone ${id} has no plannedAt date.`,[id]);
  const lag=planned&&actual?Math.floor((actual-planned)/86400000):null;
  if(lag!==null&&lag>maxLag)add(issues,"REVIEW","MILESTONE_SLIPPAGE",`Milestone ${id} slipped by ${lag} days, above the configured tolerance.`,[id]);
  if(planned&&planned<now&&!actual)add(issues,"REVIEW","MILESTONE_MISSED",`Milestone ${id} is past plannedAt with no actualAt.`,[id]);
  milestoneRows.push({id,treatmentId:taskId||null,plannedAt:planned?new Date(planned).toISOString():null,actualAt:actual?new Date(actual).toISOString():null,lagDays:lag});
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:402,audit:"treatment-dependency-readiness-and-delivery-sequencing",readOnly:true,mutated:false,
  evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
  summary:{treatments:map.size,readyTreatments:readiness.filter(x=>x.ready).length,blockedTreatments:readiness.filter(x=>!x.ready).length,
   dependencyCycles:cycleKeys.size,resourceAssignments:assignmentRows.length,resourceConflicts:issues.filter(x=>x.code==="RESOURCE_TIME_CONFLICT").length,
   milestones:milestoneRows.length,missedMilestones:issues.filter(x=>x.code==="MILESTONE_MISSED").length,
   milestoneSlippages:issues.filter(x=>x.code==="MILESTONE_SLIPPAGE").length},
  readiness,resourceAssignments:assignmentRows,milestones:milestoneRows,dependencyCycles:cycles};
}
function selfTest(){
 const fixture={treatments:[
  {id:"A",owner:"team",status:"completed",completedAt:"2027-01-01T00:00:00Z",dueAt:"2027-01-01T00:00:00Z",dependsOn:[]},
  {id:"B",owner:"team",status:"planned",plannedStartAt:"2027-01-03T00:00:00Z",dueAt:"2027-01-10T00:00:00Z",dependsOn:["A"]}],
  milestones:[{id:"M1",treatmentId:"B",plannedAt:"2027-01-10T00:00:00Z"}]};
 const x=evaluate(fixture),y=evaluate(fixture);
 if(JSON.stringify(x)!==JSON.stringify(y)||x.summary.blockedTreatments!==0||x.mutated!==false)throw Error("Phase 402 self-test failed");
 console.log("Phase 402 self-test: PASS");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href){
 const args=process.argv.slice(2),i=args.indexOf("--input");
 if(i<0||!args[i+1]){console.error("Usage: node phase402...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
 const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";
 if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
