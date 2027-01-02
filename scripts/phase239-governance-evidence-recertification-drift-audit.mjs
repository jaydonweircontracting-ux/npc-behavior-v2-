#!/usr/bin/env node
/**
 * Phase239 — Governance Evidence Verification Recertification and Drift Audit.
 * Read-only comparison of successive verification snapshots.
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import crypto from "node:crypto";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const t=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const hash=v=>crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function valid(name,r){return r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:name+" register integrity/schema invalid."}];}
export function evaluate({previous,current,policy,now=new Date().toISOString()}){
 const findings=[...valid("previous",previous),...valid("current",current),...valid("policy",policy)];
 const add=(code,message,id=null)=>findings.push({severity:"BLOCK",code,message,recordId:id});
 const nowMs=t(now),rules=policy?.rules??{};
 if(nowMs===null)add("AUDIT_TIME_INVALID","Audit timestamp invalid.");
 const index=(rows,label)=>{const m=new Map();for(const r of arr(rows)){const id=s(r.id);if(!id){add(label+"_ID_MISSING",label+" record id missing.");continue;}if(m.has(id))add(label+"_ID_DUPLICATE",label+" record id duplicated.",id);m.set(id,r);}return m;};
 const old=index(previous?.records,"PREVIOUS"),cur=index(current?.records,"CURRENT");
 const maxAge=Number(rules.maxRecertificationAgeDays);
 for(const [id,nowRec] of cur){
   const before=old.get(id);
   if(!before){if(rules.requirePriorSnapshot===true)add("PRIOR_SNAPSHOT_MISSING","Current verification has no prior snapshot.",id);continue;}
   if(s(before.subjectDigest)!==s(nowRec.subjectDigest))add("SUBJECT_DIGEST_DRIFT","Evidence subject digest changed between snapshots.",id);
   if(s(before.sourceId)!==s(nowRec.sourceId))add("SOURCE_ASSIGNMENT_DRIFT","Evidence source assignment changed.",id);
   if(s(before.authorityId)!==s(nowRec.authorityId))add("AUTHORITY_DRIFT","Source authority changed.",id);
   if(nowRec.status!=="VERIFIED")add("CURRENT_VERIFICATION_NOT_VALID","Current verification status is not VERIFIED.",id);
   if(rules.requireReapprovalOnVerifierChange===true&&s(before.verifierId)!==s(nowRec.verifierId)&&nowRec.reapproved!==true)
     add("VERIFIER_CHANGE_NOT_REAPPROVED","Verifier changed without recorded reapproval.",id);
   if(rules.requireRecertificationAfterDigestChange===true&&s(before.subjectDigest)!==s(nowRec.subjectDigest)&&nowRec.recertified!==true)
     add("DIGEST_CHANGE_NOT_RECERTIFIED","Digest drift lacks recertification.",id);
   if(t(nowRec.verifiedAt)===null)add("CURRENT_VERIFICATION_TIME_INVALID","Current verifiedAt timestamp invalid.",id);
   else if(nowMs!==null&&t(nowRec.verifiedAt)>nowMs)add("CURRENT_VERIFICATION_IN_FUTURE","Current verification is future-dated.",id);
   else if(Number.isFinite(maxAge)&&maxAge>=0&&nowMs!==null&&nowMs-t(nowRec.verifiedAt)>maxAge*86400000)
     add("RECERTIFICATION_OVERDUE","Current verification exceeds recertification age limit.",id);
   if(rules.requireVerifierIndependence===true&&s(nowRec.verifierId)&&[s(nowRec.ownerId),s(nowRec.approverId)].includes(s(nowRec.verifierId)))
     add("VERIFIER_NOT_INDEPENDENT","Current verifier overlaps owner or approver.",id);
 }
 if(rules.requireNoRemovedCurrentRecords===true)for(const id of old.keys())if(!cur.has(id))
   add("VERIFICATION_RECORD_DISAPPEARED","Prior verification is absent from current snapshot.",id);
 const blockers=findings.length;
 return {phase:239,audit:"GOVERNANCE_EVIDENCE_VERIFICATION_RECERTIFICATION_DRIFT",status:blockers?"BLOCKED":"PASS",readOnly:true,
  summary:{blockers,findings:findings.length,previousRecords:old.size,currentRecords:cur.size},findings,
  outputDigest:hash({findings,blockers})};
}
function selfTest(){
 const previous={schemaVersion:1,missingCount:0,mutated:false,records:[{id:"x",subjectDigest:"a",sourceId:"s",authorityId:"a1",verifierId:"v1"}]};
 const current={schemaVersion:1,missingCount:0,mutated:false,records:[{id:"x",subjectDigest:"a",sourceId:"s",authorityId:"a1",verifierId:"v1",status:"VERIFIED",verifiedAt:"2027-01-01T11:00:00Z",ownerId:"o",approverId:"p"}]};
 const policy={schemaVersion:1,missingCount:0,mutated:false,rules:{requirePriorSnapshot:true,requireNoRemovedCurrentRecords:true,requireVerifierIndependence:true,maxRecertificationAgeDays:10}};
 if(evaluate({previous,current,policy,now:"2027-01-01T12:00:00Z"}).status!=="PASS")throw new Error("valid recertification fixture failed");
 const drift=structuredClone(current);drift.records[0].authorityId="a2";
 if(!evaluate({previous,current:drift,policy,now:"2027-01-01T12:00:00Z"}).findings.some(x=>x.code==="AUTHORITY_DRIFT"))throw new Error("authority drift not blocked");
 return {status:"PASS",cases:2};
}
function read(file){const p=path.resolve(ROOT,file);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("path must remain inside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{
 const report=evaluate({previous:read(arg("--previous","governance/phase239-previous.json")),current:read(arg("--current","governance/phase239-current.json")),policy:read(arg("--policy","governance/phase239-policy.json")),now:arg("--now",new Date().toISOString())});
 const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("output path must remain inside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");
 if(report.status!=="PASS")process.exitCode=2;
}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
