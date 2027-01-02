#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8')),digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function evaluate({manifest,artifacts={},now=Date.now()}){
 const m=obj(manifest),entries=arr(m.artifacts),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('manifest_is_versioned_fresh_and_read_only',m.schemaVersion===1&&txt(m.packageId)&&Number.isFinite(Date.parse(m.createdAt))&&Date.parse(m.createdAt)<=now&&now-Date.parse(m.createdAt)<=30*86400000&&m.readOnlyAttested===true&&m.packageMutated===false&&m.sourceMutated===false,{packageId:m.packageId??null,createdAt:m.createdAt??null});
 add('artifact_entries_are_complete_and_unique',entries.length>0&&entries.every(x=>txt(obj(x).artifactId)&&txt(obj(x).path)&&sha(obj(x).sha256)&&Number.isFinite(Number(obj(x).byteLength))&&Number(obj(x).byteLength)>=0)&&new Set(entries.map(x=>obj(x).artifactId)).size===entries.length&&new Set(entries.map(x=>obj(x).path)).size===entries.length,{count:entries.length});
 for(const raw of entries){
  const e=obj(raw),id=String(e.artifactId??'unknown'),actual=obj(artifacts[id]);
  add('artifact_'+id+'_matches_declared_content_digest',sha(actual.sha256)&&actual.sha256===e.sha256&&Number(actual.byteLength)===Number(e.byteLength),{expectedSha256:e.sha256??null,actualSha256:actual.sha256??null});
  add('artifact_'+id+'_has_provenance_and_capture',txt(e.sourceRevision)&&txt(e.sourcePath)&&Number.isFinite(Date.parse(e.capturedAt))&&Date.parse(e.capturedAt)<=now&&actual.sourceRevision===e.sourceRevision&&actual.sourcePath===e.sourcePath,{sourceRevision:e.sourceRevision??null,sourcePath:e.sourcePath??null});
  add('artifact_'+id+'_is_available_and_complete',actual.available===true&&actual.complete===true&&actual.truncated===false&&actual.readError===false,{available:actual.available??null,complete:actual.complete??null,truncated:actual.truncated??null});
 }
 const ids=new Set(entries.map(e=>obj(e).artifactId));
 add('no_manifest_entries_are_missing_or_extra',arr(m.missingArtifactIds).length===0&&arr(m.extraArtifactIds).length===0&&m.missingArtifactCount===0&&m.extraArtifactCount===0&&arr(m.requiredArtifactIds).every(id=>ids.has(id)),{missing:m.missingArtifactIds??[],extra:m.extraArtifactIds??[]});
 add('manifest_root_digest_is_reproducible',sha(m.rootSha256)&&m.rootSha256===digest(entries.map(e=>({artifactId:obj(e).artifactId,path:obj(e).path,sha256:obj(e).sha256,byteLength:obj(e).byteLength})).sort((a,b)=>a.artifactId.localeCompare(b.artifactId))),{declaredRoot:m.rootSha256??null});
 add('package_has_reproducibility_recipe',txt(m.recipeId)&&txt(m.toolchain)&&txt(m.command)&&txt(m.expectedOutputDigest)&&sha(m.expectedOutputDigest)&&m.networkRequired===false,{recipeId:m.recipeId??null,toolchain:m.toolchain??null,networkRequired:m.networkRequired??null});
 add('replay_output_matches_expected_digest',sha(obj(artifacts.__replay).sha256)&&obj(artifacts.__replay).sha256===m.expectedOutputDigest&&obj(artifacts.__replay).replayCompleted===true,{expected:m.expectedOutputDigest??null,actual:obj(artifacts.__replay).sha256??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_AUDIT_PACKAGE_REPRODUCIBLE_READ_ONLY':'GOVERNANCE_AUDIT_PACKAGE_BLOCKED',generatedAt:new Date(now).toISOString(),packageId:m.packageId??null,artifactsChecked:entries.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,packageMutated:false,sourceMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),entries=[{artifactId:'A1',path:'reports/a.json',sha256:'a'.repeat(64),byteLength:10,sourceRevision:'rev-1',sourcePath:'reports/a.json',capturedAt:new Date(now-1000).toISOString()}];
 const root= digest(entries.map(e=>({artifactId:e.artifactId,path:e.path,sha256:e.sha256,byteLength:e.byteLength})));
 const manifest={schemaVersion:1,packageId:'PKG-203',createdAt:new Date(now-1000).toISOString(),readOnlyAttested:true,packageMutated:false,sourceMutated:false,artifacts:entries,missingArtifactIds:[],extraArtifactIds:[],missingArtifactCount:0,extraArtifactCount:0,requiredArtifactIds:['A1'],rootSha256:root,recipeId:'recipe-1',toolchain:'node-lts',command:'node replay.mjs',expectedOutputDigest:'b'.repeat(64),networkRequired:false};
 const actual={A1:{sha256:'a'.repeat(64),byteLength:10,sourceRevision:'rev-1',sourcePath:'reports/a.json',available:true,complete:true,truncated:false,readError:false},__replay:{sha256:'b'.repeat(64),replayCompleted:true}};
 const base={manifest,artifacts:actual,now},good=evaluate(base);
 const corrupt=evaluate({...base,artifacts:{...actual,A1:{...actual.A1,sha256:'0'.repeat(64)}}});
 const absent=evaluate({...base,artifacts:{...actual,A1:{...actual.A1,available:false}}});
 const omitted=evaluate({...base,manifest:{...manifest,missingArtifactIds:['A1'],missingArtifactCount:1}});
 const rootBad=evaluate({...base,manifest:{...manifest,rootSha256:'0'.repeat(64)}});
 const replay=evaluate({...base,artifacts:{...actual,__replay:{sha256:'c'.repeat(64),replayCompleted:true}}});
 const mutation=evaluate({...base,manifest:{...manifest,sourceMutated:true}});
 const pass=good.status==='GOVERNANCE_AUDIT_PACKAGE_REPRODUCIBLE_READ_ONLY'&&[corrupt,absent,omitted,rootBad,replay,mutation].every(x=>x.status==='GOVERNANCE_AUDIT_PACKAGE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[corrupt,absent,omitted,rootBad,replay,mutation].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.manifest||!args.artifacts||!args.out){console.error('Usage: node scripts/phase203-governance-audit-package-reproducibility.mjs --manifest <manifest.json> --artifacts <observed.json> --out <report.json>');process.exitCode=2;return;}
 const mp=path.resolve(ROOT,String(args.manifest)),ap=path.resolve(ROOT,String(args.artifacts)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,mp)||!inside(ROOT,ap)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({manifest:await read(mp),artifacts:await read(ap)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_AUDIT_PACKAGE_REPRODUCIBLE_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_AUDIT_PACKAGE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
