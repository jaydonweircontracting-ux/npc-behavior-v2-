#!/usr/bin/env node
/**
 * Run the repository's development diagnostic verification gates.
 * Read-only: syntax checks and fixture-only self-tests.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';

const root=process.cwd();
const scriptsDir=path.join(root,'scripts');
const allScripts=fs.readdirSync(scriptsDir).filter(name=>name.endsWith('.mjs')).sort();
const fixtureTests=[
  'phase50-artifact-chain-validator.mjs',
  'phase51-population-regression-decision-gate.mjs',
  'phase52-repair-proposal-contract.mjs',
  'phase53-independent-review-receipt.mjs',
  'phase54-implementation-change-set-gate.mjs',
  'phase55-execution-evidence-verifier.mjs'
];
const checks=[];
const add=(name,pass,detail='')=>checks.push({name,pass:!!pass,detail});
const major=Number(process.versions.node.split('.')[0]);
add('Node.js >=20',major>=20,process.versions.node);
if(!fs.existsSync(scriptsDir)){
  console.error('scripts/ directory not found; run from repository root.');
  process.exit(2);
}
for(const file of allScripts){
  const run=spawnSync(process.execPath,['--check',path.join(scriptsDir,file)],{cwd:root,encoding:'utf8',timeout:120000});
  add('syntax: '+file,run.status===0,(run.stderr||run.stdout||'').trim().slice(0,3000));
}
for(const file of fixtureTests){
  const target=path.join(scriptsDir,file);
  if(!fs.existsSync(target)){add('self-test: '+file,false,'File missing');continue;}
  const run=spawnSync(process.execPath,[target,'--self-test'],{cwd:root,encoding:'utf8',timeout:120000});
  const output=(run.stdout||'')+'\n'+(run.stderr||'');
  let payload=null;
  try{payload=JSON.parse(run.stdout.trim());}catch{}
  add('self-test: '+file,run.status===0&&payload?.selfTest==='PASS',output.trim().slice(0,5000)||'No self-test report emitted');
}
const failed=checks.filter(x=>!x.pass);
const report={
  schemaVersion:1,
  mode:'READ_ONLY_SYNTAX_AND_FIXTURE_SELF_TESTS',
  node:process.versions.node,
  scriptsDiscovered:allScripts.length,
  syntaxChecks:allScripts.length,
  fixtureSelfTests:fixtureTests.length,
  passed:checks.length-failed.length,
  failed:failed.length,
  checks,
  limitations:[
    'Does not execute browser/gameplay simulations or long-horizon population tests.',
    'Does not validate real Phase39-54 experiment artifacts.',
    'Does not prove GitHub Pages deployment or served-build identity.',
    'Does not edit files, commit, push, or deploy.'
  ],
  status:failed.length?'FAIL':'PASS'
};
console.log(JSON.stringify(report,null,2));
process.exitCode=failed.length?1:0;
