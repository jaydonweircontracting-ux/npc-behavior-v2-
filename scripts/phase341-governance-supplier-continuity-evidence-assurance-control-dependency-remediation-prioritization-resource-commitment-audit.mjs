#!/usr/bin/env node
/** Phase 341: remediation dependency, prioritization, resource commitment and delivery accountability audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"&&v.trim().length>0;
const date=v=>str(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const issues=[],actions=arr(input?.actions),resources=arr(input?.resources),ids=new Map(),resourceIds=new Set();
 const add=(severity,code,id,message)=>issues.push({severity,code,actionId:id??null,message});
 if(!Array.isArray(input?.actions))add("BLOCKER","ACTIONS_REGISTER_MISSING",null,"actions must be an array.");
 if(!Array.isArray(input?.resources))add("REVIEW","RESOURCE_REGISTER_MISSING",null,"resources should be supplied to validate commitments.");
 for(const [i,r] of resources.entries()){
  if(!r||!str(r.resourceId)){add("BLOCKER","RESOURCE_ID_MISSING",null,"Resource at index "+i+" has no resourceId.");continue;}
  if(resourceIds.has(r.resourceId))add("BLOCKER","DUPLICATE_RESOURCE_ID",null,"Duplicate resourceId "+r.resourceId+".");
  resourceIds.add(r.resourceId);
 }
 for(const [i,a] of actions.entries()){
  if(!a||typeof a!=="object"||Array.isArray(a)){add("BLOCKER","INVALID_ACTION",null,"Invalid action at index "+i);continue;}
  const id=str(a.actionId)?a.actionId:null;
  if(!id)add("BLOCKER","ACTION_ID_MISSING",null,"actionId is required.");
  else if(ids.has(id))add("BLOCKER","DUPLICATE_ACTION_ID",id,"actionId must be unique.");
  else ids.set(id,a);
  if(!str(a.findingId)||!str(a.owner))add("REVIEW","ACCOUNTABILITY_LINK_MISSING",id,"Finding linkage and accountable owner are required.");
  if(!["critical","high","medium","low"].includes(a.priority))add("REVIEW","PRIORITY_INVALID",id,"Priority must be critical, high, medium, or low.");
  if(!str(a.priorityRationale))add("REVIEW","PRIORITY_RATIONALE_MISSING",id,"Document the basis for prioritization.");
  if(!date(a.targetDate))add("REVIEW","TARGET_DATE_INVALID",id,"A valid targetDate is required.");
  else if(date(a.targetDate)<now&&a.status!=="complete")add("REVIEW","MILESTONE_OVERDUE",id,"Target date has passed while action is not complete.");
  if(!Array.isArray(a.dependsOn))add("REVIEW","DEPENDENCIES_UNDECLARED",id,"dependsOn must be an array, including an empty array where there are no dependencies.");
  else for(const dep of a.dependsOn){
   if(!str(dep))add("BLOCKER","DEPENDENCY_ID_INVALID",id,"Dependency IDs must be non-empty strings.");
   else if(dep===id)add("BLOCKER","SELF_DEPENDENCY",id,"Action cannot depend on itself.");
  }
  const commitments=arr(a.resourceCommitments);
  if(!commitments.length&&a.status!=="complete")add("REVIEW","RESOURCE_COMMITMENT_MISSING",id,"No resource commitment is recorded for an open action.");
  const seen=new Set();
  for(const c of commitments){
   if(!c||!str(c.resourceId)){add("REVIEW","COMMITMENT_RESOURCE_MISSING",id,"Commitment lacks resourceId.");continue;}
   if(seen.has(c.resourceId))add("REVIEW","DUPLICATE_RESOURCE_COMMITMENT",id,"Resource is committed more than once on this action.");
   seen.add(c.resourceId);
   if(!resourceIds.has(c.resourceId))add("BLOCKER","UNKNOWN_RESOURCE",id,"Commitment references unknown resource "+c.resourceId+".");
   if(!(Number.isFinite(c.hours)&&c.hours>0))add("REVIEW","COMMITMENT_HOURS_INVALID",id,"Committed hours must be positive.");
   if(!str(c.confirmationRef))add("REVIEW","COMMITMENT_UNCONFIRMED",id,"Resource commitment lacks confirmation reference.");
  }
  if(!Array.isArray(a.milestones)||!a.milestones.length){if(a.status!=="complete")add("REVIEW","MILESTONES_MISSING",id,"Open action needs delivery milestones.");}
  else{
   const mids=new Set();
   for(const m of a.milestones){
    if(!m||!str(m.milestoneId)||mids.has(m.milestoneId))add("BLOCKER","MILESTONE_ID_INVALID",id,"Milestone IDs must be present and unique within the action.");
    else mids.add(m.milestoneId);
    if(!str(m.owner)||!date(m.dueDate))add("REVIEW","MILESTONE_ACCOUNTABILITY_INCOMPLETE",id,"Each milestone needs an owner and valid dueDate.");
    if(m?.status==="complete"&&!str(m.evidenceRef))add("REVIEW","MILESTONE_EVIDENCE_MISSING",id,"Completed milestone lacks evidence reference.");
    if(date(m?.dueDate)!==null&&date(m.dueDate)<now&&m.status!=="complete")add("REVIEW","MILESTONE_OVERDUE",id,"A delivery milestone is overdue.");
   }
  }
 }
 for(const [id,a] of ids){
  for(const dep of arr(a.dependsOn)){
   if(!ids.has(dep))add("BLOCKER","DEPENDENCY_NOT_FOUND",id,"Dependency "+dep+" does not exist in this register.");
   else if(ids.get(dep).status!=="complete"&&a.status==="complete")add("BLOCKER","COMPLETED_WITH_OPEN_DEPENDENCY",id,"Action is complete while a prerequisite is not complete.");
   else if(ids.get(dep).status!=="complete"&&a.status==="in_progress")add("REVIEW","DEPENDENCY_NOT_CLEARED",id,"Action is in progress despite an incomplete prerequisite.");
  }
 }
 const visiting=new Set(),visited=new Set();
 function visit(id,path=[]){
  if(visiting.has(id)){add("BLOCKER","DEPENDENCY_CYCLE",id,"Dependency cycle detected: "+[...path,id].join(" -> "));return;}
  if(visited.has(id))return;
  visiting.add(id);
  for(const dep of arr(ids.get(id)?.dependsOn))if(ids.has(dep))visit(dep,[...path,id]);
  visiting.delete(id);visited.add(id);
 }
 for(const id of ids.keys())visit(id);
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:341,audit:"control-dependency-remediation-prioritization-resource-commitment",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{actions:actions.length,resources:resources.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const ok={resources:[{resourceId:"r1"}],actions:[{actionId:"a1",findingId:"f1",owner:"lead",priority:"high",priorityRationale:"Critical supplier control exposure",targetDate:"2027-02-01",dependsOn:[],resourceCommitments:[{resourceId:"r1",hours:8,confirmationRef:"confirm-1"}],milestones:[{milestoneId:"m1",owner:"lead",dueDate:"2027-01-20",status:"planned"}],status:"planned"}]};
 if(evaluate(ok).status!=="PASS")throw Error("valid action should PASS");
 const bad={resources:[],actions:[{actionId:"a",dependsOn:["b"],status:"complete"},{actionId:"b",dependsOn:["a"],status:"planned"}]};
 const result=evaluate(bad);if(result.status!=="BLOCKED")throw Error("cycle and missing resource must BLOCK");
 return{validPlan:"PASS",cyclicPlan:result.status};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase341-...mjs --input register.json [--output report.json]\n");process.exitCode=2;return;}
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
 if(report.status==="BLOCKED")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));
