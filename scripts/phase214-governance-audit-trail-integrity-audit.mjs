#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
export function evaluate({ledger,observations={},now=Date.now()}){
 const l=obj(ledger),o=obj(observations),events=arr(l.events),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('ledger_identity_and_event_ids_are_valid',l.schemaVersion===1&&txt(l.ledgerId)&&events.length>0&&events.every(e=>txt(obj(e).eventId))&&new Set(events.map(e=>obj(e).eventId)).size===events.length&&l.mutated===false,{ledgerId:l.ledgerId??null,eventCount:events.length});
 const ordered=[...events].sort((a,b)=>Date.parse(obj(a).occurredAt)-Date.parse(obj(b).occurredAt));
 add('event_sequence_is_complete_and_chronological',events.every((e,i)=>Number.isFinite(Date.parse(obj(e).occurredAt))&&(!i||Date.parse(obj(events[i-1]).occurredAt)<=Date.parse(obj(e).occurredAt)))&&ordered.every((e,i)=>obj(e).eventId===obj(events[i]).eventId)&&l.missingEventCount===0&&arr(l.missingEventIds).length===0,{missing:l.missingEventIds??[]});
 for(let i=0;i<events.length;i++){
  const e=obj(events[i]),id=String(e.eventId??'unknown'),obs=obj(obj(o.byEventId)[id]),expectedPrevious=i===0?null:obj(events[i-1]).eventDigest;
  add('event_'+id+'_has_actor_action_target_and_timestamp',txt(e.actor)&&txt(e.action)&&txt(e.target)&&Number.isFinite(Date.parse(e.occurredAt))&&Date.parse(e.occurredAt)<=now,{actor:e.actor??null,action:e.action??null});
  add('event_'+id+'_has_valid_digest_and_chain_link',sha(e.eventDigest)&&((i===0&&e.previousDigest===null)||(i>0&&sha(e.previousDigest)&&e.previousDigest===expectedPrevious))&&obs.digestVerified===true&&obs.observedDigest===e.eventDigest,{previousDigest:e.previousDigest??null,observedDigest:obs.observedDigest??null});
  add('event_'+id+'_has_independent_chain_verification',txt(obs.verifier)&&obs.verifier!==e.actor&&obs.chainVerified===true&&sha(obs.verificationDigest),{verifier:obs.verifier??null});
 }
 add('ledger_seal_and_export_integrity_are_verified',sha(l.finalDigest)&&o.finalDigest===l.finalDigest&&o.sealVerified===true&&txt(o.sealVerifier)&&o.sealVerifier!==l.owner&&o.mutated===false&&o.unverifiedEventCount===0,{sealVerified:o.sealVerified??false,unverifiedEventCount:o.unverifiedEventCount??null});
 return {schemaVersion:1,status:findings.length?'GOVERNANCE_AUDIT_TRAIL_BLOCKED':'GOVERNANCE_AUDIT_TRAIL_VERIFIED_READ_ONLY',generatedAt:new Date(now).toISOString(),ledgerId:l.ledgerId??null,eventCount:events.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,ledgerMutated:false,observationsMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),events=[{eventId:'EVT-1',actor:'actor-a',action:'created',target:'policy-1',occurredAt:new Date(now-2000).toISOString(),previousDigest:null,eventDigest:'a'.repeat(64)},{eventId:'EVT-2',actor:'actor-b',action:'approved',target:'policy-1',occurredAt:new Date(now-1000).toISOString(),previousDigest:'a'.repeat(64),eventDigest:'b'.repeat(64)}];
 const observations={byEventId:{'EVT-1':{digestVerified:true,observedDigest:'a'.repeat(64),verifier:'auditor-a',chainVerified:true,verificationDigest:'c'.repeat(64)},'EVT-2':{digestVerified:true,observedDigest:'b'.repeat(64),verifier:'auditor-b',chainVerified:true,verificationDigest:'d'.repeat(64)}},finalDigest:'b'.repeat(64),sealVerified:true,sealVerifier:'auditor-c',unverifiedEventCount:0,mutated:false};
 const base={ledger:{schemaVersion:1,ledgerId:'LEDGER-214',owner:'custodian-a',events,finalDigest:'b'.repeat(64),missingEventCount:0,missingEventIds:[],mutated:false},observations,now};
 const good=evaluate(base),broken=evaluate({...base,ledger:{...base.ledger,events:[events[0],{...events[1],previousDigest:'not-a-sha'}]}}),unordered=evaluate({...base,ledger:{...base.ledger,events:[events[1],events[0]]}}),selfVerify=evaluate({...base,observations:{...observations,byEventId:{...observations.byEventId,'EVT-1':{...observations.byEventId['EVT-1'],verifier:'actor-a'}}}}),missing=evaluate({...base,ledger:{...base.ledger,missingEventCount:1,missingEventIds:['EVT-3']}}),seal=evaluate({...base,observations:{...observations,sealVerified:false}}),mutation=evaluate({...base,ledger:{...base.ledger,mutated:true}});
 const negatives=[broken,unordered,selfVerify,missing,seal,mutation],pass=good.status==='GOVERNANCE_AUDIT_TRAIL_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_AUDIT_TRAIL_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.ledger||!args.observations||!args.out){console.error('Usage: node scripts/phase214-governance-audit-trail-integrity-audit.mjs --ledger <ledger.json> --observations <observations.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['ledger','observations','out'].map(k=>path.resolve(ROOT,String(args[k])));if(paths.some(p=>!inside(ROOT,p)))throw Error('path_outside_repository');
 const [ledger,observations]=await Promise.all(paths.slice(0,2).map(p=>fs.readFile(p,'utf8').then(JSON.parse))),report=evaluate({ledger,observations});
 await fs.mkdir(path.dirname(paths[2]),{recursive:true});await fs.writeFile(paths[2],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_AUDIT_TRAIL_VERIFIED_READ_ONLY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_AUDIT_TRAIL_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});
