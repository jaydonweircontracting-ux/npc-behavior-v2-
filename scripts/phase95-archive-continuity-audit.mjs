#!/usr/bin/env node
/** Phase95: evaluate append-only archive continuity and retention evidence. No archive mutations. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase94,continuity,phase94Sha256,continuitySha256,now=Date.now()}){
 const audit=obj(phase94),c=obj(continuity),generations=arr(c.generations),findings=[],ids=new Set(),archives=new Set(),ordered=[...generations].sort((a,b)=>Date.parse(a?.recordedAt)-Date.parse(b?.recordedAt));
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('phase94_archive_integrity_verified',audit.status==='EVIDENCE_ARCHIVE_INTEGRITY_VERIFIED'&&hash(phase94Sha256)&&arr(audit.findings).length===0&&audit.summary?.failed===0&&audit.authority?.runtimeMutationAllowed===false,{status:audit.status??null,failed:audit.summary?.failed??null});
 add('continuity_head_binds_current_audit',hash(continuitySha256)&&c.currentAuditSha256===phase94Sha256&&text(c.currentArchiveId)&&text(c.owner)&&text(c.retentionPolicy),{currentAuditMatches:c.currentAuditSha256===phase94Sha256,archiveId:c.currentArchiveId??null});
 let priorTime=-Infinity,priorManifest=null,priorGeneration=null;
 for(let i=0;i<generations.length;i++){
  const g=obj(generations[i]),time=Date.parse(g.recordedAt),unique=text(g.generationId)&&!ids.has(g.generationId)&&text(g.archiveId)&&!archives.has(g.archiveId),valid=Number.isFinite(time)&&time<=now&&text(g.manifestSha256)&&hash(g.manifestSha256)&&text(g.phase93ReceiptSha256)&&hash(g.phase93ReceiptSha256)&&text(g.storageReference)&&text(g.owner)&&text(g.retentionPolicy)&&Number.isFinite(Date.parse(g.retainUntil))&&Date.parse(g.retainUntil)>time;
  const chronology=time>priorTime,link=i===0?g.previousManifestSha256===null:g.previousManifestSha256===priorManifest;
  const appendOnly=g.supersedesGenerationId===null&&g.deletedArtifacts===0&&g.replacedArtifacts===0&&g.appendOnly===true;
  if(!unique||!valid||!chronology||!link||!appendOnly)findings.push({check:'generation_continuity',index:i,generationId:g.generationId??null,unique,valid,chronology,manifestLink:link,appendOnly});
  if(text(g.generationId))ids.add(g.generationId);if(text(g.archiveId))archives.add(g.archiveId);
  if(Number.isFinite(time))priorTime=time;if(text(g.manifestSha256))priorManifest=g.manifestSha256;priorGeneration=g.generationId??priorGeneration;
 }
 const latest=generations[generations.length-1]??{};
 add('current_generation_matches_audited_archive',generations.length>0&&latest.archiveId===audit.archive?.archiveId&&latest.manifestSha256===audit.sourceHashes?.manifestSha256&&latest.owner===audit.archive?.owner&&latest.retentionPolicy===audit.archive?.retentionPolicy,{latestArchiveId:latest.archiveId??null,auditedArchiveId:audit.archive?.archiveId??null,manifestMatches:latest.manifestSha256===audit.sourceHashes?.manifestSha256});
 add('generation_history_complete',generations.length>0&&c.historyComplete===true&&c.missingGenerations===0&&c.unexplainedGaps===0,{generationCount:generations.length,historyComplete:c.historyComplete===true,missingGenerations:c.missingGenerations??null,unexplainedGaps:c.unexplainedGaps??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'ARCHIVE_CONTINUITY_CONFIRMED':'ARCHIVE_CONTINUITY_REJECTED',generatedAt:new Date(now).toISOString(),phase94AuditSha256:phase94Sha256,continuityInputSha256:continuitySha256,currentArchiveId:audit.archive?.archiveId??null,generationCount:generations.length,latestGenerationId:latest.generationId??null,findings,summary:{failed:findings.length,generations:generations.length},authority:{continuityAuditOnly:true,archiveMutated:false,artifactsDeleted:false,artifactsReplaced:false,retentionEnforced:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),phase94={status:'EVIDENCE_ARCHIVE_INTEGRITY_VERIFIED',findings:[],summary:{failed:0},authority:{runtimeMutationAllowed:false},archive:{archiveId:'archive-2',owner:'records-team',retentionPolicy:'7-year'},sourceHashes:{manifestSha256:'a'.repeat(64)}};
 const generations=[{generationId:'gen-1',archiveId:'archive-1',recordedAt:new Date(now-120000).toISOString(),manifestSha256:'b'.repeat(64),phase93ReceiptSha256:'c'.repeat(64),previousManifestSha256:null,storageReference:'vault://archive-1',owner:'records-team',retentionPolicy:'7-year',retainUntil:new Date(now+86400000).toISOString(),appendOnly:true,supersedesGenerationId:null,deletedArtifacts:0,replacedArtifacts:0},{generationId:'gen-2',archiveId:'archive-2',recordedAt:new Date(now-60000).toISOString(),manifestSha256:'a'.repeat(64),phase93ReceiptSha256:'d'.repeat(64),previousManifestSha256:'b'.repeat(64),storageReference:'vault://archive-2',owner:'records-team',retentionPolicy:'7-year',retainUntil:new Date(now+172800000).toISOString(),appendOnly:true,supersedesGenerationId:null,deletedArtifacts:0,replacedArtifacts:0}];
 const continuity={currentAuditSha256:'e'.repeat(64),currentArchiveId:'archive-2',owner:'records-team',retentionPolicy:'7-year',historyComplete:true,missingGenerations:0,unexplainedGaps:0,generations};
 const input={phase94,continuity,phase94Sha256:'e'.repeat(64),continuitySha256:'f'.repeat(64),now},good=evaluate(input),replace=evaluate({...input,continuity:{...continuity,generations:generations.map((g,i)=>i===1?{...g,replacedArtifacts:1}:g)}}),brokenLink=evaluate({...input,continuity:{...continuity,generations:generations.map((g,i)=>i===1?{...g,previousManifestSha256:'0'.repeat(64)}:g)}}),gap=evaluate({...input,continuity:{...continuity,unexplainedGaps:1}});
 const pass=good.status==='ARCHIVE_CONTINUITY_CONFIRMED'&&[replace,brokenLink,gap].every(x=>x.status==='ARCHIVE_CONTINUITY_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,replacementDetected:replace.status,brokenManifestLink:brokenLink.status,historyGap:gap.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase94||!args.continuity||!args.out){console.error('Usage: node scripts/phase95-archive-continuity-audit.mjs --phase94 artifacts/phase94/archive-audit.json --continuity archive/continuity.json --out artifacts/phase95/continuity-report.json');process.exitCode=2;return;}
 const a=file(String(args.phase94)),b=file(String(args.continuity)),[phase94,continuity]=await Promise.all([read(a),read(b)]);
 const report=evaluate({phase94,continuity,phase94Sha256:sha(await fs.readFile(a)),continuitySha256:sha(await fs.readFile(b))}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='ARCHIVE_CONTINUITY_CONFIRMED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'ARCHIVE_CONTINUITY_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});
