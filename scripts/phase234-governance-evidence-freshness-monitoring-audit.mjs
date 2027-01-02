#!/usr/bin/env node
/** Phase234 — Governance Evidence Freshness and Continuous Monitoring Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const digest=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const validDate=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({controls,evidence,policy,now=new Date().toISOString()}){
 const registerErrors=[],issues=[],seen=new Set(),evidenceMap=new Map();
 for(const [name,r] of Object.entries({controls,evidence,policy}))if(!r||r.schemaVersion!==1||r.missingCount!==0||r.mutated!==false)registerErrors.push(name+':REGISTER_INTEGRITY_INVALID');
 if(!validDate(now))registerErrors.push('NOW_INVALID');
 const nowMs=Date.parse(now);
 for(const e of arr(evidence?.items)){if(!e.evidenceId||evidenceMap.has(e.evidenceId))issues.push('EVIDENCE_ID_MISSING_OR_DUPLICATE');else evidenceMap.set(e.evidenceId,e);}
 const defaultMax=Number.isInteger(policy?.defaultMaxAgeDays)&&policy.defaultMaxAgeDays>0?policy.defaultMaxAgeDays:30;
 for(const c of arr(controls?.items)){
  const local=[],id=c.controlId;if(!id||seen.has(id))local.push('CONTROL_ID_MISSING_OR_DUPLICATE');seen.add(id);
  if(c.status!=='ACTIVE'&&c.status!=='RETIRED')local.push('CONTROL_STATUS_INVALID');
  if(c.status==='RETIRED'){if(arr(c.requiredEvidenceIds).length)local.push('RETIRED_CONTROL_HAS_CURRENT_EVIDENCE_REQUIREMENTS');issues.push(...local.map(x=>id+':'+x));continue;}
  const required=arr(c.requiredEvidenceIds);if(!required.length)local.push('ACTIVE_CONTROL_HAS_NO_REQUIRED_EVIDENCE');
  const maxAge=Number.isInteger(c.maxAgeDays)&&c.maxAgeDays>0?c.maxAgeDays:defaultMax;
  for(const evidenceId of required){
   const e=evidenceMap.get(evidenceId);if(!e){local.push('REQUIRED_EVIDENCE_MISSING:'+evidenceId);continue;}
   if(e.controlId!==id)local.push('EVIDENCE_CONTROL_LINK_MISMATCH:'+evidenceId);
   if(!e.sourceRef||!digest(e.sourceDigest)||!validDate(e.observedAt)||!e.observedBy)local local.push('EVIDENCE_METADATA_INVALID:'+evidenceId);
   if(validDate(e.observedAt)){const age=(nowMs-Date.parse(e.observedAt))/86400000;if(age<0)local.push('EVIDENCE_FROM_FUTURE:'+evidenceId);else if(age>maxAge)local.push('EVIDENCE_STALE:'+evidenceId);}
   if(e.status!=='VERIFIED')local.push('EVIDENCE_NOT_VERIFIED:'+evidenceId);
   if(c.controlOwnerId&&e.observedBy===c.controlOwnerId)local.push('EVIDENCE_OBSERVER_NOT_INDEPENDENT:'+evidenceId);
  }
  if(!c.monitoringCadenceDays||!Number.isInteger(c.monitoringCadenceDays)||c.monitoringCadenceDays<1)local.push('MONITORING_CADENCE_INVALID');
  if(!validDate(c.lastReviewAt)||Date.parse(c.lastReviewAt)>nowMs)local.push('LAST_REVIEW_TIMESTAMP_INVALID');
  else if(Number.isInteger(c.monitoringCadenceDays)&&(nowMs-Date.parse(c.lastReviewAt))/86400000>c.monitoringCadenceDays)local.push('CONTROL_REVIEW_OVERDUE');
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const e of evidenceMap.values())if(!seen.has(e.controlId))issues.push('ORPHAN_EVIDENCE:'+e.evidenceId);
 return {phase:234,decision:registerErrors.length||issues.length?'GOVERNANCE_EVIDENCE_FRESHNESS_BLOCKED':'GOVERNANCE_EVIDENCE_FRESHNESS_VERIFIED_READ_ONLY',readOnly:true,mutationPerformed:false,activeControlCount:arr(controls?.items).filter(c=>c.status==='ACTIVE').length,evidenceCount:evidenceMap.size,registerErrors,issues};
}
function selfTest(){
 const base={controls:{schemaVersion:1,missingCount:0,mutated:false,items:[{controlId:'C1',status:'ACTIVE',controlOwnerId:'P1',requiredEvidenceIds:['E1'],maxAgeDays:30,monitoringCadenceDays:14,lastReviewAt:'2027-01-01T00:00:00Z'}]},evidence:{schemaVersion:1,missingCount:0,mutated:false,items:[{evidenceId:'E1',controlId:'C1',sourceRef:'records/control-1',sourceDigest:'a'.repeat(40),observedAt:'2027-01-02T00:00:00Z',observedBy:'P2',status:'VERIFIED'}]},policy:{schemaVersion:1,missingCount:0,mutated:false,defaultMaxAgeDays:30},now:'2027-01-03T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_EVIDENCE_FRESHNESS_VERIFIED_READ_ONLY')throw Error('VALID_CASE_FAILED');
 const cases=[['stale-evidence',x=>{x.evidence.items[0].observedAt='2026-11-01T00:00:00Z'},'EVIDENCE_STALE'],['missing-required-evidence',x=>{x.evidence.items=[]},'REQUIRED_EVIDENCE_MISSING'],['owner-self-attestation',x=>{x.evidence.items[0].observedBy='P1'},'EVIDENCE_OBSERVER_NOT_INDEPENDENT'],['overdue-review',x=>{x.controls.items[0].lastReviewAt='2026-12-01T00:00:00Z'},'CONTROL_REVIEW_OVERDUE'],['unverified-evidence',x=>{x.evidence.items[0].status='DRAFT'},'EVIDENCE_NOT_VERIFIED']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:234,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['controls','evidence','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase234-governance-evidence-freshness-monitoring-audit.mjs --self-test | --check --controls FILE --evidence FILE --policy FILE [--now ISO] [--out FILE]\n');
