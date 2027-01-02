#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_EVIDENCE_LINEAGE_RECONCILED_READ_ONLY',FAIL='GOVERNANCE_EVIDENCE_LINEAGE_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const inside=p=>{const q=path.resolve(ROOT,p);return q!==ROOT&&q.startsWith(ROOT+path.sep);};
export function evaluate({sources,derived,approvals,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [name,v] of [['sources',sources],['derived',derived],['approvals',approvals]])if(!obj(v)||v.schemaVersion!==1||!Array.isArray(v.items))add('INVALID_'+name.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const ids=new Set();for(const x of items){if(!obj(x)||!str(x[key])||ids.has(x[key]))add('INVALID_OR_DUPLICATE_'+label.toUpperCase()+'_ID',String(x?.[key]));else ids.add(x[key]);}return ids;};
 const sourceIds=unique(sources.items,'evidenceId','source_evidence'),derivedIds=unique(derived.items,'evidenceId','derived_evidence'),approvalIds=unique(approvals.items,'approvalId','approval');
 const sourceById=new Map(sources.items.filter(obj).map(x=>[x.evidenceId,x]));
 const derivedById=new Map(derived.items.filter(obj).map(x=>[x.evidenceId,x]));
 const approvalByDerived=new Map(approvals.items.filter(obj).map(x=>[x.derivedEvidenceId,x]));
 if(!sources.items.length||!derived.items.length||!approvals.items.length)add('EMPTY_LINEAGE_REGISTER','All three registers must contain evidence.');
 for(const s of sources.items){if(!obj(s)||!sourceIds.has(s.evidenceId))continue;
  if(!str(s.system)||!str(s.recordType)||!sha(s.contentDigest)||!str(s.owner)||!date(s.capturedAt)||Date.parse(s.capturedAt)>now)add('SOURCE_EVIDENCE_PROVENANCE_INVALID',s.evidenceId);
  if(s.immutable!==true||s.readOnly!==true||!str(s.storageRef))add('SOURCE_CUSTODY_NOT_ATTESTED',s.evidenceId);
 }
 for(const d of derived.items){if(!obj(d)||!derivedIds.has(d.evidenceId))continue;
  const source=sourceById.get(d.parentEvidenceId);
  if(!source)add('LINEAGE_PARENT_MISSING',d.evidenceId);
  else if(d.parentDigest!==source.contentDigest)add('LINEAGE_PARENT_DIGEST_MISMATCH',d.evidenceId);
  if(!str(d.transformation)||!str(d.transformedBy)||!sha(d.contentDigest)||!date(d.createdAt)||Date.parse(d.createdAt)>now)add('DERIVED_EVIDENCE_PROVENANCE_INVALID',d.evidenceId);
  if(d.immutable!==true||d.readOnly!==true||!str(d.storageRef))add('DERIVED_CUSTODY_NOT_ATTESTED',d.evidenceId);
  const a=approvalByDerived.get(d.evidenceId);
  if(!a)add('LINEAGE_APPROVAL_MISSING',d.evidenceId);
  else{
   if(a.contentDigest!==d.contentDigest||!sha(a.approvalDigest)||!str(a.evidenceRef))add('APPROVAL_NOT_BOUND_TO_DERIVED_EVIDENCE',d.evidenceId);
   if(a.approved!==true||!str(a.approver)||a.approver===d.transformedBy||!date(a.approvedAt)||Date.parse(a.approvedAt)>now)add('APPROVAL_INVALID_OR_NOT_INDEPENDENT',d.evidenceId);
   if(now-Date.parse(a.approvedAt)>180*86400000)add('APPROVAL_STALE',d.evidenceId);
  }
 }
 for(const a of approvals.items)if(obj(a)&&!derivedIds.has(a.derivedEvidenceId))add('ORPHAN_LINEAGE_APPROVAL',a.approvalId);
 const parentCounts=new Map();for(const d of derived.items)if(obj(d)&&sourceIds.has(d.parentEvidenceId))parentCounts.set(d.parentEvidenceId,(parentCounts.get(d.parentEvidenceId)||0)+1);
 if(sources.missingCount!==0||derived.missingCount!==0||approvals.missingCount!==0||sources.mutated!==false||derived.mutated!==false||approvals.mutated!==false)add('REGISTER_COMPLETENESS_OR_READ_ONLY_FAILED','Missing counts must be zero and all registers explicitly read-only.');
 if(sources.exported!==false||derived.exported!==false||approvals.exported!==false)add('UNAUTHORIZED_EVIDENCE_EXPORT_ATTESTATION','Export flags must explicitly be false.');
 return {status:errors.length?FAIL:PASS,errors,summary:{sourceEvidence:sourceIds.size,derivedEvidence:derivedIds.size,approvals:approvalIds.size,linkedParents:parentCounts.size,readOnly:true},authority:{auditOnly:true,registersMutated:false,evidenceExported:false,approvalChanged:false,productionWritten:false,runtimeMutationAllowed:false}};
}
function selfTest(){
 const now=Date.now(),base={sources:{schemaVersion:1,missingCount:0,mutated:false,exported:false,items:[{evidenceId:'S1',system:'audit-store',recordType:'control-test',contentDigest:'a'.repeat(64),owner:'source-owner',capturedAt:new Date(now-86400000).toISOString(),immutable:true,readOnly:true,storageRef:'vault/S1'}]},derived:{schemaVersion:1,missingCount:0,mutated:false,exported:false,items:[{evidenceId:'D1',parentEvidenceId:'S1',parentDigest:'a'.repeat(64),transformation:'normalized-report',transformedBy:'analyst',contentDigest:'b'.repeat(64),createdAt:new Date(now-43200000).toISOString(),immutable:true,readOnly:true,storageRef:'vault/D1'}]},approvals:{schemaVersion:1,missingCount:0,mutated:false,exported:false,items:[{approvalId:'A1',derivedEvidenceId:'D1',contentDigest:'b'.repeat(64),approvalDigest:'c'.repeat(64),evidenceRef:'vault/A1',approved:true,approver:'independent-reviewer',approvedAt:new Date(now-36000000).toISOString()}]}};
 const cases=[
 ['valid lineage',x=>x.status===PASS,base],
 ['missing parent',x=>x.errors.some(e=>e.code==='LINEAGE_PARENT_MISSING'),{...base,derived:{...base.derived,items:base.derived.items.map(d=>({...d,parentEvidenceId:'S-missing'}))}}],
 ['parent digest mismatch',x=>x.errors.some(e=>e.code==='LINEAGE_PARENT_DIGEST_MISMATCH'),{...base,derived:{...base.derived,items:base.derived.items.map(d=>({...d,parentDigest:'d'.repeat(64)}))}}],
 ['approval digest mismatch',x=>x.errors.some(e=>e.code==='APPROVAL_NOT_BOUND_TO_DERIVED_EVIDENCE'),{...base,approvals:{...base.approvals,items:base.approvals.items.map(a=>({...a,contentDigest:'d'.repeat(64)}))}}],
 ['self approval',x=>x.errors.some(e=>e.code==='APPROVAL_INVALID_OR_NOT_INDEPENDENT'),{...base,approvals:{...base.approvals,items:base.approvals.items.map(a=>({...a,approver:'analyst'}))}}],
 ['stale approval',x=>x.errors.some(e=>e.code==='APPROVAL_STALE'),{...base,approvals:{...base.approvals,items:base.approvals.items.map(a=>({...a,approvedAt:new Date(now-181*86400000).toISOString()}))}}],
 ['duplicate source ID',x=>x.errors.some(e=>e.code==='INVALID_OR_DUPLICATE_SOURCE_EVIDENCE_ID'),{...base,sources:{...base.sources,items:[...base.sources.items,{...base.sources.items[0]}]}}],
 ['register mutation',x=>x.errors.some(e=>e.code==='REGISTER_COMPLETENESS_OR_READ_ONLY_FAILED'),{...base,derived:{...base.derived,mutated:true}}]
 ];
 let failed=0;for(const [name,check,input]of cases){const ok=check(evaluate(input));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\n');if(!ok)failed++;}
 process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\n':'SELF_TEST_PASS\n');return failed?1:0;
}
const args=process.argv.slice(2),value=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const sp=value('sources'),dp=value('derived'),ap=value('approvals'),out=value('out');if(!sp||!dp||!ap||!out){process.stderr.write('Usage: --sources <json> --derived <json> --approvals <json> --out <report.json>\n');process.exitCode=2;}else try{for(const p of [sp,dp,ap,out])if(!inside(p))throw Error('Path escapes repository: '+p);const report=evaluate({sources:JSON.parse(fs.readFileSync(path.resolve(ROOT,sp),'utf8')),derived:JSON.parse(fs.readFileSync(path.resolve(ROOT,dp),'utf8')),approvals:JSON.parse(fs.readFileSync(path.resolve(ROOT,ap),'utf8'))});fs.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\n');process.stdout.write(report.status+'\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\n');process.exitCode=2;}}
