#!/usr/bin/env node
/**
 * Phase240 — Governance Evidence Verification Failure Escalation,
 * Remediation Ownership and Closure Audit.
 * Read-only assessment of supplied failures and remediation records.
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import crypto from "node:crypto";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const ts=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const hash=v=>crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function register(name,r){return r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:name+" register integrity/schema invalid."}];}
export function evaluate({failures,remediations,people,policy,now=new Date().toISOString()}){
 const findings=[...register("failures",failures),...register("remediations",remediations),...register("people",people),...register("policy",policy)];
 const add=(code,message,id=null)=>findings.push({severity:"BLOCK",code,message,recordId:id});
 const nowMs=ts(now),rules=policy?.rules??{};
 if(nowMs===null)add("AUDIT_TIME_INVALID","Audit timestamp is invalid.");
 const personMap=new Map(),failureMap=new Map(),remByFailure=new Map();
 for(const p of arr(people?.records)){const id=s(p.id);if(!id){add("PERSON_ID_MISSING","Person id missing.");continue;}if(personMap.has(id))add("PERSON_ID_DUPLICATE","Person id duplicated.",id);personMap.set(id,p);}
 for(const f of arr(failures?.records)){const id=s(f.id);if(!id){add("FAILURE_ID_MISSING","Failure id missing.");continue;}if(failureMap.has(id))add("FAILURE_ID_DUPLICATE","Failure id duplicated.",id);failureMap.set(id,f);}
 for(const r of arr(remediations?.records)){
   const id=s(r.id),fid=s(r.failureId);if(!id){add("REMEDIATION_ID_MISSING","Remediation id missing.");continue;}
   if(!failureMap.has(fid))add("REMEDIATION_ORPHAN","Remediation references unknown failure.",id);
   if(!remByFailure.has(fid))remByFailure.set(fid,[]);remByFailure.get(fid).push(r);
   const owner=personMap.get(s(r.ownerId));
   if(!owner)add("REMEDIATION_OWNER_UNKNOWN","Remediation owner is unknown.",id);
   else if(owner.active!==true)add("REMEDIATION_OWNER_INACTIVE","Remediation owner is inactive.",id);
   if(!s(r.plan))add("REMEDIATION_PLAN_MISSING","Remediation plan is missing.",id);
   if(ts(r.dueAt)===null)add("REMEDIATION_DUE_DATE_INVALID","Remediation due date invalid.",id);
   if(r.status==="closed"){
     if(ts(r.closedAt)===null)add("CLOSURE_TIME_MISSING","Closed remediation lacks closure timestamp.",id);
     if(!s(r.closureEvidenceRef))add("CLOSURE_EVIDENCE_MISSING","Closed remediation lacks closure evidence reference.",id);
     if(r.independentVerified!==true&&rules.requireIndependentClosureVerification===true)
       add("CLOSURE_NOT_INDEPENDENTLY_VERIFIED","Closure lacks independent verification.",id);
     if(s(r.closerId)===s(r.ownerId)&&rules.requireIndependentClosureVerification===true)
       add("CLOSER_NOT_INDEPENDENT","Remediation owner cannot independently close their own action.",id);
   }else if(ts(r.dueAt)!==null&&nowMs!==null&&ts(r.dueAt)<nowMs&&r.status!=="cancelled")
     add("REMEDIATION_OVERDUE","Open remediation is past due.",id);
 }
 for(const [id,f] of failureMap){
   const rows=remByFailure.get(id)??[];
   if(f.status!=="resolved"&&rules.requireRemediationForOpenFailures===true&&rows.length===0)
     add("FAILURE_WITHOUT_REMEDIATION","Open verification failure has no remediation record.",id);
   if(f.status==="resolved"){
     const closed=rows.some(r=>r.status==="closed"&&s(r.closureEvidenceRef)&&ts(r.closedAt)!==null);
     if(!closed)add("FAILURE_RESOLVED_WITHOUT_CLOSURE","Failure marked resolved without evidenced closed remediation.",id);
   }
   const sev=String(f.severity??"").toLowerCase();
   const threshold=rules.escalationSeverity;
   if(threshold&&sev===String(threshold).toLowerCase()){
     if(!s(f.escalationOwnerId)||!personMap.has(s(f.escalationOwnerId)))
       add("ESCALATION_OWNER_MISSING","Failure at escalation threshold lacks a valid escalation owner.",id);
     if(ts(f.escalatedAt)===null)add("ESCALATION_TIMESTAMP_MISSING","Failure at escalation threshold lacks escalation timestamp.",id);
     if(rules.requireEscalationNotice===true&&!s(f.escalationNoticeRef))
       add("ESCALATION_NOTICE_MISSING","Required escalation notice reference is missing.",id);
   }
   if(rules.requireFailureAcknowledgement===true&&f.status!=="resolved"&&f.acknowledged!==true)
     add("FAILURE_UNACKNOWLEDGED","Open failure has not been acknowledged.",id);
 }
 const blockers=findings.length;
 return {phase:240,audit:"GOVERNANCE_EVIDENCE_FAILURE_ESCALATION_REMEDIATION_CLOSURE",status:blockers?"BLOCKED":"PASS",readOnly:true,
  summary:{blockers,findings:findings.length,failures:failureMap.size,remediations:arr(remediations?.records).length,people:personMap.size},
  findings,outputDigest:hash({findings,blockers})};
}
function selfTest(){
 const input={
 failures:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"f1",status:"open",severity:"critical",acknowledged:true,escalationOwnerId:"lead",escalatedAt:"2027-01-01T09:00:00Z",escalationNoticeRef:"notice://f1"}]},
 remediations:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"r1",failureId:"f1",ownerId:"owner",plan:"revalidate source",dueAt:"2027-01-02T00:00:00Z",status:"closed",closedAt:"2027-01-01T11:00:00Z",closureEvidenceRef:"evidence://r1",independentVerified:true,closerId:"reviewer"}]},
 people:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"owner",active:true},{id:"reviewer",active:true},{id:"lead",active:true}]},
 policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{requireRemediationForOpenFailures:true,requireIndependentClosureVerification:true,escalationSeverity:"critical",requireEscalationNotice:true,requireFailureAcknowledgement:true}}
 };
 if(evaluate({...input,now:"2027-01-01T12:00:00Z"}).status!=="PASS")throw new Error("valid remediation fixture failed");
 const bad=structuredClone(input);bad.remediations.records[0].ownerId="missing";
 if(!evaluate({...bad,now:"2027-01-01T12:00:00Z"}).findings.some(x=>x.code==="REMEDIATION_OWNER_UNKNOWN"))throw new Error("unknown remediation owner not blocked");
 const unclosed=structuredClone(input);unclosed.remediations.records[0].closureEvidenceRef="";
 if(!evaluate({...unclosed,now:"2027-01-01T12:00:00Z"}).findings.some(x=>x.code==="CLOSURE_EVIDENCE_MISSING"))throw new Error("missing closure evidence not blocked");
 return {status:"PASS",cases:3};
}
function read(file){const p=path.resolve(ROOT,file);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("path must remain inside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{
 const report=evaluate({failures:read(arg("--failures","governance/phase240-failures.json")),remediations:read(arg("--remediations","governance/phase240-remediations.json")),people:read(arg("--people","governance/phase240-people.json")),policy:read(arg("--policy","governance/phase240-policy.json")),now:arg("--now",new Date().toISOString())});
 const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("output path must remain inside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");
 if(report.status!=="PASS")process.exitCode=2;
}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
