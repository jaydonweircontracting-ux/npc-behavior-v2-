#!/usr/bin/env node
/**
 * Phase242 — Governance Remediation SLA, Priority-Based Scheduling and
 * Escalation Timeliness Audit. Read-only; evaluates supplied registers.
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
export function evaluate({remediations,people,policy,now=new Date().toISOString()}){
 const findings=[...valid("remediations",remediations),...valid("people",people),...valid("policy",policy)];
 const add=(code,message,id)=>findings.push({severity:"BLOCK",code,message,recordId:id??null});
 const rules=policy?.rules??{},nowMs=date(now);
 if(nowMs===null)add("AUDIT_TIME_INVALID","Audit timestamp is invalid.");
 const peopleById=new Map();
 for(const p of arr(people?.records)){const id=str(p.id);if(!id)add("PERSON_ID_MISSING","Person identifier missing.");else if(peopleById.has(id))add("PERSON_ID_DUPLICATE","Duplicate person identifier.",id);else peopleById.set(id,p);}
 const seen=new Set();
 for(const r of arr(remediations?.records)){
  const id=str(r.id);if(!id){add("REMEDIATION_ID_MISSING","Remediation identifier missing.");continue;}
  if(seen.has(id)){add("REMEDIATION_ID_DUPLICATE","Duplicate remediation identifier.",id);continue;}seen.add(id);
  const priority=str(r.priority).toLowerCase(),sla=rules.prioritySlaHours?.[priority];
  if(!Number.isFinite(sla)||sla<0){add("PRIORITY_SLA_UNDEFINED","No valid SLA configured for remediation priority.",id);continue;}
  const created=date(r.createdAt);if(created===null){add("CREATED_AT_INVALID","Remediation creation timestamp invalid.",id);continue;}
  const expectedDue=created+sla*3600000,due=date(r.dueAt);
  if(due===null)add("DUE_AT_INVALID","Remediation due timestamp invalid.",id);
  else if(Math.abs(due-expectedDue)>Number(rules.dueToleranceMinutes??0)*60000)
   add("DUE_AT_SLA_MISMATCH","Recorded due date differs from priority SLA.",id);
  const owner=peopleById.get(str(r.ownerId));
  if(!owner)add("OWNER_UNKNOWN","Remediation owner is missing or unknown.",id);
  else if(owner.active!==true)add("OWNER_INACTIVE","Remediation owner is inactive.",id);
  const ackSla=rules.acknowledgementSlaMinutes?.[priority];
  if(rules.requireAcknowledgement===true){
   const ack=date(r.acknowledgedAt);
   if(ack===null)add("ACKNOWLEDGEMENT_MISSING","Required acknowledgement timestamp missing.",id);
   else if(ack<created)add("ACKNOWLEDGEMENT_PRECEDES_CREATION","Acknowledgement predates creation.",id);
   else if(Number.isFinite(ackSla)&&ack-created>ackSla*60000)add("ACKNOWLEDGEMENT_SLA_BREACH","Acknowledgement exceeded priority SLA.",id);
  }
  if(r.status!=="closed"&&r.status!=="cancelled"&&nowMs!==null&&nowMs>expectedDue)
   add("REMEDIATION_SLA_BREACH","Open remediation exceeded priority-derived SLA.",id);
  const escalationHours=rules.escalationAfterHours?.[priority];
  if(Number.isFinite(escalationHours)&&escalationHours>=0&&r.status!=="closed"&&r.status!=="cancelled"&&nowMs!==null&&nowMs>=created+escalationHours*3600000){
   const escalated=date(r.escalatedAt);
   if(escalated===null)add("ESCALATION_MISSING","Required time-based escalation is missing.",id);
   else if(escalated<created+escalationHours*3600000)add("ESCALATION_TIMESTAMP_EARLY","Escalation timestamp precedes policy threshold.",id);
   if(!str(r.escalationOwnerId)||!peopleById.has(str(r.escalationOwnerId)))add("ESCALATION_OWNER_INVALID","Escalation owner missing or unknown.",id);
  }
  if(r.status==="closed"&&date(r.closedAt)===null)add("CLOSED_AT_INVALID","Closed remediation lacks valid closure timestamp.",id);
  if(!["open","in_progress","blocked","closed","cancelled"].includes(r.status))add("STATUS_INVALID","Unsupported remediation status.",id);
 }
 const blockers=findings.length;
 return {phase:242,audit:"GOVERNANCE_REMEDIATION_SLA_PRIORITY_ESCALATION_TIMELINESS",status:blockers?"BLOCKED":"PASS",readOnly:true,
 summary:{blockers,findings:findings.length,remediations:seen.size,people:peopleById.size},findings,outputDigest:digest({findings,blockers})};
}
function selfTest(){
 const base={remediations:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"r1",priority:"high",createdAt:"2027-01-01T00:00:00Z",dueAt:"2027-01-01T04:00:00Z",ownerId:"p1",status:"in_progress",acknowledgedAt:"2027-01-01T00:10:00Z",escalatedAt:"2027-01-01T02:00:00Z",escalationOwnerId:"p2"}]},people:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"p1",active:true},{id:"p2",active:true}]},policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{prioritySlaHours:{high:4},acknowledgementSlaMinutes:{high:30},requireAcknowledgement:true,escalationAfterHours:{high:2},dueToleranceMinutes:0}}};
 if(evaluate({...base,now:"2027-01-01T01:00:00Z"}).status!=="PASS")throw new Error("valid SLA fixture failed");
 const bad=structuredClone(base);bad.remediations.records[0].dueAt="2027-01-02T00:00:00Z";
 if(!evaluate({...bad,now:"2027-01-01T01:00:00Z"}).findings.some(x=>x.code==="DUE_AT_SLA_MISMATCH"))throw new Error("SLA mismatch not blocked");
 const late=structuredClone(base);late.remediations.records[0].acknowledgedAt="2027-01-01T01:00:00Z";
 if(!evaluate({...late,now:"2027-01-01T01:00:00Z"}).findings.some(x=>x.code==="ACKNOWLEDGEMENT_SLA_BREACH"))throw new Error("late acknowledgement not blocked");
 return {status:"PASS",cases:3};
}
function read(file){const p=path.resolve(ROOT,file);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("input path must remain inside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{
 const report=evaluate({remediations:read(arg("--remediations","governance/phase242-remediations.json")),people:read(arg("--people","governance/phase242-people.json")),policy:read(arg("--policy","governance/phase242-policy.json")),now:arg("--now",new Date().toISOString())});
 const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("output path must remain inside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");
 if(report.status!=="PASS")process.exitCode=2;
}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
