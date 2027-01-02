#!/usr/bin/env node
/**
 * Phase244 — Governance Remediation Dependency, Blocker and Critical-Path
 * Readiness Audit. Read-only evaluation of supplied dependency records.
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import crypto from "node:crypto";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=x=>Array.isArray(x)?x:[];
const str=x=>typeof x==="string"?x.trim():"";
const date=x=>{const n=Date.parse(x);return Number.isFinite(n)?n:null;};
const digest=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");
function valid(name,r){return r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:name+" register invalid."}];}
export function evaluate({tasks,dependencies,policy,now=new Date().toISOString()}){
 const findings=[...valid("tasks",tasks),...valid("dependencies",dependencies),...valid("policy",policy)];
 const add=(code,message,id)=>findings.push({severity:"BLOCK",code,message,recordId:id??null});
 const rules=policy?.rules??{},nowMs=date(now),taskMap=new Map(),edges=[];
 if(nowMs===null)add("AUDIT_TIME_INVALID","Audit timestamp invalid.");
 for(const t of arr(tasks?.records)){
  const id=str(t.id);if(!id){add("TASK_ID_MISSING","Task identifier missing.");continue;}
  if(taskMap.has(id))add("TASK_ID_DUPLICATE","Duplicate task identifier.",id);else taskMap.set(id,t);
  if(!["open","in_progress","blocked","completed","cancelled"].includes(t.status))add("TASK_STATUS_INVALID","Unsupported task status.",id);
  if(date(t.dueAt)===null)add("TASK_DUE_INVALID","Task due timestamp invalid.",id);
  if(!Number.isFinite(t.estimatedHours)||t.estimatedHours<0)add("TASK_EFFORT_INVALID","Task estimated hours must be non-negative.",id);
 }
 const edgeSeen=new Set();
 for(const e of arr(dependencies?.records)){
  const id=str(e.id),from=str(e.predecessorId),to=str(e.successorId);
  if(!id)add("DEPENDENCY_ID_MISSING","Dependency identifier missing.");
  if(!taskMap.has(from))add("DEPENDENCY_PREDECESSOR_UNKNOWN","Dependency predecessor is unknown.",id);
  if(!taskMap.has(to))add("DEPENDENCY_SUCCESSOR_UNKNOWN","Dependency successor is unknown.",id);
  if(from===to)add("DEPENDENCY_SELF_LOOP","Task cannot depend on itself.",id);
  const key=from+"=>"+to;if(edgeSeen.has(key))add("DEPENDENCY_DUPLICATE","Duplicate dependency edge.",id);edgeSeen.add(key);
  if(from&&to)edges.push({from,to,id});
  if(!["blocks","requires","informs"].includes(e.type))add("DEPENDENCY_TYPE_INVALID","Dependency type unsupported.",id);
 }
 const graph=new Map([...taskMap.keys()].map(id=>[id,[]]));
 for(const e of edges)if(graph.has(e.from)&&graph.has(e.to)&&e.type!=="informs")graph.get(e.from).push(e.to);
 const visiting=new Set(),visited=new Set();
 function visit(id,stack=[]){
  if(visiting.has(id)){add("DEPENDENCY_CYCLE","Dependency graph contains a cycle.",id);return;}
  if(visited.has(id))return;
  visiting.add(id);
  for(const next of graph.get(id)??[])visit(next,[...stack,id]);
  visiting.delete(id);visited.add(id);
 }
 for(const id of graph.keys())visit(id);
 for(const e of edges){
  const pred=taskMap.get(e.from),succ=taskMap.get(e.to);if(!pred||!succ||e.type==="informs")continue;
  if(["blocks","requires"].includes(e.type)&&pred.status!=="completed"&&succ.status==="in_progress")
   add("SUCCESSOR_STARTED_BEFORE_PREREQUISITE","Successor is in progress while prerequisite is not complete.",e.to);
  const predDue=date(pred.dueAt),succDue=date(succ.dueAt);
  if(predDue!==null&&succDue!==null&&succDue<predDue)add("DEPENDENCY_DUE_ORDER_CONFLICT","Successor due date precedes predecessor due date.",e.to);
 }
 const critical=new Set(arr(rules.criticalTaskIds).map(str));
 for(const id of critical){
  if(!taskMap.has(id))add("CRITICAL_TASK_UNKNOWN","Policy critical task is absent from task register.",id);
  else{
   const t=taskMap.get(id);
   if(t.status!=="completed"&&t.status!=="in_progress"&&t.status!=="open")add("CRITICAL_TASK_STATUS","Critical task has blocked or cancelled status.",id);
   if(nowMs!==null&&date(t.dueAt)!==null&&date(t.dueAt)<nowMs&&t.status!=="completed")add("CRITICAL_TASK_OVERDUE","Critical path task is overdue.",id);
  }
 }
 const blockers=findings.length;
 return {phase:244,audit:"GOVERNANCE_REMEDIATION_DEPENDENCY_BLOCKER_CRITICAL_PATH",status:blockers?"BLOCKED":"PASS",readOnly:true,
 summary:{blockers,findings:findings.length,tasks:taskMap.size,dependencies:edges.length,criticalTasks:critical.size},findings,outputDigest:digest({findings,blockers})};
}
function selfTest(){
 const base={tasks:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"a",status:"completed",dueAt:"2027-01-01T02:00:00Z",estimatedHours:2},{id:"b",status:"open",dueAt:"2027-01-01T04:00:00Z",estimatedHours:1}]},dependencies:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"d1",predecessorId:"a",successorId:"b",type:"blocks"}]},policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{criticalTaskIds:["b"]}}};
 if(evaluate({...base,now:"2027-01-01T01:00:00Z"}).status!=="PASS")throw new Error("valid dependency fixture failed");
 const cycle=structuredClone(base);cycle.dependencies.records.push({id:"d2",predecessorId:"b",successorId:"a",type:"requires"});
 if(!evaluate({...cycle,now:"2027-01-01T01:00:00Z"}).findings.some(x=>x.code==="DEPENDENCY_CYCLE"))throw new Error("dependency cycle not blocked");
 const early=structuredClone(base);early.tasks.records[1].status="in_progress";
 if(!evaluate({...early,now:"2027-01-01T01:00:00Z"}).findings.some(x=>x.code==="SUCCESSOR_STARTED_BEFORE_PREREQUISITE"))throw new Error("premature successor not blocked");
 return {status:"PASS",cases:3};
}
function read(file){const p=path.resolve(ROOT,file);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("input path must remain inside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{
 const report=evaluate({tasks:read(arg("--tasks","governance/phase244-tasks.json")),dependencies:read(arg("--dependencies","governance/phase244-dependencies.json")),policy:read(arg("--policy","governance/phase244-policy.json")),now:arg("--now",new Date().toISOString())});
 const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("output path must remain inside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");
 if(report.status!=="PASS")process.exitCode=2;
}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
