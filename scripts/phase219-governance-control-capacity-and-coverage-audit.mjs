#!/usr/bin/env node
import fsSync from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_CONTROL_CAPACITY_COVERAGE_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_CONTROL_CAPACITY_COVERAGE_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({controls,owners,coverage}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [n,x]of [['controls',controls],['owners',owners],['coverage',coverage]])if(!obj(x)||x.schemaVersion!==1||!Array.isArray(x.items))add('INVALID_'+n.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(errors.length)return {status:FAIL,errors};
 const uniq=(a,k,n)=>{const s=new Set();for(const x of a){if(!obj(x)||!str(x[k])||s.has(x[k]))add('INVALID_OR_DUPLICATE_ID',n+': '+String(x?.[k]));else s.add(x[k]);}return s;};
 const ids=uniq(controls.items,'controlId','control'),ownerIds=uniq(owners.items,'ownerId','owner'),coverageIds=uniq(coverage.items,'coverageId','coverage');
 const om=new Map(owners.items.filter(obj).map(x=>[x.ownerId,x])),cm=new Map(coverage.items.filter(obj).map(x=>[x.controlId,x]));
 if(!controls.items.length||!owners.items.length||!coverage.items.length)add('EMPTY_EVIDENCE_SET','All registers must be populated.');
 for(const c of controls.items){if(!obj(c)||!ids.has(c.controlId))continue;
  if(!str(c.name)||!str(c.criticality)||!str(c.requiredSkill)||!Number.isFinite(c.minimumQualifiedOwners)||c.minimumQualifiedOwners<1||!sha(c.requirementDigest))add('INCOMPLETE_CONTROL_CAPACITY_REQUIREMENT',c.controlId);
  if(!ownerIds.has(c.accountableOwnerId))add('ACCOUNTABLE_OWNER_MISSING',c.controlId);
 }
 for(const o of owners.items){if(!obj(o)||!ownerIds.has(o.ownerId))continue;
  if(!str(o.name)||!Array.isArray(o.skills)||!o.skills.every(str)||!Number.isFinite(o.availableCapacityHours)||o.availableCapacityHours<0||o.active!==true)add('INVALID_OWNER_CAPACITY_PROFILE',o.ownerId);
  if(o.capacityEvidenceVerified!==true||!sha(o.capacityEvidenceDigest)||!str(o.capacityEvidenceRef))add('OWNER_CAPACITY_NOT_VERIFIED',o.ownerId);
 }
 for(const c of controls.items){if(!obj(c)||!ids.has(c.controlId))continue;const v=cm.get(c.controlId),qualified=owners.items.filter(o=>obj(o)&&o.active===true&&Array.isArray(o.skills)&&o.skills.includes(c.requiredSkill)&&Number.isFinite(o.availableCapacityHours)&&o.availableCapacityHours>0);
  if(!v)add('CONTROL_COVERAGE_RECORD_MISSING',c.controlId);
  else{
   if(v.controlId!==c.controlId||v.covered!==true||v.independentReviewPassed!==true||!str(v.reviewer)||v.reviewer===c.accountableOwnerId)add('CONTROL_COVERAGE_NOT_INDEPENDENT',c.controlId);
   if(!Array.isArray(v.assignedOwnerIds)||new Set(v.assignedOwnerIds).size!==v.assignedOwnerIds.length||v.assignedOwnerIds.some(id=>!qualified.some(o=>o.ownerId===id)))add('INVALID_ASSIGNED_CAPACITY',c.controlId);
   if(Array.isArray(v.assignedOwnerIds)&&v.assignedOwnerIds.length<c.minimumQualifiedOwners)add('INSUFFICIENT_CONTROL_COVERAGE',c.controlId);
   if(!sha(v.coverageDigest)||!str(v.coverageEvidenceRef))add('INVALID_COVERAGE_EVIDENCE',c.controlId);
  }
 }
 for(const c of coverage.items)if(obj(c)&&!ids.has(c.controlId))add('ORPHAN_COVERAGE_RECORD',c.controlId);
 if(controls.missingCount!==0||owners.missingCount!==0||coverage.missingCount!==0||controls.mutated!==false||owners.mutated!==false||coverage.mutated!==false)add('INVENTORY_COMPLETENESS_OR_READ_ONLY_ATTESTATION_FAILED','Missing counts must be zero and all registers explicitly read-only.');
 return {status:errors.length?FAIL:PASS,errors,summary:{controls:ids.size,owners:ownerIds.size,coverageRecords:coverageIds.size,readOnly:true}};
}
function selfTest(){
 const b={controls:{schemaVersion:1,missingCount:0,mutated:false,items:[{controlId:'C1',name:'change gate',criticality:'CRITICAL',requiredSkill:'governance',minimumQualifiedOwners:2,accountableOwnerId:'A1',requirementDigest:'a'.repeat(64)}]},owners:{schemaVersion:1,missingCount:0,mutated:false,items:[{ownerId:'A1',name:'lead',skills:['governance'],availableCapacityHours:8,active:true,capacityEvidenceVerified:true,capacityEvidenceDigest:'b'.repeat(64),capacityEvidenceRef:'capacity/A1'},{ownerId:'A2',name:'backup',skills:['governance'],availableCapacityHours:4,active:true,capacityEvidenceVerified:true,capacityEvidenceDigest:'c'.repeat(64),capacityEvidenceRef:'capacity/A2'}]},coverage:{schemaVersion:1,missingCount:0,mutated:false,items:[{coverageId:'V1',controlId:'C1',covered:true,independentReviewPassed:true,reviewer:'auditor',assignedOwnerIds:['A1','A2'],coverageDigest:'d'.repeat(64),coverageEvidenceRef:'coverage/C1'}]}};
 const cases=[['valid',x=>x.status===PASS,b],['missing backup',x=>x.errors.some(e=>e.code==='INSUFFICIENT_CONTROL_COVERAGE'),{...b,coverage:{...b.coverage,items:b.coverage.items.map(v=>({...v,assignedOwnerIds:['A1']}))}}],['unqualified assignment',x=>x.errors.some(e=>e.code==='INVALID_ASSIGNED_CAPACITY'),{...b,coverage:{...b.coverage,items:b.coverage.items.map(v=>({...v,assignedOwnerIds:['A1','UNKNOWN']}))}}],['owner self-review',x=>x.errors.some(e=>e.code==='CONTROL_COVERAGE_NOT_INDEPENDENT'),{...b,coverage:{...b.coverage,items:b.coverage.items.map(v=>({...v,reviewer:'A1'}))}}],['bad digest',x=>x.errors.some(e=>e.code==='INVALID_COVERAGE_EVIDENCE'),{...b,coverage:{...b.coverage,items:b.coverage.items.map(v=>({...v,coverageDigest:'not-a-sha'}))}}],['unverified capacity',x=>x.errors.some(e=>e.code==='OWNER_CAPACITY_NOT_VERIFIED'),{...b,owners:{...b.owners,items:b.owners.items.map(o=>({...o,capacityEvidenceVerified:false}))}}]];
 let n=0;for(const [name,check,input]of cases){const ok=check(evaluate(input));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\n');if(!ok)n++;}process.stdout.write(n?'SELF_TEST_FAILED '+n+'\n':'SELF_TEST_PASS\n');return n?1:0;
}
const a=process.argv.slice(2),v=k=>{const i=a.indexOf('--'+k);return i<0?null:a[i+1];};
if(a.includes('--self-test'))process.exitCode=selfTest();
else{const cp=v('controls'),op=v('owners'),vp=v('coverage'),out=v('out');if(!cp||!op||!vp||!out){process.stderr.write('Usage: --controls <json> --owners <json> --coverage <json> --out <report.json>\n');process.exitCode=2;}else try{for(const p of [cp,op,vp,out])if(!inside(p))throw Error('Path escapes repository');const report=evaluate({controls:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,cp),'utf8')),owners:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,op),'utf8')),coverage:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,vp),'utf8'))});fsSync.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\n');process.stdout.write(report.status+'\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\n');process.exitCode=2;}}
