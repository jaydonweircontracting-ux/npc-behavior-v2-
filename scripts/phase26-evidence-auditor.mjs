#!/usr/bin/env node
/**
 * Independent Phase 26 evidence-pack auditor.
 * node scripts/phase26-evidence-auditor.mjs --report artifacts/phase26-orchestrator-report.json --evidence artifacts/phase26-muse-evidence.json
 * node scripts/phase26-evidence-auditor.mjs --self-test
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((a,v,i,x)=>{if(v.startsWith('--'))a.push([v.slice(2),x[i+1]&&!x[i+1].startsWith('--')?x[++i]:true]);return a},[]));
const finite=v=>v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
const audit=(report,evidence)=>{
  const checks={};
  const add=(name,pass,available,detail)=>checks[name]={verdict:!available?'NOT_RUN':pass?'PASS':'FAIL',detail:detail??null};
  const identity=report?.identity||{};
  const idAvailable=identity.expectedBuild!==undefined&&identity.expectedIndexBlob&&identity.servedIndexBlob;
  add('servedIdentity',idAvailable&&identity.status==='PASS'&&identity.rawServedMatch===true&&
    identity.factoryRawServedMatch===true&&identity.expectedFactoryBlob===identity.servedFactoryBlob&&
    identity.expectedIndexBlob===identity.servedIndexBlob&&identity.expectedBuild===identity.observedHeader&&
    identity.expectedBuild===identity.observedMenu,idAvailable,identity);
  const errors=Array.isArray(report?.pageErrors)?report.pageErrors:null;
  add('pageErrors',errors!==null&&errors.length===0,errors!==null,{count:errors?.length??null,first:errors?.slice(0,5)||[]});
  const year=(name,expectedMinutes)=>{
    const p=report?.probes?.[name],s=p?.summary;
    const available=!!s&&p.verdict==='CAPTURED'&&finite(s.minutesAdvanced)!==null;
    const pass=available&&s.exactRequestedAdvance===true&&finite(s.minutesAdvanced)===expectedMinutes;
    return{verdict:!available?'NOT_RUN':pass?'PASS':'FAIL',minutesAdvanced:finite(s?.minutesAdvanced),
      expectedMinutes,exactRequestedAdvance:s?.exactRequestedAdvance??null,alive:finite(s?.alive),
      deaths:finite(s?.deaths?.total??s?.deaths),births:finite(s?.births),probeVerdict:p?.verdict??'NOT_RUN'};
  };
  checks.year1=year('year1',518400);
  checks.year10=year('year10',5184000);
  checks.year100=year('year100',51840000);
  const reproduction=(name)=>{
    const r=evidence?.runs?.[name],births=finite(r?.births),conceptions=finite(r?.conceptions),alive=finite(r?.alive),deaths=finite(r?.deaths);
    const available=!!r&&[births,conceptions,alive,deaths].every(x=>x!==null)&&typeof r.exact==='boolean';
    const pass=available&&r.exact&&births>0&&conceptions>0;
    return{verdict:!available?'NOT_RUN':pass?'PASS':'FAIL',births,conceptions,alive,deaths,exact:r?.exact??null,
      birthPerConception:births!==null&&conceptions>0?Number((births/conceptions).toFixed(4)):null};
  };
  checks.reproduction10=reproduction('plus10');
  checks.reproduction100=reproduction('plus100');
  const dialogue=(mode)=>{
    const d=evidence?.dialogue?.[mode],t=d?.transcriptChecks||{};
    const pct=finite(d?.uniqueLinePct),lines=finite(d?.totalLines);
    const fields=['sameSpeakerConsecutive','duplicateConsecutive','emptyLines','directionFailures'];
    const counts=Object.fromEntries(fields.map(k=>[k,finite(t[k])]));
    const available=!!d&&pct!==null&&lines!==null&&lines>0&&fields.every(k=>counts[k]!==null);
    const pass=available&&pct>=50&&fields.every(k=>counts[k]===0);
    return{verdict:!available?'NOT_RUN':pass?'PASS':'FAIL',uniqueLinePct:pct,totalLines:lines,checks:counts};
  };
  checks.dialogueRealtime=dialogue('realtime');
  checks.dialogueSkip=dialogue('skip');
  const god=report?.probes?.godmode||{},godResult=god.godmode||{},godDet=godResult.determinism||{};
  const gi=god.godmodeRawServed||{};
  const giAvailable=gi.rawServed!==undefined&&gi.expectedBuild!==undefined;
  add('godmodeRawServed',giAvailable&&gi.rawServed===true&&gi.matches===true&&
    Number(gi.rawHeader)===Number(gi.expectedBuild)&&Number(gi.rawMenu)===Number(gi.expectedBuild)&&
    Number(gi.runtimeBuild)===Number(gi.expectedBuild),giAvailable,gi);
  const det=evidence?.determinism||god.determinismEvidence||{};
  const calls=Array.isArray(god.hashCalls)?god.hashCalls:[];
  const hashA=det.runA?.hash??calls[0]?.result?.hash??godDet.hashA??godDet.firstHash;
  const hashB=det.runB?.hash??calls[2]?.result?.hash??godDet.hashB??godDet.repeatHash;
  const ha=hashA,hb=hashB;
  const pd=finite(det.peopleDiff??godDet.peopleDiff??godResult.peopleDiff);
  const fd=finite(det.fieldDiff??godDet.fieldDiff??godResult.fieldDiff);
  const detAvailable=ha!==undefined&&ha!==null&&hb!==undefined&&hb!==null&&pd!==null&&fd!==null;
  add('determinism',detAvailable&&String(ha)===String(hb)&&pd===0&&fd===0,detAvailable,
    {hashA:ha??null,hashB:hb??null,peopleDiff:pd,fieldDiff:fd,source:det.runA||det.runB?'normalized-evidence':'godmode-fallback'});
  const verdicts=Object.values(checks).map(x=>x.verdict);
  const overall=verdicts.some(x=>x==='FAIL')?'FAIL':verdicts.every(x=>x==='PASS')?'PASS':'PARTIAL_UNVERIFIABLE';
  return{schemaVersion:1,auditedAt:new Date().toISOString(),build:report?.identity?.expectedBuild??evidence?.build??null,
    sourceReport:report?.requestedUrl??null,overall,checks,rule:'No missing or incomplete evidence can produce PASS.'};
};
const selfTest=()=>{
  const fixtureReport={requestedUrl:'fixture',identity:{status:'PASS',expectedBuild:1160,observedHeader:1160,observedMenu:1160,
    expectedIndexBlob:'a',servedIndexBlob:'a',rawServedMatch:true,expectedFactoryBlob:'b',servedFactoryBlob:'b',factoryRawServedMatch:true},
    pageErrors:[],probes:{year1:{verdict:'CAPTURED',summary:{minutesAdvanced:518400,exactRequestedAdvance:true}},
      year10:{verdict:'CAPTURED',summary:{minutesAdvanced:5184000,exactRequestedAdvance:true}},
      year100:{verdict:'CAPTURED',summary:{minutesAdvanced:51840000,exactRequestedAdvance:true}},
      godmode:{verdict:'CAPTURED',godmodeRawServed:{expectedBuild:1160,rawServed:true,rawHeader:1160,rawMenu:1160,runtimeBuild:1160,matches:true}}}};
  const fixtureEvidence={build:1160,runs:{plus10:{births:2,conceptions:3,alive:8,deaths:1,exact:true},
    plus100:{births:9,conceptions:12,alive:4,deaths:7,exact:true}},
    dialogue:{realtime:{uniqueLinePct:80,totalLines:100,transcriptChecks:{sameSpeakerConsecutive:0,duplicateConsecutive:0,emptyLines:0,directionFailures:0}},
      skip:{uniqueLinePct:65,totalLines:100,transcriptChecks:{sameSpeakerConsecutive:0,duplicateConsecutive:0,emptyLines:0,directionFailures:0}}},
    determinism:{runA:{hash:'abc'},runB:{hash:'abc'},peopleDiff:0,fieldDiff:0}};
  const good=audit(fixtureReport,fixtureEvidence);
  const bad=audit({...fixtureReport,probes:{...fixtureReport.probes,year100:{verdict:'NOT_RUN'}}},fixtureEvidence);
  const godmodeFallback=audit({...fixtureReport,probes:{...fixtureReport.probes,godmode:{determinismEvidence:{runA:{hash:'z'},runB:{hash:'z'},peopleDiff:0,fieldDiff:0}}}},
    {...fixtureEvidence,determinism:null});
  const missingDiff=audit(fixtureReport,{...fixtureEvidence,determinism:{runA:{hash:'abc'},runB:{hash:'abc'}}});
  const missingInputs=audit({},{});
  const pass=good.overall==='PASS'&&bad.overall==='PARTIAL_UNVERIFIABLE'&&missingInputs.overall==='PARTIAL_UNVERIFIABLE'&&
    Object.values(bad.checks).some(x=>x.verdict==='NOT_RUN')&&godmodeFallback.checks.determinism.verdict==='PASS'&&
    missingDiff.checks.determinism.verdict==='NOT_RUN';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',completeFixture:good.overall,missingProbeFixture:bad.overall,
    missingProbeNeverPass:Object.values(bad.checks).some(x=>x.verdict==='NOT_RUN'),missingInputsPartial:missingInputs.overall,godmodeFallback:godmodeFallback.checks.determinism.verdict,
    missingDiffNeverPass:missingDiff.checks.determinism.verdict},null,2));
  process.exitCode=pass?0:1;
};
if(args['self-test'])selfTest();
else{
  if(!args.report||!args.evidence){
    console.error('Usage: node scripts/phase26-evidence-auditor.mjs --report <orchestrator.json> --evidence <muse-evidence.json> [--out <audit.json>]');
    process.exitCode=2;
  }else{
    const safeRead=async(file)=>{try{return{value:JSON.parse(await fs.readFile(String(file),'utf8')),status:'READ'}}catch(error){return{value:null,status:error?.code==='ENOENT'?'MISSING':'INVALID',error:String(error?.message||error)}}};
    const reportInput=await safeRead(args.report),evidenceInput=await safeRead(args.evidence);
    const result=audit(reportInput.value||{},evidenceInput.value||{});
    result.inputs={report:{path:String(args.report),status:reportInput.status,error:reportInput.error||null},
      evidence:{path:String(args.evidence),status:evidenceInput.status,error:evidenceInput.error||null}};
    if(reportInput.status!=='READ'||evidenceInput.status!=='READ')result.overall=result.overall==='FAIL'?'FAIL':'PARTIAL_UNVERIFIABLE';
    const output=JSON.stringify(result,null,2),out=String(args.out||'artifacts/phase26-independent-audit.json');
    const parent=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';
    await fs.mkdir(parent,{recursive:true});await fs.writeFile(out,output+'\n');
    console.log(output);console.log('AUDIT_FILE='+out);
    process.exitCode=result.overall==='PASS'?0:result.overall==='FAIL'?1:2;
  }
}
