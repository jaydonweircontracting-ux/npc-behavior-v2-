#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ISO=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const stamp=v=>typeof v==="string"&&ISO.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const str=v=>typeof v==="string"?v.trim():"";
const arr=v=>Array.isArray(v)?v:[];
const digest=v=>/^[a-f0-9]{64}$/i.test(str(v));
export function evaluate(input){
 const findings=[],add=(code,severity,at,message)=>findings.push({code,severity,path:at,message});
 const d=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
 if(d.schemaVersion!==1)add("SCHEMA_VERSION_UNSUPPORTED","BLOCKER","schemaVersion","Expected schemaVersion 1.");
 for(const k of ["evidence","manifests","custodyEvents"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const evidence=arr(d.evidence),manifests=arr(d.manifests),custody=arr(d.custodyEvents);
 const index=(rows,section)=>{const m=new Map();rows.forEach((x,i)=>{const id=str(x?.id);if(!id)add("ID_MISSING","BLOCKER",`${section}[${i}].id`,"Stable id required.");else if(m.has(id))add("ID_DUPLICATE","BLOCKER",`${section}[${i}].id`,"Duplicate id.");else m.set(id,x);});return m;};
 const em=index(evidence,"evidence"),mm=index(manifests,"manifests"),cm=index(custodyEvents,"custodyEvents");
 evidence.forEach((e,i)=>{const at=`evidence[${i}]`;
  for(const field of ["sourceId","sourceType","collectionMethod","collector","reference"])if(!str(e?.[field]))add("EVIDENCE_PROVENANCE_FIELD_MISSING","BLOCKER",`${at}.${field}`,`Required provenance field ${field} is missing.`);
  if(!digest(e?.digest))add("EVIDENCE_DIGEST_INVALID","BLOCKER",`${at}.digest`,"Evidence digest must be 64-character hexadecimal SHA-256.");
  if(!Number.isFinite(stamp(e?.collectedAt)))add("EVIDENCE_COLLECTION_TIME_INVALID","BLOCKER",`${at}.collectedAt`,"collectedAt must be UTC ISO-8601.");
  if(!Number.isInteger(e?.version)||e.version<1)add("EVIDENCE_VERSION_INVALID","BLOCKER",`${at}.version`,"Evidence version must be a positive integer.");
  if(e?.supersedesId&&!em.has(str(e.supersedesId)))add("EVIDENCE_SUPERSESSION_ORPHAN","BLOCKER",`${at}.supersedesId`,"supersedesId references unknown evidence.");
  if(e?.manifestId&&!mm.has(str(e.manifestId)))add("EVIDENCE_MANIFEST_ORPHAN","BLOCKER",`${at}.manifestId`,"manifestId references unknown manifest.");
  if(!str(e?.integrityAlgorithm)||!/^sha-?256$/i.test(str(e.integrityAlgorithm)))add("EVIDENCE_INTEGRITY_ALGORITHM_UNSUPPORTED","BLOCKER",`${at}.integrityAlgorithm`,"integrityAlgorithm must identify SHA-256.");
  if(!str(e?.retentionClass))add("EVIDENCE_RETENTION_CLASS_MISSING","WARNING",`${at}.retentionClass`,"Record the evidence retention class.");
 });
 manifests.forEach((m,i)=>{const at=`manifests[${i}]`;
  if(!str(m?.createdBy)||!Number.isFinite(stamp(m?.createdAt)))add("MANIFEST_PROVENANCE_MISSING","BLOCKER",at,"Manifest requires creator and UTC createdAt.");
  if(!Array.isArray(m?.evidenceIds)||m.evidenceIds.length===0)add("MANIFEST_EMPTY","BLOCKER",`${at}.evidenceIds`,"Manifest must reference at least one evidence item.");
  if(!digest(m?.digest))add("MANIFEST_DIGEST_INVALID","BLOCKER",`${at}.digest`,"Manifest digest must be a 64-character SHA-256 value.");
  const seen=new Set();arr(m?.evidenceIds).forEach((id,j)=>{const key=str(id);if(!em.has(key))add("MANIFEST_EVIDENCE_ORPHAN","BLOCKER",`${at}.evidenceIds[${j}]`,"Manifest references unknown evidence.");if(seen.has(key))add("MANIFEST_EVIDENCE_DUPLICATE","WARNING",`${at}.evidenceIds[${j}]`,"Evidence id occurs more than once in manifest.");seen.add(key);});
  if(str(m?.status)!=="sealed"&&str(m?.status)!=="draft")add("MANIFEST_STATUS_INVALID","BLOCKER",`${at}.status`,"Manifest status must be draft or sealed.");
  if(m?.status==="sealed"&&!str(m?.sealReference))add("SEALED_MANIFEST_REFERENCE_MISSING","BLOCKER",at,"Sealed manifest requires sealReference.");
 });
 custody.forEach((c,i)=>{const at=`custodyEvents[${i}]`;
  if(!em.has(str(c?.evidenceId)))add("CUSTODY_EVIDENCE_ORPHAN","BLOCKER",`${at}.evidenceId`,"Custody event references unknown evidence.");
  if(!Number.isFinite(stamp(c?.occurredAt)))add("CUSTODY_TIMESTAMP_INVALID","BLOCKER",`${at}.occurredAt`,"occurredAt must be UTC ISO-8601.");
  if(!str(c?.fromCustodian)||!str(c?.toCustodian)||!str(c?.transferReference))add("CUSTODY_TRANSFER_TRACE_MISSING","BLOCKER",at,"Custody transfer requires from/to custodian and transfer reference.");
  if(str(c?.fromCustodian)===str(c?.toCustodian))add("CUSTODY_TRANSFER_SELF_REFERENCE","WARNING",at,"Custody transfer has identical sender and recipient.");
 });
 for(const [id,e] of em){
  const related=custody.filter(c=>str(c.evidenceId)===id).sort((x,y)=>stamp(x.occurredAt)-stamp(y.occurredAt));
  if(related.length===0)add("CUSTODY_CHAIN_MISSING","WARNING",`evidence[${id}]`,"No custody event is recorded.");
  for(let i=1;i<related.length;i++)if(str(related[i-1].toCustodian)!==str(related[i].fromCustodian))add("CUSTODY_CHAIN_DISCONTINUITY","BLOCKER",`evidence[${id}]`,"Custody sender does not match preceding recipient.");
  if(related.length&&str(related[0].fromCustodian)!==str(e.collector))add("CUSTODY_ORIGIN_MISMATCH","WARNING",`evidence[${id}]`,"First custody sender differs from recorded collector.");
 }
 for(const [id,e] of em){
  if(!e.supersedesId)continue;const prior=em.get(str(e.supersedesId));
  if(prior){
   if(str(prior.id)===id)add("EVIDENCE_SELF_SUPERSESSION","BLOCKER",`evidence[${id}]`,"Evidence cannot supersede itself.");
   if(Number.isInteger(e.version)&&Number.isInteger(prior.version)&&e.version<=prior.version)add("EVIDENCE_VERSION_NOT_INCREASING","BLOCKER",`evidence[${id}]`,"Superseding evidence version must be greater.");
   if(Number.isFinite(stamp(e.collectedAt))&&Number.isFinite(stamp(prior.collectedAt))&&stamp(e.collectedAt)<=stamp(prior.collectedAt))add("EVIDENCE_SUPERSESSION_CHRONOLOGY_INVALID","BLOCKER",`evidence[${id}]`,"Superseding evidence must be collected later.");
   if(str(e.sourceId)!==str(prior.sourceId))add("EVIDENCE_SOURCE_CHANGED_ON_SUPERSESSION","WARNING",`evidence[${id}]`,"Superseding record changes sourceId; document the provenance change.");
  }
 }
 const blockers=findings.filter(x=>x.severity==="BLOCKER").length,warnings=findings.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_EVIDENCE_CHAIN_INTEGRITY_PROVENANCE_AND_TAMPER_EVIDENCE_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{evidenceCount:evidence.length,manifestCount:manifests.length,custodyEventCount:custody.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function safe(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const f={schemaVersion:1,evidence:[{id:"ev1",sourceId:"repo",sourceType:"git",collectionMethod:"api_export",collector:"agent",reference:"commit:abc",digest:"a".repeat(64),integrityAlgorithm:"SHA-256",collectedAt:"2027-01-01T00:00:00Z",version:1,manifestId:"m1",retentionClass:"long"}],manifests:[{id:"m1",createdBy:"agent",createdAt:"2027-01-01T00:01:00Z",evidenceIds:["ev1"],digest:"b".repeat(64),status:"sealed",sealReference:"seal-1"}],custodyEvents:[{id:"c1",evidenceId:"ev1",occurredAt:"2027-01-01T00:02:00Z",fromCustodian:"agent",toCustodian:"reviewer",transferReference:"handoff-1"}]};
 if(evaluate(f).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(f);bad.evidence[0].digest="bad";if(evaluate(bad).status!=="BLOCKED")throw new Error("Invalid digest should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase255-governance-evidence-provenance-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(safe(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(safe(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}
