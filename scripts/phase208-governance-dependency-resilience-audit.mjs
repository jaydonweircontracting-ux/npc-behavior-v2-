#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({register,observed={},now=Date.now()}){
 const r=obj(register),nodes=arr(r.controls),edges=arr(r.dependencies),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 const ids=nodes.map(x=>obj(x).controlId),known=new Set(ids);
 add('dependency_register_is_versioned_fresh_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&Number.isFinite(Date.parse(r.reviewedAt))&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000&&r.readOnlyAttested===true&&r.registerMutated===false&&observed.mutated===false,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('control_nodes_and_dependency_edges_are_unique_and_valid',nodes.length>0&&ids.every(txt)&&known.size===ids.length&&edges.every(e=>txt(obj(e).fromControlId)&&txt(obj(e).toControlId)&&obj(e).fromControlId!==obj(e).toControlId&&known.has(obj(e).fromControlId)&&known.has(obj(e).toControlId))&&new Set(edges.map(e=>obj(e).fromControlId+'|'+obj(e).toControlId)).size===edges.length,{controls:nodes.length,dependencies:edges.length});
 const indegree=new Map(ids.map(id=>[id,0])),out=new Map(ids.map(id=>[id,[]]));
 for(const e of edges){const x=obj(e);if(known.has(x.fromControlId)&&known.has(x.toControlId)){out.get(x.fromControlId).push(x.toControlId);indegree.set(x.toControlId,(indegree.get(x.toControlId)||0)+1);}}
 const queue=[...indegree].filter(([,n])=>n===0).map(([id])=>id);let visited=0;
 while(queue.length){const id=queue.shift();visited++;for(const next of out.get(id)||[]){indegree.set(next,indegree.get(next)-1);if(indegree.get(next)===0)queue.push(next);}}
 add('dependency_graph_is_acyclic',visited===nodes.length,{visited,total:nodes.length});
 for(const raw of nodes){
  const n=obj(raw),id=String(n.controlId??'unknown'),deps=edges.filter(e=>obj(e).toControlId===n.controlId),dependents=edges.filter(e=>obj(e).fromControlId===n.controlId),o=obj(observed[id]);
  add('control_'+id+'_has_dependency_ownership_and_health',deps.every(e=>txt(obj(e).dependencyOwner)&&txt(obj(e).criticality)&&['LOW','MEDIUM','HIGH','CRITICAL'].includes(obj(e).criticality))&&o.dependenciesChecked===true&&o.unavailableDependencyCount===0,{dependencyCount:deps.length,unavailable:o.unavailableDependencyCount??null});
  const critical=n.criticality==='HIGH'||n.criticality==='CRITICAL';
  add('control_'+id+'_criticality_has_resilience_plan',!critical||(txt(n.fallbackControlId)&&known.has(n.fallbackControlId)&&n.fallbackControlId!==n.controlId&&o.fallbackTested===true&&o.fallbackAvailable===true&&sha(o.fallbackEvidenceSha256)),{criticality:n.criticality??null,fallbackControlId:n.fallbackControlId??null});
  add('control_'+id+'_single_point_risk_is_explicitly_mitigated',dependents.length<2||n.singlePointOfFailureDeclared===true&&txt(n.resiliencePlanRef)&&o.resilienceReviewed===true&&o.residualRiskAccepted===true&&txt(o.riskApprover),{dependentCount:dependents.length,residualRiskAccepted:o.residualRiskAccepted??null});
 }
 add('dependency_inventory_has_no_omissions',r.omittedControlCount===0&&arr(r.omittedControlIds).length===0&&r.omittedDependencyCount===0&&arr(r.omittedDependencyIds).length===0,{omittedControls:r.omittedControlIds??[],omittedDependencies:r.omittedDependencyIds??[]});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_DEPENDENCY_RESILIENCE_VERIFIED_READ_ONLY':'GOVERNANCE_DEPENDENCY_RESILIENCE_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,controlsChecked:nodes.length,dependenciesChecked:edges.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,registerMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),register={schemaVersion:1,registerId:'DEP-208',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,registerMutated:false,controls:[{controlId:'C1',criticality:'CRITICAL',fallbackControlId:'C3'},{controlId:'C2',criticality:'MEDIUM'},{controlId:'C3',criticality:'MEDIUM'}],dependencies:[{fromControlId:'C1',toControlId:'C2',dependencyOwner:'team-b',criticality:'HIGH'}],omittedControlCount:0,omittedControlIds:[],omittedDependencyCount:0,omittedDependencyIds:[]};
 const observed={mutated:false,C1:{dependenciesChecked:true,unavailableDependencyCount:0,fallbackTested:true,fallbackAvailable:true,fallbackEvidenceSha256:'a'.repeat(64),resilienceReviewed:true,residualRiskAccepted:true,riskApprover:'independent-owner'},C2:{dependenciesChecked:true,unavailableDependencyCount:0},C3:{dependenciesChecked:true,unavailableDependencyCount:0}};
 const base={register,observed,now},good=evaluate(base);
 const cycle=evaluate({...base,register:{...register,dependencies:[...register.dependencies,{fromControlId:'C2',toControlId:'C1',dependencyOwner:'team-a',criticality:'HIGH'}]}});
 const fallback=evaluate({...base,observed:{...observed,C1:{...observed.C1,fallbackAvailable:false}}});
 const missingOwner=evaluate({...base,register:{...register,dependencies:[{...register.dependencies[0],dependencyOwner:''}]}});
 const omitted=evaluate({...base,register:{...register,omittedDependencyCount:1,omittedDependencyIds:['D2']}});
 const mutation=evaluate({...base,observed:{...observed,mutated:true}});
 const selfFallback=evaluate({...base,register:{...register,controls:register.controls.map(x=>x.controlId==='C1'?{...x,fallbackControlId:'C1'}:x)}});
 const negatives=[cycle,fallback,missingOwner,omitted,mutation,selfFallback];
 const pass=good.status==='GOVERNANCE_DEPENDENCY_RESILIENCE_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_DEPENDENCY_RESILIENCE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.register||!args.observed||!args.out){console.error('Usage: node scripts/phase208-governance-dependency-resilience-audit.mjs --register <dependencies.json> --observed <health.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['register','observed','out'].map(k=>path.resolve(ROOT,String(args[k])));
 if(paths.some(p=>!inside(ROOT,p)))throw new Error('path_outside_repository');
 const [register,observed]=await Promise.all(paths.slice(0,2).map(read));
 const report=evaluate({register,observed});
 await fs.mkdir(path.dirname(paths[2]),{recursive:true});await fs.writeFile(paths[2],JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_DEPENDENCY_RESILIENCE_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_DEPENDENCY_RESILIENCE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
