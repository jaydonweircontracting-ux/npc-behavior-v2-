#!/usr/bin/env node
/** Phase52A: lexical scan for literal backslash-n statement separators. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT=process.cwd();
const EXT=new Set(['.js','.mjs','.cjs','.jsx','.ts','.tsx']);
const SKIP=new Set(['node_modules','.git','dist','coverage']);
function scanSource(source,file='<fixture>'){
 const hits=[];let i=0,line=1,col=1,state='code',quote='',escaped=false;
 const advance=()=>{const c=source[i++];if(c==='\n'){line++;col=1;}else col++;return c;};
 while(i<source.length){
  const c=source[i],n=source[i+1];
  if(state==='line-comment'){if(c==='\n')state='code';advance();continue;}
  if(state==='block-comment'){if(c==='*'&&n==='/'){advance();advance();state='code';}else advance();continue;}
  if(state==='single'||state==='double'||state==='template'){
   if(escaped){escaped=false;advance();continue;}
   if(c==='\\'){escaped=true;advance();continue;}
   if((state==='single'&&c==="'")||(state==='double'&&c==='"')||(state==='template'&&c==='`')){state='code';advance();continue;}
   advance();continue;
  }
  if(c==='/'&&n==='/'){advance();advance();state='line-comment';continue;}
  if(c==='/'&&n==='*'){advance();advance();state='block-comment';continue;}
  if(c==='/' ){
   const prev=source.slice(0,i).match(/\\S(?=\\s*$)/)?.[0]??'';
   if(!prev||'=(:,[!&|?{};'.includes(prev)){
    advance();let inClass=false,rxEscaped=false;
    while(i<source.length){const r=source[i];if(rxEscaped){rxEscaped=false;advance();continue;}if(r.charCodeAt(0)===10)break;advance();}
    continue;
   }
  }
  if(c==="'" ){advance();state='single';continue;}
  if(c==='"'){advance();state='double';continue;}
  if(c==='`'){advance();state='template';continue;}
  if(c==='\\'&&n==='n'){
   hits.push({file,line,column:col,context:source.slice(Math.max(0,i-28),Math.min(source.length,i+42)).replace(/\n/g,'[LF]')});
   advance();advance();continue;
  }
  advance();
 }
 return hits;
}
async function walk(dir,out=[]){
 for(const ent of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  if(SKIP.has(ent.name))continue;
  const full=path.join(dir,ent.name);
  if(ent.isDirectory())await walk(full,out);
  else if(ent.isFile()&&EXT.has(path.extname(ent.name)))out.push(full);
 }
 return out;
}
async function main(){
 if(process.argv.includes('--self-test')){
  const slashN=String.fromCharCode(92)+'n';
  const malformed=[
   " add('phase51_approved',d.status==='APPROVED_REPAIR_PROPOSAL_READY'&&d.decision==='APPROVE_PROPOSAL'&&d.reviewAccepted===true&&d.repairProposalAuthorized===true,{status:d.status??null,decision:d.decision??null,reviewAccepted:d.reviewAccepted===true,repairProposalAuthorized:d.repairProposalAuthorized===true});"+slashN+" const phase51Checks=obj(d.checks),phase51CheckNames=Object.keys(phase51Checks);",
   " const p46=obj(phase46),owners=arr(p46.replicates);"+slashN+" add('phase46_owner_confirmation',p46.status==='REPEATED_POPULATION_OWNER_PATH_CONFIRMED'&&owners.length===3&&owners.every(x=>obj(x.owner).complete===true),{status:p46.status??null,replicates:owners.length,ownerComplete:owners.map(x=>obj(x.owner).complete===true)});",
   " const phase46={status:'REPEATED_POPULATION_OWNER_PATH_CONFIRMED',replicates:[1,2,3].map(()=>({owner:{complete:true}}))};"+slashN+" const fullDecision={...decision,checks:{a:{pass:true},b:{pass:true},c:{pass:true},human_policy_review:{pass:true}}};"
  ].join(String.fromCharCode(10));
  const valid="const s='"+slashN+"'; // "+slashN+String.fromCharCode(10)+"const t=`"+slashN+"`;";
  const fixture=scanSource(malformed,'phase52-pre-fix-fixture');
  const validHits=scanSource(valid,'valid-escape-fixture');
  const pass=fixture.length===3&&fixture.map(x=>x.line).join(',')==='1,2,3'&&validHits.length===0;
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',preFixPatternCaught:fixture.length===3,preFixPatternHits:fixture,validEscapesIgnored:validHits.length===0},null,2));
  process.exitCode=pass?0:1;return;
 }
 const files=await walk(ROOT);
 const findings=[];
 for(const file of files){const src=await fs.readFile(file,'utf8');findings.push(...scanSource(src,path.relative(ROOT,file)));}
 const report={schemaVersion:1,status:findings.length?'LITERAL_BACKSLASH_N_FOUND':'NO_LITERAL_BACKSLASH_N_OUTSIDE_LITERALS',filesScanned:files.length,extensions:[...EXT],findingCount:findings.length,findings,scanner:{commentsAndQuotedStringsIgnored:true,templateLiteralsIgnored:true,fixtureRequired:true}};
 console.log(JSON.stringify(report,null,2));process.exitCode=findings.length?2:0;
}
main().catch(e=>{console.error(String(e?.stack||e));process.exitCode=2;});
