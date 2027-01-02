#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({assessment,evidence={},now=Date.now()}){
 const a=obj(assessment),controls=arr(a.controls),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('assessment_is_versioned_fresh_and_read_only',a.schemaVersion===1&&txt(a.assessmentId)&&a.readOnlyAttested===true&&Number.isFinite(Date.parse(a.reviewedAt))&&Date.parse(a.reviewedAt)<=now&&now-Date.parse(a.reviewedAt)<=30*86400000&&a.controlsMutated===false&&a.evidenceMutated===false&&a.productionWritePerformed===false&&a.runtimeMutationPerformed===false,{assessmentId:a.assessmentId??null,reviewedAt:a.reviewedAt??null});
 add('control_ids_are_unique_and_assessments_nonempty',controls.length>0&&controls.every(c=>txt(obj(c).controlId))&&new Set(controls.map(c=>obj(c).controlId)).size===controls.length,{controlCount:controls.length});
 for(const raw of controls){
  const c=obj(raw),id=String(c.controlId??'unknown'),observed=obj(evidence[c.evidenceId]);
  add('control_'+id+'_has_measurable_success_criteria',txt(c.metric)&&typeof c.threshold==='number'&&Number.isFinite(c.threshold)&&txt(c.operator)&&['gte','lte','eq','gt','lt'].includes(c.operator),{metric:c.metric??null,threshold:c.threshold??null,operator:c.operator??null});
  add('control_'+id+'_has_evidence_binding',txt(c.evidenceId)&&txt(c.evidenceRef)&&sha(c.expectedSha256)&&Number.isFinite(Date.parse(c.observedAt)),{evidenceId:c.evidenceId??null,evidenceRef:c.evidenceRef??null});
  add('control_'+id+'_evidence_is_fresh_and_intact',sha(observed.sha256)&&observed.sha256===c.expectedSha256&&observed.complete===true&&observed.truncated===false&&observed.superseded===false&&Number.isFinite(Date.parse(observed.modifiedAt))&&Date.parse(observed.modifiedAt)<=now&&now-Date.parse(observed.modifiedAt)<=Number(c.maxAgeHours)*3600000&&Number(c.maxAgeHours)>0,{evidenceId:c.evidenceId??null,modifiedAt:observed.modifiedAt??null});
  const value=Number(observed.metricValue),threshold=Number(c.threshold),op=c.operator;
  const outcome=op==='gte'?value>=threshold:op==='lte'?value<=threshold:op==='eq'?value===threshold:op==='gt'?value>threshold:op==='lt'?value<threshold:false;
  add('control_'+id+'_outcome_matches_declared_effectiveness',Number.isFinite(value)&&outcome&&c.effectivenessClaim==='EFFECTIVE'&&observed.effectivenessClaim==='EFFECTIVE',{metricValue:observed.metricValue??null,threshold:c.threshold??null,operator:op??null,claim:c.effectivenessClaim??null,observedClaim:observed.effectivenessClaim??null});
  add('control_'+id+'_evidence_has_provenance',txt(c.sourceOwner)&&txt(c.sourceSystem)&&observed.sourceOwner===c.sourceOwner&&observed.sourceSystem===c.sourceSystem&&observed.immutableSource===true,{sourceOwner:observed.sourceOwner??null,sourceSystem:observed.sourceSystem??null});
 }
 const ids=new Set(controls.map(c=>obj(c).evidenceId));
 add('no_unreferenced_or_omitted_evidence',arr(a.omittedEvidenceIds).length===0&&arr(a.unreferencedEvidenceIds).length===0&&a.omittedEvidenceCount===0,{omittedEvidenceIds:a.omittedEvidenceIds??[],unreferencedEvidenceIds:a.unreferencedEvidenceIds??[]});
 add('evidence_identifiers_are_unique',controls.every(c=>txt(obj(c).evidenceId))&&ids.size===controls.length,{evidenceIds:controls.map(c=>obj(c).evidenceId??null)});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_CONTROL_EFFECTIVENESS_VERIFIED_READ_ONLY':'GOVERNANCE_CONTROL_EFFECTIVENESS_BLOCKED',generatedAt:new Date(now).toISOString(),assessmentId:a.assessmentId??null,controlsChecked:controls.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,controlsMutated:false,evidenceMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),control={controlId:'C-1',metric:'availability_pct',threshold:99,operator:'gte',effectivenessClaim:'EFFECTIVE',evidenceId:'EV-1',evidenceRef:'evidence/availability.json',expectedSha256:'a'.repeat(64),observedAt:new Date(now-1000).toISOString(),maxAgeHours:48,sourceOwner:'ops',sourceSystem:'monitor'};
 const assessment={schemaVersion:1,assessmentId:'EFF-200',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,controls:[control],omittedEvidenceIds:[],unreferencedEvidenceIds:[],omittedEvidenceCount:0,controlsMutated:false,evidenceMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const actual={'EV-1':{sha256:'a'.repeat(64),modifiedAt:new Date(now-1000).toISOString(),complete:true,truncated:false,superseded:false,metricValue:99.5,effectivenessClaim:'EFFECTIVE',sourceOwner:'ops',sourceSystem:'monitor',immutableSource:true}};
 const base={assessment,evidence:actual,now},good=evaluate(base);
 const stale=evaluate({...base,evidence:{'EV-1':{...actual['EV-1'],modifiedAt:new Date(now-100*3600000).toISOString()}}});
 const digestMismatch=evaluate({...base,evidence:{'EV-1':{...actual['EV-1'],sha256:'0'.repeat(64)}}});
 const failedMetric=evaluate({...base,evidence:{'EV-1':{...actual['EV-1'],metricValue:80}}});
 const unsupported=evaluate({...base,evidence:{'EV-1':{...actual['EV-1'],sourceOwner:'unknown'}}});
 const noCriteria=evaluate({...base,assessment:{...assessment,controls:[{...control,threshold:null}]}});
 const mutation=evaluate({...base,assessment:{...assessment,evidenceMutated:true}});
 const pass=good.status==='GOVERNANCE_CONTROL_EFFECTIVENESS_VERIFIED_READ_ONLY'&&[stale,digestMismatch,failedMetric,unsupported,noCriteria,mutation].every(x=>x.status==='GOVERNANCE_CONTROL_EFFECTIVENESS_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[stale,digestMismatch,failedMetric,unsupported,noCriteria,mutation].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.assessment||!args.evidence||!args.out){console.error('Usage: node scripts/phase200-governance-control-effectiveness-audit.mjs --assessment <assessment.json> --evidence <evidence.json> --out <report.json>');process.exitCode=2;return;}
 const ap=path.resolve(ROOT,String(args.assessment)),ep=path.resolve(ROOT,String(args.evidence)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,ap)||!inside(ROOT,ep)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({assessment:await read(ap),evidence:await read(ep)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_CONTROL_EFFECTIVENESS_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_CONTROL_EFFECTIVENESS_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
