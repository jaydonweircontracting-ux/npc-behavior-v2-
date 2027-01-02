#!/usr/bin/env node
/** Phase231 — Governance Assurance Segregation of Duties and Conflict-of-Interest Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({activities,people,conflicts,policy,now=new Date().toISOString()}){
 const errors=[],issues=[];for(const [n,x] of Object.entries({activities,people,conflicts,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))errors.push('NOW_INVALID');const personMap=new Map(),conflictMap=new Map(),seen=new Set(),current=Date.parse(now);
 for(const p of arr(people?.items)){if(!p.personId||personMap.has(p.personId))issues.push('PERSON_ID_MISSING_OR_DUPLICATE');else personMap.set(p.personId,p);}
 for(const c of arr(conflicts?.items)){if(!c.activityId||conflictMap.has(c.activityId))issues.push('CONFLICT_RECORD_ID_MISSING_OR_DUPLICATE');else conflictMap.set(c.activityId,c);}
 for(const a of arr(activities?.items)){
  const local=[],id=a.activityId;if(!id||seen.has(id))local.push('ACTIVITY_ID_MISSING_OR_DUPLICATE');seen.add(id);
  if(!a.subjectRef||!sha(a.subjectDigest)||!a.activityType||!date(a.performedAt)||Date.parse(a.performedAt)>current)local.push('ACTIVITY_RECORD_INVALID');
  const roles=a.roles||{};const roleNames=['requesterId','authorId','approverId','verifierId','executorId'];
  for(const role of roleNames){const who=roles[role];if(who&&!personMap.has(who))local.push('ROLE_PERSON_UNKNOWN:'+role);}
  for(const [left,right] of arr(policy?.separationRules)){if(roles[left]&&roles[right]&&roles[left]===roles[right])local.push('SEGREGATION_OF_DUTIES_VIOLATION:'+left+':'+right);}
  if(policy?.requireDistinctVerifier===true&&roles.verifierId&&[roles.requesterId,roles.authorId,roles.approverId,roles.executorId].includes(roles.verifierId))local.push('VERIFIER_NOT_INDEPENDENT');
  const c=conflictMap.get(id);
  if(policy?.requireConflictCheck===true&&!c)local.push('CONFLICT_CHECK_MISSING');
  if(c){
   if(!c.checkedBy||!personMap.has(c.checkedBy)||!date(c.checkedAt)||Date.parse(c.checkedAt)>current)local.push('CONFLICT_CHECK_ATTRIBUTION_INVALID');
   if(c.checkedBy===roles.requesterId||c.checkedBy===roles.authorId||c.checkedBy===roles.approverId)local.push('CONFLICT_CHECKER_NOT_INDEPENDENT');
   if(c.result!=='CLEAR'&&c.result!=='MITIGATED'&&c.result!=='CONFLICT')local.push('CONFLICT_RESULT_INVALID');
   if(c.result==='CONFLICT'&&c.mitigationStatus!=='APPROVED')local.push('UNMITIGATED_CONFLICT');
   if(c.result==='MITIGATED'&&(!c.mitigationRef||!sha(c.mitigationDigest)||!c.mitigationApprover||c.mitigationApprover===c.checkedBy))local.push('CONFLICT_MITIGATION_EVIDENCE_INVALID');
   if(c.subjectDigest!==a.subjectDigest)local.push('CONFLICT_CHECK_SUBJECT_MISMATCH');
  }
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const id of conflictMap.keys())if(!seen.has(id))issues.push('ORPHAN_CONFLICT_CHECK:'+id);
 return {phase:231,decision:errors.length||issues.length?'GOVERNANCE_SOD_CONFLICT_CONTROL_BLOCKED':'GOVERNANCE_SOD_CONFLICT_CONTROL_VERIFIED',readOnly:true,mutationPerformed:false,activityCount:seen.size,personCount:personMap.size,conflictCheckCount:conflictMap.size,registerErrors:errors,issues};
}
function selfTest(){
 const base={activities:{schemaVersion:1,missingCount:0,mutated:false,items:[{activityId:'A1',subjectRef:'decision/1',subjectDigest:'a'.repeat(40),activityType:'CONTROL_APPROVAL',performedAt:'2027-01-01T00:00:00Z',roles:{requesterId:'P1',authorId:'P2',approverId:'P3',verifierId:'P4',executorId:'P5'}}]},people:{schemaVersion:1,missingCount:0,mutated:false,items:['P1','P2','P3','P4','P5','P6'].map(personId=>({personId,active:true}))},conflicts:{schemaVersion:1,missingCount:0,mutated:false,items:[{activityId:'A1',checkedBy:'P6',checkedAt:'2027-01-01T01:00:00Z',result:'CLEAR',subjectDigest:'a'.repeat(40)}]},policy:{schemaVersion:1,missingCount:0,mutated:false,requireDistinctVerifier:true,requireConflictCheck:true,separationRules:[['requesterId','approverId'],['authorId','approverId'],['executorId','verifierId']]},now:'2027-01-02T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_SOD_CONFLICT_CONTROL_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['same-requester-approver',x=>{x.activities.items[0].roles.approverId='P1'},'SEGREGATION_OF_DUTIES_VIOLATION'],['self-verification',x=>{x.activities.items[0].roles.verifierId='P2'},'VERIFIER_NOT_INDEPENDENT'],['missing-conflict-check',x=>{x.conflicts.items=[]},'CONFLICT_CHECK_MISSING'],['unmitigated-conflict',x=>{x.conflicts.items[0].result='CONFLICT'},'UNMITIGATED_CONFLICT']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:231,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['activities','people','conflicts','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase231-governance-sod-conflict-control-audit.mjs --self-test | --check --activities FILE --people FILE --conflicts FILE --policy FILE [--now ISO] [--out FILE]\n');
