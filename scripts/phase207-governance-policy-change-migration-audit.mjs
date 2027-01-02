#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({current,previous,impact={},migration={},now=Date.now()}){
 const c=obj(current),p=obj(previous),i=obj(impact),m=obj(migration),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('policy_versions_are_ordered_and_immutable',c.schemaVersion===1&&p.schemaVersion===1&&txt(c.policyId)&&c.policyId===p.policyId&&txt(c.revision)&&txt(p.revision)&&c.revision!==p.revision&&Number.isFinite(Date.parse(p.effectiveAt))&&Number.isFinite(Date.parse(c.effectiveAt))&&Date.parse(c.effectiveAt)>Date.parse(p.effectiveAt)&&c.readOnlyAttested===true&&p.readOnlyAttested===true&&c.mutated===false&&p.mutated===false,{currentRevision:c.revision??null,previousRevision:p.revision??null});
 const oldReq=arr(p.requirements),newReq=arr(c.requirements),oldIds=new Set(oldReq.map(x=>obj(x).requirementId)),newIds=new Set(newReq.map(x=>obj(x).requirementId));
 add('requirement_identifiers_and_content_digests_are_valid',oldReq.length>0&&newReq.length>0&&oldReq.every(x=>txt(obj(x).requirementId)&&sha(obj(x).contentDigest))&&newReq.every(x=>txt(obj(x).requirementId)&&sha(obj(x).contentDigest))&&oldIds.size===oldReq.length&&newIds.size===newReq.length,{previousCount:oldReq.length,currentCount:newReq.length});
 const removed=[...oldIds].filter(id=>!newIds.has(id)),added=[...newIds].filter(id=>!oldIds.has(id));
 const declaredRemoved=arr(i.removedRequirementIds),declaredAdded=arr(i.addedRequirementIds);
 add('policy_change_impact_inventory_is_complete',new Set(declaredRemoved).size===declaredRemoved.length&&new Set(declaredAdded).size===declaredAdded.length&&removed.every(id=>declaredRemoved.includes(id))&&added.every(id=>declaredAdded.includes(id))&&declaredRemoved.every(id=>removed.includes(id))&&declaredAdded.every(id=>added.includes(id)),{removed,declaredRemoved,added,declaredAdded});
 const controlMap=obj(i.requirementControlImpact),testMap=obj(i.requirementTestImpact),evidenceMap=obj(i.requirementEvidenceImpact);
 for(const id of [...removed,...added,...[...oldIds].filter(x=>newIds.has(x))]){
  const changed=removed.includes(id)||added.includes(id)||obj(newReq.find(x=>obj(x).requirementId===id)).contentDigest!==obj(oldReq.find(x=>obj(x).requirementId===id)).contentDigest;
  if(!changed)continue;
  const ci=obj(controlMap[id]),ti=obj(testMap[id]),ei=obj(evidenceMap[id]);
  add('requirement_'+id+'_has_control_impact_assessment',txt(ci.assessmentRef)&&sha(ci.assessmentSha256)&&ci.assessed===true&&Array.isArray(ci.affectedControlIds)&&ci.affectedControlIds.every(txt),{assessmentRef:ci.assessmentRef??null});
  add('requirement_'+id+'_has_test_impact_assessment',txt(ti.assessmentRef)&&sha(ti.assessmentSha256)&&ti.assessed===true&&Array.isArray(ti.affectedTestIds)&&ti.affectedTestIds.every(txt),{assessmentRef:ti.assessmentRef??null});
  add('requirement_'+id+'_has_evidence_impact_assessment',txt(ei.assessmentRef)&&sha(ei.assessmentSha256)&&ei.assessed===true&&Array.isArray(ei.affectedEvidenceIds)&&ei.affectedEvidenceIds.every(txt),{assessmentRef:ei.assessmentRef??null});
 }
 const requiredMigrations=arr(m.requiredMigrations),migrations=arr(m.migrations),migrationIds=new Set(migrations.map(x=>obj(x).migrationId));
 add('migration_records_are_complete_and_unique',m.schemaVersion===1&&requiredMigrations.length>=0&&migrations.every(x=>txt(obj(x).migrationId)&&txt(obj(x).fromRevision)&&txt(obj(x).toRevision)&&txt(obj(x).owner)&&txt(obj(x).status))&&migrationIds.size===migrations.length&&requiredMigrations.every(id=>migrationIds.has(id)),{required:requiredMigrations,available:[...migrationIds]});
 for(const raw of migrations){
  const x=obj(raw),id=String(x.migrationId??'unknown'),o=obj(obj(m.observed)[id]);
  add('migration_'+id+'_is_revision_bound_and_verified',x.fromRevision===p.revision&&x.toRevision===c.revision&&x.status==='COMPLETE'&&txt(x.planRef)&&sha(x.planSha256)&&o.completed===true&&o.fromRevision===x.fromRevision&&o.toRevision===x.toRevision&&sha(o.resultSha256)&&o.resultSha256===x.resultSha256&&txt(o.verifier)&&o.verifier!==x.owner,{status:x.status??null,verifier:o.verifier??null});
  add('migration_'+id+'_preserves_rollback_and_compatibility',txt(x.rollbackRef)&&sha(x.rollbackSha256)&&o.rollbackVerified===true&&o.compatibilityVerified===true&&o.dataLossDetected===false,{rollbackRef:x.rollbackRef??null,compatibilityVerified:o.compatibilityVerified??null});
 }
 add('superseded_references_and_deprecations_are_resolved',arr(c.supersededReferences).every(x=>txt(obj(x).reference)&&txt(obj(x).replacement)&&obj(x).resolved===true)&&arr(c.deprecations).every(x=>txt(obj(x).reference)&&Number.isFinite(Date.parse(obj(x).sunsetAt))&&Date.parse(obj(x).sunsetAt)>now&&txt(obj(x).replacement)),{superseded:arr(c.supersededReferences).length,deprecations:arr(c.deprecations).length});
 add('change_package_is_complete_and_read_only',i.missingImpactCount===0&&arr(i.missingImpactIds).length===0&&m.missingMigrationCount===0&&arr(m.missingMigrationIds).length===0&&i.mutated===false&&m.mutated===false&&c.mutated===false&&p.mutated===false,{missingImpact:i.missingImpactIds??[],missingMigrations:m.missingMigrationIds??[]});
 add('all_declared_sha256_digests_are_well_formed',oldReq.every(x=>sha(obj(x).contentDigest))&&newReq.every(x=>sha(obj(x).contentDigest))&&Object.values(controlMap).every(x=>sha(obj(x).assessmentSha256))&&Object.values(testMap).every(x=>sha(obj(x).assessmentSha256))&&Object.values(evidenceMap).every(x=>sha(obj(x).assessmentSha256))&&migrations.every(x=>sha(obj(x).planSha256)&&sha(obj(x).resultSha256)&&sha(obj(x).rollbackSha256))&&Object.values(obj(m.observed)).every(x=>sha(obj(x).resultSha256)),{digestValidation:'strict-64-hex'});\n const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_POLICY_CHANGE_MIGRATION_VERIFIED_READ_ONLY':'GOVERNANCE_POLICY_CHANGE_MIGRATION_BLOCKED',generatedAt:new Date(now).toISOString(),policyId:c.policyId??null,fromRevision:p.revision??null,toRevision:c.revision??null,requirementsChanged:removed.length+added.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,policyMutated:false,impactMutated:false,migrationMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),previous={schemaVersion:1,policyId:'POL-207',revision:'r1',effectiveAt:new Date(now-10*86400000).toISOString(),readOnlyAttested:true,mutated:false,requirements:[{requirementId:'R1',contentDigest:'a'.repeat(64)},{requirementId:'R2',contentDigest:'b'.repeat(64)}]};
 const current={schemaVersion:1,policyId:'POL-207',revision:'r2',effectiveAt:new Date(now-86400000).toISOString(),readOnlyAttested:true,mutated:false,requirements:[{requirementId:'R1',contentDigest:'c'.repeat(64)},{requirementId:'R3',contentDigest:'d'.repeat(64)}],supersededReferences:[{reference:'old',replacement:'new',resolved:true}],deprecations:[]};
 const assessment={assessmentRef:'impact/R.json',assessmentSha256:'e'.repeat(64),assessed:true,affectedControlIds:['C1']},testAssessment={...assessment,affectedTestIds:['T1']},evidenceAssessment={...assessment,affectedEvidenceIds:['E1']};
 const impact={removedRequirementIds:['R2'],addedRequirementIds:['R3'],requirementControlImpact:{R1:assessment,R2:assessment,R3:assessment},requirementTestImpact:{R1:testAssessment,R2:testAssessment,R3:testAssessment},requirementEvidenceImpact:{R1:evidenceAssessment,R2:evidenceAssessment,R3:evidenceAssessment},missingImpactCount:0,missingImpactIds:[],mutated:false};
 const migration={schemaVersion:1,requiredMigrations:['M1'],missingMigrationCount:0,missingMigrationIds:[],mutated:false,migrations:[{migrationId:'M1',fromRevision:'r1',toRevision:'r2',owner:'team-a',status:'COMPLETE',planRef:'migration/plan.json',planSha256:'f'.repeat(64),resultSha256:'1'.repeat(64),rollbackRef:'migration/rollback.json',rollbackSha256:'2'.repeat(64)}],observed:{M1:{completed:true,fromRevision:'r1',toRevision:'r2',resultSha256:'1'.repeat(64),verifier:'independent-reviewer',rollbackVerified:true,compatibilityVerified:true,dataLossDetected:false}}};
 const base={current,previous,impact,migration,now},good=evaluate(base);
 const missingImpact=evaluate({...base,impact:{...impact,removedRequirementIds:[]}});
 const badDigest=evaluate({...base,current:{...current,requirements:[{requirementId:'R1',contentDigest:'not-a-sha'},{requirementId:'R3',contentDigest:'d'.repeat(64)}]}});
 const missingMigration=evaluate({...base,migration:{...migration,requiredMigrations:['M1','M2']}});
 const selfVerify=evaluate({...base,migration:{...migration,observed:{M1:{...migration.observed.M1,verifier:'team-a'}}}});
 const rollback=evaluate({...base,migration:{...migration,observed:{M1:{...migration.observed.M1,rollbackVerified:false}}}});
 const mutation=evaluate({...base,impact:{...impact,mutated:true}});
 const obsolete=evaluate({...base,current:{...current,supersededReferences:[{reference:'legacy',replacement:'r2',resolved:false}]}});
 const negatives=[missingImpact,badDigest,missingMigration,selfVerify,rollback,mutation,obsolete];
 const pass=good.status==='GOVERNANCE_POLICY_CHANGE_MIGRATION_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_POLICY_CHANGE_MIGRATION_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.current||!args.previous||!args.impact||!args.migration||!args.out){console.error('Usage: node scripts/phase207-governance-policy-change-migration-audit.mjs --current <current.json> --previous <previous.json> --impact <impact.json> --migration <migration.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['current','previous','impact','migration','out'].map(k=>path.resolve(ROOT,String(args[k])));
 if(paths.some(p=>!inside(ROOT,p)))throw new Error('path_outside_repository');
 const [current,previous,impact,migration]=await Promise.all(paths.slice(0,4).map(read));
 const report=evaluate({current,previous,impact,migration});
 await fs.mkdir(path.dirname(paths[4]),{recursive:true});await fs.writeFile(paths[4],JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_POLICY_CHANGE_MIGRATION_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_POLICY_CHANGE_MIGRATION_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
