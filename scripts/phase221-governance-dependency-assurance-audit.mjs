#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_DEPENDENCY_ASSURANCE_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_DEPENDENCY_ASSURANCE_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const inside=p=>{const q=path.resolve(ROOT,p);return q!==ROOT&&q.startsWith(ROOT+path.sep);};
export function evaluate({inventory,assessments,policy,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [name,value] of [['inventory',inventory],['assessments',assessments],['policy',policy]])if(!obj(value)||value.schemaVersion!==1||!Array.isArray(value.items))add('INVALID_'+name.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const ids=new Set();for(const x of items){if(!obj(x)||!str(x[key])||ids.has(x[key]))add('INVALID_OR_DUPLICATE_'+label.toUpperCase()+'_ID',String(x?.[key]));else ids.add(x[key]);}return ids;};
 const ids=unique(inventory.items,'dependencyId','dependency'),assessmentIds=unique(assessments.items,'assessmentId','assessment');
 const byDependency=new Map(assessments.items.filter(obj).map(a=>[a.dependencyId,a]));
 if(!inventory.items.length||!assessments.items.length)add('EMPTY_DEPENDENCY_EVIDENCE','Inventory and assessments must be populated.');
 for(const d of inventory.items){if(!obj(d)||!ids.has(d.dependencyId))continue;
  if(!str(d.name)||!str(d.version)||!str(d.source)||!sha(d.artifactDigest)||!str(d.owner)||!str(d.criticality))add('INCOMPLETE_DEPENDENCY_PROVENANCE',d.dependencyId);
  if(d.versionPinned!==true||d.transitiveDependenciesDeclared!==true)add('DEPENDENCY_NOT_REPRODUCIBLY_PINNED',d.dependencyId);
  const a=byDependency.get(d.dependencyId);
  if(!a)add('DEPENDENCY_ASSESSMENT_MISSING',d.dependencyId);
  else{
   if(a.artifactDigest!==d.artifactDigest||!sha(a.assessmentDigest)||!str(a.evidenceRef))add('ASSESSMENT_NOT_BOUND_TO_ARTIFACT',d.dependencyId);
   if(!date(a.reviewedAt)||Date.parse(a.reviewedAt)>now||now-Date.parse(a.reviewedAt)>90*86400000)add('DEPENDENCY_REVIEW_STALE',d.dependencyId);
   if(a.knownCriticalVulnerabilities!==0||a.knownHighVulnerabilities!==0||a.unresolvedExploitedVulnerabilities!==0)add('UNACCEPTED_VULNERABILITY_EXPOSURE',d.dependencyId);
   if(a.licenseApproved!==true||!str(a.licenseId)||a.licensePolicyException!==false)add('LICENSE_POLICY_NOT_SATISFIED',d.dependencyId);
   if(a.provenanceVerified!==true||a.signatureVerified!==true||a.sourceIntegrityVerified!==true)add('SUPPLY_CHAIN_PROVENANCE_NOT_VERIFIED',d.dependencyId);
   if(a.independentReviewer!==true||!str(a.reviewer)||a.reviewer===d.owner)add('DEPENDENCY_REVIEW_NOT_INDEPENDENT',d.dependencyId);
  }
 }
 for(const a of assessments.items)if(obj(a)&&!ids.has(a.dependencyId))add('ORPHAN_DEPENDENCY_ASSESSMENT',a.assessmentId);
 if(inventory.missingCount!==0||assessments.missingCount!==0||policy.missingCount!==0||inventory.mutated!==false||assessments.mutated!==false||policy.mutated!==false)add('REGISTER_COMPLETENESS_OR_READ_ONLY_FAILED','Missing counts must be zero and registers explicitly read-only.');
 if(policy.approvedSourceAllowlist!==true||policy.vulnerabilityPolicyCurrent!==true||!sha(policy.policyDigest))add('DEPENDENCY_POLICY_BASELINE_INVALID','Approved source allowlist, current vulnerability policy, and digest are required.');
 return {status:errors.length?FAIL:PASS,errors,summary:{dependencies:ids.size,assessments:assessmentIds.size,readOnly:true},authority:{auditOnly:true,networkAccessed:false,dependenciesChanged:false,productionWritten:false,runtimeMutationAllowed:false}};
}
function selfTest(){
 const now=Date.now(),base={inventory:{schemaVersion:1,missingCount:0,mutated:false,items:[{dependencyId:'D1',name:'runtime-lib',version:'1.2.3',source:'approved-registry',artifactDigest:'a'.repeat(64),owner:'maintainer',criticality:'HIGH',versionPinned:true,transitiveDependenciesDeclared:true}]},assessments:{schemaVersion:1,missingCount:0,mutated:false,items:[{assessmentId:'A1',dependencyId:'D1',artifactDigest:'a'.repeat(64),assessmentDigest:'b'.repeat(64),evidenceRef:'assessments/D1',reviewedAt:new Date(now-86400000).toISOString(),knownCriticalVulnerabilities:0,knownHighVulnerabilities:0,unresolvedExploitedVulnerabilities:0,licenseApproved:true,licenseId:'MIT',licensePolicyException:false,provenanceVerified:true,signatureVerified:true,sourceIntegrityVerified:true,independentReviewer:true,reviewer:'auditor'}]},policy:{schemaVersion:1,items:[],missingCount:0,mutated:false,approvedSourceAllowlist:true,vulnerabilityPolicyCurrent:true,policyDigest:'c'.repeat(64)}};
 const cases=[
 ['valid',x=>x.status===PASS,base],
 ['artifact digest mismatch',x=>x.errors.some(e=>e.code==='ASSESSMENT_NOT_BOUND_TO_ARTIFACT'),{...base,assessments:{...base.assessments,items:base.assessments.items.map(a=>({...a,artifactDigest:'d'.repeat(64)}))}}],
 ['stale review',x=>x.errors.some(e=>e.code==='DEPENDENCY_REVIEW_STALE'),{...base,assessments:{...base.assessments,items:base.assessments.items.map(a=>({...a,reviewedAt:new Date(now-91*86400000).toISOString()}))}}],
 ['critical vulnerability',x=>x.errors.some(e=>e.code==='UNACCEPTED_VULNERABILITY_EXPOSURE'),{...base,assessments:{...base.assessments,items:base.assessments.items.map(a=>({...a,knownCriticalVulnerabilities:1}))}}],
 ['license denied',x=>x.errors.some(e=>e.code==='LICENSE_POLICY_NOT_SATISFIED'),{...base,assessments:{...base.assessments,items:base.assessments.items.map(a=>({...a,licenseApproved:false}))}}],
 ['unverified provenance',x=>x.errors.some(e=>e.code==='SUPPLY_CHAIN_PROVENANCE_NOT_VERIFIED'),{...base,assessments:{...base.assessments,items:base.assessments.items.map(a=>({...a,signatureVerified:false}))}}],
 ['owner self-review',x=>x.errors.some(e=>e.code==='DEPENDENCY_REVIEW_NOT_INDEPENDENT'),{...base,assessments:{...base.assessments,items:base.assessments.items.map(a=>({...a,reviewer:'maintainer'}))}}],
 ['unpinned dependency',x=>x.errors.some(e=>e.code==='DEPENDENCY_NOT_REPRODUCIBLY_PINNED'),{...base,inventory:{...base.inventory,items:base.inventory.items.map(d=>({...d,versionPinned:false}))}}]
 ];
 let failed=0;for(const [name,check,input]of cases){const ok=check(evaluate(input));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\n');if(!ok)failed++;}
 process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\n':'SELF_TEST_PASS\n');return failed?1:0;
}
const args=process.argv.slice(2),value=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const ip=value('inventory'),ap=value('assessments'),pp=value('policy'),out=value('out');if(!ip||!ap||!pp||!out){process.stderr.write('Usage: --inventory <json> --assessments <json> --policy <json> --out <report.json>\n');process.exitCode=2;}else try{for(const p of [ip,ap,pp,out])if(!inside(p))throw Error('Path escapes repository: '+p);const report=evaluate({inventory:JSON.parse(fs.readFileSync(path.resolve(ROOT,ip),'utf8')),assessments:JSON.parse(fs.readFileSync(path.resolve(ROOT,ap),'utf8')),policy:JSON.parse(fs.readFileSync(path.resolve(ROOT,pp),'utf8'))});fs.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\n');process.stdout.write(report.status+'\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\n');process.exitCode=2;}}
