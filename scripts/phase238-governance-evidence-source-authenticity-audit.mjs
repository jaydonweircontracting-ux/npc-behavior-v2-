#!/usr/bin/env node
/**
 * Phase238 — Governance Evidence Source Authenticity and External Reference
 * Resolution Coverage Audit. Read-only: validates supplied verification records.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const time=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const digest=/^[a-f0-9]{64}$/i;
const hash=v=>crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function register(name,r){
  return r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)
    ?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:name+" register integrity/schema is invalid."}];
}
export function evaluate({evidence,sources,verifications,policy,now=new Date().toISOString()}){
  const findings=[...register("evidence",evidence),...register("sources",sources),...register("verifications",verifications),...register("policy",policy)];
  const add=(code,message,id=null)=>findings.push({severity:"BLOCK",code,message,recordId:id});
  const nowMs=time(now);
  if(nowMs===null)add("AUDIT_TIME_INVALID","Audit time is invalid.");
  const evidenceMap=new Map(), sourceMap=new Map(), verificationMap=new Map();
  for(const row of arr(evidence?.records)){
    const id=s(row.id);if(!id){add("EVIDENCE_ID_MISSING","Evidence id is missing.");continue;}
    if(evidenceMap.has(id))add("EVIDENCE_ID_DUPLICATE","Evidence id is duplicated.",id);
    evidenceMap.set(id,row);
  }
  for(const row of arr(sources?.records)){
    const id=s(row.id);if(!id){add("SOURCE_ID_MISSING","Source id is missing.");continue;}
    if(sourceMap.has(id))add("SOURCE_ID_DUPLICATE","Source id is duplicated.",id);
    sourceMap.set(id,row);
    if(!s(row.reference))add("SOURCE_REFERENCE_MISSING","Source reference is missing.",id);
    if(!s(row.authorityId))add("SOURCE_AUTHORITY_MISSING","Source authority identity is missing.",id);
    if(!digest.test(s(row.expectedDigest)))add("SOURCE_EXPECTED_DIGEST_INVALID","Source expected digest is not SHA-256.",id);
  }
  for(const row of arr(verifications?.records)){
    const id=s(row.id);if(!id){add("VERIFICATION_ID_MISSING","Verification id is missing.");continue;}
    if(verificationMap.has(id))add("VERIFICATION_ID_DUPLICATE","Verification id is duplicated.",id);
    verificationMap.set(id,row);
  }
  const rules=policy?.rules??{};
  const required=rules.requireVerificationForEveryEvidence===true;
  const allowedSchemes=new Set(arr(rules.allowedSchemes));
  const trustedAuthorities=new Set(arr(rules.trustedAuthorityIds));
  const maxAge=Number(rules.maxVerificationAgeHours);
  const covered=new Set();
  for(const v of arr(verifications?.records)){
    const id=s(v.id), evidenceId=s(v.evidenceId), sourceId=s(v.sourceId);
    const ev=evidenceMap.get(evidenceId), src=sourceMap.get(sourceId);
    if(!ev)add("VERIFICATION_EVIDENCE_ORPHAN","Verification references unknown evidence.",id);
    if(!src)add("VERIFICATION_SOURCE_ORPHAN","Verification references unknown source.",id);
    if(ev&&src)covered.add(evidenceId);
    if(v.status!=="VERIFIED")add("SOURCE_NOT_VERIFIED","External reference verification status is not VERIFIED.",id);
    if(!s(v.verifierId))add("VERIFIER_ID_MISSING","Verifier identity is missing.",id);
    if(rules.requireIndependentVerifier===true&&ev&&s(v.verifierId)&&[s(ev.ownerId),s(ev.requesterId),s(ev.approverId)].includes(s(v.verifierId)))
      add("VERIFIER_NOT_INDEPENDENT","Verifier overlaps evidence owner, requester or approver.",id);
    if(time(v.checkedAt)===null)add("VERIFICATION_TIME_INVALID","Verification timestamp is invalid.",id);
    else if(nowMs!==null&&time(v.checkedAt)>nowMs)add("VERIFICATION_IN_FUTURE","Verification timestamp is after audit time.",id);
    else if(Number.isFinite(maxAge)&&maxAge>=0&&nowMs!==null&&time(v.checkedAt)!==null&&nowMs-time(v.checkedAt)>maxAge*3600000)
      add("VERIFICATION_STALE","Source verification is older than the policy limit.",id);
    if(!digest.test(s(v.resolvedDigest)))add("RESOLVED_DIGEST_INVALID","Resolved object digest is not SHA-256.",id);
    if(src&&digest.test(s(v.resolvedDigest))&&s(v.resolvedDigest).toLowerCase()!==s(src.expectedDigest).toLowerCase())
      add("RESOLVED_DIGEST_MISMATCH","Resolved object digest differs from source register expectation.",id);
    if(src){
      let scheme="";
      try{scheme=new URL(src.reference).protocol.replace(":","");}catch{}
      if(!scheme)add("SOURCE_REFERENCE_INVALID","Source reference is not an absolute URL/reference.",sourceId);
      else if(allowedSchemes.size&&!allowedSchemes.has(scheme))add("SOURCE_SCHEME_DISALLOWED","Source reference scheme is not allowed.",sourceId);
      if(trustedAuthorities.size&&!trustedAuthorities.has(s(src.authorityId)))
        add("SOURCE_AUTHORITY_UNTRUSTED","Source authority is not in the policy trust set.",sourceId);
      if(s(v.reference)!==s(src.reference))add("VERIFIED_REFERENCE_MISMATCH","Verification does not identify the registered source reference.",id);
    }
  }
  if(required)for(const id of evidenceMap.keys())if(!covered.has(id))
    add("EVIDENCE_VERIFICATION_MISSING","Evidence has no linked source verification.",id);
  for(const id of sourceMap.keys())if(!arr(verifications?.records).some(v=>s(v.sourceId)===id))
    add("SOURCE_WITHOUT_VERIFICATION","Registered source has no verification record.",id);
  const blockers=findings.length;
  return {phase:238,audit:"GOVERNANCE_EVIDENCE_SOURCE_AUTHENTICITY_REFERENCE_RESOLUTION_COVERAGE",
    status:blockers?"BLOCKED":"PASS",readOnly:true,
    summary:{blockers,findings:findings.length,evidence:arr(evidence?.records).length,sources:arr(sources?.records).length,verifications:arr(verifications?.records).length},
    findings,outputDigest:hash({findings,blockers})};
}
function selfTest(){
 const d="b".repeat(64),now="2027-01-01T12:00:00Z";
 const input={
 evidence:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"e1",ownerId:"owner",requesterId:"req",approverId:"app"}]},
 sources:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"s1",reference:"https://records.example/e1",authorityId:"registry-a",expectedDigest:d}]},
 verifications:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"v1",evidenceId:"e1",sourceId:"s1",status:"VERIFIED",verifierId:"independent",checkedAt:"2027-01-01T11:00:00Z",resolvedDigest:d,reference:"https://records.example/e1"}]},
 policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{requireVerificationForEveryEvidence:true,requireIndependentVerifier:true,allowedSchemes:["https"],trustedAuthorityIds:["registry-a"],maxVerificationAgeHours:48}}
 };
 if(evaluate({...input,now}).status!=="PASS")throw new Error("valid source verification fixture failed");
 const bad=structuredClone(input);bad.verifications.records[0].resolvedDigest="c".repeat(64);
 if(!evaluate({...bad,now}).findings.some(x=>x.code==="RESOLVED_DIGEST_MISMATCH"))throw new Error("digest mismatch was not blocked");
 const untrusted=structuredClone(input);untrusted.sources.records[0].authorityId="unknown";
 if(!evaluate({...untrusted,now}).findings.some(x=>x.code==="SOURCE_AUTHORITY_UNTRUSTED"))throw new Error("untrusted authority was not blocked");
 return {status:"PASS",cases:3};
}
function readJson(file){const p=path.resolve(ROOT,file);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("input path must remain inside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{
 const report=evaluate({evidence:readJson(arg("--evidence","governance/phase238-evidence.json")),sources:readJson(arg("--sources","governance/phase238-sources.json")),verifications:readJson(arg("--verifications","governance/phase238-verifications.json")),policy:readJson(arg("--policy","governance/phase238-policy.json")),now:arg("--now",new Date().toISOString())});
 const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("output path must remain inside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");
 if(report.status!=="PASS")process.exitCode=2;
}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
