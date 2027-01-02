#!/usr/bin/env node
/**
 * One-command Phase 26 served-build evidence collection.
 * npm install --no-save playwright && npx playwright install chromium
 * node scripts/phase26-headless-orchestrator.mjs --url https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/
 */
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import process from 'node:process';
import { spawnSync } from 'node:child_process';

const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((a,v,i,x)=>{if(v.startsWith('--'))a.push([v.slice(2),x[i+1]&&!x[i+1].startsWith('--')?x[++i]:true]);return a},[]));
const baseUrl=String(args.url||'https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/');
const seed=Number(args.seed||73421),realtimeMs=Math.max(5000,Math.min(180000,Number(args['realtime-ms']||45000)));
const timeoutMs=Math.max(30000,Math.min(7200000,Number(args['probe-timeout-ms']||2700000)));
const outPath=String(args.out||'artifacts/phase26-orchestrator-report.json');
const evidencePath=String(args.evidence||'artifacts/phase26-muse-evidence.json');
const archiveDir=String(args['archive-dir']||'artifacts/phase26-raw-archive');
const sha1=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');
const report={schemaVersion:1,startedAt:new Date().toISOString(),finishedAt:null,requestedUrl:baseUrl,seed,
 limits:{realtimeMs,perProbeTimeoutMs:timeoutMs,stopOnStartupPageError:true},
 identity:{status:'NOT_RUN'},pageErrors:[],probes:{
  realtimeDialogue:{verdict:'NOT_RUN'},year1:{verdict:'NOT_RUN'},year10:{verdict:'NOT_RUN'},year100:{verdict:'NOT_RUN'},godmode:{verdict:'NOT_RUN'}},
 evaluators:{liveRegression:'NOT_RUN',differentialRecorder:'NOT_RUN'},overall:'PARTIAL_UNVERIFIABLE',
 notes:['Captured artifacts are not acceptance PASS by themselves.','Any pageerror aborts that page and its remaining probe work.',
 'Missing hooks, metrics, or timeouts remain NOT_RUN.','Year skips use the real UI probe on fresh pages.']};
const allErrors=[];
const timeout=(p,ms,label)=>{let t;return Promise.race([p,new Promise((_,rej)=>t=setTimeout(()=>rej(Error(label+'_TIMEOUT_'+ms+'MS')),ms))]).finally(()=>clearTimeout(t))};
const fatalPageError=(label,root,secondary='')=>Error('FATAL_STARTUP_PAGEERROR_ABORTED_'+label+'\\nROOT_PAGEERROR: '+root.message+'\\n'+(root.stack||'')+(secondary?'\\nNAVIGATION_SECONDARY: '+secondary:''));
const godmodeRawServedCheck=(labels,expectedBuild,identity={})=>{
 const rawServed=labels.rawServed??labels.served??null;
 const rawHeader=labels.rawHeader??identity.observedHeader??null;
 const rawMenu=labels.rawMenu??identity.observedMenu??null;
 const runtimeBuild=labels.runtime??labels.runtimeBuild??identity.observedHeader??null;
 return{expectedBuild,rawServed,rawHeader,rawMenu,runtimeBuild,
  matches:rawServed===true&&Number(rawHeader)===Number(expectedBuild)&&Number(rawMenu)===Number(expectedBuild)&&Number(runtimeBuild)===Number(expectedBuild)};
};
const addError=(list,type,message,stack)=>{const e={at:new Date().toISOString(),type,message:String(message),stack:stack||null};list.push(e);allErrors.push(e)};
const withParams=(url,params)=>{const u=new URL(url);for(const [k,v]of Object.entries(params))u.searchParams.set(k,String(v));return u.toString()};
const captureDialogue=async page=>page.evaluate(()=>({conversations:typeof window.__conversationLog==='function'?window.__conversationLog():null,
 analysis:typeof window.__conversationAnalysis==='function'?window.__conversationAnalysis():null,
 transcript:typeof window.__transcriptCheck==='function'?window.__transcriptCheck():null}));
const dialogueMetrics=(c,source)=>{
 const conv=c?.conversations;if(!Array.isArray(conv))return{verdict:'NOT_RUN',source,reason:'conversation log hook unavailable'};
 const lines=conv.flatMap(x=>(Array.isArray(x.lines)?x.lines:[]).map(l=>String(l.text||'').trim()).filter(Boolean));
 const norm=lines.map(x=>x.toLowerCase().replace(/\s+/g,' ')),unique=new Set(norm).size,t=c.transcript&&typeof c.transcript==='object'?c.transcript:{};
 const pick=(...keys)=>{for(const k of keys)if(t[k]!==undefined&&Number.isFinite(Number(t[k])))return Number(t[k]);return null};
 const checks={sameSpeakerConsecutive:pick('sameSpeakerConsecutive','consecutiveSameSpeaker','turnFailures'),
  duplicateConsecutive:pick('duplicateConsecutive','consecutiveDuplicateLines'),emptyLines:pick('emptyLines','emptyLineCount'),
  directionFailures:pick('directionFailures','directionFailureCount')};
 const checksComplete=Object.values(checks).every(x=>x!==null);
 return{verdict:lines.length&&checksComplete?'CAPTURED':'NOT_RUN',source,totalLines:lines.length,
  uniqueLinePct:lines.length?Number((unique/lines.length*100).toFixed(2)):null,
  repeatedLinePct:lines.length?Number(((lines.length-unique)/lines.length*100).toFixed(2)):null,
  transcriptChecks:checks,checksComplete,analysis:c.analysis,conversations:conv};
};
const yearEvidence=p=>{
 const s=p?.summary,pop=p?.population||{},ledger=s?.reproduction||pop.ledger||{},gate=pop.gate||ledger.populationGate||{};
 const births=Number(s?.births??ledger.births??pop.birthsByPath?.totalBirths);
 const conceptions=Number(ledger.conceptions??ledger.attempts??gate.conceptions??pop.birthsByPath?.conceptions);
 if(!s||!Number.isFinite(births)||!Number.isFinite(conceptions))return null;
 return{alive:Number(s.alive),deaths:Number(s.deaths?.total??s.deaths),births,conceptions,
  exact:s.exactRequestedAdvance===true,source:'real-year-button-probe',raw:{summary:s,ledger,gate,birthsByPath:pop.birthsByPath}};
};
const selfTest=()=>{
 const d=dialogueMetrics({conversations:[{lines:[{text:'Hello'},{text:'hello'},{text:'Good day'}]}],
  transcript:{sameSpeakerConsecutive:0,duplicateConsecutive:0,emptyLines:0,directionFailures:0}},'fixture');
 const y=yearEvidence({summary:{births:2,alive:5,deaths:1,exactRequestedAdvance:true},population:{ledger:{conceptions:3}}});
 const fatal=fatalPageError('FIXTURE',{message:'goapFoodTick is not defined',stack:'at installYearfastNeedProfilesLate (index.html:12657:35)'},'page.goto target closed');
 const rawGood=godmodeRawServedCheck({rawServed:true,rawHeader:1161,rawMenu:1161,runtime:1161},1161);
 const rawStale=godmodeRawServedCheck({rawServed:false,rawHeader:1157,rawMenu:1157,runtime:1157},1161);
 const pass=d.verdict==='CAPTURED'&&d.totalLines===3&&d.uniqueLinePct===66.67&&y?.births===2&&y?.conceptions===3&&sha1(Buffer.from('test'))==='30d74d258442c7c65512eafab474568dd706c430'&&fatal.message.includes('goapFoodTick is not defined')&&fatal.message.includes('index.html:12657:35')&&fatal.message.includes('page.goto target closed')&&rawGood.matches&&!rawStale.matches;
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',dialogue:{verdict:d.verdict,total:d.totalLines,uniquePct:d.uniqueLinePct},yearEvidence:y&&{births:y.births,conceptions:y.conceptions,exact:y.exact},gitBlobSha1:sha1(Buffer.from('test')),fatalRootStack:pass?'PRESERVED':'FAILED',godmodeRawServed:{current:rawGood.matches,stale1157Rejected:!rawStale.matches}},null,2));
 process.exitCode=pass?0:1;
};
if(args['self-test']){selfTest()}else{
 if(args.replay){
 try{
  const replayReport=JSON.parse(await fs.readFile(String(args.replay),'utf8'));
  const replayEvidencePath=String(args.evidence||replayReport.archive?.evidencePath||'artifacts/phase26-muse-evidence.json');
  const replayAudit=spawnSync(process.execPath,['scripts/phase26-evidence-auditor.mjs','--report',String(args.replay),'--evidence',replayEvidencePath,'--out',String(args['audit-out']||'artifacts/phase26-independent-audit.json')],{encoding:'utf8'});
  console.log(JSON.stringify({mode:'REPLAY_NO_SIMULATION',report:String(args.replay),evidence:replayEvidencePath,auditExitCode:replayAudit.status,stdout:replayAudit.stdout,stderr:replayAudit.stderr},null,2));
  process.exitCode=replayAudit.status===0?0:replayAudit.status===1?1:2;
 }catch(e){console.error(String(e?.stack||e));process.exitCode=2}
}else{
 let browser=null,finalExit=2,evidence=null;
 try{
  let pw;try{pw=await import('playwright')}catch{throw Error('PLAYWRIGHT_NOT_INSTALLED: npm install --no-save playwright && npx playwright install chromium')}
  browser=await pw.chromium.launch({headless:true});
  const makePage=async(label)=>{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1}),errors=[];
   page.on('pageerror',e=>{addError(errors,'pageerror',e.message,e.stack)});
   page.on('console',m=>{if(m.type()==='error')addError(errors,'console.error',m.text(),null)});
   page.on('requestfailed',r=>{if(/index\.html|godmode\.js/.test(r.url()))addError(errors,'requestfailed',r.url()+' '+(r.failure()?.errorText||''),null)});
   if(label==='GODMODE')await page.addInitScript(()=>{
    let current;Object.defineProperty(window,'__hashYearOutcome',{configurable:true,get(){return current},set(fn){
     if(typeof fn!=='function'){current=fn;return}
     current=function(...args){const value=fn.apply(this,args);(window.__orchestratorHashCalls||(window.__orchestratorHashCalls=[])).push({result:value,snapshot:window.__deviceProbeApi?.snapshot?.()||null});return value};
    }});
   });
   return{page,errors};
  };
  // Fetch manifest and exact deployed HTML bytes before simulation.
  const identityPage=await browser.newPage();
  const [mr,hr,fr]=await Promise.all([identityPage.request.get(new URL('development/build-manifest.json',baseUrl).toString()),
   identityPage.request.get(new URL('index.html?orchestrator='+Date.now(),baseUrl).toString()),
   identityPage.request.get(new URL('development/tools/godmode.js?orchestrator='+Date.now(),baseUrl).toString())]);
  if(!mr.ok()||!hr.ok()||!fr.ok())throw Error('IDENTITY_HTTP_ERROR manifest='+mr.status()+' html='+hr.status()+' factory='+fr.status());
  const manifest=await mr.json(),html=await hr.text(),factory=await fr.text(),served=sha1(Buffer.from(html,'utf8')),servedFactory=sha1(Buffer.from(factory,'utf8'));
  const header=Number((html.match(/BUILD #(\d+)/)||[])[1])||null,menu=Number((html.match(/BUILD #(\d+) · A living world/)||[])[1])||null;
  report.identity={status:served===manifest.indexBlob&&servedFactory===manifest.factoryBlob&&header===manifest.build&&menu===manifest.build?'PASS':'FAIL',
   expectedBuild:manifest.build,observedHeader:header,observedMenu:menu,expectedIndexBlob:manifest.indexBlob,
   servedIndexBlob:served,rawServedMatch:served===manifest.indexBlob,expectedFactoryBlob:manifest.factoryBlob,
   servedFactoryBlob:servedFactory,factoryRawServedMatch:servedFactory===manifest.factoryBlob,manifestBaseCommit:manifest.baseCommit};
  await identityPage.close();
  if(report.identity.status!=='PASS')throw Error('SERVED_BUILD_IDENTITY_MISMATCH_ABORTED_ALL_PROBES');

  const fresh=async(label,url)=>{
   const x=await makePage(label);let response;
   try{response=await timeout(x.page.goto(url,{waitUntil:'domcontentloaded',timeout:60000}),65000,label+'_NAV')}
   catch(navError){const root=x.errors.find(e=>e.type==='pageerror');if(root)throw fatalPageError(label,root,String(navError?.stack||navError));throw navError}
   if(!response?.ok())throw Error(label+'_HTTP_'+(response?.status()??'NO_RESPONSE'));
   const root=x.errors.find(e=>e.type==='pageerror');if(root)throw fatalPageError(label,root);
   await x.page.waitForTimeout(900);
   const lateRoot=x.errors.find(e=>e.type==='pageerror');if(lateRoot)throw fatalPageError(label,lateRoot);
   const id=await x.page.evaluate(()=>({build:window.__AG_BUILD??null,bridge:typeof window.__deviceProbeApi==='object',
    continue:!!document.getElementById('menuContinue'),yearButton:!!document.querySelector('#timeSkips button[data-mins]')}));
   return{...x,identity:id};
  };

  // Realtime conversation capture is deliberately bounded.
  {
   const x=await fresh('REALTIME',withParams(baseUrl,{cleanSeed:seed})),r={verdict:'NOT_RUN',build:x.identity.build};
   try{
    if(x.errors.some(e=>e.type==='pageerror'))throw Error('FATAL_STARTUP_PAGEERROR_ABORTED_REALTIME');
    if(!x.identity.bridge)throw Error('DEVICE_PROBE_BRIDGE_MISSING');
    await x.page.evaluate(()=>document.getElementById('menuContinue')?.click());
    await x.page.waitForTimeout(realtimeMs);
    if(x.errors.some(e=>e.type==='pageerror'))throw Error('PAGEERROR_DURING_REALTIME_CAPTURE');
    Object.assign(r,dialogueMetrics(await captureDialogue(x.page),'realtime'));
   }catch(e){r.error=String(e?.stack||e)}finally{report.probes.realtimeDialogue=r;await x.page.close().catch(()=>{})}
  }

  if(allErrors.some(e=>e.type==='pageerror'))throw Error('FATAL_STARTUP_PAGEERROR_ABORTED_YEAR_PROBES');
  // Run the real +1/+10/+100-year skip button probes independently.
  for(const years of [1,10,100]){
   const r={verdict:'NOT_RUN',build:null};
   try{
    const x=await fresh('YEAR_'+years,withParams(baseUrl,{probe:'yearskip',years,cleanSeed:seed}));
    r.build=x.identity.build;r.pageErrorsAtStartup=x.errors.length;
    if(x.errors.some(e=>e.type==='pageerror'))throw Error('FATAL_STARTUP_PAGEERROR_ABORTED_YEAR_'+years);
    if(!x.identity.bridge||!x.identity.yearButton)throw Error('YEAR_PROBE_BRIDGE_OR_BUTTON_MISSING');
    await timeout(x.page.waitForFunction(()=>{const p=window.__probeResult;return!!p&&(/COMPLETE|PROBE ERROR/.test(String(p.label||'')))},null,{timeout:timeoutMs,polling:500}),timeoutMs+1500,'YEAR_'+years);
    const data=await x.page.evaluate(()=>({probe:window.__probeResult||null,
     population:{ledger:window.__yearfastReproductionLedger||null,gate:typeof window.__populationGateSnapshot==='function'?window.__populationGateSnapshot():null,
      birthsByPath:typeof window.__birthsByPathSnapshot==='function'?window.__birthsByPathSnapshot():null},
     conversations:typeof window.__conversationLog==='function'?window.__conversationLog():null,
     analysis:typeof window.__conversationAnalysis==='function'?window.__conversationAnalysis():null,
     transcript:typeof window.__transcriptCheck==='function'?window.__transcriptCheck():null}));
    r.probe=data.probe;r.summary=data.probe?.data?.summary||null;r.population=data.population;
    r.dialogue=dialogueMetrics({conversations:data.conversations,analysis:data.analysis,transcript:data.transcript},'skip-'+years);
    r.conversations=data.conversations;
    r.verdict=data.probe&&String(data.probe.label).includes('COMPLETE')&&r.summary?.exactRequestedAdvance===true?'CAPTURED':'NOT_RUN';
    if(r.verdict==='NOT_RUN')r.reason='Exact complete year-skip output not available';
    await x.page.close().catch(()=>{});
   }catch(e){r.error=String(e?.stack||e);r.verdict='NOT_RUN'}
   report.probes['year'+years]=r;
   if(r.error?.includes('FATAL_STARTUP_PAGEERROR')||allErrors.some(e=>e.type==='pageerror'))break;
  }

  if(allErrors.some(e=>e.type==='pageerror'))throw Error('FATAL_STARTUP_PAGEERROR_ABORTED_GODMODE_AND_REMAINING_PROBES');
  // Existing godmode runs +1, +10, then repeats +1; hash hook intercepts each actual run.
  {
   const r={verdict:'NOT_RUN'};
   try{
    const x=await fresh('GODMODE',withParams(baseUrl,{probe:'godmode',cleanSeed:seed}));
    r.build=x.identity.build;r.pageErrorsAtStartup=x.errors.length;
    if(x.errors.some(e=>e.type==='pageerror'))throw Error('FATAL_STARTUP_PAGEERROR_ABORTED_GODMODE');
    await timeout(x.page.waitForFunction(()=>{const p=[...document.querySelectorAll('pre')].find(n=>n.textContent.includes('"build"'));
     return!!p&&!p.textContent.includes('INITIALIZING')&&(p.textContent.includes('"plus10"')||p.textContent.includes('"error"'))},null,
     {timeout:timeoutMs,polling:500}),timeoutMs+1500,'GODMODE');
    const data=await x.page.evaluate(()=>{const p=[...document.querySelectorAll('pre')].find(n=>n.textContent.includes('"build"'));let result=null;
     try{result=JSON.parse(p?.textContent||'null')}catch{}
     return{result,calls:window.__orchestratorHashCalls||[],conversations:typeof window.__conversationLog==='function'?window.__conversationLog():null,
      analysis:typeof window.__conversationAnalysis==='function'?window.__conversationAnalysis():null,
      transcript:typeof window.__transcriptCheck==='function'?window.__transcriptCheck():null}});
    r.godmode=data.result;r.hashCalls=data.calls;
    r.godmodeRawServed=godmodeRawServedCheck(data.result?.labels||{},manifest.build,report.identity);
    r.dialogue=dialogueMetrics({conversations:data.conversations,analysis:data.analysis,transcript:data.transcript},'godmode');
    const dm=data.result?.determinism,calls=data.calls;
    const first=calls[0]?.result,repeat=calls.length>=3?calls[2]?.result:null;
    r.determinismEvidence={runA:first?{hash:first.hash,state:calls[0].snapshot}:null,
     runB:repeat?{hash:repeat.hash,state:calls[2].snapshot}:null,
     peopleDiff:dm&&Number.isFinite(Number(dm.peopleDiff))?Number(dm.peopleDiff):null,
     fieldDiff:dm&&Number.isFinite(Number(dm.fieldDiff))?Number(dm.fieldDiff):null,
     differingPeopleFields:repeat?.peopleDiff||null,differingTopLevelFields:repeat?.differingFields||null};
    r.verdict=data.result?.plus1&&data.result?.plus10&&dm?'CAPTURED':'NOT_RUN';
    if(r.verdict==='CAPTURED'&&!r.godmodeRawServed.matches){r.verdict='FAIL';r.reason='GODMODE_RAW_SERVED_LABEL_MISMATCH';}
    if(r.verdict==='NOT_RUN')r.reason=data.result?.error||'Incomplete godmode result';
    await x.page.close().catch(()=>{});
   }catch(e){r.error=String(e?.stack||e);r.verdict='NOT_RUN'}
   report.probes.godmode=r;
  }

  // Normalize actual captured results for the two existing evaluators.
  const plus10=yearEvidence(report.probes.year10),plus100=yearEvidence(report.probes.year100);
  const rt=report.probes.realtimeDialogue,sk=report.probes.year1?.dialogue?.verdict==='CAPTURED'?report.probes.year1.dialogue:report.probes.godmode?.dialogue;
  const de=report.probes.godmode?.determinismEvidence||{};
  evidence={build:manifest.build,url:baseUrl,pageErrors:allErrors,
   runs:{plus10,plus100},dialogue:{realtime:rt?.verdict==='CAPTURED'?rt:null,skip:sk?.verdict==='CAPTURED'?sk:null},
   determinism:{runA:de.runA,runB:de.runB,peopleDiff:de.peopleDiff,fieldDiff:de.fieldDiff,
    differingPeopleFields:de.differingPeopleFields,differingTopLevelFields:de.differingTopLevelFields}};
  await fs.mkdir('artifacts',{recursive:true});
  await fs.writeFile(evidencePath,JSON.stringify(evidence,null,2)+'\n');
  const live=spawnSync(process.execPath,['scripts/live-regression-gates.mjs','--evidence',evidencePath,'--out','artifacts/phase26-live-gates.json'],{encoding:'utf8'});
  report.evaluators.liveRegression={status:live.status===0?'PASS':live.status===1?'FAIL':'PARTIAL_UNVERIFIABLE',exitCode:live.status,stdout:live.stdout,stderr:live.stderr};
  const diffInput={build:manifest.build,url:baseUrl,seed,runA:de.runA,runB:de.runB,
   reproduction:{ledger:report.probes.year100?.population?.ledger||null,
    termAttempts:report.probes.year100?.population?.ledger?.termAttempts||report.probes.year100?.population?.ledger?.termAttemptTrace||[]},
   dialogue:{realtime:rt?.conversations||[],skip:report.probes.year1?.conversations||[]}};
  await fs.writeFile('artifacts/phase26-differential-input.json',JSON.stringify(diffInput,null,2)+'\n');
  const diff=spawnSync(process.execPath,['scripts/phase26-differential-recorder.mjs','--input','artifacts/phase26-differential-input.json','--out','artifacts/phase26-differential-report.json'],{encoding:'utf8'});
  report.evaluators.differentialRecorder={status:diff.status===0?'PASS':diff.status===1?'DIFFERENCES_FOUND':'NOT_RUN',exitCode:diff.status,stdout:diff.stdout,stderr:diff.stderr};
  const audit=spawnSync(process.execPath,['scripts/phase26-evidence-auditor.mjs','--report',outPath,'--evidence',evidencePath,'--out','artifacts/phase26-independent-audit.json'],{encoding:'utf8'});
  report.evaluators.independentAudit={status:audit.status===0?'PASS':audit.status===1?'FAIL':'NOT_RUN',exitCode:audit.status,stdout:audit.stdout,stderr:audit.stderr};
 }catch(e){const root=allErrors.find(x=>x.type==='pageerror');report.fatalError=root?{type:'pageerror',message:root.message,stack:root.stack,secondary:String(e?.stack||e)}:{type:'orchestrator',message:String(e?.message||e),stack:String(e?.stack||e)}}
 finally{
  if(browser)await browser.close().catch(()=>{});
  report.pageErrors=allErrors;report.finishedAt=new Date().toISOString();
  const statuses=[report.identity.status,...Object.values(report.probes).map(x=>x.verdict)];
  const failed=report.identity.status==='FAIL'||allErrors.length>0||Object.values(report.probes).some(x=>x.verdict==='FAIL');
  report.overall=failed?'FAIL':statuses.every(x=>x==='PASS'||x==='CAPTURED')&&report.evaluators.liveRegression.status==='PASS'?'PASS':'PARTIAL_UNVERIFIABLE';
  await fs.mkdir('artifacts',{recursive:true}).catch(()=>{});
  await fs.writeFile(outPath,JSON.stringify(report,null,2)+'\n');
  // Preserve every raw capture and evaluator result as independently addressable files.
  await fs.mkdir(archiveDir,{recursive:true});
  const archiveFiles={
   'identity.json':report.identity,'page-errors.json':report.pageErrors,
   'probe-realtime-dialogue.json':report.probes.realtimeDialogue,'probe-year-1.json':report.probes.year1,
   'probe-year-10.json':report.probes.year10,'probe-year-100.json':report.probes.year100,
   'probe-godmode.json':report.probes.godmode,'evidence-normalized.json':evidence,
   'evaluator-live-regression.json':report.evaluators.liveRegression,
   'evaluator-differential-recorder.json':report.evaluators.differentialRecorder,
   'evaluator-independent-audit.json':report.evaluators.independentAudit||{status:'NOT_RUN'}
  };
  for(const [name,value] of Object.entries(archiveFiles))await fs.writeFile(`${archiveDir}/${name}`,JSON.stringify(value,null,2)+'\n');
  report.archive={directory:archiveDir,evidencePath,files:Object.keys(archiveFiles),complete:Object.values(report.probes).every(p=>p.verdict!=='NOT_RUN')};
  await fs.writeFile(outPath,JSON.stringify(report,null,2)+'\n');
  const finalAudit=spawnSync(process.execPath,['scripts/phase26-evidence-auditor.mjs','--report',outPath,'--evidence',evidencePath,'--out','artifacts/phase26-independent-audit.json'],{encoding:'utf8'});
  report.evaluators.independentAudit={status:finalAudit.status===0?'PASS':finalAudit.status===1?'FAIL':'NOT_RUN',exitCode:finalAudit.status,stdout:finalAudit.stdout,stderr:finalAudit.stderr};
  await fs.writeFile(`${archiveDir}/evaluator-independent-audit.json`,JSON.stringify(report.evaluators.independentAudit,null,2)+'\n');
  report.archive.complete=report.evaluators.independentAudit.status==='PASS'&&Object.values(report.probes).every(p=>p.verdict==='CAPTURED')&&report.pageErrors.length===0;
  await fs.writeFile(`${archiveDir}/archive-index.json`,JSON.stringify({schemaVersion:1,reportPath:outPath,evidencePath,
   build:report.identity.expectedBuild??null,servedIndexBlob:report.identity.servedIndexBlob??null,
   servedFactoryBlob:report.identity.servedFactoryBlob??null,files:[...Object.keys(archiveFiles),'archive-index.json'],
   complete:report.archive.complete,auditStatus:report.evaluators.independentAudit.status,finishedAt:report.finishedAt},null,2)+'\n');
  await fs.writeFile(outPath,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({overall:report.overall,report:outPath,evidence:evidencePath,archive:report.archive,identity:report.identity,
   pageErrorCount:allErrors.length,probes:Object.fromEntries(Object.entries(report.probes).map(([k,v])=>[k,{verdict:v.verdict,error:v.error||null}])),
   evaluators:report.evaluators,fatalError:report.fatalError||null},null,2));
  if(report.evaluators.independentAudit?.status==='FAIL')report.overall='FAIL';
  else if(report.evaluators.independentAudit?.status!=='PASS'&&report.overall==='PASS')report.overall='PARTIAL_UNVERIFIABLE';
  await fs.writeFile(outPath,JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.overall==='PASS'?0:report.overall==='FAIL'?1:2;
 }
}
}
