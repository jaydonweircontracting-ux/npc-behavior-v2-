#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({policy,controls={},evidence={},tests={},now=Date.now()}){
 const p=obj(policy),clauses=arr(p.requirements),cs=arr(controls.controls),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('policy_register_is_versioned_fresh_and_read_only',p.schemaVersion===1&&txt(p.policyId)&&txt(p.revision)&&Number.isFinite(Date.parse(p.effectiveAt))&&Date.parse(p.effectiveAt)<=now&&(!p.expiresAt||Number.isFinite(Date.parse(p.expiresAt))&&Date.parse(p.expiresAt)>now)&&p.readOnlyAttested===true&&p.policyMutated===false&&controls.mutated===false&&evidence.mutated===false&&tests.mutated===false,{policyId:p.policyId??null,revision:p.revision??null});
 add('policy_requirements_are_present_and_unique',clauses.length>0&&clauses.every(x=>txt(obj(x).requirementId)&&txt(obj(x).clauseRef)&&obj(x).status==='ACTIVE')&&new Set(clauses.map(x=>obj(x).requirementId)).size===clauses.length,{count:clauses.length});
 add('control_register_is_versioned_and_unique',controls.schemaVersion===1&&txt(controls.revision)&&cs.length>0&&cs.every(x=>txt(obj(x).controlId)&&obj(x).status==='ACTIVE')&&new Set(cs.map(x=>obj(x).controlId)).size===cs.length,{count:cs.length});
 const clauseIds=new Set(clauses.map(x=>obj(x).requirementId)),controlIds=new Set(cs.map(x=>obj(x).controlId));
 const edges=arr(p.traceability);
 add('traceability_edges_are_unique_and_well_formed',edges.length>0&&edges.every(x=>txt(obj(x).requirementId)&&txt(obj(x).controlId)&&clauseIds.has(obj(x).requirementId)&&controlIds.has(obj(x).controlId))&&new Set(edges.map(x=>obj(x).requirementId+'|'+obj(x).controlId)).size===edges.length,{edgeCount:edges.length});
 for(const c of clauses){
  const x=obj(c),id=String(x.requirementId??'unknown'),linked=edges.filter(e=>obj(e).requirementId===x.requirementId);
  add('requirement_'+id+'_has_enforceable_control',linked.length>0&&linked.every(e=>{const control=cs.find(v=>obj(v).controlId===obj(e).controlId);return txt(obj(control).owner)&&txt(obj(control).enforcementMechanism)&&obj(control).enforceable===true;}),{linkedControls:linked.map(e=>obj(e).controlId)});
 }
 for(const c of cs){
  const x=obj(c),id=String(x.controlId??'unknown'),linked=edges.filter(e=>obj(e).controlId===x.controlId);
  add('control_'+id+'_has_current_policy_authority',linked.length>0&&linked.every(e=>{const clause=clauses.find(v=>obj(v).requirementId===obj(e).requirementId);return obj(clause).status==='ACTIVE'&&(!obj(e).policyRevision||obj(e).policyRevision===p.revision);}),{linkedRequirements:linked.map(e=>obj(e).requirementId)});
  const ev=obj(evidence[id]),test=obj(tests[id]);
  add('control_'+id+'_has_current_verifiable_evidence',txt(ev.evidenceRef)&&sha(ev.sha256)&&ev.verified===true&&ev.controlId===x.controlId&&ev.policyRevision===p.revision&&Number.isFinite(Date.parse(ev.capturedAt))&&Date.parse(ev.capturedAt)<=now&&now-Date.parse(ev.capturedAt)<=Number(x.evidenceMaxAgeDays??30)*86400000,{evidenceRef:ev.evidenceRef??null,capturedAt:ev.capturedAt??null});
  add('control_'+id+'_has_passing_test_coverage',txt(test.testId)&&test.controlId===x.controlId&&test.policyRevision===p.revision&&test.result==='PASS'&&test.executed===true&&Number.isFinite(Date.parse(test.executedAt))&&Date.parse(test.executedAt)<=now&&sha(test.evidenceSha256)&&test.evidenceSha256===ev.sha256,{testId:test.testId??null,result:test.result??null});
 }
 const superseded=arr(p.supersededReferences),obsolete=arr(p.obsoleteReferences);
 add('superseded_policy_references_are_resolved',superseded.every(x=>txt(obj(x).reference)&&txt(obj(x).replacement)&&obj(x).resolved===true)&&obsolete.every(x=>txt(obj(x).reference)&&obj(x).retired===true),{superseded:superseded.length,obsolete:obsolete.length});
 add('no_requirements_or_controls_are_omitted',p.omittedRequirementCount===0&&arr(p.omittedRequirementIds).length===0&&controls.omittedControlCount===0&&arr(controls.omittedControlIds).length===0,{omittedRequirements:p.omittedRequirementIds??[],omittedControls:controls.omittedControlIds??[]});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_POLICY_CONTROL_TRACEABILITY_VERIFIED_READ_ONLY':'GOVERNANCE_POLICY_CONTROL_TRACEABILITY_BLOCKED',generatedAt:new Date(now).toISOString(),policyId:p.policyId??null,requirementsChecked:clauses.length,controlsChecked:cs.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,policyMutated:false,controlsMutated:false,evidenceMutated:false,testsMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),policy={schemaVersion:1,policyId:'POL-206',revision:'r4',effectiveAt:new Date(now-86400000).toISOString(),readOnlyAttested:true,policyMutated:false,requirements:[{requirementId:'R1',clauseRef:'4.2',status:'ACTIVE'}],traceability:[{requirementId:'R1',controlId:'C1',policyRevision:'r4'}],supersededReferences:[{reference:'POL-OLD',replacement:'POL-206',resolved:true}],obsoleteReferences:[{reference:'old-clause',retired:true}],omittedRequirementCount:0,omittedRequirementIds:[]};
 const controls={schemaVersion:1,revision:'c7',mutated:false,controls:[{controlId:'C1',status:'ACTIVE',owner:'team-a',enforcementMechanism:'mandatory gate',enforceable:true,evidenceMaxAgeDays:30}],omittedControlCount:0,omittedControlIds:[]};
 const evidence={mutated:false,C1:{evidenceRef:'evidence/c1.json',sha256:'a'.repeat(64),verified:true,controlId:'C1',policyRevision:'r4',capturedAt:new Date(now-1000).toISOString()}};
 const tests={mutated:false,C1:{testId:'T1',controlId:'C1',policyRevision:'r4',result:'PASS',executed:true,executedAt:new Date(now-1000).toISOString(),evidenceSha256:'a'.repeat(64)}};
 const base={policy,controls,evidence,tests,now},good=evaluate(base);
 const noControl=evaluate({...base,policy:{...policy,traceability:[]}});
 const unauthorized=evaluate({...base,policy:{...policy,traceability:[{requirementId:'R1',controlId:'C-UNKNOWN'}]}});
 const stale=evaluate({...base,policy:{...policy,revision:'r5'}});
 const oldEvidence=evaluate({...base,evidence:{mutated:false,C1:{...evidence.C1,sha256:'b'.repeat(64)}}});
 const failedTest=evaluate({...base,tests:{mutated:false,C1:{...tests.C1,result:'FAIL'}}});
 const obsolete=evaluate({...base,policy:{...policy,obsoleteReferences:[{reference:'retired-policy',retired:false}]}});
 const omission=evaluate({...base,controls:{...controls,omittedControlCount:1,omittedControlIds:['C2']}});
 const mutation=evaluate({...base,policy:{...policy,policyMutated:true}});
 const negatives=[noControl,unauthorized,stale,oldEvidence,failedTest,obsolete,omission,mutation];
 const pass=good.status==='GOVERNANCE_POLICY_CONTROL_TRACEABILITY_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_POLICY_CONTROL_TRACEABILITY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.policy||!args.controls||!args.evidence||!args.tests||!args.out){console.error('Usage: node scripts/phase206-governance-policy-control-traceability-audit.mjs --policy <policy.json> --controls <controls.json> --evidence <evidence.json> --tests <tests.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['policy','controls','evidence','tests','out'].map(k=>path.resolve(ROOT,String(args[k])));
 if(paths.some(p=>!inside(ROOT,p)))throw new Error('path_outside_repository');
 const [policy,controls,evidence,tests]=await Promise.all(paths.slice(0,4).map(read));
 const report=evaluate({policy,controls,evidence,tests});
 await fs.mkdir(path.dirname(paths[4]),{recursive:true});await fs.writeFile(paths[4],JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_POLICY_CONTROL_TRACEABILITY_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_POLICY_CONTROL_TRACEABILITY_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
