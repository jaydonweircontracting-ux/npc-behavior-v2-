#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
export function evaluate({register,observations={},policy={}}){
 const r=obj(register),o=obj(observations),p=obj(policy),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 const items=arr(r.items),ids=items.map(x=>obj(x).evidenceId);
 add('evidence_inventory_is_unique_and_complete',r.schemaVersion===1&&items.length>0&&ids.every(txt)&&new Set(ids).size===ids.length&&r.missingEvidenceCount===0&&arr(r.missingEvidenceIds).length===0,{count:items.length,missing:r.missingEvidenceIds??[]});
 for(const raw of items){
  const x=obj(raw),id=String(x.evidenceId??'unknown'),obs=obj(obj(o.byEvidenceId)[id]),ret=obj(obj(p.retentionByClass)[x.classification]);
  add('evidence_'+id+'_has_provenance_and_integrity',txt(x.source)&&txt(x.owner)&&txt(x.classification)&&Number.isFinite(Date.parse(x.createdAt))&&txt(x.storageRef)&&sha(x.sha256)&&obs.hashVerified===true&&obs.observedSha256===x.sha256&&sha(obs.observedSha256),{source:x.source??null,hashVerified:obs.hashVerified??null});
  add('evidence_'+id+'_meets_retention_and_legal_hold',Number.isFinite(ret.minimumDays)&&ret.minimumDays>=0&&Number.isFinite(Date.parse(x.createdAt))&&Number.isFinite(Date.parse(x.expiresAt))&&Date.parse(x.expiresAt)>=Date.parse(x.createdAt)+ret.minimumDays*86400000&&((x.legalHold===true&&obs.holdEnforced===true)||(x.legalHold!==true&&obs.holdEnforced!==true)),{classification:x.classification??null,expiresAt:x.expiresAt??null,minimumDays:ret.minimumDays??null});
  add('evidence_'+id+'_access_and_disposal_are_controlled',Array.isArray(x.authorizedReaders)&&x.authorizedReaders.length>0&&x.authorizedReaders.every(txt)&&obs.accessReviewed===true&&txt(obs.reviewer)&&obs.reviewer!==x.owner&&(x.disposed===true?obs.disposalAuthorized===true&&txt(obs.disposalProofRef)&&sha(obs.disposalProofSha256):obs.disposalAuthorized!==true),{reviewer:obs.reviewer??null,disposed:x.disposed??false});
 }
 add('retention_policy_and_audit_are_read_only',p.schemaVersion===1&&p.mutated===false&&r.mutated===false&&o.mutated===false&&o.unauthorizedAccessCount===0&&o.unverifiedDigestCount===0,{unauthorizedAccessCount:o.unauthorizedAccessCount??null,unverifiedDigestCount:o.unverifiedDigestCount??null});
 return {schemaVersion:1,status:findings.length?'GOVERNANCE_EVIDENCE_RETENTION_BLOCKED':'GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY',generatedAt:new Date().toISOString(),evidenceCount:items.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,registerMutated:false,observationsMutated:false,policyMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),item={evidenceId:'EV-1',source:'phase-report',owner:'owner-a',classification:'AUDIT',createdAt:new Date(now-10*86400000).toISOString(),expiresAt:new Date(now+30*86400000).toISOString(),storageRef:'evidence/1.json',sha256:'a'.repeat(64),authorizedReaders:['reviewer-b'],legalHold:false};
 const base={register:{schemaVersion:1,items:[item],missingEvidenceCount:0,missingEvidenceIds:[],mutated:false},observations:{byEvidenceId:{'EV-1':{hashVerified:true,observedSha256:'a'.repeat(64),holdEnforced:false,accessReviewed:true,reviewer:'reviewer-b'}},unauthorizedAccessCount:0,unverifiedDigestCount:0,mutated:false},policy:{schemaVersion:1,retentionByClass:{AUDIT:{minimumDays:30}},mutated:false}};
 const good=evaluate(base),digest=evaluate({...base,observations:{...base.observations,byEvidenceId:{'EV-1':{...base.observations.byEvidenceId['EV-1'],observedSha256:'not-a-sha'}}}}),expiry=evaluate({...base,register:{...base.register,items:[{...item,expiresAt:new Date(now).toISOString()}]}}),hold=evaluate({...base,register:{...base.register,items:[{...item,legalHold:true}]}}),reader=evaluate({...base,observations:{...base.observations,byEvidenceId:{'EV-1':{...base.observations.byEvidenceId['EV-1'],reviewer:'owner-a'}}}}),missing=evaluate({...base,register:{...base.register,missingEvidenceCount:1,missingEvidenceIds:['EV-2']}}),mutation=evaluate({...base,policy:{...base.policy,mutated:true}});
 const negatives=[digest,expiry,hold,reader,missing,mutation],pass=good.status==='GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_EVIDENCE_RETENTION_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.register||!args.observations||!args.policy||!args.out){console.error('Usage: node scripts/phase213-governance-evidence-retention-audit.mjs --register <register.json> --observations <observations.json> --policy <policy.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['register','observations','policy','out'].map(k=>path.resolve(ROOT,String(args[k])));if(paths.some(p=>!inside(ROOT,p)))throw Error('path_outside_repository');
 const [register,observations,policy]=await Promise.all(paths.slice(0,3).map(p=>fs.readFile(p,'utf8').then(JSON.parse))),report=evaluate({register,observations,policy});
 await fs.mkdir(path.dirname(paths[3]),{recursive:true});await fs.writeFile(paths[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_EVIDENCE_RETENTION_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});
