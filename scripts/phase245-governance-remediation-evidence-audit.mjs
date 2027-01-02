#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import crypto from "node:crypto";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=x=>Array.isArray(x)?x:[];
const s=x=>typeof x==="string"?x.trim():"";
const time=x=>{const n=Date.parse(x);return Number.isFinite(n)?n:null;};
const digest=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");
const valid=(name,r)=>r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:name+" register invalid."}];
export function evaluate({remediations,evidence,criteria,policy,now=new Date().toISOString()}){
 const findings=[...valid("remediations",remediations),...valid("evidence",evidence),...valid("criteria",criteria),...valid("policy",policy)],add=(code,message,id)=>findings.push({severity:"BLOCK",code,message,recordId:id??null});
 const rules=policy?.rules??{},nowMs=time(now),rm=new Map(),cm=new Map(),byRem=new Map();
 for(const r of arr(remediations?.records)){const id=s(r.id);if(!id)add("REMEDIATION_ID_MISSING","Remediation id missing.");else if(rm.has(id))add("REMEDIATION_ID_DUPLICATE","Duplicate remediation id.",id);else rm.set(id,r);}
 for(const c of arr(criteria?.records)){const id=s(c.id);if(!id)add("CRITERION_ID_MISSING","Criterion id missing.");else if(cm.has(id))add("CRITERION_ID_DUPLICATE","Duplicate criterion id.",id);else cm.set(id,c);}
 for(const e of arr(evidence?.records)){
  const id=s(e.id),rid=s(e.remediationId),cid=s(e.criterionId);if(!id){add("EVIDENCE_ID_MISSING","Evidence id missing.");continue;}
  if(!rm.has(rid))add("EVIDENCE_REMEDIATION_UNKNOWN","Evidence references unknown remediation.",id);
  if(!cm.has(cid))add("EVIDENCE_CRITERION_UNKNOWN","Evidence references unknown criterion.",id);
  if(!byRem.has(rid))byRem.set(rid,[]);byRem.get(rid).push(e);
  if(!s(e.sourceRef))add("EVIDENCE_SOURCE_MISSING","Evidence source reference missing.",id);
  if(!/^[a-f0-9]{64}$/i.test(s(e.sha256)))add("EVIDENCE_DIGEST_INVALID","Evidence SHA-256 digest malformed.",id);
  if(time(e.capturedAt)===null)add("EVIDENCE_CAPTURE_TIME_INVALID","Evidence capture timestamp invalid.",id);
  if(!s(e.capturedBy))add("EVIDENCE_ACTOR_MISSING","Evidence capture actor missing.",id);
  if(rules.requireIntegrityVerification===true&&e.integrityVerified!==true)add("EVIDENCE_INTEGRITY_UNVERIFIED","Evidence integrity assertion missing.",id);
 }
 for(const [id,r] of rm){if(r.status!=="closed")continue;const linked=byRem.get(id)??[],required=arr(r.requiredCriterionIds).length?r.requiredCriterionIds:arr(rules.requiredCriterionIds);
  for(const cid of required){if(!cm.has(s(cid)))add("REQUIRED_CRITERION_UNKNOWN","Required criterion is unregistered.",id);
   const matches=linked.filter(e=>s(e.criterionId)===s(cid));if(!matches.length)add("REQUIRED_EVIDENCE_MISSING","Closed remediation lacks required criterion evidence.",id);
   if(matches.some(e=>e.result!=="PASS"))add("ACCEPTANCE_CRITERION_NOT_PASSED","Criterion evidence is not PASS.",id);}
  const closed=time(r.closedAt);if(closed===null)add("CLOSURE_TIMESTAMP_INVALID","Closed remediation timestamp invalid.",id);
  if(nowMs!==null&&closed!==null&&closed>nowMs)add("CLOSURE_IN_FUTURE","Closure timestamp is in the future.",id);
  if(rules.requireEvidenceAfterCompletion===true&&closed!==null&&linked.some(e=>time(e.capturedAt)!==null&&time(e.capturedAt)<closed))add("EVIDENCE_PRECEDES_CLOSURE","Evidence predates closure.",id);
 }
 const blockers=findings.length;return {phase:245,audit:"GOVERNANCE_REMEDIATION_EVIDENCE_SUFFICIENCY_TRACEABILITY_ACCEPTANCE",status:blockers?"BLOCKED":"PASS",readOnly:true,summary:{blockers,findings:findings.length,remediations:rm.size,evidence:arr(evidence?.records).length,criteria:cm.size},findings,outputDigest:digest({findings,blockers})};
}
function selfTest(){
 const x={remediations:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"r",status:"closed",closedAt:"2027-01-01T10:00:00Z",requiredCriterionIds:["c"]}]},evidence:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"e",remediationId:"r",criterionId:"c",sourceRef:"artifact://proof",sha256:"a".repeat(64),capturedAt:"2027-01-01T11:00:00Z",capturedBy:"reviewer",integrityVerified:true,result:"PASS"}]},criteria:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"c",description:"proof"}]},policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{requireIntegrityVerification:true,requireEvidenceAfterCompletion:true}}};
 if(evaluate({...x,now:"2027-01-01T12:00:00Z"}).status!=="PASS")throw Error("valid fixture failed");
 const y=structuredClone(x);y.evidence.records[0].sha256="bad";if(!evaluate({...y,now:"2027-01-01T12:00:00Z"}).findings.some(f=>f.code==="EVIDENCE_DIGEST_INVALID"))throw Error("digest negative failed");
 const z=structuredClone(x);z.evidence.records=[];if(!evaluate({...z,now:"2027-01-01T12:00:00Z"}).findings.some(f=>f.code==="REQUIRED_EVIDENCE_MISSING"))throw Error("missing evidence negative failed");
 return {status:"PASS",cases:3};
}
function read(f){const p=path.resolve(ROOT,f);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw Error("path outside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const report=evaluate({remediations:read(arg("--remediations","governance/phase245-remediations.json")),evidence:read(arg("--evidence","governance/phase245-evidence.json")),criteria:read(arg("--criteria","governance/phase245-criteria.json")),policy:read(arg("--policy","governance/phase245-policy.json")),now:arg("--now",new Date().toISOString())});const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw Error("output outside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");if(report.status!=="PASS")process.exitCode=2;}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
