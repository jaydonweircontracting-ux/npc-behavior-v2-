#!/usr/bin/env node
/** Phase64: explicit JSON-pointer normalization from verified Lane-B sources; never infer missing fields. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const has=(v)=>v!==undefined&&v!==null;\nconst hasText=(v)=>has(v)&&String(v).trim().length>0;
function pointer(root,p){
 if(p==='')return root;
 if(typeof p!=='string'||!p.startsWith('/'))throw new Error('JSON pointer must be empty or begin with /');
 return p.slice(1).split('/').map(s=>s.replace(/~1/g,'/').replace(/~0/g,'~')).reduce((v,k)=>{
  if(v===null||v===undefined||!Object.prototype.hasOwnProperty.call(Object(v),k))return undefined;
  return v[k];
 },root);
}
function put(root,dest,value){
 const parts=dest.split('.');let at=root;
 for(const part of parts.slice(0,-1)){if(!at[part]||typeof at[part]!=='object'||Array.isArray(at[part]))at[part]={};at=at[part];}
 at[parts.at(-1)]=value;
}
async function normalize({mappingPath,intakePath,manifestPath,rootPath,out44,out45}){
 const mapping=JSON.parse(await fs.readFile(mappingPath,'utf8')),intake=JSON.parse(await fs.readFile(intakePath,'utf8')),manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
 const root=await fs.realpath(rootPath),findings=[],sourceCache=new Map(),provenance=[],phase44={},phase45={};
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('intake_accepted',intake.status==='LANE_B_SOURCE_INTAKE_VERIFIED',{status:intake.status??null});
 add('mapping_schema',mapping.schemaVersion===1,{schemaVersion:mapping.schemaVersion??null});
 const manifestFiles=new Map(arr(manifest.files).map(e=>[String(e.path),e]));
 for(const [role,fields] of Object.entries({phase44:obj(mapping.phase44),phase45:obj(mapping.phase45)})){
  for(const [dest,spec0] of Object.entries(fields)){
   const spec=obj(spec0),rel=String(spec.file??''),entry=manifestFiles.get(rel),pointerPath=spec.pointer;
   let source;
   try{
    if(!entry)throw new Error('source path is not in manifest');
    if(!intake.entries?.some(x=>x.path===rel&&x.status==='VERIFIED'&&x.sha256===entry.sha256))throw new Error('source is not VERIFIED by Phase63 intake receipt');
    if(!sourceCache.has(rel)){
     const target=path.resolve(root,rel),real=await fs.realpath(target);
     if(!(real===root||real.startsWith(root+path.sep)))throw new Error('source path escapes source root');
     const bytes=await fs.readFile(real),actual=sha(bytes);
     if(actual!==String(entry.sha256).toLowerCase()||bytes.length!==entry.bytes)throw new Error('source changed after Phase63 intake');
     sourceCache.set(rel,JSON.parse(bytes.toString('utf8')));
    }
    source=pointer(sourceCache.get(rel),pointerPath);
    if(!has(source))throw new Error('JSON pointer missing or resolves to null');
    const out=role==='phase44'?phase44:phase45;
    put(out,dest,source);
    provenance.push({target:role+'.'+dest,sourceFile:rel,sourceSha256:entry.sha256,jsonPointer:pointerPath,sourceBytes:entry.bytes});
   }catch(e){findings.push({check:'mapping_'+role+'.'+dest,detail:{file:rel,pointer:pointerPath??null,error:String(e?.message||e)}});}
  }
 }
 const p44=phase44,p45=phase45;
 const base=obj(p44.baseline),candidate=obj(p44.candidate),runs45=arr(p45.runs);
 for(const [name,v] of Object.entries({baselineBuild:base.build,baselineSeed:base.seed,baselineHorizon:base.horizonMinutes,baselineScenario:base.scenarioHash,candidateBuild:candidate.build,candidateSeed:candidate.seed,candidateHorizon:candidate.horizonMinutes,candidateScenario:candidate.scenarioHash}))add('required_phase44_'+name,hasText(v),{value:v??null});
 add('matched_phase44_conditions',String(base.seed)===String(candidate.seed)&&String(base.horizonMinutes)===String(candidate.horizonMinutes)&&String(base.scenarioHash)===String(candidate.scenarioHash)&&String(base.build)!==String(candidate.build),{baseline:{build:base.build,seed:base.seed,horizonMinutes:base.horizonMinutes,scenarioHash:base.scenarioHash},candidate:{build:candidate.build,seed:candidate.seed,horizonMinutes:candidate.horizonMinutes,scenarioHash:candidate.scenarioHash}});
 add('three_baseline_runs',arr(base.runs).length===3,{count:arr(base.runs).length});
 add('three_candidate_runs',arr(candidate.runs).length===3,{count:arr(candidate.runs).length});
 add('three_phase45_runs',runs45.length===3,{count:runs45.length});
 add('phase44_inventory_present',Array.isArray(p44.inventory),{type:Array.isArray(p44.inventory)?'array':typeof p44.inventory});
 const status=findings.length?'NORMALIZATION_REJECTED':'NORMALIZED_READY';
 const phase44Text=JSON.stringify(p44,null,2)+'\n',phase45Text=JSON.stringify(p45,null,2)+'\\n';
 const report={schemaVersion:1,status,sourceIntakeStatus:intake.status??null,outputs:{phase44Input:out44,phase45Input:out45,phase44Sha256:sha(Buffer.from(phase44Text)),phase45Sha256:sha(Buffer.from(phase45Text)),phase44Bytes:Buffer.byteLength(phase44Text),phase45Bytes:Buffer.byteLength(phase45Text)},provenance,findings,summary:{mappedFields:provenance.length,failedChecks:findings.length,sourceFilesRehashed:sourceCache.size},contract:{mappingIsExplicit:true,jsonPointerOnly:true,missingFieldsInvented:false,exactlyThreeReplicatesRequired:true,downstreamAuditorsRequired:['phase44-first-divergence-owner','phase45-population-ledger-auditor','phase47-population-regression-evidence-adapter']},safety:{sourceFilesModified:false,sourceFilesRewritten:false,runtimeMutationAllowed:false,simulationExecuted:false,causalClaimAllowed:false}};
 if(status==='NORMALIZED_READY'){
  await fs.mkdir(path.dirname(path.resolve(out44)),{recursive:true});await fs.mkdir(path.dirname(path.resolve(out45)),{recursive:true});
  await fs.writeFile(out44,phase44Text);await fs.writeFile(out45,phase45Text);
 }
 return report;
}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join((await import('node:os')).default.tmpdir(),'phase64-'));
 try{
  const root=path.join(dir,'source');await fs.mkdir(root);
  const src={baseline:{build:1162,seed:42,horizonMinutes:525600,scenarioHash:'s',runs:[1,2,3].map(n=>({replicateId:'b'+n,identity:{rawLabel:1162}}))},candidate:{build:1169,seed:42,horizonMinutes:525600,scenarioHash:'s',runs:[1,2,3].map(n=>({replicateId:'c'+n,identity:{rawLabel:1169}}))},inventory:[] ,ledger:{runs:[1,2,3].map(n=>({replicateId:'c'+n,initialPeople:[],finalPeople:[],populationEvents:[]}))}};
  const bytes=Buffer.from(JSON.stringify(src)),hash=sha(bytes);await fs.writeFile(path.join(root,'bundle.json'),bytes);
  const manifest={schemaVersion:1,files:[{role:'determinism',path:'bundle.json',bytes:bytes.length,sha256:hash,producer:'fixture',capturedAt:'2027-01-01',evidenceClass:'fixture'}]};
  const intake={status:'LANE_B_SOURCE_INTAKE_VERIFIED',entries:[{path:'bundle.json',status:'VERIFIED',sha256:hash}]};
  const mappings={schemaVersion:1,phase44:{'baseline':{file:'bundle.json',pointer:'/baseline'},'candidate':{file:'bundle.json',pointer:'/candidate'},'inventory':{file:'bundle.json',pointer:'/inventory'}},phase45:{'runs':{file:'bundle.json',pointer:'/ledger/runs'}}};
  const mp=path.join(dir,'manifest.json'),ip=path.join(dir,'intake.json'),map=path.join(dir,'mapping.json');await fs.writeFile(mp,JSON.stringify(manifest));await fs.writeFile(ip,JSON.stringify(intake));await fs.writeFile(map,JSON.stringify(mappings));
  const ok=await normalize({mappingPath:map,intakePath:ip,manifestPath:mp,rootPath:root,out44:path.join(dir,'out44.json'),out45:path.join(dir,'out45.json')});
  const badMap={...mappings,phase45:{runs:{file:'bundle.json',pointer:'/missing'}}};await fs.writeFile(map,JSON.stringify(badMap));
  const bad=await normalize({mappingPath:map,intakePath:ip,manifestPath:mp,rootPath:root,out44:path.join(dir,'bad44.json'),out45:path.join(dir,'bad45.json')});
  await fs.writeFile(map,JSON.stringify(mappings));\n  const tamper=Buffer.from(JSON.stringify(src)+' ');await fs.writeFile(path.join(root,'bundle.json'),tamper);
  const drift=await normalize({mappingPath:path.join(dir,'mapping.json'),intakePath:ip,manifestPath:mp,rootPath:root,out44:path.join(dir,'drift44.json'),out45:path.join(dir,'drift45.json')});
  const pass=ok.status==='NORMALIZED_READY'&&bad.status==='NORMALIZATION_REJECTED'&&drift.status==='NORMALIZATION_REJECTED';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:ok.status,missingPointer:bad.status,sourceDrift:drift.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['mapping','intake','manifest','root','out44','out45','report'];
 const missing=required.filter(k=>!args[k]);if(missing.length){console.error('Usage: node scripts/phase64-lane-b-normalization-adapter.mjs --mapping <mapping.json> --intake <phase63-report.json> --manifest <package-manifest.json> --root <source-root> --out44 <phase44-input.json> --out45 <phase45-input.json> --report <phase64-report.json>');process.exitCode=2;return;}
 const report=await normalize({mappingPath:String(args.mapping),intakePath:String(args.intake),manifestPath:String(args.manifest),rootPath:String(args.root),out44:String(args.out44),out45:String(args.out45)});
 await fs.mkdir(path.dirname(path.resolve(String(args.report))),{recursive:true});await fs.writeFile(String(args.report),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='NORMALIZED_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'NORMALIZATION_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});
