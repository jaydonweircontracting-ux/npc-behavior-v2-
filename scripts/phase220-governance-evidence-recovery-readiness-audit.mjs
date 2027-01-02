#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_EVIDENCE_RECOVERY_READINESS_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_EVIDENCE_RECOVERY_READINESS_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const inside=p=>{const q=path.resolve(ROOT,p);return q!==ROOT&&q.startsWith(ROOT+path.sep);};
export function evaluate({services,plans,exercise,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [name,value] of [['services',services],['plans',plans],['exercise',exercise]])if(!obj(value)||value.schemaVersion!==1||!Array.isArray(value.items))add('INVALID_'+name.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const ids=new Set();for(const x of items){if(!obj(x)||!str(x[key])||ids.has(x[key]))add('INVALID_OR_DUPLICATE_'+label.toUpperCase()+'_ID',String(x?.[key]));else ids.add(x[key]);}return ids;};
 const serviceIds=unique(services.items,'serviceId','service'),planIds=unique(plans.items,'planId','plan'),exerciseIds=unique(exercise.items,'exerciseId','exercise');
 if(!services.items.length||!plans.items.length||!exercise.items.length)add('EMPTY_RECOVERY_EVIDENCE','All evidence registers must be populated.');
 const planByService=new Map(plans.items.filter(obj).map(p=>[p.serviceId,p]));
 const exerciseByPlan=new Map(exercise.items.filter(obj).map(e=>[e.planId,e]));
 for(const s of services.items){if(!obj(s)||!serviceIds.has(s.serviceId))continue;
  if(!str(s.name)||!str(s.criticality)||!str(s.dataClassification)||!sha(s.inventoryDigest))add('INCOMPLETE_SERVICE_RECOVERY_SCOPE',s.serviceId);
  if(s.recoveryRequired!==true)add('RECOVERY_REQUIREMENT_NOT_EXPLICIT',s.serviceId);
  if(!planByService.has(s.serviceId))add('RECOVERY_PLAN_MISSING',s.serviceId);
 }
 for(const p of plans.items){if(!obj(p)||!planIds.has(p.planId))continue;const s=services.items.find(x=>obj(x)&&x.serviceId===p.serviceId);
  if(!s)add('PLAN_REFERENCES_UNKNOWN_SERVICE',p.planId);
  if(!str(p.owner)||!str(p.backupOwner)||p.owner===p.backupOwner)add('RECOVERY_OWNERSHIP_NOT_SEPARATED',p.planId);
  if(!Number.isFinite(p.rtoMinutes)||p.rtoMinutes<=0||!Number.isFinite(p.rpoMinutes)||p.rpoMinutes<0)add('INVALID_RECOVERY_OBJECTIVES',p.planId);
  if(!str(p.backupLocation)||!str(p.isolationBoundary)||p.productionRestoreAllowed!==false)add('RECOVERY_ISOLATION_NOT_PROVEN',p.planId);
  if(!sha(p.planDigest)||!str(p.planEvidenceRef)||p.approved!==true||!str(p.approver)||p.approver===p.owner)add('PLAN_APPROVAL_OR_EVIDENCE_INVALID',p.planId);
  const e=exerciseByPlan.get(p.planId);
  if(!e)add('RECOVERY_EXERCISE_MISSING',p.planId);
  else{
   if(e.planDigest!==p.planDigest||!sha(e.exerciseDigest)||!str(e.evidenceRef))add('EXERCISE_EVIDENCE_NOT_BOUND_TO_PLAN',p.planId);
   if(e.completed!==true||e.result!=='PASS'||!date(e.completedAt)||Date.parse(e.completedAt)>now||now-Date.parse(e.completedAt)>180*86400000)add('RECOVERY_EXERCISE_STALE_OR_FAILED',p.planId);
   if(e.observedRtoMinutes>p.rtoMinutes||e.observedRpoMinutes>p.rpoMinutes||!Number.isFinite(e.observedRtoMinutes)||!Number.isFinite(e.observedRpoMinutes))add('RECOVERY_OBJECTIVES_NOT_MET',p.planId);
   if(e.independentWitness!==true||!str(e.witness)||e.witness===p.owner||e.productionDataAccessed!==false||e.productionRestorePerformed!==false)add('EXERCISE_INDEPENDENCE_OR_SAFETY_FAILED',p.planId);
  }
 }
 for(const e of exercise.items)if(obj(e)&&!planIds.has(e.planId))add('ORPHAN_EXERCISE_RECORD',e.exerciseId);
 if(services.missingCount!==0||plans.missingCount!==0||exercise.missingCount!==0||services.mutated!==false||plans.mutated!==false||exercise.mutated!==false)add('REGISTER_COMPLETENESS_OR_READ_ONLY_FAILED','Missing counts must be numeric zero and all registers explicitly read-only.');
 return {status:errors.length?FAIL:PASS,errors,summary:{services:serviceIds.size,plans:planIds.size,exercises:exerciseIds.size,readOnly:true},authority:{auditOnly:true,registersMutated:false,productionDataAccessed:false,productionRestorePerformed:false,productionWritten:false,runtimeMutationAllowed:false}};
}
function selfTest(){
 const now=Date.now(),base={services:{schemaVersion:1,missingCount:0,mutated:false,items:[{serviceId:'S1',name:'evidence vault',criticality:'HIGH',dataClassification:'RESTRICTED',inventoryDigest:'a'.repeat(64),recoveryRequired:true}]},plans:{schemaVersion:1,missingCount:0,mutated:false,items:[{planId:'P1',serviceId:'S1',owner:'owner-a',backupOwner:'owner-b',rtoMinutes:120,rpoMinutes:30,backupLocation:'isolated-region',isolationBoundary:'non-production-only',productionRestoreAllowed:false,planDigest:'b'.repeat(64),planEvidenceRef:'plans/P1',approved:true,approver:'reviewer'}]},exercise:{schemaVersion:1,missingCount:0,mutated:false,items:[{exerciseId:'E1',planId:'P1',planDigest:'b'.repeat(64),exerciseDigest:'c'.repeat(64),evidenceRef:'exercises/E1',completed:true,result:'PASS',completedAt:new Date(now-86400000).toISOString(),observedRtoMinutes:90,observedRpoMinutes:15,independentWitness:true,witness:'witness',productionDataAccessed:false,productionRestorePerformed:false}]}};
 const cases=[
 ['valid',x=>x.status===PASS,base],
 ['missing plan',x=>x.errors.some(e=>e.code==='RECOVERY_PLAN_MISSING'),{...base,plans:{...base.plans,items:[]}}],
 ['owner concentration',x=>x.errors.some(e=>e.code==='RECOVERY_OWNERSHIP_NOT_SEPARATED'),{...base,plans:{...base.plans,items:base.plans.items.map(p=>({...p,backupOwner:p.owner}))}}],
 ['stale exercise',x=>x.errors.some(e=>e.code==='RECOVERY_EXERCISE_STALE_OR_FAILED'),{...base,exercise:{...base.exercise,items:base.exercise.items.map(e=>({...e,completedAt:new Date(now-181*86400000).toISOString()}))}}],
 ['objective breach',x=>x.errors.some(e=>e.code==='RECOVERY_OBJECTIVES_NOT_MET'),{...base,exercise:{...base.exercise,items:base.exercise.items.map(e=>({...e,observedRtoMinutes:121}))}}],
 ['plan digest mismatch',x=>x.errors.some(e=>e.code==='EXERCISE_EVIDENCE_NOT_BOUND_TO_PLAN'),{...base,exercise:{...base.exercise,items:base.exercise.items.map(e=>({...e,planDigest:'d'.repeat(64)}))}}],
 ['production restore attempted',x=>x.errors.some(e=>e.code==='EXERCISE_INDEPENDENCE_OR_SAFETY_FAILED'),{...base,exercise:{...base.exercise,items:base.exercise.items.map(e=>({...e,productionRestorePerformed:true}))}}],
 ['register mutation',x=>x.errors.some(e=>e.code==='REGISTER_COMPLETENESS_OR_READ_ONLY_FAILED'),{...base,services:{...base.services,mutated:true}}]
 ];
 let failed=0;for(const [name,check,input] of cases){const ok=check(evaluate(input));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\\n');if(!ok)failed++;}
 process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\\n':'SELF_TEST_PASS\\n');return failed?1:0;
}
const args=process.argv.slice(2),value=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const sp=value('services'),pp=value('plans'),ep=value('exercise'),out=value('out');if(!sp||!pp||!ep||!out){process.stderr.write('Usage: --services <json> --plans <json> --exercise <json> --out <report.json>\\n');process.exitCode=2;}else try{for(const p of [sp,pp,ep,out])if(!inside(p))throw Error('Path escapes repository: '+p);const report=evaluate({services:JSON.parse(fs.readFileSync(path.resolve(ROOT,sp),'utf8')),plans:JSON.parse(fs.readFileSync(path.resolve(ROOT,pp),'utf8')),exercise:JSON.parse(fs.readFileSync(path.resolve(ROOT,ep),'utf8'))});fs.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\\n');process.stdout.write(report.status+'\\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\\n');process.exitCode=2;}}
