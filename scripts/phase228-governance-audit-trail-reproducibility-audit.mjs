#!/usr/bin/env node
/** Phase228 — Governance Assurance Audit Trail Completeness and Decision Reproducibility. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({decisions,events,artifacts,policy}){
 const errors=[],issues=[];for(const [n,x] of Object.entries({decisions,events,artifacts,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 const artifactsById=new Map();for(const a of arr(artifacts?.items)){if(!a.artifactId||artifactsById.has(a.artifactId))issues.push('ARTIFACT_ID_MISSING_OR_DUPLICATE');else artifactsById.set(a.artifactId,a);}
 const eventsByDecision=new Map();const eventIds=new Set();for(const e of arr(events?.items)){if(!e.eventId||eventIds.has(e.eventId))issues.push('EVENT_ID_MISSING_OR_DUPLICATE');eventIds.add(e.eventId);const list=eventsByDecision.get(e.decisionId)||[];list.push(e);eventsByDecision.set(e.decisionId,list);}
 const seen=new Set();
 for(const d of arr(decisions?.items)){
  const id=d.decisionId,local=[];if(!id||seen.has(id))local.push('DECISION_ID_MISSING_OR_DUPLICATE');seen.add(id);
  if(!d.decision||!['APPROVE','REJECT','BLOCK','DEFER'].includes(d.decision))local.push('DECISION_VALUE_INVALID');
  if(!d.actorId||!date(d.decidedAt)||!d.authorityRef||!sha(d.authorityDigest))local.push('DECISION_ATTRIBUTION_INVALID');
  if(!d.subjectRef||!sha(d.subjectDigest)||!d.policyRef||!sha(d.policyDigest))local.push('DECISION_INPUT_LINEAGE_INVALID');
  if(!d.evaluatorVersion||!d.evaluatorRef||!sha(d.evaluatorDigest)||!d.outputRef||!sha(d.outputDigest))local.push('DECISION_REPRODUCIBILITY_METADATA_INVALID');
  const linked=arr(d.inputArtifactIds);if(!linked.length)local.push('DECISION_INPUT_ARTIFACTS_MISSING');
  for(const aid of linked){const a=artifactsById.get(aid);if(!a)local.push('INPUT_ARTIFACT_NOT_FOUND:'+aid);else if(!sha(a.digest)||!a.ref)local.push('INPUT_ARTIFACT_METADATA_INVALID:'+aid);}
  const trace=eventsByDecision.get(id)||[];
  if(!trace.some(e=>e.eventType==='DECISION_RECORDED'&&e.actorId===d.actorId&&e.at===d.decidedAt&&e.outputDigest===d.outputDigest))local.push('DECISION_EVENT_ATTESTATION_MISSING');
  for(const e of trace)if(!e.eventType||!e.actorId||!date(e.at)||!e.eventRef||!sha(e.eventDigest))local.push('AUDIT_EVENT_INVALID:'+e.eventId);
  if(d.replay){
   if(d.replay.status!=='MATCH'&&d.replay.status!=='NOT_RUN')local.push('REPLAY_STATUS_INVALID');
   if(d.replay.status==='MATCH'&&(!sha(d.replay.outputDigest)||d.replay.outputDigest!==d.outputDigest||!d.replay.replayedBy||!date(d.replay.replayedAt)))local.push('REPLAY_MISMATCH_OR_INCOMPLETE');
   if(policy?.requireReplay===true&&d.replay.status!=='MATCH')local.push('REPLAY_REQUIRED_NOT_SATISFIED');
  }else if(policy?.requireReplay===true)local.push('REPLAY_RECORD_MISSING');
  if(d.supersedes&& !seen.has(d.supersedes) && !arr(decisions?.items).some(x=>x.decisionId===d.supersedes))local.push('SUPERSEDED_DECISION_NOT_FOUND');
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const id of eventsByDecision.keys())if(!seen.has(id))issues.push('ORPHAN_AUDIT_EVENT:'+id);
 for(const a of artifactsById.values())if(!sha(a.digest)||!a.ref||!a.createdAt||!date(a.createdAt))issues.push('ARTIFACT_RECORD_INVALID:'+a.artifactId);
 return {phase:228,decision:errors.length||issues.length?'GOVERNANCE_AUDIT_TRAIL_REPRODUCIBILITY_BLOCKED':'GOVERNANCE_AUDIT_TRAIL_REPRODUCIBILITY_VERIFIED',readOnly:true,mutationPerformed:false,decisionCount:seen.size,eventCount:eventIds.size,artifactCount:artifactsById.size,registerErrors:errors,issues};
}
function selfTest(){
 const base={decisions:{schemaVersion:1,missingCount:0,mutated:false,items:[{decisionId:'D1',decision:'APPROVE',actorId:'reviewer',decidedAt:'2027-01-01T00:00:00Z',authorityRef:'auth/1',authorityDigest:'a'.repeat(40),subjectRef:'subject/1',subjectDigest:'b'.repeat(40),policyRef:'policy/1',policyDigest:'c'.repeat(40),evaluatorVersion:'1.0',evaluatorRef:'eval/1',evaluatorDigest:'d'.repeat(40),outputRef:'output/1',outputDigest:'e'.repeat(40),inputArtifactIds:['A1'],replay:{status:'MATCH',outputDigest:'e'.repeat(40),replayedBy:'independent',replayedAt:'2027-01-01T01:00:00Z'}}]},events:{schemaVersion:1,missingCount:0,mutated:false,items:[{eventId:'EV1',decisionId:'D1',eventType:'DECISION_RECORDED',actorId:'reviewer',at:'2027-01-01T00:00:00Z',eventRef:'event/1',eventDigest:'f'.repeat(40),outputDigest:'e'.repeat(40)}]},artifacts:{schemaVersion:1,missingCount:0,mutated:false,items:[{artifactId:'A1',ref:'artifact/1',digest:'1'.repeat(40),createdAt:'2027-01-01T00:00:00Z'}]},policy:{schemaVersion:1,missingCount:0,mutated:false,requireReplay:true}};
 if(evaluate(base).decision!=='GOVERNANCE_AUDIT_TRAIL_REPRODUCIBILITY_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['missing-event',x=>{x.events.items=[]},'DECISION_EVENT_ATTESTATION_MISSING'],['output-replay-mismatch',x=>{x.decisions.items[0].replay.outputDigest='2'.repeat(40)},'REPLAY_MISMATCH_OR_INCOMPLETE'],['missing-authority',x=>{x.decisions.items[0].authorityDigest='bad'},'DECISION_ATTRIBUTION_INVALID'],['missing-input-artifact',x=>{x.decisions.items[0].inputArtifactIds=['MISSING']},'INPUT_ARTIFACT_NOT_FOUND']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:228,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['decisions','events','artifacts','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate(input);const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase228-governance-audit-trail-reproducibility-audit.mjs --self-test | --check --decisions FILE --events FILE --artifacts FILE --policy FILE [--out FILE]\n');
