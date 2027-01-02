#!/usr/bin/env node
import fsSync from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_ASSURANCE_SAMPLING_EVIDENCE_SUFFICIENCY_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_ASSURANCE_SAMPLING_EVIDENCE_SUFFICIENCY_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({population,plan,samples,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [n,x]of [['population',population],['plan',plan],['samples',samples]])if(!obj(x)||x.schemaVersion!==1||!Array.isArray(x.items))add('INVALID_'+n.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(!Number.isFinite(now))add('INVALID_AUDIT_TIME','Audit time must be finite.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const s=new Set();for(const x of items){if(!obj(x)||!str(x[key])||s.has(x[key]))add('INVALID_OR_DUPLICATE_ID',label+': '+String(x?.[key]));else s.add(x[key]);}return s;};
 const ids=unique(population.items,'unitId','population unit'),pids=unique(plan.items,'planId','sampling plan'),sids=unique(samples.items,'sampleId','sample');
 const pm=new Map(plan.items.filter(obj).map(x=>[x.planId,x]));
 if(!population.items.length||!plan.items.length)add('EMPTY_POPULATION_OR_PLAN','Population and sampling plan must be populated.');
 for(const p of plan.items){if(!obj(p)||!pids.has(p.planId))continue;if(!str(p.populationRef)||!sha(p.populationDigest)||!Number.isFinite(p.requiredSampleCount)||p.requiredSampleCount<1||!str(p.method)||!str(p.selectionSeed)||p.independentApproval!==true||!str(p.approver)||!str(p.approvalRef)||!sha(p.approvalDigest)||!str(p.plannedAt)||!Number.isFinite(Date.parse(p.plannedAt))||Date.parse(p.plannedAt)>now)add('INVALID_OR_UNAPPROVED_SAMPLE_PLAN',p.planId);}
 const sampled=new Map();
 for(const s of samples.items){if(!obj(s)||!sids.has(s.sampleId))continue;const p=pm.get(s.planId);
  if(!p)add('SAMPLE_PLAN_MISSING',s.sampleId);
  if(!str(s.unitId)||!ids.has(s.unitId))add('SAMPLE_UNIT_OUTSIDE_POPULATION',s.sampleId);
  if(!str(s.evidenceRef)||!sha(s.evidenceDigest)||!str(s.result)||!['PASS','FAIL','INCONCLUSIVE'].includes(s.result)||!str(s.reviewedAt)||!Number.isFinite(Date.parse(s.reviewedAt))||Date.parse(s.reviewedAt)>now)add('SAMPLE_EVIDENCE_INCOMPLETE',s.sampleId);
  if(!str(s.reviewer)||s.reviewer===s.ownerId||s.independentReview!==true)add('SAMPLE_REVIEW_NOT_INDEPENDENT',s.sampleId);
  if(p&&s.planId===p.planId){if(sampled.has(s.unitId))add('DUPLICATE_POPULATION_SAMPLE',s.unitId);sampled.set(s.unitId,s);}
 }
 for(const p of plan.items){if(!obj(p)||!pids.has(p.planId))continue;const group=samples.items.filter(s=>obj(s)&&s.planId===p.planId);if(group.length<p.requiredSampleCount)add('SAMPLE_SIZE_BELOW_PLAN',p.planId);if(group.some(s=>s.result==='FAIL'||s.result==='INCONCLUSIVE'))add('SAMPLE_OUTCOME_NOT_ACCEPTABLE',p.planId);if(p.coverageComplete!==true||!str(p.coverageStatement)||!sha(p.coverageDigest))add('POPULATION_COVERAGE_NOT_ATTESTED',p.planId);}
 for(const s of samples.items)if(obj(s)&&!pids.has(s.planId))add('ORPHAN_SAMPLE_RECORD',s.sampleId);
 if(population.missingCount!==0||plan.missingCount!==0||samples.missingCount!==0||population.mutated!==false||plan.mutated!==false||samples.mutated!==false)add('INVENTORY_COMPLETENESS_OR_READ_ONLY_ATTESTATION_FAILED','Missing counts must be zero and all registers explicitly read-only.');
 return {status:errors.length?FAIL:PASS,errors,summary:{populationUnits:ids.size,plans:pids.size,samples:sids.size,readOnly:true,auditTime:new Date(now).toISOString()}};
}
function selfTest(){
 const now=Date.parse('2027-01-01T12:00:00Z'),base={population:{schemaVersion:1,missingCount:0,mutated:false,items:[{unitId:'U1'},{unitId:'U2'}]},plan:{schemaVersion:1,missingCount:0,mutated:false,items:[{planId:'P1',populationRef:'population/Q1',populationDigest:'a'.repeat(64),requiredSampleCount:2,method:'risk-stratified',selectionSeed:'seed-42',independentApproval:true,approver:'audit-director',approvalRef:'approval/P1',approvalDigest:'b'.repeat(64),plannedAt:'2027-01-01T08:00:00Z',coverageComplete:true,coverageStatement:'All units assigned to sampling frame',coverageDigest:'c'.repeat(64)}]},samples:{schemaVersion:1,missingCount:0,mutated:false,items:[{sampleId:'S1',planId:'P1',unitId:'U1',evidenceRef:'evidence/U1',evidenceDigest:'d'.repeat(64),result:'PASS',reviewedAt:'2027-01-01T10:00:00Z',reviewer:'reviewer-1',ownerId:'owner-1',independentReview:true},{sampleId:'S2',planId:'P1',unitId:'U2',evidenceRef:'evidence/U2',evidenceDigest:'e'.repeat(64),result:'PASS',reviewedAt:'2027-01-01T10:30:00Z',reviewer:'reviewer-2',ownerId:'owner-2',independentReview:true}]}};
 const cases=[['valid',x=>x.status===PASS,base],['undersized sample',x=>x.errors.some(e=>e.code==='SAMPLE_SIZE_BELOW_PLAN'),{...base,samples:{...base.samples,items:base.samples.items.slice(0,1)}}],['sample outside population',x=>x.errors.some(e=>e.code==='SAMPLE_UNIT_OUTSIDE_POPULATION'),{...base,samples:{...base.samples,items:base.samples.items.map(s=>s.sampleId==='S2'?{...s,unitId:'U-UNKNOWN'}:s)}}],['non-independent review',x=>x.errors.some(e=>e.code==='SAMPLE_REVIEW_NOT_INDEPENDENT'),{...base,samples:{...base.samples,items:base.samples.items.map(s=>({...s,reviewer:s.ownerId}))}}],['failed sample',x=>x.errors.some(e=>e.code==='SAMPLE_OUTCOME_NOT_ACCEPTABLE'),{...base,samples:{...base.samples,items:base.samples.items.map(s=>s.sampleId==='S2'?{...s,result:'FAIL'}:s)}}],['unapproved plan',x=>x.errors.some(e=>e.code==='INVALID_OR_UNAPPROVED_SAMPLE_PLAN'),{...base,plan:{...base.plan,items:base.plan.items.map(p=>({...p,independentApproval:false}))}}]];
 let failed=0;for(const [name,check,input]of cases){const ok=check(evaluate({...input,now}));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\\n');if(!ok)failed++;}process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\\n':'SELF_TEST_PASS\\n');return failed?1:0;
}
const args=process.argv.slice(2),arg=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const pp=arg('population'),pl=arg('plan'),sp=arg('samples'),out=arg('out');if(!pp||!pl||!sp||!out){process.stderr.write('Usage: --population <json> --plan <json> --samples <json> --out <report.json>\\n');process.exitCode=2;}else try{for(const p of [pp,pl,sp,out])if(!inside(p))throw Error('Path escapes repository');const report=evaluate({population:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,pp),'utf8')),plan:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,pl),'utf8')),samples:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,sp),'utf8'))});fsSync.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\\n');process.stdout.write(report.status+'\\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\\n');process.exitCode=2;}}
