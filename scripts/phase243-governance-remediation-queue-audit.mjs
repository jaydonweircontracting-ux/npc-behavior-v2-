#!/usr/bin/env node
/**
 * Phase243 — Governance Remediation Queue Fairness, Capacity and
 * Scheduling Conflict Audit. Read-only assessment of supplied schedules.
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import crypto from "node:crypto";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=x=>Array.isArray(x)?x:[];
const str=x=>typeof x==="string"?x.trim():"";
const time=x=>{const n=Date.parse(x);return Number.isFinite(n)?n:null;};
const digest=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");
function valid(name,r){return r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:name+" register invalid."}];}
export function evaluate({queue,capacity,policy,now=new Date().toISOString()}){
 const findings=[...valid("queue",queue),...valid("capacity",capacity),...valid("policy",policy)];
 const add=(code,message,id)=>findings.push({severity:"BLOCK",code,message,recordId:id??null});
 const rules=policy?.rules??{},nowMs=time(now);
 if(nowMs===null)add("AUDIT_TIME_INVALID","Audit timestamp invalid.");
 const caps=new Map();
 for(const c of arr(capacity?.records)){
  const owner=str(c.ownerId);
  if(!owner)add("CAPACITY_OWNER_MISSING","Capacity record has no owner.");
  else if(caps.has(owner))add("CAPACITY_DUPLICATE","Multiple capacity records for one owner.",owner);
  else if(!Number.isFinite(c.units)||c.units<0)add("CAPACITY_UNITS_INVALID","Capacity units must be non-negative.",owner);
  else caps.set(owner,c.units);
 }
 const ids=new Set(),positions=new Set(),scheduledByOwner=new Map(),ordered=[];
 for(const item of arr(queue?.records)){
  const id=str(item.id);if(!id){add("QUEUE_ITEM_ID_MISSING","Queue item identifier missing.");continue;}
  if(ids.has(id)){add("QUEUE_ITEM_DUPLICATE","Duplicate queue item identifier.",id);continue;}ids.add(id);
  const owner=str(item.ownerId),position=item.position;
  if(!Number.isInteger(position)||position<1)add("QUEUE_POSITION_INVALID","Queue position must be a positive integer.",id);
  else {const key=owner+"#"+position;if(positions.has(key))add("QUEUE_POSITION_COLLISION","Owner queue position is duplicated.",id);positions.add(key);}
  if(!caps.has(owner))add("QUEUE_OWNER_WITHOUT_CAPACITY","Assigned owner has no capacity record.",id);
  if(!Number.isFinite(item.effortUnits)||item.effortUnits<=0)add("EFFORT_UNITS_INVALID","Effort units must be positive.",id);
  const scheduled=time(item.scheduledAt),due=time(item.dueAt),created=time(item.createdAt);
  if(scheduled===null)add("SCHEDULE_TIME_INVALID","Scheduled timestamp invalid.",id);
  if(due===null)add("DUE_TIME_INVALID","Due timestamp invalid.",id);
  if(created===null)add("CREATED_TIME_INVALID","Creation timestamp invalid.",id);
  if(scheduled!==null&&due!==null&&scheduled>due)add("SCHEDULE_AFTER_DUE","Scheduled start is after due timestamp.",id);
  if(scheduled!==null&&created!==null&&scheduled<created)add("SCHEDULE_PRECEDES_CREATION","Scheduled start predates queue item creation.",id);
  if(!Number.isFinite(item.priorityRank)||item.priorityRank<1)add("PRIORITY_RANK_INVALID","Priority rank must be a positive number.",id);
  if(!["queued","scheduled","in_progress","completed","cancelled"].includes(item.status))add("QUEUE_STATUS_INVALID","Unsupported queue status.",id);
  if(owner&&Number.isFinite(item.effortUnits)&&item.effortUnits>0&&item.status!=="completed"&&item.status!=="cancelled"){
   if(!scheduledByOwner.has(owner))scheduledByOwner.set(owner,[]);
   scheduledByOwner.get(owner).push(item);
  }
  ordered.push(item);
  if(rules.maximumQueueAgeHours!==undefined&&created!==null&&nowMs!==null&&item.status==="queued"&&nowMs-created>Number(rules.maximumQueueAgeHours)*3600000)
   add("QUEUE_STARVATION_AGE_EXCEEDED","Queued work exceeds maximum queue age.",id);
 }
 for(const [owner,items] of scheduledByOwner){
  const total=items.reduce((n,x)=>n+(Number.isFinite(x.effortUnits)?x.effortUnits:0),0),limit=caps.get(owner);
  if(limit!==undefined&&total>limit)add("OWNER_CAPACITY_EXCEEDED","Assigned workload exceeds declared owner capacity.",owner);
  const sorted=[...items].filter(x=>time(x.scheduledAt)!==null).sort((a,b)=>time(a.scheduledAt)-time(b.scheduledAt));
  for(let i=1;i<sorted.length;i++){
   const prev=sorted[i-1],cur=sorted[i],prevEnd=time(prev.scheduledAt)+Math.max(0,Number(prev.durationHours)||0)*3600000;
   if(time(cur.scheduledAt)<prevEnd)add("SCHEDULE_OVERLAP","Owner has overlapping scheduled work.",cur.id);
  }
 }
 const active=ordered.filter(x=>!["completed","cancelled"].includes(x.status));
 for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
  const a=active[i],b=active[j],ta=time(a.createdAt),tb=time(b.createdAt);
  if(ta!==null&&tb!==null&&a.priorityRank>b.priorityRank&&ta<tb&&rules.enforcePriorityOrder===true&&a.status==="queued"&&b.status==="scheduled"&&time(b.scheduledAt)!==null&&time(a.scheduledAt)!==null&&time(b.scheduledAt)<time(a.scheduledAt))
   add("PRIORITY_ORDER_BYPASS","Newer lower-priority work is scheduled ahead of older higher-priority queued work.",b.id);
 }
 const blockers=findings.length;
 return {phase:243,audit:"GOVERNANCE_REMEDIATION_QUEUE_FAIRNESS_CAPACITY_SCHEDULING",status:blockers?"BLOCKED":"PASS",readOnly:true,
 summary:{blockers,findings:findings.length,queueItems:ids.size,capacityOwners:caps.size},findings,outputDigest:digest({findings,blockers})};
}
function selfTest(){
 const base={queue:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"q1",ownerId:"a",position:1,effortUnits:3,priorityRank:1,createdAt:"2027-01-01T00:00:00Z",scheduledAt:"2027-01-01T01:00:00Z",dueAt:"2027-01-01T05:00:00Z",durationHours:1,status:"scheduled"}]},capacity:{schemaVersion:1,missingCount:0,mutated:false,records:[{ownerId:"a",units:5}]},policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{enforcePriorityOrder:true,maximumQueueAgeHours:48}}};
 if(evaluate({...base,now:"2027-01-01T02:00:00Z"}).status!=="PASS")throw new Error("valid queue fixture failed");
 const bad=structuredClone(base);bad.queue.records[0].effortUnits=8;
 if(!evaluate({...bad,now:"2027-01-01T02:00:00Z"}).findings.some(x=>x.code==="OWNER_CAPACITY_EXCEEDED"))throw new Error("capacity overrun not blocked");
 const overlap=structuredClone(base);overlap.queue.records.push({...overlap.queue.records[0],id:"q2",position:2,scheduledAt:"2027-01-01T01:30:00Z"});
 if(!evaluate({...overlap,now:"2027-01-01T02:00:00Z"}).findings.some(x=>x.code==="SCHEDULE_OVERLAP"))throw new Error("schedule overlap not blocked");
 return {status:"PASS",cases:3};
}
function read(file){const p=path.resolve(ROOT,file);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("input path must remain inside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{
 const report=evaluate({queue:read(arg("--queue","governance/phase243-queue.json")),capacity:read(arg("--capacity","governance/phase243-capacity.json")),policy:read(arg("--policy","governance/phase243-policy.json")),now:arg("--now",new Date().toISOString())});
 const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("output path must remain inside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");
 if(report.status!=="PASS")process.exitCode=2;
}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
