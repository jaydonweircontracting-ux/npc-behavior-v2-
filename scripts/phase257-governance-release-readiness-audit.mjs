#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ISO=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const ts=v=>typeof v==="string"&&ISO.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const s=v=>typeof v==="string"?v.trim():"";
const a=v=>Array.isArray(v)?v:[];
const sha=v=>/^[a-f0-9]{40}([a-f0-9]{24})?$/i.test(s(v))||/^[a-f0-9]{64}$/i.test(s(v));
export function evaluate(input){
 const findings=[],add=(code,severity,at,message)=>findings.push({code,severity,path:at,message});
 const d=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
 if(d.schemaVersion!==1)add("SCHEMA_VERSION_UNSUPPORTED","BLOCKER","schemaVersion","Expected schemaVersion 1.");
 for(const k of ["releases","artifacts","environments","promotions","gates","exceptions"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const releases=a(d.releases),artifacts=a(d.artifacts),envs=a(d.environments),promotions=a(d.promotions),gates=a(d.gates),exceptions=a(d.exceptions);
 const index=(rows,section)=>{const m=new Map();rows.forEach((x,i)=>{const id=s(x?.id);if(!id)add("ID_MISSING","BLOCKER",`${section}[${i}].id`,"Stable id required.");else if(m.has(id))add("ID_DUPLICATE","BLOCKER",`${section}[${i}].id`,"Duplicate id.");else m.set(id,x);});return m;};
 const rm=index(releases,"releases"),am=index(artifacts,"artifacts"),em=index(envs,"environments"),pm=index(promotions,"promotions"),gm=index(gates,"gates"),xm=index(exceptions,"exceptions");
 releases.forEach((r,i)=>{const at=`releases[${i}]`;
  for(const k of ["version","candidate","owner","status","sourceRevision"])if(!s(r?.[k]))add("RELEASE_FIELD_MISSING","BLOCKER",`${at}.${k}`,`Required release field ${k} missing.`);
  if(!["draft","candidate","ready","promoted","rolled_back","cancelled"].includes(s(r?.status)))add("RELEASE_STATUS_INVALID","BLOCKER",`${at}.status`,"Invalid release status.");
  if(!sha(r?.sourceRevision))add("SOURCE_REVISION_INVALID","BLOCKER",`${at}.sourceRevision`,"sourceRevision must be a Git SHA.");
  if(!Number.isFinite(ts(r?.createdAt)))add("RELEASE_CREATED_AT_INVALID","BLOCKER",`${at}.createdAt`,"createdAt must be UTC ISO-8601.");
  if(["ready","promoted"].includes(s(r?.status))&&!s(r?.readinessRecord))add("READINESS_RECORD_MISSING","BLOCKER",at,"Ready/promoted release requires readinessRecord.");
 });
 artifacts.forEach((x,i)=>{const at=`artifacts[${i}]`;
  if(!rm.has(s(x?.releaseId)))add("ARTIFACT_RELEASE_ORPHAN","BLOCKER",`${at}.releaseId`,"Artifact references unknown release.");
  for(const k of ["name","immutableReference","mediaType"])if(!s(x?.[k]))add("ARTIFACT_FIELD_MISSING","BLOCKER",`${at}.${k}`,`Artifact ${k} required.`);
  if(!/^[a-f0-9]{64}$/i.test(s(x?.sha256)))add("ARTIFACT_DIGEST_INVALID","BLOCKER",`${at}.sha256`,"Artifact sha256 must be 64-character hexadecimal.");
  if(!Number.isFinite(ts(x?.builtAt)))add("ARTIFACT_BUILD_TIME_INVALID","BLOCKER",`${at}.builtAt`,"builtAt must be UTC ISO-8601.");
  if(x?.mutable===true)add("ARTIFACT_MARKED_MUTABLE","BLOCKER",at,"Release artifact must be immutable.");
 });
 envs.forEach((e,i)=>{const at=`environments[${i}]`;
  if(!s(e?.name)||!s(e?.tier)||!s(e?.configDigest))add("ENVIRONMENT_PROFILE_INCOMPLETE","BLOCKER",at,"Environment name, tier and configDigest required.");
  if(!["development","test","staging","production"].includes(s(e?.tier)))add("ENVIRONMENT_TIER_INVALID","BLOCKER",`${at}.tier`,"Invalid environment tier.");
  if(!/^[a-f0-9]{64}$/i.test(s(e?.configDigest)))add("ENVIRONMENT_CONFIG_DIGEST_INVALID","BLOCKER",`${at}.configDigest`,"configDigest must be 64-character hexadecimal.");
 });
 promotions.forEach((p,i)=>{const at=`promotions[${i}]`,r=rm.get(s(p?.releaseId)),from=em.get(s(p?.fromEnvironmentId)),to=em.get(s(p?.toEnvironmentId));
  if(!r)add("PROMOTION_RELEASE_ORPHAN","BLOCKER",`${at}.releaseId`,"Promotion references unknown release.");
  if(!from||!to)add("PROMOTION_ENVIRONMENT_ORPHAN","BLOCKER",at,"Promotion environments must resolve.");
  if(from&&to&&from.id===to.id)add("PROMOTION_SAME_ENVIRONMENT","BLOCKER",at,"Source and target environments must differ.");
  if(!s(p?.actor)||!s(p?.approvalReference)||!s(p?.artifactId))add("PROMOTION_TRACE_INCOMPLETE","BLOCKER",at,"Promotion requires actor, approvalReference and artifactId.");
  if(!am.has(s(p?.artifactId)))add("PROMOTION_ARTIFACT_ORPHAN","BLOCKER",`${at}.artifactId`,"Promotion references unknown artifact.");
  if(!Number.isFinite(ts(p?.promotedAt)))add("PROMOTION_TIME_INVALID","BLOCKER",`${at}.promotedAt`,"promotedAt must be UTC ISO-8601.");
  if(p?.result!=="succeeded"&&p?.result!=="failed"&&p?.result!=="rolled_back")add("PROMOTION_RESULT_INVALID","BLOCKER",`${at}.result`,"Invalid promotion result.");
  const art=am.get(s(p?.artifactId));if(art&&p?.artifactDigest!==art.sha256)add("PROMOTION_ARTIFACT_DIGEST_MISMATCH","BLOCKER",at,"Promoted artifact digest differs from registered artifact.");
  if(from&&to&&from.tier==="staging"&&to.tier==="production"&&p?.result==="succeeded"&&r&&r.status!=="ready"&&r.status!=="promoted")add("PRODUCTION_PROMOTION_BEFORE_READINESS","BLOCKER",at,"Production promotion requires release ready/promoted status.");
 });
 gates.forEach((g,i)=>{const at=`gates[${i}]`;
  if(!rm.has(s(g?.releaseId)))add("GATE_RELEASE_ORPHAN","BLOCKER",`${at}.releaseId`,"Gate references unknown release.");
  if(!s(g?.gateName)||!s(g?.reviewer)||!s(g?.evidenceReference)||!Number.isFinite(ts(g?.evaluatedAt)))add("GATE_TRACE_INCOMPLETE","BLOCKER",at,"Gate requires name, reviewer, evidence and UTC evaluatedAt.");
  if(!["pass","fail","waived","pending"].includes(s(g?.result)))add("GATE_RESULT_INVALID","BLOCKER",`${at}.result`,"Invalid gate result.");
  if(g?.result==="waived"&&!s(g?.waiverExceptionId))add("GATE_WAIVER_EXCEPTION_MISSING","BLOCKER",at,"Waived gate requires waiverExceptionId.");
  if(g?.waiverExceptionId&&!xm.has(s(g.waiverExceptionId)))add("GATE_WAIVER_EXCEPTION_ORPHAN","BLOCKER",`${at}.waiverExceptionId`,"Waiver exception reference does not resolve.");
 });
 exceptions.forEach((x,i)=>{const at=`exceptions[${i}]`;
  if(!rm.has(s(x?.releaseId)))add("EXCEPTION_RELEASE_ORPHAN","BLOCKER",`${at}.releaseId`,"Exception references unknown release.");
  if(!s(x?.reason)||!s(x?.approvedBy)||!s(x?.scope)||!Number.isFinite(ts(x?.expiresAt)))add("EXCEPTION_TRACE_INCOMPLETE","BLOCKER",at,"Exception requires reason, approver, scope and UTC expiresAt.");
  if(x?.status!=="active"&&x?.status!=="expired"&&x?.status!=="revoked")add("EXCEPTION_STATUS_INVALID","BLOCKER",`${at}.status`,"Invalid exception status.");
  if(x?.status==="active"&&Number.isFinite(ts(x?.expiresAt))&&ts(x.expiresAt)<=Date.now())add("ACTIVE_EXCEPTION_EXPIRED","BLOCKER",at,"Active exception has passed its expiry.");
 });
 for(const [id,r] of rm){
  const relG=gates.filter(g=>s(g.releaseId)===id),relX=exceptions.filter(x=>s(x.releaseId)===id);
  if(["ready","promoted"].includes(s(r.status))){
   const failed=relG.filter(g=>g.result==="fail"||g.result==="pending");
   if(failed.length)add("RELEASE_HAS_UNPASSED_GATES","BLOCKER",`releases[${id}]`,"Ready/promoted release has failed or pending gates.");
   const required=a(r.requiredGates);for(const name of required)if(!relG.some(g=>s(g.gateName)===s(name)&&["pass","waived"].includes(s(g.result))))add("REQUIRED_GATE_MISSING","BLOCKER",`releases[${id}]`,"Required release gate lacks a passing or validly waived record.");
  }
  if(r.status==="promoted"&&!promotions.some(p=>s(p.releaseId)===id&&p.result==="succeeded"))add("PROMOTED_RELEASE_WITHOUT_SUCCESSFUL_PROMOTION","BLOCKER",`releases[${id}]`,"Promoted release has no successful promotion record.");
  if(relX.some(x=>x.status==="active")&&r.status==="promoted")add("PROMOTED_RELEASE_HAS_ACTIVE_EXCEPTION","WARNING",`releases[${id}]`,"Promoted release retains active exception; review expiry and closure.");
 }
 const blockers=findings.filter(x=>x.severity==="BLOCKER").length,warnings=findings.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_RELEASE_READINESS_ARTIFACT_PROMOTION_AND_ENVIRONMENT_PARITY_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{releaseCount:releases.length,artifactCount:artifacts.length,environmentCount:envs.length,promotionCount:promotions.length,gateCount:gates.length,exceptionCount:exceptions.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function safe(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const f={schemaVersion:1,releases:[{id:"r1",version:"1.0.0",candidate:"rc1",owner:"release",status:"promoted",sourceRevision:"a".repeat(40),createdAt:"2027-01-01T00:00:00Z",readinessRecord:"READY-1",requiredGates:["tests"]}],artifacts:[{id:"a1",releaseId:"r1",name:"bundle",immutableReference:"registry/app@sha256:abc",mediaType:"application/zip",sha256:"b".repeat(64),builtAt:"2027-01-01T00:01:00Z",mutable:false}],environments:[{id:"stg",name:"Staging",tier:"staging",configDigest:"c".repeat(64)},{id:"prod",name:"Production",tier:"production",configDigest:"c".repeat(64)}],promotions:[{id:"p1",releaseId:"r1",fromEnvironmentId:"stg",toEnvironmentId:"prod",actor:"release-bot",approvalReference:"APR-1",artifactId:"a1",artifactDigest:"b".repeat(64),promotedAt:"2027-01-01T00:05:00Z",result:"succeeded"}],gates:[{id:"g1",releaseId:"r1",gateName:"tests",reviewer:"qa",evidenceReference:"EV-1",evaluatedAt:"2027-01-01T00:03:00Z",result:"pass"}],exceptions:[]};
 if(evaluate(f).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(f);bad.promotions[0].artifactDigest="d".repeat(64);if(evaluate(bad).status!=="BLOCKED")throw new Error("Digest mismatch should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase257-governance-release-readiness-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(safe(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(safe(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}
