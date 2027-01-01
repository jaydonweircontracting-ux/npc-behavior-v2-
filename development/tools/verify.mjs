import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';

const root=process.cwd();
const manifest=JSON.parse(fs.readFileSync(path.join(root,'development/build-manifest.json'),'utf8'));
const sha1=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');
const failures=[],checks=[];
function check(name,ok,detail=''){checks.push({name,pass:!!ok,detail});if(!ok)failures.push(name)}
const html=fs.readFileSync(path.join(root,'index.html'));
const factory=fs.readFileSync(path.join(root,'development/tools/godmode.js'));
check('index Git blob SHA',sha1(html)===manifest.indexBlob,sha1(html));
check('factory Git blob SHA',sha1(factory)===manifest.factoryBlob,sha1(factory));
const source=html.toString('utf8');
const header=+(source.match(/BUILD #(\d+)/)||[])[1];
const menu=+(source.match(/BUILD #(\d+) · A living world/)||[])[1];
const runtime=+(source.match(/const MY_BUILD=(\d+)/)||[])[1];
check('raw header label',header===manifest.build,String(header));
check('raw menu label',menu===manifest.build,String(menu));
check('runtime MY_BUILD',runtime===manifest.build,String(runtime));
const scripts=[...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>m[2]);
scripts.push(factory.toString('utf8'));
let syntax=true,syntaxCount=0;
for(let i=0;i<scripts.length;i++){try{new vm.Script(scripts[i],{filename:'inline-'+i+'.js'});syntaxCount++}catch(e){syntax=false;checks.push({name:'syntax script '+i,pass:false,detail:String(e.message)});failures.push('syntax script '+i)}}
check('JavaScript syntax',syntax,syntaxCount+'/'+scripts.length+' scripts');
const combined=scripts.join('\n;\n');
const eslint=path.join(root,'node_modules','.bin',process.platform==='win32'?'eslint.cmd':'eslint');
let undefinedScan={status:'NOT_RUN',reason:'Run npm install to install parser-backed ESLint.'};
if(fs.existsSync(eslint)){
 const run=spawnSync(eslint,['--stdin','--stdin-filename','npc-combined.js'],{cwd:root,input:combined,encoding:'utf8',shell:process.platform==='win32'});
 undefinedScan={status:run.status===0?'PASS':'FAIL',exitCode:run.status,output:(run.stdout+'\n'+run.stderr).trim().slice(0,12000)};
 check('undefined / TDZ scan',run.status===0,undefinedScan.output);
}else check('undefined / TDZ scan',false,'NOT_RUN: npm install required');
if(process.argv.includes('--served')){
 const base='https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/';
 const [page,script]=await Promise.all([fetch(base+'?verify='+Date.now()),fetch(base+'development/tools/godmode.js?verify='+Date.now())]);
 const [pageText,toolText]=await Promise.all([page.text(),script.text()]);
 check('Pages HTTP status',page.ok&&script.ok,String(page.status)+' / '+script.status);
 check('Pages HTML raw=served SHA',sha1(Buffer.from(pageText))===manifest.indexBlob,sha1(Buffer.from(pageText)));
 check('Pages factory raw=served SHA',sha1(Buffer.from(toolText))===manifest.factoryBlob,sha1(Buffer.from(toolText)));
 check('Pages labels',+(pageText.match(/BUILD #(\d+)/)||[])[1]===manifest.build&&+(pageText.match(/BUILD #(\d+) · A living world/)||[])[1]===manifest.build,'served header/menu');
}
const report={build:manifest.build,baseCommit:manifest.baseCommit,checks,undefinedScan,pass:failures.length===0};
console.log(JSON.stringify(report,null,2));
process.exitCode=failures.length?1:0;
