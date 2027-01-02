#!/usr/bin/env node
/** Phase230 — Governance Assurance Control Ownership, Delegation and Accountability Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({controls,people,delegations,policy,now=new Date().toISOString()}){
 const errors=[],issues=[];for(const [n,x] of Object.entries({controls,people,delegations,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))errors.push('NOW_INVALID');const t=Date.parse(now),persons=new Map(),delegates=new Map(),seen=new Set();
 for(const p of arr(people?.items)){if(!p.personId||persons.has(p.personId))issues.push('PERSON_ID_MISSING_OR_DUPLICATE');else persons.set(p.personId,p);if(p.active!==true)issues.push('PERSON_NOT_ACTIVE:'+p.personId);}
 for(const d of arr(delegations?.items)){if(!d.delegationId||delegates.has(d.delegationId))issues.push('DELEGATION_ID_MISSING_OR_DUPLICATE');else delegates.set(d.delegationId,d);}
 const used=new Set();
 for(const c of arr(controls?.items)){
  const local=[],id=c.controlId;if(!id||seen.has(id))local.push('CONTROL_ID_MISSING_OR_DUPLICATE');seen.add(id);
  if(!c.requirementId||!c.description||!c.riskTier)local.push('CONTROL_DEFINITION_INCOMPLETE');
  const owner=persons.get(c.ownerId);if(!owner)local.push('CONTROL_OWNER_UNKNOWN');else if(owner.active!==true)local.push('CONTROL_OWNER_INACTIVE');
  if(!c.ownerAccepted||!date(c.ownerAcceptedAt)||!c.ownerAcceptanceRef||!sha(c.ownerAcceptanceDigest))local.push('OWNER_ACCEPTANCE_MISSING');
  if(c.delegationId){
   const d=delegates.get(c.delegationId);if(!d)local.push('DELEGATION_RECORD_MISSING');
   else{
    used.add(c.delegationId);
    if(d.controlId!==id||d.delegatorId!==c.ownerId||!d.delegateId||d.delegateId===d.delegatorId)local.push('DELEGATION_SCOPE_OR_PARTIES_INVALID');
    if(!persons.has(d.delegateId)||persons.get(d.delegateId)?.active!==true)local.push('DELEGATE_UNKNOWN_OR_INACTIVE');
    if(!d.scope||!arr(d.scope).includes(c.requirementId))local.push('DELEGATION_SCOPE_INSUFFICIENT');
    if(!date(d.startsAt)||!date(d.expiresAt)||Date.parse(d.startsAt)>t||Date.parse(d.expiresAt)<=t)local.push('DELEGATION_NOT_CURRENT');
    if(!d.approvalRef||!sha(d.approvalDigest)||!d.acceptanceRef||!sha(d.acceptanceDigest))local.push('DELEGATION_APPROVAL_OR_ACCEPTANCE_MISSING');
    if(policy?.requireOwnerRetention===true&&d.ownerRetainedAccountability!==true)local.push('OWNER_ACCOUNTABILITY_NOT_RETAINED');
    if(d.revokedAt&&date(d.revokedAt)&&Date.parse(d.revokedAt)<=t)local.push('DELEGATION_REVOKED');
   }
  }else if(policy?.delegationRequiredForAll===true)local.push('REQUIRED_DELEGATION_MISSING');
  if(c.lastReviewedAt&&(!date(c.lastReviewedAt)||Date.parse(c.lastReviewedAt)>t))local.push('CONTROL_REVIEW_TIMESTAMP_INVALID');
  if(Number.isInteger(policy?.maxReviewAgeDays)&&policy.maxReviewAgeDays>0&&(!date(c.lastReviewedAt)||t-Date.parse(c.lastReviewedAt)>policy.maxReviewAgeDays*86400000))local.push('CONTROL_REVIEW_STALE');
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const id of delegates.keys())if(!used.has(id))issues.push('ORPHAN_DELEGATION:'+id);
 return {phase:230,decision:errors.length||issues.length?'GOVERNANCE_CONTROL_ACCOUNTABILITY_BLOCKED':'GOVERNANCE_CONTROL_ACCOUNTABILITY_VERIFIED',readOnly:true,mutationPerformed:false,controlCount:seen.size,personCount:persons.size,delegationCount:delegates.size,registerErrors:errors,issues};
}
function selfTest(){
 const base={controls:{schemaVersion:1,missingCount:0,mutated:false,items:[{controlId:'C1',requirementId:'R1',description:'Access review',riskTier:'HIGH',ownerId:'P1',ownerAccepted:true,ownerAcceptedAt:'2027-01-01T00:00:00Z',ownerAcceptanceRef:'accept/1',ownerAcceptanceDigest:'a'.repeat(40),delegationId:'D1',lastReviewedAt:'2027-01-01T00:00:00Z'}]},people:{schemaVersion:1,missingCount:0,mutated:false,items:[{personId:'P1',active:true},{personId:'P2',active:true}]},delegations:{schemaVersion:1,missingCount:0,mutated:false,items:[{delegationId:'D1',controlId:'C1',delegatorId:'P1',delegateId:'P2',scope:['R1'],startsAt:'2027-01-01T00:00:00Z',expiresAt:'2027-02-01T00:00:00Z',approvalRef:'approval/1',approvalDigest:'b'.repeat(40),acceptanceRef:'accept/2',acceptanceDigest:'c'.repeat(40),ownerRetainedAccountability:true}]},policy:{schemaVersion:1,missingCount:0,mutated:false,requireOwnerRetention:true,maxReviewAgeDays:90},now:'2027-01-03T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_CONTROL_ACCOUNTABILITY_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['owner-not-accepted',x=>{x.controls.items[0].ownerAccepted=false},'OWNER_ACCEPTANCE_MISSING'],['expired-delegation',x=>{x.delegations.items[0].expiresAt='2027-01-02T00:00:00Z'},'DELEGATION_NOT_CURRENT'],['wrong-scope',x=>{x.delegations.items[0].scope=['OTHER']},'DELEGATION_SCOPE_INSUFFICIENT'],['accountability-not-retained',x=>{x.delegations.items[0].ownerRetainedAccountability=false},'OWNER_ACCOUNTABILITY_NOT_RETAINED']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:230,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['controls','people','delegations','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase230-governance-control-ownership-delegation-audit.mjs --self-test | --check --controls FILE --people FILE --delegations FILE --policy FILE [--now ISO] [--out FILE]\n');
