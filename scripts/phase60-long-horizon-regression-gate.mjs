#!/usr/bin/env node
/** Phase60: post-change long-horizon deterministic regression evidence gate. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const required=[1,30,365,3650];
function validate({phase59,evidence,hashes}){
 const p=obj(phase59),e=obj(evidence),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase59_evidence_bundle_accepted',p.status==='EXECUTION_EVIDENCE_BUNDLE_ACCEPTED'&&obj(p.authority).evidenceAcceptanceOnly===true,{status:p.status??null});
 add('phase59_report_hash_bound',hash(hashes.phase59)&&e.phase59ReportSha256===hashes.phase59,{declared:e.phase59ReportSha256??null,actual:hashes.phase59});
 const runs=arr(e.horizons),byDays=new Map(runs.map(r=>[obj(r).days,r]));
 add('all_required_horizons_present',required.every(d=>byDays.has(d))&&runs.length===required.length,{requiredDays:required,reportedDays:runs.map(r=>obj(r).days)});
 const horizonFailures=[];
 for(const days of required){const r=obj(byDays.get(days));const a=obj(r.runA),b=obj(r.runB);const valid=r.passed===true&&text(r.seed)&&hash(a.fullStateSha256)&&hash(b.fullStateSha256)&&a.fullStateSha256===b.fullStateSha256&&a.simulatedDays===days&&b.simulatedDays===days&&a.deaths===b.deaths&&a.births===b.births&&a.population===b.population&&a.saveLoadDiff===0&&b.saveLoadDiff===0;if(!valid)horizonFailures.push({days,passed:r.passed??null,seed:r.seed??null,hashA:a.fullStateSha256??null,hashB:b.fullStateSha256??null,simulatedDaysA:a.simulatedDays??null,simulatedDaysB:b.simulatedDays??null,saveLoadDiffA:a.saveLoadDiff??null,saveLoadDiffB:b.saveLoadDiff??null});}
 add('horizon_replay_and_save_load_identity',horizonFailures.length===0,{failures:horizonFailures});
 add('runtime_invariants_preserved',e.invariants?.rngUnchanged===true&&e.invariants?.schedulerCadenceUnchanged===true&&e.invariants?.serviceOrderingUnchanged===true&&e.invariants?.populationAccountingPassed===true,{invariants:e.invariants??null});
 add('independent_review_complete',e.independentReview?.accepted===true&&text(e.independentReview.reviewer)&&text(e.independentReview.reviewedAt)&&text(e.independentReview.method),{independentReview:e.independentReview??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'LONG_HORIZON_REGRESSION_EVIDENCE_ACCEPTED':'LONG_HORIZON_REGRESSION_EVIDENCE_REJECTED',checks,findings,sourceHashes:{phase59ReportSha256:hashes.phase59},requiredHorizonsDays:required,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{evidenceAcceptanceOnly:true,runtimeMutationAllowed:false,commitAllowed:false,deployAllowed:false},interpretation:pass?'All required horizons have matched full-state replay hashes, matching population outcomes and zero save/load differences with invariant and independent-review receipts.':'One or more long-horizon runs, replay hashes, save/load checks, invariants or independent review receipts are missing or divergent.'};
}
function selfTest(){
 const hashes={phase59:'a'.repeat(64)};
 const phase59={status:'EXECUTION_EVIDENCE_BUNDLE_ACCEPTED',authority:{evidenceAcceptanceOnly:true}};
 const horizons=required.map(days=>({days,seed:'seed-'+days,passed:true,runA:{fullStateSha256:String(days).padStart(64,'0'),simulatedDays:days,deaths:0,births:2,population:8,saveLoadDiff:0},runB:{fullStateSha256:String(days).padStart(64,'0'),simulatedDays:days,deaths:0,births:2,population:8,saveLoadDiff:0}}));
 const evidence={phase59ReportSha256:hashes.phase59,horizons,invariants:{rngUnchanged:true,schedulerCadenceUnchanged:true,serviceOrderingUnchanged:true,populationAccountingPassed:true},independentReview:{accepted:true,reviewer:'Independent reviewer',reviewedAt:'2027-01-02T00:00:00Z',method:'Fresh checkout replay'}};
 const good=validate({phase59,evidence,hashes});
 const missing=validate({phase59,evidence:{...evidence,horizons:horizons.filter(x=>x.days!==365)},hashes});
 const divergent=validate({phase59,evidence:{...evidence,horizons:horizons.map(x=>x.days===3650?{...x,runB:{...x.runB,fullStateSha256:'f'.repeat(64)}}:x)},hashes});
 const stale=validate({phase59,evidence,hashes:{phase59:'b'.repeat(64)}});
 const invariant=validate({phase59,evidence:{...evidence,invariants:{...evidence.invariants,rngUnchanged:false}},hashes});
 const pass=good.status==='LONG_HORIZON_REGRESSION_EVIDENCE_ACCEPTED'&&[missing,divergent,stale,invariant].every(x=>x.status==='LONG_HORIZON_REGRESSION_EVIDENCE_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingHorizon:missing.status,divergentReplay:divergent.status,staleReceipt:stale.status,invariantRegression:invariant.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const keys=['phase59-report','evidence'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase60-long-horizon-regression-gate.mjs --phase59-report <receipt.json> --evidence <horizon-evidence.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const [phase59,evidence]=await Promise.all(keys.map(k=>read(files[k])));
 const hashes={phase59:await sha(files['phase59-report'])};
 const report=validate({phase59,evidence,hashes});
 const out=String(args.out||'artifacts/phase60-long-horizon-regression-gate.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='LONG_HORIZON_REGRESSION_EVIDENCE_ACCEPTED'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'LONG_HORIZON_REGRESSION_EVIDENCE_REJECTED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
