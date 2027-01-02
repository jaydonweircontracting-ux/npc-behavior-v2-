#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const txt=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const digest=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({chain,observedSnapshots={},now=Date.now()}){
 const c=obj(chain),entries=arr(c.entries),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('chain_manifest_is_read_only_and_complete',c.schemaVersion===1&&txt(c.chainId)&&c.readOnlyAttested===true&&entries.length>0&&c.omittedEntryCount===0&&c.truncated===false,{chainId:c.chainId??null,entries:entries.length,omittedEntryCount:c.omittedEntryCount??null});
 const ids=entries.map(x=>obj(x).entryId),nonces=entries.map(x=>obj(x).replayNonce);
 add('entry_identifiers_are_unique',ids.every(txt)&&new Set(ids).size===ids.length,{entryCount:entries.length});
 add('replay_nonces_are_unique',nonces.every(txt)&&new Set(nonces).size===nonces.length,{entryCount:entries.length});
 let prior='GENESIS',priorTime=-Infinity;
 for(let i=0;i<entries.length;i++){
  const e=obj(entries[i]),id=String(e.entryId??i),payload=obj(e.payload),actual=obj(observedSnapshots[e.snapshotId]);
  add('entry_'+id+'_sequence_is_contiguous',e.sequence===i+1,{expected:i+1,actual:e.sequence??null});
  add('entry_'+id+'_previous_digest_is_linked',e.previousDigest===prior,{expected:prior,actual:e.previousDigest??null});
  const calculated=digest({sequence:e.sequence,entryId:e.entryId,replayNonce:e.replayNonce,recordedAt:e.recordedAt,snapshotId:e.snapshotId,payload:e.payload,previousDigest:e.previousDigest});
  add('entry_'+id+'_digest_is_authentic',sha(e.entryDigest)&&e.entryDigest===calculated,{expected:calculated,actual:e.entryDigest??null});
  const at=Date.parse(e.recordedAt);
  add('entry_'+id+'_timestamp_is_ordered_and_not_future',Number.isFinite(at)&&at>=priorTime&&at<=now,{recordedAt:e.recordedAt??null});
  priorTime=Number.isFinite(at)?at:priorTime;
  add('entry_'+id+'_snapshot_matches_immutable_source',sha(actual.sha256)&&actual.sha256===e.snapshotSha256&&actual.immutableSource===true&&actual.complete===true&&actual.truncated===false&&actual.superseded===false,{snapshotId:e.snapshotId??null,expected:e.snapshotSha256??null,actual:actual.sha256??null});
  add('entry_'+id+'_payload_is_not_substituted',sha(e.payloadSha256)&&e.payloadSha256===digest(payload),{entryId:id});
  prior=e.entryDigest;
 }
 add('chain_head_matches_last_entry',c.headDigest===prior,{expected:prior,actual:c.headDigest??null});
 add('no_replay_or_mutation_was_reported',c.replayDetected===false&&c.entriesMutated===false&&c.sourceModified===false&&c.exportPerformed===false&&c.productionWritePerformed===false&&c.runtimeMutationPerformed===false,{replayDetected:c.replayDetected??null,entriesMutated:c.entriesMutated??null,sourceModified:c.sourceModified??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_EVIDENCE_CHAIN_REPLAY_RESISTANT_READ_ONLY':'GOVERNANCE_EVIDENCE_CHAIN_REPLAY_BLOCKED',generatedAt:new Date(now).toISOString(),chainId:c.chainId??null,entriesChecked:entries.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,entriesMutated:false,sourceModified:false,exportPerformed:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),payload={phase:195,status:'VERIFIED'},entry={sequence:1,entryId:'E-1',replayNonce:'N-1',recordedAt:new Date(now-1000).toISOString(),snapshotId:'S-1',snapshotSha256:'a'.repeat(64),payload,previousDigest:'GENESIS'};
 entry.payloadSha256=digest(payload);entry.entryDigest=digest({sequence:entry.sequence,entryId:entry.entryId,replayNonce:entry.replayNonce,recordedAt:entry.recordedAt,snapshotId:entry.snapshotId,payload:entry.payload,previousDigest:entry.previousDigest});
 const chain={schemaVersion:1,chainId:'CHAIN-196',readOnlyAttested:true,entries:[entry],headDigest:entry.entryDigest,omittedEntryCount:0,truncated:false,replayDetected:false,entriesMutated:false,sourceModified:false,exportPerformed:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const observedSnapshots={'S-1':{sha256:'a'.repeat(64),immutableSource:true,complete:true,truncated:false,superseded:false}};
 const base={chain,observedSnapshots,now},good=evaluate(base);
 const duplicate=evaluate({...base,chain:{...chain,entries:[entry,{...entry,sequence:2,entryId:'E-1',previousDigest:entry.entryDigest}]}});
 const stale=evaluate({...base,observedSnapshots:{'S-1':{...observedSnapshots['S-1'],sha256:'0'.repeat(64)}}});
 const replay=evaluate({...base,chain:{...chain,entries:[entry,{...entry,sequence:2,entryId:'E-2',replayNonce:'N-1',previousDigest:entry.entryDigest}]}});
 const brokenLink=evaluate({...base,chain:{...chain,entries:[{...entry,previousDigest:'f'.repeat(64)}]}});
 const altered=evaluate({...base,chain:{...chain,entries:[{...entry,payload:{phase:194}}]}});
 const truncated=evaluate({...base,chain:{...chain,truncated:true}});
 const pass=good.status==='GOVERNANCE_EVIDENCE_CHAIN_REPLAY_RESISTANT_READ_ONLY'&&[duplicate,stale,replay,brokenLink,altered,truncated].every(x=>x.status==='GOVERNANCE_EVIDENCE_CHAIN_REPLAY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[duplicate,stale,replay,brokenLink,altered,truncated].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.chain||!args.snapshots||!args.out){console.error('Usage: node scripts/phase196-governance-evidence-chain-replay-audit.mjs --chain <chain.json> --snapshots <snapshots.json> --out <report.json>');process.exitCode=2;return;}
 const chainPath=path.resolve(ROOT,String(args.chain)),snapPath=path.resolve(ROOT,String(args.snapshots)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,chainPath)||!inside(ROOT,snapPath)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const chain=await read(chainPath),observedSnapshots=await read(snapPath),report=evaluate({chain,observedSnapshots});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EVIDENCE_CHAIN_REPLAY_RESISTANT_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_EVIDENCE_CHAIN_REPLAY_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
