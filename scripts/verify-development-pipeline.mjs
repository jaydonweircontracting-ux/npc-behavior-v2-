#!/usr/bin/env node
/** Read-only syntax and fixture-self-test gate for development diagnostics. */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';

const root=process.cwd(),dir=path.join(root,'scripts');
if(!fs.existsSync(dir)){console.error('Run from repository root: scripts/ not found.');process.exit(2);}
const all=fs.readdirSync(dir).filter(x=>x.endsWith('.mjs')).sort();
const fixtures=[
 'phase50-artifact-chain-validator.mjs',
 'phase51-population-regression-decision-gate.mjs',
 'phase52-repair-proposal-contract.mjs',
 'phase53-independent-review-receipt.mjs',
 'phase54-implementation-change-set-gate.mjs',
 'phase55-execution-evidence-verifier.mjs',
 'phase56-scanner-verification-receipt-gate.mjs'
];
const checks=[];
const add=(name,pass,detail='')=>checks.push({name,pass:!!pass,detail});
const major=Number(process.versions.node.split('.')[0]);
add('Node.js >=20',major>=20,process.versions.node);
for(const file of all){
 const r=spawnSync(process.execPath,['--check',path.join(dir,file)],{cwd:root,encoding:'utf8',timeout:120000});
 add('syntax: '+file,r.status===0,(r.stderr||r.stdout||'').trim().slice(0,2500));
}
for(const file of fixtures){
 const target=path.join(dir,file);
 if(!fs.existsSync(target)){add('self-test: '+file,false,'File missing');continue;}
 const r=spawnSync(process.execPath,[target,'--self-test'],{cwd:root,encoding:'utf8',timeout:120000});
 let data=null;try{data=JSON.parse((r.stdout||'').trim());}catch{}
 add('self-test: '+file,r.status===0&&data?.selfTest==='PASS',((r.stdout||'')+'\n'+(r.stderr||'')).trim().slice(0,4500)||'No JSON self-test result');
}
const failed=checks.filter(x=>!x.pass);
const report={schemaVersion:1,mode:'READ_ONLY_SYNTAX_AND_FIXTURE_SELF_TESTS',node:process.versions.node,scriptsDiscovered:all.length,syntaxChecks:all.length,fixtureSelfTests:fixtures.length,passed:checks.length-failed.length,failed:failed.length,checks,limitations:[
 'No browser/gameplay or long-horizon simulation is executed.',
 'No real Phase39-56 experiment artifacts are validated.',
 'No Pages deployment or served-build identity is verified.',
 'No files are edited and no commit, push, or deployment is performed.'
],status:failed.length?'FAIL':'PASS'};
console.log(JSON.stringify(report,null,2));
process.exitCode=failed.length?1:0;
