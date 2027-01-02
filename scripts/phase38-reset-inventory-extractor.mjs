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
 {kind:'counter-or-generation',re:/\b(?:generation|revision|version|counter|sequence|eventSeq|nextId|jobId|callCount|hitCount|missCount)\w*\s*[:=]\s*(?:0|1|\d+)/i},
 {kind:'queue-or-cache-name',re:/\b[\w$]*(?:cache|memo|queue|heap|jobs|pending|frontier|index|targets|registry|lookup|bucket|trace|stats)[\w$]*\b/i}
];
function scanDeclarators(source){
 const found=[],keyword=/\b(?:let|var|const)\s+/g;let match;
 while((match=keyword.exec(source))!==null){
  let i=keyword.lastIndex,segmentStart=i,round=0,square=0,curly=0,quote='',escaped=false,lineComment=false,blockComment=false;
  const segments=[];
  for(;i<source.length;i++){
   const ch=source[i],next=source[i+1];
   if(lineComment){if(ch==='\n')lineComment=false;else continue;}
   if(blockComment){if(ch==='*'&&next==='/'){blockComment=false;i++;}continue;}
   if(quote){if(escaped){escaped=false;continue;}if(ch==='\\'){escaped=true;continue;}if(ch===quote)quote='';continue;}
   if(ch==='/'&&next==='/'){lineComment=true;i++;continue;}
   if(ch==='/'&&next==='*'){blockComment=true;i++;continue;}
   if(ch==="'"||ch==='"'||ch.charCodeAt(0)===96){quote=ch;continue;}
   if(ch==='(')round++;else if(ch===')')round=Math.max(0,round-1);
   else if(ch==='[')square++;else if(ch===']')square=Math.max(0,square-1);
   else if(ch==='{')curly++;else if(ch==='}')curly=Math.max(0,curly-1);
   if(round===0&&square===0&&curly===0){
    if(ch===','){segments.push(source.slice(segmentStart,i));segmentStart=i+1;continue;}
    if(ch===';')break;
    if(ch==='\n'){
     let p=i-1;while(p>=segmentStart&&/\s/.test(source[p]))p--;
     if(source[p]!==',')break;
    }
   }
  }
  segments.push(source.slice(segmentStart,i));
  for(const segment of segments){
   const d=segment.match(/^\s*([A-Za-z_$][\w$]*)\s*(?:=\s*([\s\S]*))?$/);
   if(d)found.push({name:d[1],initializer:(d[2]||'').trim(),index:match.index});
  }
  keyword.lastIndex=Math.max(keyword.lastIndex,i+(source[i]===';'?1:0));
 }
 return found;
}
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
 const declarations=[],seen=new Set();
 for(const declaration of scanDeclarators(source)){
  const {name,initializer}=declaration,near=source.slice(declaration.index,Math.min(source.length,declaration.index+360));
  const matched=patterns.filter(p=>p.re.test(initializer)||p.re.test(near));
  if(!matched.length||seen.has(name))continue;seen.add(name);
  const declarationLine=lineAt(source,declaration.index),writes=findWrites(source,name),resets=[],lines=source.split('\n');
  for(let i=0;i<lines.length;i++)if(resetName.test(lines[i])&&(lines[i].includes(name)||lines.slice(i,Math.min(lines.length,i+20)).some(line=>line.includes(name))))resets.push({line:i+1,name:lines[i].trim().slice(0,180)});
  declarations.push({symbol:name,declarationLine,initializer:initializer.slice(0,160),kinds:matched.map(p=>p.kind),writes,resets,resetCoverage:resets.length?'RESET_REFERENCE_CANDIDATE':'NO_RESET_REFERENCE_FOUND',review:'MANUAL_CALLGRAPH_REQUIRED'});
 }
 return declarations.sort((a,b)=>a.declarationLine-b.declarationLine);
}
function selfTest(){
 const source=[
  'let pathValidationMemo = new Map(), priceCache = new Map(), oreTileCache = new Map(), eventSeq = 0;',
  'const nested = makeThing({a:1,b:[2,3]}), pendingPathJobs = [];',
  'let obstacleGridGeneration = 0;',
  'function resetRun(){ pathValidationMemo.clear(); priceCache.clear(); oreTileCache.clear(); eventSeq = 0; obstacleGridGeneration = 0; pendingPathJobs.length = 0; }',
  'function tick(){ obstacleGridGeneration++; eventSeq++; pendingPathJobs.push({id:1}); }'
 ].join('\n');
 const rows=inventory(source),names=rows.map(x=>x.symbol),by=n=>rows.find(x=>x.symbol===n);
 const expected=['pathValidationMemo','priceCache','oreTileCache','eventSeq','nested','pendingPathJobs','obstacleGridGeneration'];
 const pass=expected.every(n=>names.includes(n))&&by('pathValidationMemo').writes.some(x=>x.kind==='collection-mutation')&&by('eventSeq').writes.some(x=>x.kind==='assignment')&&rows.every(x=>x.review==='MANUAL_CALLGRAPH_REQUIRED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',symbols:names,expected},null,2));process.exitCode=pass?0:1;
}

if(args['self-test'])selfTest();
else{
 const sourcePath=String(args.source||'index.html'),out=String(args.out||'artifacts/phase38-reset-inventory.json');
 try{
  const source=await fs.readFile(sourcePath,'utf8'),report={status:'STATIC_CANDIDATES_ONLY',source:sourcePath,sourceBytes:source.length,symbols:inventory(source),policy:'Heuristic static inventory only; manually verify owners, aliases, writes and complete callgraph.'};
  const dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=0;
 }catch(e){console.error(JSON.stringify({status:'PARTIAL_UNVERIFIABLE',source:sourcePath,error:String(e?.message||e)},null,2));process.exitCode=2;}
}
