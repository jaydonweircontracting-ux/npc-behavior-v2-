#!/usr/bin/env node
/** Keep build-manifest identity fields synchronized with the exact raw index and factory Git blobs. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import process from 'node:process';

const args=Object.fromEntries(process.argv.slice(2).reduce((out,value,i,all)=>{if(value.startsWith('--'))out.push([value.slice(2),all[i+1]&&!all[i+1].startsWith('--')?all[++i]:true]);return out;},[]));
const gitBlobSha=bytes=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex');
const readJson=async file=>JSON.parse(await fs.readFile(file,'utf8'));
async function sync(root,checkOnly=false){
 const indexPath=path.join(root,'index.html'),factoryPath=path.join(root,'development/tools/godmode.js'),manifestPath=path.join(root,'development/build-manifest.json');
 const [indexBytes,factoryBytes,manifest]=await Promise.all([fs.readFile(indexPath),fs.readFile(factoryPath),readJson(manifestPath)]);
 const source=indexBytes.toString('utf8');
 const header=Number((source.match(/BUILD #(\d+)/)||[])[1]);
 const menu=Number((source.match(/BUILD #(\d+) · A living world/)||[])[1]);
 const runtime=Number((source.match(/const MY_BUILD=(\d+)/)||[])[1]);
 if(!Number.isSafeInteger(header)||!header||header!==menu||header!==runtime)throw new Error('Raw header, menu and runtime build labels must all exist and match before manifest synchronization.');
 const next={...manifest,build:header,indexBlob:gitBlobSha(indexBytes),factoryBlob:gitBlobSha(factoryBytes),labels:'HEADER_MENU_MY_BUILD_FACTORY_'+header};
 const changed=['build','indexBlob','factoryBlob','labels'].filter(key=>manifest[key]!==next[key]);
 if(checkOnly)return{status:changed.length?'BUILD_MANIFEST_STALE':'BUILD_MANIFEST_CURRENT',build:header,changed,baseCommitPreserved:manifest.baseCommit===next.baseCommit,indexBlob:next.indexBlob,factoryBlob:next.factoryBlob};
 if(changed.length)await fs.writeFile(manifestPath,JSON.stringify(next,null,2)+'\n');
 return{status:'BUILD_MANIFEST_SYNCHRONIZED',build:header,changed,baseCommitPreserved:manifest.baseCommit===next.baseCommit,indexBlob:next.indexBlob,factoryBlob:next.factoryBlob};
}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'build-manifest-sync-'));
 try{
  await fs.mkdir(path.join(dir,'development/tools'),{recursive:true});
  const html='<!doctype html><div>BUILD #123 · A living world</div><script>const MY_BUILD=123;</script>';
  const factory='window.factoryFixture=true;';
  await fs.writeFile(path.join(dir,'index.html'),html);
  await fs.writeFile(path.join(dir,'development/tools/godmode.js'),factory);
  await fs.writeFile(path.join(dir,'development/build-manifest.json'),JSON.stringify({build:1166,baseCommit:'immutable-base',indexBlob:'old-index',factoryBlob:'old-factory',labels:'old-labels',checks:['preserve-me']}));
  const written=await sync(dir,false),current=await sync(dir,true),saved=await readJson(path.join(dir,'development/build-manifest.json'));
  await fs.writeFile(path.join(dir,'index.html'),html.replaceAll('123','124'));
  const stale=await sync(dir,true);
  const pass=written.status==='BUILD_MANIFEST_SYNCHRONIZED'&&current.status==='BUILD_MANIFEST_CURRENT'&&stale.status==='BUILD_MANIFEST_STALE'&&saved.build===123&&saved.baseCommit==='immutable-base'&&saved.checks[0]==='preserve-me'&&saved.indexBlob===gitBlobSha(Buffer.from(html))&&saved.factoryBlob===gitBlobSha(Buffer.from(factory));
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',written:written.status,current:current.status,drift:stale.status,baseCommitPreserved:saved.baseCommit==='immutable-base'},null,2));
  process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const root=path.resolve(String(args.root||process.cwd()));
 const result=await sync(root,!!args.check);
 console.log(JSON.stringify(result,null,2));
 process.exitCode=result.status==='BUILD_MANIFEST_STALE'?2:0;
}
main().catch(error=>{console.error(JSON.stringify({status:'BUILD_MANIFEST_SYNC_FAILED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
