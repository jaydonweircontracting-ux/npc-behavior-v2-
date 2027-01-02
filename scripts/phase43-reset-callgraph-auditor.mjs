#!/usr/bin/env node
/** Phase43: validate explicit reset callgraph reachability for suspect mutable symbols. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const required=['newGame','internalRepeat','loadGame'];
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const same=(a,b)=>a!==undefined&&b!==undefined&&String(a)===String(b);
function audit(input){
 const identity=obj(input.identity),identityChecks={
  rawLabel:same(identity.rawLabel,identity.expectedBuild),servedBuild:same(identity.servedBuild,identity.expectedBuild),
  servedBlob:same(identity.servedBlob,identity.expectedBlob),
  pageErrors:Array.isArray(input.pageErrors)&&input.pageErrors.length===0,
  unhandledRejections:Array.isArray(input.unhandledRejections)&&input.unhandledRejections.length===0
 };
 const symbols=arr(input.symbols),rows=[],duplicates=[];
 const seen=new Set();
 for(const row of symbols){
  if(seen.has(row.symbol))duplicates.push(row.symbol);seen.add(row.symbol);
  const paths=obj(row.entrypoints),results=[];
  for(const entry of required){
   const p=obj(paths[entry]),chain=arr(p.callPath);
   const hasTarget=nonblank(p.resetFunction)&&chain.includes(p.resetFunction);
   const status=p.reachable===true&&hasTarget&&nonblank(p.entryFunction)&&p.observed===true&&nonblank(p.runId)?'REACHABLE':
    p.reachable===false?'NO_RESET_PATH':'UNVERIFIABLE';
   results.push({entrypoint:entry,status,entryFunction:p.entryFunction??null,resetFunction:p.resetFunction??null,callPath:chain,runId:p.runId??null});
  }
  const missing=[...(!nonblank(row.ownerScope)?['ownerScope']:[]),...(arr(row.writeSites).length?[]:['writeSites']),...(row.writeSitesVerified===true?[]:['writeSitesVerified']),...results.filter(x=>x.status!=='REACHABLE').map(x=>x.entrypoint+':'+x.status)];
  rows.push({symbol:row.symbol??null,ownerScope:row.ownerScope??null,resetSites:arr(row.resetSites),entrypoints:results,status:missing.length?'INCOMPLETE':'ALL_ENTRYPOINTS_REACH_RESET',missing});
 }
 const unreachable=rows.filter(r=>r.entrypoints.some(x=>x.status==='NO_RESET_PATH'));
 const incomplete=rows.filter(r=>r.status!=='ALL_ENTRYPOINTS_REACH_RESET');
 const status=!Object.values(identityChecks).every(Boolean)?'IDENTITY_REJECTED':
  unreachable.length?'RESET_CALLGRAPH_GAP_CONFIRMED':
  !symbols.length||duplicates.length||incomplete.length?'PARTIAL_UNVERIFIABLE':'RESET_CALLGRAPH_REACHABILITY_MAPPED';
 return{status,identity:{status:Object.values(identityChecks).every(Boolean)?'PASS':'IDENTITY_REJECTED',checks:identityChecks},
  summary:{symbolCount:symbols.length,complete:rows.length-incomplete.length,incomplete:incomplete.length,unreachable:unreachable.length,duplicates},
  symbols:rows,policy:'Reachability evidence maps call paths only. It does not prove that reset effects are complete or that fingerprints return to a clean baseline; pair with Phase41/42.'};
}
function selfTest(){
 const identity={rawLabel:43,expectedBuild:43,servedBuild:43,servedBlob:'blob43',expectedBlob:'blob43'};
 const row={symbol:'priceCache',ownerScope:'worldFactory',writeSites:[{line:10}],writeSitesVerified:true,resetSites:[{function:'resetTransientNavigationCaches',line:5585}],entrypoints:{}};
 for(const entry of required)row.entrypoints[entry]={reachable:true,entryFunction:entry==='loadGame'?'loadGame':entry,resetFunction:'resetTransientNavigationCaches',callPath:[entry,'resetTransientNavigationCaches'],observed:true,runId:entry+'-run'};
 const good=audit({identity,pageErrors:[],unhandledRejections:[],symbols:[row]});
 const gap={...row,entrypoints:{...row.entrypoints,newGame:{reachable:false,entryFunction:'newGame',callPath:[],observed:true,runId:'new'}}};
 const bad=audit({identity,pageErrors:[],unhandledRejections:[],symbols:[gap]});
 const missing=audit({identity,pageErrors:[],unhandledRejections:[],symbols:[{...row,entrypoints:{}}]});
 const pass=good.status==='RESET_CALLGRAPH_REACHABILITY_MAPPED'&&bad.status==='RESET_CALLGRAPH_GAP_CONFIRMED'&&missing.status==='PARTIAL_UNVERIFIABLE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,gap:bad.status,missing:missing.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase43-reset-callgraph-auditor.mjs --input <reset-callgraph-evidence.json> [--out <phase43-report.json>]');process.exitCode=2;}
else{try{const input=JSON.parse(await fs.readFile(String(args.input),'utf8')),report=audit(input),out=String(args.out||'artifacts/phase43-reset-callgraph-audit.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RESET_CALLGRAPH_REACHABILITY_MAPPED'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}
