#!/usr/bin/env node
/** Phase227 — Governance Assurance Evidence Lineage and Retention Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const validDigest=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const validDate=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const safeRead=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({evidence,links,access,policy,now=new Date().toISOString()}){
 const errors=[],issues=[]; for(const [n,x] of Object.entries({evidence,links,access,policy})){if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');}
 if(!validDate(now))errors.push('NOW_INVALID'); const nowMs=Date.parse(now);
 const ev=new Map(); for(const e of arr(evidence?.items)){if(!e.evidenceId||ev.has(e.evidenceId))issues.push('EVIDENCE_ID_MISSING_OR_DUPLICATE');else ev.set(e.evidenceId,e);}
 const linkIds=new Set(); for(const l of arr(links?.items)){if(!l.linkId||linkIds.has(l.linkId))issues.push('LINK_ID_MISSING_OR_DUPLICATE');linkIds.add(l.linkId);const e=ev.get(l.evidenceId);if(!e){issues.push('LINK_TARGET_MISSING:'+l.linkId);continue;}if(!l.sourceType||!l.sourceId||!l.sourceDigest||l.sourceDigest!==e.sourceDigest||!validDigest(l.sourceDigest))issues.push('SOURCE_LINEAGE_INVALID:'+l.linkId);}
 const rules=policy?.retentionDays||{}; const accessById=new Map();for(const a of arr(access?.items)){const list=accessById.get(a.evidenceId)||[];list.push(a);accessById.set(a.evidenceId,list);}
 for(const e of ev.values()){
  if(!e.evidenceRef||!validDigest(e.evidenceDigest)||!e.sourceRef||!validDigest(e.sourceDigest)||!validDate(e.createdAt))issues.push('EVIDENCE_METADATA_INVALID:'+e.evidenceId);
  const retention=rules[e.classification];if(!Number.isInteger(retention)||retention<1)issues.push('RETENTION_POLICY_MISSING:'+e.evidenceId);
  else if(validDate(e.createdAt)&&nowMs-Date.parse(e.createdAt)>retention*86400000&&!e.dispositionRef)issues.push('RETENTION_EXPIRED_WITHOUT_DISPOSITION:'+e.evidenceId);
  const logs=accessById.get(e.evidenceId)||[];if(!logs.some(a=>a.action==='REGISTERED'&&a.actorId&&validDate(a.at)))issues.push('REGISTRATION_ACCESS_ATTESTATION_MISSING:'+e.evidenceId);
  for(const a of logs)if(!a.actorId||!['REGISTERED','READ','EXPORTED','SUPERSEDED','DISPOSED'].includes(a.action)||!validDate(a.at)||!a.reason)issues.push('ACCESS_LOG_INVALID:'+e.evidenceId);
  if(e.supersededBy&&!ev.has(e.supersededBy))issues.push('SUPERSESSION_TARGET_MISSING:'+e.evidenceId);
  if(e.dispositionRef&&!e.dispositionDigest&&!e.disposedAt)issues.push('DISPOSITION_EVIDENCE_INCOMPLETE:'+e.evidenceId);
 }
 for(const id of accessById.keys())if(!ev.has(id))issues.push('ORPHAN_ACCESS_LOG:'+id);
 return {phase:227,decision:errors.length||issues.length?'GOVERNANCE_EVIDENCE_LINEAGE_RETENTION_BLOCKED':'GOVERNANCE_EVIDENCE_LINEAGE_RETENTION_VERIFIED',readOnly:true,mutationPerformed:false,evidenceCount:ev.size,linkCount:linkIds.size,registerErrors:errors,issues};
}
function selfTest(){
 const base={evidence:{schemaVersion:1,missingCount:0,mutated:false,items:[{evidenceId:'E1',evidenceRef:'vault/e1',evidenceDigest:'a'.repeat(40),sourceRef:'assurance/c1',sourceDigest:'b'.repeat(40),createdAt:'2026-12-31T00:00:00Z',classification:'HIGH'}]},links:{schemaVersion:1,missingCount:0,mutated:false,items:[{linkId:'L1',evidenceId:'E1',sourceType:'coverage',sourceId:'C1',sourceDigest:'b'.repeat(40)}]},access:{schemaVersion:1,missingCount:0,mutated:false,items:[{evidenceId:'E1',actorId:'auditor',action:'REGISTERED',at:'2026-12-31T00:00:00Z',reason:'Evidence registered'}]},policy:{schemaVersion:1,missingCount:0,mutated:false,retentionDays:{HIGH:365}},now:'2027-01-01T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_EVIDENCE_LINEAGE_RETENTION_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['missing-link-target',x=>{x.links.items[0].evidenceId='missing'},'LINK_TARGET_MISSING'],['digest-mismatch',x=>{x.links.items[0].sourceDigest='c'.repeat(40)},'SOURCE_LINEAGE_INVALID'],['missing-access',x=>{x.access.items=[]},'REGISTRATION_ACCESS_ATTESTATION_MISSING'],['missing-retention',x=>{x.policy.retentionDays={}},'RETENTION_POLICY_MISSING']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(![...out.issues,...out.registerErrors].some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:227,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['evidence','links','access','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=safeRead(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase227-governance-evidence-lineage-retention-audit.mjs --self-test | --check --evidence FILE --links FILE --access FILE --policy FILE [--now ISO] [--out FILE]\n');
