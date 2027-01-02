#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const txt=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({provenanceRegister,observedEvidence={},now=Date.now()}){
 const r=obj(provenanceRegister),items=arr(r.evidence),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('provenance_register_is_current_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&r.readOnlyAttested===true&&Number.isFinite(Date.parse(r.reviewedAt))&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('evidence_manifest_has_unique_ids',items.length>0&&items.every(x=>txt(obj(x).evidenceId)&&txt(obj(x).evidenceRef)&&sha(obj(x).expectedSha256)&&Number.isFinite(Date.parse(obj(x).observedAt))&&txt(obj(x).sourceOwner)&&txt(obj(x).sourceSystem)),{items:items.length});
 add('evidence_manifest_ids_are_unique',new Set(items.map(x=>obj(x).evidenceId)).size===items.length,{items:items.length});
 for(const raw of items){
  const x=obj(raw),actual=obj(observedEvidence[x.evidenceId]);
  add('evidence_'+x.evidenceId+'_digest_matches',sha(actual.sha256)&&actual.sha256===x.expectedSha256,{evidenceId:x.evidenceId,expected:x.expectedSha256,actual:actual.sha256??null});
  add('evidence_'+x.evidenceId+'_freshness_is_within_policy',Number.isFinite(Date.parse(actual.modifiedAt))&&Date.parse(actual.modifiedAt)<=now&&now-Date.parse(actual.modifiedAt)<=Number(x.maxAgeHours)*3600000&&Number.isFinite(Number(x.maxAgeHours))&&Number(x.maxAgeHours)>0,{evidenceId:x.evidenceId,maxAgeHours:x.maxAgeHours??null,modifiedAt:actual.modifiedAt??null});
  add('evidence_'+x.evidenceId+'_provenance_is_attested',actual.sourceOwner===x.sourceOwner&&actual.sourceSystem===x.sourceSystem&&actual.immutableSource===true&&actual.collectionMethod===x.collectionMethod&&txt(x.collectionMethod),{evidenceId:x.evidenceId,sourceOwner:actual.sourceOwner??null,sourceSystem:actual.sourceSystem??null});
  add('evidence_'+x.evidenceId+'_integrity_has_no_unexplained_gaps',actual.complete===true&&actual.truncated===false&&actual.superseded===false&&actual.replayDetected===false,{evidenceId:x.evidenceId,complete:actual.complete??null,truncated:actual.truncated??null,superseded:actual.superseded??null});
 }
 add('no_evidence_is_silently_excluded',r.omittedEvidenceCount===0&&r.unverifiedEvidenceCount===0&&arr(r.omittedEvidenceIds).length===0,{omittedEvidenceCount:r.omittedEvidenceCount??null,unverifiedEvidenceCount:r.unverifiedEvidenceCount??null});
 add('provenance_audit_did_not_mutate_or_export',r.recordsMutated===false&&r.sourceModified===false&&r.externalExportPerformed===false&&r.notificationsSent===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false,{recordsMutated:r.recordsMutated??null,sourceModified:r.sourceModified??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_EVIDENCE_PROVENANCE_VERIFIED_READ_ONLY':'GOVERNANCE_EVIDENCE_PROVENANCE_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,evidenceChecked:items.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,recordsMutated:false,sourceModified:false,externalExportPerformed:false,notificationsSent:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),item={evidenceId:'EV-1',evidenceRef:'audit.json',expectedSha256:'a'.repeat(64),observedAt:new Date(now-1000).toISOString(),sourceOwner:'audit-owner',sourceSystem:'repo-audit',maxAgeHours:48,collectionMethod:'read-only repository fetch'};
 const r={schemaVersion:1,registerId:'PROV-195',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,evidence:[item],omittedEvidenceCount:0,unverifiedEvidenceCount:0,omittedEvidenceIds:[],recordsMutated:false,sourceModified:false,externalExportPerformed:false,notificationsSent:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const actual={sha256:'a'.repeat(64),modifiedAt:new Date(now-1000).toISOString(),sourceOwner:'audit-owner',sourceSystem:'repo-audit',immutableSource:true,collectionMethod:item.collectionMethod,complete:true,truncated:false,superseded:false,replayDetected:false};
 const base={provenanceRegister:r,observedEvidence:{'EV-1':actual},now},good=evaluate(base);
 const bad=[
  evaluate({...base,observedEvidence:{'EV-1':{...actual,sha256:'0'.repeat(64)}}}),
  evaluate({...base,observedEvidence:{'EV-1':{...actual,modifiedAt:new Date(now-100*3600000).toISOString()}}}),
  evaluate({...base,observedEvidence:{'EV-1':{...actual,sourceOwner:'unknown'}}}),
  evaluate({...base,observedEvidence:{'EV-1':{...actual,truncated:true}}}),
  evaluate({...base,provenanceRegister:{...r,omittedEvidenceCount:1}}),
  evaluate({...base,provenanceRegister:{...r,sourceModified:true}})
 ];
 const pass=good.status==='GOVERNANCE_EVIDENCE_PROVENANCE_VERIFIED_READ_ONLY'&&bad.every(x=>x.status==='GOVERNANCE_EVIDENCE_PROVENANCE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:bad.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.provenanceRegister||!args.out){console.error('Usage: node scripts/phase195-governance-evidence-provenance-audit.mjs --provenanceRegister <register.json> --out <report.json>');process.exitCode=2;return;}
 const registerPath=path.resolve(ROOT,String(args.provenanceRegister)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,registerPath)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const provenanceRegister=await read(registerPath),observedEvidence={};
 for(const raw of arr(provenanceRegister.evidence)){
  const x=obj(raw),file=path.resolve(ROOT,String(x.evidenceRef??''));
  if(!inside(ROOT,file))throw new Error('evidence_path_outside_repository');
  const bytes=await fs.readFile(file),stat=await fs.stat(file);
  observedEvidence[x.evidenceId]={sha256:crypto.createHash('sha256').update(bytes).digest('hex'),modifiedAt:stat.mtime.toISOString(),sourceOwner:x.sourceOwner,sourceSystem:x.sourceSystem,immutableSource:false,collectionMethod:x.collectionMethod,complete:true,truncated:false,superseded:false,replayDetected:false};
 }
 const report=evaluate({provenanceRegister,observedEvidence});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EVIDENCE_PROVENANCE_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_EVIDENCE_PROVENANCE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
