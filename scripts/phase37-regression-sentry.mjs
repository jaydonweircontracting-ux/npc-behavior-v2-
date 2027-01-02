#!/usr/bin/env node
/** Phase37: fail-closed build regression sentry; it never infers runtime evidence. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const same=(a,b)=>a!==null&&a!==undefined&&b!==null&&b!==undefined&&String(a)===String(b);
function identity(manifest,evidence){const m=obj(manifest),e=obj(evidence),i=obj(e.identity),checks={
 manifestBuild:Number.isInteger(Number(m.build)),expectedBuild:same(i.expectedBuild,m.build),servedBuild:same(i.servedBuild,m.build),
 rawLabel:same(i.rawLabel??i.rawServedLabel,m.build),servedBlob:Boolean(m.indexBlob)&&same(i.servedBlob??i.servedIndexBlob,m.indexBlob),
 pageErrors:Array.isArray(e.pageErrors)&&e.pageErrors.length===0,unhandled:Array.isArray(e.unhandledRejections)&&e.unhandledRejections.length===0};
 return{status:Object.values(checks).every(Boolean)?'PASS':'FAIL',checks};}
function value(e,k){const v=e?.metrics?.[k]??e?.[k];return typeof v==='number'&&Number.isFinite(v)?v:null;}
function audit({manifest,candidate,baseline}){const id=identity(manifest,candidate);
 if(id.status!=='PASS')return{status:'IDENTITY_REJECTED',identity:id,regressions:[],reason:'Raw label, served build/blob, or zero-error evidence failed.'};
 if(!baseline?.certified||baseline.identity?.status!=='PASS')return{status:'BASELINE_UNCERTIFIED',identity:id,regressions:[]};
 const diffMetric=(e,k)=>{const v=e?.metrics?.[k]??e?.[k];if(typeof v==='boolean')return{value:v,status:v?'FAIL':'PASS'};if(typeof v==='number'&&Number.isFinite(v))return{value:v,status:v===0?'PASS':'FAIL'};return{value:null,status:'NOT_RUN'};};
 const gates=['peopleDiff','fieldDiff'].map(k=>{const r=diffMetric(candidate,k);return{key:k,...r,limit:'false or 0'};});
 const health=['deaths','hutless'].map(k=>{const v=value(candidate,k);return{key:k,value:v,limit:0,status:v===null?'NOT_RUN':v<=0?'PASS':'FAIL'};});
 const metrics=[...gates,...health];
 for(const k of ['alive','births','reserve','reserveMin','wallMs','intervals','candidateSearchMs','pathValidateMs']){const v=value(candidate,k);metrics.push({key:k,value:v,status:v===null?'NOT_RUN':'RECORDED'});}
 const regressions=metrics.filter(x=>x.status==='FAIL'),missing=metrics.filter(x=>x.status==='NOT_RUN');
 return{status:regressions.length?'REGRESSION_DETECTED':missing.length?'PARTIAL_UNVERIFIABLE':'NO_REGRESSION_DETECTED',
 candidate:{build:manifest.build,indexBlob:manifest.indexBlob},baseline:{build:baseline.identity.servedBuild,blob:baseline.identity.servedBlob},identity:id,metrics,regressions,missing,
 policy:'No-regression is not certification; repeat determinism and horizon gates remain separate.'};}
function selfTest(){
 const manifest={build:12,indexBlob:'b12'},baseline={certified:true,identity:{status:'PASS',servedBuild:11,servedBlob:'b11'}};
 const completeMetrics={peopleDiff:false,fieldDiff:false,deaths:0,hutless:0,alive:8,births:2,reserve:900,reserveMin:300,wallMs:1200,intervals:500,candidateSearchMs:100,pathValidateMs:200};
 const candidate={identity:{expectedBuild:12,servedBuild:12,rawLabel:12,servedBlob:'b12'},pageErrors:[],unhandledRejections:[],metrics:completeMetrics};
 const good=audit({manifest,candidate,baseline}),stale=audit({manifest,candidate:{...candidate,identity:{...candidate.identity,rawLabel:11}},baseline});
 const missingIdentity=audit({manifest,candidate:{...candidate,pageErrors:undefined},baseline});
 const bad=audit({manifest,candidate:{...candidate,metrics:{...completeMetrics,peopleDiff:347}},baseline});
 const boolDiff=audit({manifest,candidate:{...candidate,metrics:{...completeMetrics,peopleDiff:false,fieldDiff:false}},baseline});
 const boolRegression=audit({manifest,candidate:{...candidate,metrics:{...completeMetrics,peopleDiff:true}},baseline});
 const incompleteWithRegression=audit({manifest,candidate:{...candidate,metrics:{...completeMetrics,peopleDiff:true,fieldDiff:undefined,wallMs:undefined}},baseline});
 const incompleteOnly=audit({manifest,candidate:{...candidate,metrics:{...completeMetrics,wallMs:undefined}},baseline});
 const pass=good.status==='NO_REGRESSION_DETECTED'&&boolDiff.status==='NO_REGRESSION_DETECTED'&&boolRegression.status==='REGRESSION_DETECTED'&&stale.status==='IDENTITY_REJECTED'&&missingIdentity.status==='IDENTITY_REJECTED'&&bad.status==='REGRESSION_DETECTED'&&incompleteWithRegression.status==='REGRESSION_DETECTED'&&incompleteOnly.status==='PARTIAL_UNVERIFIABLE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,stale:stale.status,missingIdentity:missingIdentity.status,regression:bad.status,booleanDiff:boolDiff.status,booleanRegression:boolRegression.status,incompleteWithRegression:incompleteWithRegression.status,incompleteOnly:incompleteOnly.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.manifest||!args.candidate||!args.baseline){console.error('Usage: node scripts/phase37-regression-sentry.mjs --manifest <manifest.json> --candidate <served.json> --baseline <certified.json> [--out <report.json>]');process.exitCode=2;}
else{try{const read=async p=>JSON.parse(await fs.readFile(String(p),'utf8'));const report=audit({manifest:await read(args.manifest),candidate:await read(args.candidate),baseline:await read(args.baseline)});const out=String(args.out||'artifacts/phase37-regression-sentry.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='NO_REGRESSION_DETECTED'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}
