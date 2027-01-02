#!/usr/bin/env node
/**
 * Phase241 — Governance Remediation Effectiveness and Recurrence Audit.
 * Read-only assessment of repeat failures and post-closure validation.
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import crypto from "node:crypto";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const time=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const hash=v=>crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function valid(name,r){return r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:name+" register integrity/schema invalid."}];}
export function evaluate({remediations,validations,failures,policy,now=new Date().toISOString()}){
 const findings=[...valid("remediations",remediations),...valid("validations",validations),...valid("failures",failures),...valid("policy",policy)];
 const add=(code,message,id=null)=>findings.push({severity:"BLOCK",code,message,recordId:id});
 const rules=policy?.rules??{},nowMs=time(now);
 if(nowMs===null)add("AUDIT_TIME_INVALID","Audit timestamp invalid.");
 const remMap=new Map(),failureByRem=new Map(),validationByRem=new Map();
 for(const r of arr(remediations?.records)){const id=s(r.id);if(!id){add("REMEDIATION_ID_MISSING","Remediation id missing.");continue;}if(remMap.has(id))add("REMEDIATION_ID_DUPLICATE","Remediation id duplicated.",id);remMap.set(id,r);}
 for(const f of arr(failures?.records)){const rid=s(f.remediationId);if(rid){if(!failureByRem.has(rid))failureByRem.set(rid,[]);failureByRem.get(rid).push(f);}}
 for(const v of arr(validations?.records)){
  const id=s(v.id),rid=s(v.remediationId);if(!id){add("VALIDATION_ID_MISSING","Validation id missing.");continue;}
  if(!remMap.has(rid))add("VALIDATION_ORPHAN","Validation references unknown remediation.",id);
  if(!validationByRem.has(rid))validationByRem.set(rid,[]);validationByRem.get(rid).push(v);
  if(time(v.checkedAt)===null)add("VALIDATION_TIME_INVALID","Validation timestamp invalid.",id);
  if(!s(v.validatorId))add("VALIDATOR_MISSING","Validation lacks validator identity.",id);
  if(v.result!=="PASS"&&v.result!=="FAIL")add("VALIDATION_RESULT_INVALID","Validation result must be PASS or FAIL.",id);
  if(!s(v.evidenceRef))add("VALIDATION_EVIDENCE_MISSING","Validation evidence reference missing.",id);
 }
 const minChecks=Number(rules.minimumPostClosureChecks??1);
 for(const [id,r] of remMap){
  const checks=validationByRem.get(id)??[];
  if(r.status==="closed"){
   const closedAt=time(r.closedAt);
   if(closedAt===null)add("CLOSED_AT_INVALID","Closed remediation lacks valid closure time.",id);
   const after=checks.filter(v=>closedAt!==null&&time(v.checkedAt)!==null&&time(v.checkedAt)>=closedAt);
   if(after.length<minChecks)add("POST_CLOSURE_CHECKS_INSUFFICIENT","Remediation lacks required post-closure validation checks.",id);
   if(after.some(v=>v.result==="FAIL"))add("POST_CLOSURE_VALIDATION_FAILED","Post-closure validation failed.",id);
   if(rules.requireDistinctValidator===true&&s(r.ownerId)&&after.some(v=>s(v.validatorId)===s(r.ownerId)))
    add("VALIDATOR_NOT_INDEPENDENT","Remediation owner performed post-closure validation.",id);
  }
  const related=failureByRem.get(id)??[];
  if(related.length>0&&r.status==="closed"&&rules.blockOnRecurringFailure===true)
   add("RECURRING_FAILURE_AFTER_REMEDIATION","A linked failure recurred after remediation.",id);
  if(r.status==="closed"&&rules.requireEffectivenessWindow===true){
   const days=Number(rules.effectivenessWindowDays);
   if(!Number.isFinite(days)||days<0)add("EFFECTIVENESS_POLICY_INVALID","effectivenessWindowDays must be non-negative.",id);
   else if(closedAtOrNull(r)===null||nowMs===null||nowMs<closedAtOrNull(r)+days*86400000)
    add("EFFECTIVENESS_WINDOW_INCOMPLETE","Required post-closure effectiveness observation window is incomplete.",id);
  }
 }
 const blockers=findings.length;
 return {phase:241,audit:"GOVERNANCE_REMEDIATION_EFFECTIVENESS_RECURRENCE",status:blockers?"BLOCKED":"PASS",readOnly:true,
 summary:{blockers,findings:findings.length,remediations:remMap.size,validations:arr(validations?.records).length},findings,
 outputDigest:hash({findings,blockers})};
}
function closedAtOrNull(r){const n=time(r.closedAt);return n===null?null:n;}
function selfTest(){
 const input={
 remediations:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"r1",status:"closed",closedAt:"2027-01-01T09:00:00Z",ownerId:"owner"}]},
 validations:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"v1",remediationId:"r1",checkedAt:"2027-01-01T10:00:00Z",validatorId:"reviewer",result:"PASS",evidenceRef:"test://proof"}]},
 failures:{schemaVersion:1,missingCount:0,mutated:false,records:[]},
 policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{minimumPostClosureChecks:1,requireDistinctValidator:true,blockOnRecurringFailure:true,requireEffectivenessWindow:true,effectivenessWindowDays:0}}
 };
 if(evaluate({...input,now:"2027-01-01T12:00:00Z"}).status!=="PASS")throw new Error("valid effectiveness fixture failed");
 const bad=structuredClone(input);bad.validations.records[0].result="FAIL";
 if(!evaluate({...bad,now:"2027-01-01T12:00:00Z"}).findings.some(x=>x.code==="POST_CLOSURE_VALIDATION_FAILED"))throw new Error("failed validation not blocked");
 return {status:"PASS",cases:2};
}
function read(file){const p=path.resolve(ROOT,file);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("path must remain inside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{
 const report=evaluate({remediations:read(arg("--remediations","governance/phase241-remediations.json")),validations:read(arg("--validations","governance/phase241-validations.json")),failures:read(arg("--failures","governance/phase241-failures.json")),policy:read(arg("--policy","governance/phase241-policy.json")),now:arg("--now",new Date().toISOString())});
 const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("output path must remain inside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");
 if(report.status!=="PASS")process.exitCode=2;
}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
