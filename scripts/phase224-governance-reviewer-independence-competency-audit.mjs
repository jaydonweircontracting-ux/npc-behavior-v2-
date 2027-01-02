#!/usr/bin/env node
import fsSync from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_ASSURANCE_REVIEWER_INDEPENDENCE_COMPETENCY_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_ASSURANCE_REVIEWER_INDEPENDENCE_COMPETENCY_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({reviewers,assignments,competencyPolicy,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [n,x]of [['reviewers',reviewers],['assignments',assignments],['competencyPolicy',competencyPolicy]])if(!obj(x)||x.schemaVersion!==1||!Array.isArray(x.items))add('INVALID_'+n.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(!Number.isFinite(now))add('INVALID_AUDIT_TIME','Audit time must be finite.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const s=new Set();for(const x of items){if(!obj(x)||!str(x[key])||s.has(x[key]))add('INVALID_OR_DUPLICATE_ID',label+': '+String(x?.[key]));else s.add(x[key]);}return s;};
 const rids=unique(reviewers.items,'reviewerId','reviewer'),aids=unique(assignments.items,'assignmentId','assignment'),pids=unique(competencyPolicy.items,'policyId','policy');
 const rm=new Map(reviewers.items.filter(obj).map(x=>[x.reviewerId,x])),pm=new Map(competencyPolicy.items.filter(obj).map(x=>[x.policyId,x]));
 if(!reviewers.items.length||!competencyPolicy.items.length)add('EMPTY_REVIEWER_OR_POLICY_SET','Reviewer and competency policy registers must be populated.');
 for(const p of competencyPolicy.items){if(!obj(p)||!pids.has(p.policyId))continue;if(!str(p.reviewDomain)||!Array.isArray(p.requiredQualifications)||!p.requiredQualifications.length||!p.requiredQualifications.every(str)||!Number.isFinite(p.refreshIntervalDays)||p.refreshIntervalDays<=0||!sha(p.policyDigest))add('INVALID_COMPETENCY_POLICY',p.policyId);}
 for(const r of reviewers.items){if(!obj(r)||!rids.has(r.reviewerId))continue;
  if(!str(r.name)||r.active!==true||!Array.isArray(r.qualifications)||!r.qualifications.every(str)||!Array.isArray(r.trainingEvidence)||!r.trainingEvidence.every(x=>obj(x)&&str(x.ref)&&sha(x.digest)&&date(x.completedAt)&&Date.parse(x.completedAt)<=now))add('INVALID_REVIEWER_PROFILE',r.reviewerId);
  if(!date(r.competencyValidatedAt)||Date.parse(r.competencyValidatedAt)>now||!str(r.competencyEvidenceRef)||!sha(r.competencyEvidenceDigest))add('COMPETENCY_EVIDENCE_INVALID',r.reviewerId);
 }
 for(const a of assignments.items){if(!obj(a)||!aids.has(a.assignmentId))continue;const r=rm.get(a.reviewerId),p=pm.get(a.policyId);
  if(!r||r.active!==true)add('REVIEWER_NOT_ACTIVE',a.assignmentId);
  if(!p)add('COMPETENCY_POLICY_MISSING',a.assignmentId);
  if(!str(a.reviewDomain)||!str(a.subjectOwnerId)||!str(a.subjectRef)||!sha(a.subjectDigest))add('INCOMPLETE_REVIEW_ASSIGNMENT',a.assignmentId);
  if(a.reviewerId===a.subjectOwnerId||a.reviewerId===a.controlAuthorId||a.reviewerId===a.evidenceProducerId)add('REVIEWER_CONFLICT_OF_INTEREST',a.assignmentId);
  if(a.conflictCheckCompleted!==true||a.conflictDeclared!==false||!str(a.conflictCheckRef)||!sha(a.conflictCheckDigest))add('INDEPENDENCE_CHECK_NOT_PROVEN',a.assignmentId);
  if(p&&r){for(const q of p.requiredQualifications)if(!r.qualifications.includes(q))add('REVIEWER_QUALIFICATION_MISSING',a.assignmentId+': '+q);
   if(a.reviewDomain!==p.reviewDomain)add('REVIEW_DOMAIN_POLICY_MISMATCH',a.assignmentId);
   if(!date(r.competencyValidatedAt)||(now-Date.parse(r.competencyValidatedAt))/86400000>p.refreshIntervalDays)add('REVIEWER_COMPETENCY_STALE',a.assignmentId);
  }
  if(a.authorized!==true||!str(a.authorizationRef)||!sha(a.authorizationDigest)||!date(a.authorizationExpiresAt)||Date.parse(a.authorizationExpiresAt)<now)add('REVIEWER_AUTHORIZATION_INVALID_OR_EXPIRED',a.assignmentId);
  if(a.reviewCompleted!==true||!date(a.reviewedAt)||Date.parse(a.reviewedAt)>now||!str(a.reviewEvidenceRef)||!sha(a.reviewEvidenceDigest))add('REVIEW_EXECUTION_EVIDENCE_INCOMPLETE',a.assignmentId);
  if(a.rotationRequired===true&&(!str(a.previousReviewerId)||a.previousReviewerId===a.reviewerId||!str(a.rotationRationale)))add('REVIEWER_ROTATION_REQUIREMENT_FAILED',a.assignmentId);
 }
 if(reviewers.missingCount!==0||assignments.missingCount!==0||competencyPolicy.missingCount!==0||reviewers.mutated!==false||assignments.mutated!==false||competencyPolicy.mutated!==false)add('INVENTORY_COMPLETENESS_OR_READ_ONLY_ATTESTATION_FAILED','Missing counts must be zero and all registers explicitly read-only.');
 return {status:errors.length?FAIL:PASS,errors,summary:{reviewers:rids.size,assignments:aids.size,competencyPolicies:pids.size,readOnly:true,auditTime:new Date(now).toISOString()}};
}
function selfTest(){
 const now=Date.parse('2027-01-01T12:00:00Z'),base={reviewers:{schemaVersion:1,missingCount:0,mutated:false,items:[{reviewerId:'R1',name:'reviewer',active:true,qualifications:['security','audit'],trainingEvidence:[{ref:'training/R1',digest:'a'.repeat(64),completedAt:'2026-12-01T00:00:00Z'}],competencyValidatedAt:'2026-12-15T00:00:00Z',competencyEvidenceRef:'competency/R1',competencyEvidenceDigest:'b'.repeat(64)}]},competencyPolicy:{schemaVersion:1,missingCount:0,mutated:false,items:[{policyId:'P1',reviewDomain:'security',requiredQualifications:['security','audit'],refreshIntervalDays:180,policyDigest:'c'.repeat(64)}]},assignments:{schemaVersion:1,missingCount:0,mutated:false,items:[{assignmentId:'A1',reviewerId:'R1',policyId:'P1',reviewDomain:'security',subjectOwnerId:'O1',subjectRef:'control/C1',subjectDigest:'d'.repeat(64),conflictCheckCompleted:true,conflictDeclared:false,conflictCheckRef:'coi/A1',conflictCheckDigest:'e'.repeat(64),authorized:true,authorizationRef:'auth/A1',authorizationDigest:'f'.repeat(64),authorizationExpiresAt:'2027-02-01T00:00:00Z',reviewCompleted:true,reviewedAt:'2027-01-01T10:00:00Z',reviewEvidenceRef:'review/A1',reviewEvidenceDigest:'1'.repeat(64),rotationRequired:false}]}};
 const cases=[['valid',x=>x.status===PASS,base],['reviewer self-review',x=>x.errors.some(e=>e.code==='REVIEWER_CONFLICT_OF_INTEREST'),{...base,assignments:{...base.assignments,items:base.assignments.items.map(a=>({...a,subjectOwnerId:'R1'}))}}],['missing qualification',x=>x.errors.some(e=>e.code==='REVIEWER_QUALIFICATION_MISSING'),{...base,reviewers:{...base.reviewers,items:base.reviewers.items.map(r=>({...r,qualifications:['security']}))}}],['stale competency',x=>x.errors.some(e=>e.code==='REVIEWER_COMPETENCY_STALE'),{...base,reviewers:{...base.reviewers,items:base.reviewers.items.map(r=>({...r,competencyValidatedAt:'2025-01-01T00:00:00Z'}))}}],['expired authorization',x=>x.errors.some(e=>e.code==='REVIEWER_AUTHORIZATION_INVALID_OR_EXPIRED'),{...base,assignments:{...base.assignments,items:base.assignments.items.map(a=>({...a,authorizationExpiresAt:'2026-12-31T00:00:00Z'}))}}],['unproven independence',x=>x.errors.some(e=>e.code==='INDEPENDENCE_CHECK_NOT_PROVEN'),{...base,assignments:{...base.assignments,items:base.assignments.items.map(a=>({...a,conflictCheckCompleted:false}))}}],['rotation failure',x=>x.errors.some(e=>e.code==='REVIEWER_ROTATION_REQUIREMENT_FAILED'),{...base,assignments:{...base.assignments,items:base.assignments.items.map(a=>({...a,rotationRequired:true,previousReviewerId:'R1'}))}}]];
 let failed=0;for(const [name,check,input]of cases){const ok=check(evaluate({...input,now}));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\\n');if(!ok)failed++;}process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\\n':'SELF_TEST_PASS\\n');return failed?1:0;
}
const args=process.argv.slice(2),arg=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const rp=arg('reviewers'),ap=arg('assignments'),pp=arg('competency-policy'),out=arg('out');if(!rp||!ap||!pp||!out){process.stderr.write('Usage: --reviewers <json> --assignments <json> --competency-policy <json> --out <report.json>\\n');process.exitCode=2;}else try{for(const p of [rp,ap,pp,out])if(!inside(p))throw Error('Path escapes repository');const report=evaluate({reviewers:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,rp),'utf8')),assignments:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,ap),'utf8')),competencyPolicy:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,pp),'utf8'))});fsSync.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\\n');process.stdout.write(report.status+'\\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\\n');process.exitCode=2;}}
