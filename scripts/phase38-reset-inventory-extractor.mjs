#!/usr/bin/env node
/**
 * Phase 38: heuristic reset-inventory extractor.
 * Static discovery only; output is a review queue, never proof of reset completeness.
 */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((out,value,index,all)=>{if(value.startsWith('--'))out.push([value.slice(2),all[index+1]&&!all[index+1].startsWith('--')?all[++index]:true]);return out;},[]));
const patterns=[
 {kind:'collection',re:/\b(?:new\s+)?(?:Map|Set|WeakMap|WeakSet)\s*(?:<[^;=]+>)?\s*\(/},
 {kind:'array',re:/\[\s*(?:\]|[\s\S]{0,120}?\])/},
 {kind:'object',re:/\{\s*[A-Za-z_$][\w$]*\s*:/},
 {kind:'counter-or-generation',re:/\b(?:generation|revision|version|counter|sequence|nextId|jobId|callCount|hitCount|missCount)\w*\s*[:=]\s*(?:0|1|\d+)/i},
 {kind:'queue-or-cache-name',re:/\b[\w$]*(?:cache|memo|queue|heap|jobs|pending|frontier|index|targets|registry|lookup|bucket|trace|stats)[\w$]*\b/i}
];
const mutableDecl=/\b(?:let|var|const)\s+([A-Za-z_$][\w$]*)\s*(?:=\s*([^;\n]{1,180}))?/g;
const resetName=/\b(?:reset|clear|invalidate|rebuild|initialize|init|newGame|factory|startRun|resetRun)\w*\b/i;
const writePatterns=[
 {kind:'assignment',re:/\bNAME\s*(?:\+\+|--|\+=|-=|\*=|=(?!=|>))/},
 {kind:'collection-mutation',re:/\bNAME\s*\.\s*(?:set|add|delete|clear|push|pop|shift|unshift|splice)\s*\(/},
 {kind:'property-mutation',re:/\bNAME\s*\[[^\]]+\]\s*=/}
];
function lineAt(source,index){return source.slice(0,index).split('\n').length;}
function findWrites(source,name){
 const found=[];
 for(const p of writePatterns){const re=new RegExp(p.re.source.replaceAll('NAME',name),'g');let m;while((m=re.exec(source))!==null)found.push({line:lineAt(source,m.index),kind:p.kind,snippet:source.slice(m.index,Math.min(source.length,m.index+150)).split('\n')[0].trim()});}
 return found.sort((a,b)=>a.line-b.line);
}
function inventory(source){
 const declarations=[],seen=new Set();let m;
 while((m=mutableDecl.exec(source))!==null){
  const name=m[1],initializer=m[2]||'',near=source.slice(m.index,Math.min(source.length,m.index+240));
  const matched=patterns.filter(p=>p.re.test(initializer)||p.re.test(near));
  if(!matched.length||seen.has(name))continue;seen.add(name);
  const declarationLine=lineAt(source,m.index),writes=findWrites(source,name),resets=[],lines=source.split('\n');
  for(let i=0;i<lines.length;i++)if(resetName.test(lines[i])&&(lines[i].includes(name)||lines.slice(i,Math.min(lines.length,i+20)).some(line=>line.includes(name))))resets.push({line:i+1,name:lines[i].trim().slice(0,180)});
  declarations.push({symbol:name,declarationLine,initializer:initializer.slice(0,160),kinds:matched.map(p=>p.kind),writes,resets,resetCoverage:resets.length?'RESET_REFERENCE_CANDIDATE':'NO_RESET_REFERENCE_FOUND',review:'MANUAL_CALLGRAPH_REQUIRED'});
 }
 return declarations.sort((a,b)=>a.declarationLine-b.declarationLine);
}
function selfTest(){
 const source=['let pathValidationMemo = new Map();','let obstacleGridGeneration = 0;','const pendingPathJobs = [];','function resetRun(){ pathValidationMemo.clear(); obstacleGridGeneration = 0; pendingPathJobs.length = 0; }','function tick(){ obstacleGridGeneration++; pendingPathJobs.push({id:1}); }'].join('\n');
 const rows=inventory(source),names=rows.map(x=>x.symbol);
 const pass=['pathValidationMemo','obstacleGridGeneration','pendingPathJobs'].every(n=>names.includes(n))&&rows.find(x=>x.symbol==='pathValidationMemo').writes.some(x=>x.kind==='collection-mutation')&&rows.find(x=>x.symbol==='obstacleGridGeneration').writes.some(x=>x.kind==='assignment')&&rows.every(x=>x.review==='MANUAL_CALLGRAPH_REQUIRED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',symbols:names,rows},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.source){console.error('Usage: node scripts/phase38-reset-inventory-extractor.mjs --source <runtime.js|index.html> [--out <inventory.json>]');process.exitCode=2;}
else{try{const source=await fs.readFile(String(args.source),'utf8'),rows=inventory(source);const report={schemaVersion:1,status:'STATIC_CANDIDATES_ONLY',source:String(args.source),symbolCount:rows.length,coverage:'Heuristic regex scan; nested scopes, aliases, destructuring, closures and indirect writes require manual review.',symbols:rows,requiredManualChecks:['Search all mutable declarations, including destructuring and closure captures.','Resolve each write to its owner and lifecycle.','Trace reset call graph from New Game, factory, repeat and load.','Prove clear/reset happens before any simulation work.','Add runtime before/after fingerprints; static references are not proof.']};const output=String(args.out||'artifacts/phase38-reset-inventory.json'),dir=output.includes('/')?output.slice(0,output.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,symbolCount:rows.length,output},null,2));}catch(error){console.error('PARTIAL_UNVERIFIABLE: '+String(error?.message||error));process.exitCode=2;}}
