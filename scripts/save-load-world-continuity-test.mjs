#!/usr/bin/env node
// Runtime save/reload continuity audit using the shipped game and actual offline catch-up.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const html=readFileSync('index.html','utf8');
const anchor='\n})();\n\nconst MY_BUILD=';
const telemetry=String.raw`
 updateClock=()=>{};
 const cp=x=>JSON.parse(JSON.stringify(x));
 const state=()=>{const ps=cp(people);for(const p of ps)for(const k of['_shownAction','_actionAt','_shownMono','_monoAt','_shownSpeech','_speechAt','_px','_py','_rx','_ry','speechUntil'])delete p[k];
 return{schema:SAVE_SCHEMA,seed,worldLeaderId:window._leaderId||null,civStage:window._civStage??null,tech:window._tech??null,clock:{gameMinutes,gameDay,totalGameMins,deathSeq,simRemainder,settlementAcc,convoCooldownUntil},people:ps,animals:cp(animals),trees:cp(trees),rocks:cp(rocks),bushes:cp(bushes),crops:cp(crops),mines:cp(mines),hut:cp(hut),extraHuts:cp(extraHuts),furnaces:cp(furnaces),campfires:cp(campfires),beds:cp(beds),stockpile:cp(stockpile),weather:cp(weather),chronicle:cp(chronicle),pathWear:cp(pathWear),pathWearRev,eventQueue:cp(eventQueue),eventSeq,executedEvents:[...executedEvents],rngStates:cp(rngStates),conversationLog:cp(conversationLog),activeConversation:cp(serializeActiveConversations()),activeGroup:cp(serializeActiveGroup()),merchantShop:cp(merchantShop),governmentTreasury,settlements:cp(window.__settlements||[]),minedOre:cp(minedOre),board:cp(board)}};
window.__auditPathCalls=[];window.__auditGoapCalls=[];window.__auditNearestCalls=[];
let __auditCapturePaths=false;
const __auditOriginalFindPath=findPath;
const __auditOriginalNearestObj=nearestObj;
nearestObj=function(p,k){
 const result=__auditOriginalNearestObj(p,k);
 if(__auditCapturePaths)window.__auditNearestCalls.push({id:p.id,kind:k,x:p.x,y:p.y,
  result:result?{d:result.d,pathLength:result.pathLength,x:result.t?.o?.x??result.x??null,y:result.t?.o?.y??result.y??null}:null});
 return result;
};
const __auditOriginalGoapFoodTick=goapFoodTick;
goapFoodTick=function(p,mins){
 const before={id:p.id,plan:p.goapFood?cp(p.goapFood):null,action:p.action,food:p.food,water:p.water,x:p.x,y:p.y};
 const result=__auditOriginalGoapFoodTick(p,mins);
 if(__auditCapturePaths)window.__auditGoapCalls.push({before,after:{plan:p.goapFood?cp(p.goapFood):null,action:p.action,food:p.food,water:p.water,x:p.x,y:p.y}});
 return result;
};
findPath=function(sx,sy,tx,ty,owner){
 if(!__auditCapturePaths)return __auditOriginalFindPath(sx,sy,tx,ty,owner);
 refreshObstacleGrid();
 const key=[sx,sy,tx,ty,blockedSig,pathWearRev].join('|'),hit=exactPathCache.has(key);
 const result=__auditOriginalFindPath(sx,sy,tx,ty,owner);
 window.__auditPathCalls.push({sx,sy,tx,ty,blockedSig,pathWearRev,cacheHit:hit,
  result:Array.isArray(result)?result.map(p=>({x:p.x,y:p.y})):result});
 return result;
};
const canonical=x=>{const clean=(v,k)=>{if(Array.isArray(v))return v.map(q=>clean(q,'')).filter(q=>q!==undefined);if(v&&typeof v==='object'){const o={};for(const a of Object.keys(v).sort()){const b=v[a],q=clean(b,a);if(q!==undefined)o[a]=q}return o}return v};return clean(x,'')};
 const hash=x=>{const s=JSON.stringify(canonical(x));let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16)};
 const geometry=()=>({trees:trees.map(t=>[t.x,t.y,t.s,t.sapling||false,t.depleted||false]),rocks:rocks.map(r=>[r.x,r.y,r.s,r.depleted||false,r.infinite||false]),bushes:bushes.map(b=>[b.x,b.y,b.berries,b.depleted||false,b.regrowAt||0]),hut:cp(hut),extraHuts:cp(extraHuts),furnaces:cp(furnaces),mines:cp(mines)});
 const cache=()=>{const wasNull=blockedGrid===null&&obstacleBuckets===null;refreshObstacleGrid();const a=people.find(p=>!p.dead),b=people.find(p=>!p.dead&&p!==a);let pathLength=0;if(a&&b)pathLength=findPath(a.x,a.y,b.x+180,b.y+130).length;return{wasNull,gridReady:blockedGrid instanceof Uint8Array&&blockedGrid.length===GW*GH,bucketsReady:Array.isArray(obstacleBuckets)&&obstacleBuckets.length===GW*GH,blockedSig,pathWearRev,pathCacheSize:pathCache.size,bucketEntries:obstacleBuckets?.reduce((n,x)=>n+x.length,0)||0,pathLength}};
 window.__saveLoadAudit={state,hash:()=>hash(state()),hashState:hash,geometry,cache,save:()=>saveGame(),offlineMins:()=>window.__offlineMins,loadTrace:()=>cp(window.__auditLoadTrace||[]),
 advance:async mins=>{let done=0;await new Promise(resolve=>{const slice=()=>{const t=performance.now();while(done<mins&&performance.now()-t<8){const n=Math.min(5,mins-done);advanceTime(n,'offline');done+=n}if(done<mins)requestAnimationFrame(slice);else resolve()};requestAnimationFrame(slice)});return done},
 resetTrace:()=>{window.__auditAnimalTrace=[];window.__auditPathCalls=[];window.__auditGoapCalls=[];window.__auditNearestCalls=[];__auditCapturePaths=false;window.__auditChronicleCursor=(window.__auditChronicleEmissions||[]).length;window.__auditWearCursor=(window.__auditWearEvents||[]).length},
  capturePaths:v=>{__auditCapturePaths=!!v;window.__auditPathCalls=[];window.__auditGoapCalls=[];window.__auditNearestCalls=[]},pathTrace:()=>cp(window.__auditPathCalls||[]),goapTrace:()=>cp(window.__auditGoapCalls||[]),nearestTrace:()=>cp(window.__auditNearestCalls||[]),
 trace:()=>cp(window.__auditAnimalTrace||[]),
 step:()=>{window.__auditAnimalTrace=window.__auditAnimalTrace||[];window.__auditChronicleCursor=window.__auditChronicleCursor||0;const __ce=window.__auditChronicleEmissions||[];const __cd=__ce.slice(window.__auditChronicleCursor);window.__auditChronicleCursor=__ce.length;const __we=window.__auditWearEvents||[];const __wd=__we.slice(window.__auditWearCursor||0);window.__auditWearCursor=__we.length;window.__auditAnimalTrace.push({
  chronicleLength:chronicle.length,chronicleEmissions:__cd,wearEvents:__wd,pathWear:cp(pathWear),pathWearRev,clock:{gameMinutes,gameDay,totalGameMins,simRemainder,settlementAcc,skipping,simMode:window.__simMode},chronicle:cp(chronicle),
  animals:animals.map(a=>({kind:a.kind,x:a.x,y:a.y,tx:a.tx,ty:a.ty,food:a.food,water:a.water,hp:a.hp,alert:a.alert,waterHome:a.waterHome,waterTarget:a.waterTarget,waterRetryAt:a.waterRetryAt,huntCooldown:a.huntCooldown,reproCooldown:a.reproCooldown})),
  rngStates:cp(rngStates),obstacleRevExpected:(()=>{let h=trees.length*1000003+rocks.length;for(const t of trees)h=(Math.imul(h^Math.round(t.x*2),31)+Math.round(t.y*2)+Math.round((t.s||1)*100))|0;for(const r of rocks)if(!r.depleted)h=(Math.imul(h^Math.round(r.x*2),31)+Math.round(r.y*2)+Math.round((r.s||10)*10))|0;for(const hh of [hut,...extraHuts])if(hh)h=(Math.imul(h^Math.round(hh.x),31)+Math.round(hh.y)+(hh.stage||0)*7919)|0;for(const f of furnaces)if(f)h=(Math.imul(h^Math.round(f.x),31)+Math.round(f.y)+0x51f)|0;return h|0})(),blockedGridPresent:!!blockedGrid,obstacleBucketsPresent:!!obstacleBuckets,obstacles:{trees:trees.map(t=>[t.x,t.y,t.s,t.depleted||false]),rocks:rocks.map(r=>[r.x,r.y,r.s,r.depleted||false]),hut:cp(hut),extraHuts:cp(extraHuts),furnaces:cp(furnaces)},people:people.map(p=>({id:p.id,x:p.x,y:p.y,wearCell:p._wearCell||null,action:p.action,thought:p.thought,goapFood:p.goapFood,fireTask:p.fireTask,pathTarget:p.pathTarget,path:cp(p.path),pathLength:p.path?.length||0})),blockedSig,obstacleRev,obstacleCheckedAt,pathCacheSize:pathCache.size
 })}};
`;
if(html.split(anchor).length!==2)throw new Error('Runtime instrumentation anchor missing');
const offlineGate='const slice=()=>{const t0=performance.now();\n  while(done<mins';
if(!html.includes(offlineGate))throw new Error('offline slice gate anchor missing');
const gatedHtml=html.replace(offlineGate,"const slice=()=>{if(window.__auditPauseOffline){requestAnimationFrame(slice);return}\n  const t0=performance.now();\n  while(done<mins");
const advanceQuantum='let quanta=Math.floor(simRemainder/q);\n  if(quanta>0){\n   const budgeted=!!window.__realtimeFrame&&mode===\'realtime\';';
if(!gatedHtml.includes(advanceQuantum))throw new Error('advance quantum budget trace anchor missing');
const advanceLoop='while(quanta>0){drainNeeds(q);simRemainder-=q;quanta--;';
if(!gatedHtml.includes(advanceLoop))throw new Error('advance loop instrumentation anchor missing');
const quantumTracedHtml=gatedHtml.replace(advanceLoop,advanceLoop+'if(window.__saveLoadAudit?.step)window.__saveLoadAudit.step();');
const quantumTracedHtml=gatedHtml.replace('while(quanta>0){drainNeeds(q);simRemainder-=q;quanta--;','while(quanta>0){drainNeeds(q);simRemainder-=q;quanta--;if(window.__saveLoadAudit?.step)window.__saveLoadAudit.step();');
const loadEnter="function loadGame(){try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return;";
const loadEnterNew="function loadGame(){try{window.__auditLoadTrace=window.__auditLoadTrace||[];window.__auditLoadTrace.push({stage:'load-enter',clock:{gameMinutes,gameDay,totalGameMins},generatedBushes:bushes.map((b,i)=>({i,berries:b.berries,regrowAt:b.regrowAt||0,harvests:b.harvests||0,depleted:!!b.depleted})),generatedPeople:people.map(p=>({id:p.id,wearCell:p._wearCell||null}))});const raw=localStorage.getItem(SAVE_KEY);if(!raw)return;";
const peopleAssign=" people=s.people;";
const peopleAssignNew=" people=s.people;window.__auditLoadTrace.push({stage:'people-assigned',savedPeople:s.people.map(p=>({id:p.id,wearCell:p._wearCell||null,x:p.x,y:p.y})),assignedPeople:people.map(p=>({id:p.id,wearCell:p._wearCell||null,x:p.x,y:p.y}))});";
const bushRestore=" if(s.bushes)s.bushes.forEach((sb,i)=>{if(bushes[i]){bushes[i].berries=!!sb.berries;bushes[i].regrowAt=sb.regrowAt||0;bushes[i].harvests=sb.harvests||0;bushes[i].depleted=!!sb.depleted}});";
const bushRestoreNew=bushRestore+"window.__auditLoadTrace.push({stage:'bushes-restored',savedBushes:(s.bushes||[]).map((b,i)=>({i,berries:b.berries,regrowAt:b.regrowAt||0,harvests:b.harvests||0,depleted:!!b.depleted})),restoredBushes:bushes.map((b,i)=>({i,berries:b.berries,regrowAt:b.regrowAt||0,harvests:b.harvests||0,depleted:!!b.depleted}))});";
const loadTracedHtml=quantumTracedHtml.replace(loadEnter,loadEnterNew).replace(peopleAssign,peopleAssignNew).replace(bushRestore,bushRestoreNew);
const wearAnchor='function depositWear(p){const k=wearKey(p.x,p.y);';
const wearReplacement='function depositWear(p){const k=wearKey(p.x,p.y);if(p._wearCell!==k){window.__auditWearEvents=window.__auditWearEvents||[];window.__auditWearEvents.push({minute:totalGameMins+gameMinutes,id:p.id,from:p._wearCell||null,to:k,x:p.x,y:p.y,mode:window.__simMode})}';
if(!loadTracedHtml.includes(wearAnchor))throw new Error('wear deposit instrumentation anchor missing');
const tracedHtml=loadTracedHtml.replace(wearAnchor,wearReplacement);
const chronicleEventAnchor='function chronicleEvent(text){const year=Math.floor((gameDay-1)/360)+1;';
const chronicleEventReplacement='function chronicleEvent(text){window.__auditChronicleEmissions=window.__auditChronicleEmissions||[];window.__auditChronicleEmissions.push({minute:totalGameMins+gameMinutes,insertionOrder:window.__auditChronicleEmissions.length+1,text:String(text),beforeLength:chronicle.length});const year=Math.floor((gameDay-1)/360)+1;';
const chronicleInstrumented=tracedHtml.replace(chronicleEventAnchor,chronicleEventReplacement);
const autosaveAnchor="})();setInterval(()=>{if(window.__skippingNow||skipping)return;const save=()=>{if(!window.__skippingNow&&!skipping)saveGame()};if('requestIdleCallback'in window)requestIdleCallback(save,{timeout:4000});else setTimeout(save,0)},5000);";
if(chronicleInstrumented.split(autosaveAnchor).length!==2)throw new Error('Expected one idle autosave interval anchor');
const autosavePausedHtml=chronicleInstrumented.replace(autosaveAnchor,"})();setInterval(()=>{if(!window.__auditPauseAutosave)saveGame()},5000);");
const instrumented=autosavePausedHtml.replace(anchor,'\n'+telemetry+anchor);
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(instrumented)});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const serverAddress=server.address();
if(!serverAddress||typeof serverAddress==='string')throw new Error('Save/load audit server failed to bind an ephemeral port');
const baseUrl='http://127.0.0.1:'+serverAddress.port;
let browser;
async function reloadStable(page){
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForLoadState('load',{timeout:180000});
 await page.waitForFunction(()=>window.__saveLoadAudit&&window.__menuOpen!==undefined,null,{timeout:180000});
}
async function boot(){const context=await browser.newContext();await context.addInitScript(()=>{window.__auditPauseOffline=true;window.__auditPauseAutosave=true;if(!sessionStorage.getItem('__saveLoadAuditInitialized')){localStorage.clear();localStorage.setItem('npcWorldSeed','73421');sessionStorage.setItem('__saveLoadAuditInitialized','1')}});const page=await context.newPage();page.setDefaultTimeout(180000);const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(baseUrl,{waitUntil:'load'});await page.waitForFunction(()=>window.__saveLoadAudit&&window.__menuOpen!==undefined);if(await page.evaluate(()=>window.__menuOpen!==false))await page.locator('#menuContinue').click();await page.waitForFunction(()=>window.__menuOpen===false);return{context,page,errors}}
const advanceMode=async(page,mins,mode)=>page.evaluate(async({mins,mode})=>{let done=0;await new Promise(resolve=>{const slice=()=>{const t=performance.now();while(done<mins&&performance.now()-t<8){const n=Math.min(5,mins-done);advanceTime(n,mode);done+=n}if(done<mins)requestAnimationFrame(slice);else resolve()};requestAnimationFrame(slice)});return done},{mins,mode});
const checkpointReplay=async()=>{
  const firstAnimalTraceDivergence=(a,b)=>{for(let i=0;i<Math.min(a.length,b.length);i++){
 const ap=diff(canonical(a[i].animals),canonical(b[i].animals),20),rp=diff(canonical(a[i].rngStates),canonical(b[i].rngStates),20),op=diff(canonical(a[i].obstacles),canonical(b[i].obstacles),20),pp=diff(canonical(a[i].people),canonical(b[i].people),20),cp=diff(canonical(a[i].clock),canonical(b[i].clock),20),wp=diff(canonical(a[i].pathWear),canonical(b[i].pathWear),20),ep=diff(canonical(a[i].wearEvents),canonical(b[i].wearEvents),20);
 if(ap.length||rp.length||op.length||pp.length||cp.length||wp.length||ep.length)return{quantum:i+1,clock:a[i].clock,wearEventDifferences:diffValues(canonical(a[i].wearEvents),canonical(b[i].wearEvents),ep),pathWearDifferences:diffValues(canonical(a[i].pathWear),canonical(b[i].pathWear),wp),clockDifferences:diffValues(canonical(a[i].clock),canonical(b[i].clock),cp),animalDifferences:diffValues(canonical(a[i].animals),canonical(b[i].animals),ap),rngDifferences:diffValues(canonical(a[i].rngStates),canonical(b[i].rngStates),rp),obstacleDifferences:diffValues(canonical(a[i].obstacles),canonical(b[i].obstacles),op),peopleDifferences:diffValues(canonical(a[i].people),canonical(b[i].people),pp),pathCache:{uninterrupted:{blockedSig:a[i].blockedSig,pathWearRev:a[i].pathWearRev,obstacleRev:a[i].obstacleRev,expectedObstacleRev:a[i].obstacleRevExpected,stale:a[i].obstacleRev!==a[i].obstacleRevExpected,grid: a[i].blockedGridPresent,buckets:a[i].obstacleBucketsPresent,checkedAt:a[i].obstacleCheckedAt,size:a[i].pathCacheSize},reloaded:{blockedSig:b[i].blockedSig,pathWearRev:b[i].pathWearRev,obstacleRev:b[i].obstacleRev,expectedObstacleRev:b[i].obstacleRevExpected,stale:b[i].obstacleRev!==b[i].obstacleRevExpected,grid:b[i].blockedGridPresent,buckets:b[i].obstacleBucketsPresent,checkedAt:b[i].obstacleCheckedAt,size:b[i].pathCacheSize}}}
  }return a.length===b.length?null:{quantum:Math.min(a.length,b.length)+1,uninterruptedTraceLength:a.length,reloadedTraceLength:b.length}};
 const a=await boot(),b=await boot(),points=[];
 const firstDifferences=(before,after,limit=20)=>{
  const out=[];
  const walk=(x,y,path)=>{
   if(out.length>=limit||Object.is(x,y))return;
   if(!x||!y||typeof x!=='object'||typeof y!=='object'||Array.isArray(x)!==Array.isArray(y)){
    out.push({path:path||'<root>',before:x,after:y});return;
   }
   for(const k of new Set([...Object.keys(x),...Object.keys(y)])){
    if(out.length>=limit)break;walk(x[k],y[k],path?path+'.'+k:k);
   }
  };
  walk(before,after,'');return out;
 };
 const checkpoint=async(name,minutes,mode)=>{
  await Promise.all([a.page.evaluate(()=>window.__saveLoadAudit.resetTrace()),b.page.evaluate(()=>window.__saveLoadAudit.resetTrace())]);
  await Promise.all([advanceMode(a.page,minutes,mode),advanceMode(b.page,minutes,mode)]);
  const [traceA,traceB]=await Promise.all([a.page.evaluate(()=>window.__saveLoadAudit.trace()),b.page.evaluate(()=>window.__saveLoadAudit.trace())]);
  const firstBranchDivergence=firstAnimalTraceDivergence(traceA,traceB);
  const snap=await a.page.evaluate(()=>{const saved=window.__saveLoadAudit.save();const raw=JSON.parse(localStorage.getItem('npc-behavior-v2-save'));raw.savedAt=Date.now()+86400000;localStorage.setItem('npc-behavior-v2-save',JSON.stringify(raw));const state=window.__saveLoadAudit.state();return{saved,state,hash:window.__saveLoadAudit.hashState(state),minute:state.clock.totalGameMins+state.clock.gameMinutes,saveDiagnostics:{skipping:window.__saveLoadAudit.state().clock.skipping,skipNow:window.__skippingNow,saveStatus:window.__saveStatus,rawPeople:raw.people.map(p=>({id:p.id,x:p.x,y:p.y,wearCell:p._wearCell,path:p.path,pathTarget:p.pathTarget}))},activeActions:state.people.filter(p=>p.action&&!/^(idle|sleeping|resting)$/i.test(p.action)).length,actions:state.people.filter(p=>p.action&&!/^(idle|sleeping|resting)$/i.test(p.action)).slice(0,4).map(p=>({id:p.id,action:p.action,pathLength:p.path?.length||0}))}});
  if(!snap.saved?.ok)throw new Error(name+' checkpoint save failed: '+JSON.stringify(snap.saved));
  const reference=await b.page.evaluate(()=>{const saved=window.__saveLoadAudit.save(),state=window.__saveLoadAudit.state();return{saved,state,hash:window.__saveLoadAudit.hashState(state)}});
  if(!reference.saved?.ok)throw new Error(name+' uninterrupted checkpoint save failed: '+JSON.stringify(reference.saved));
  if(reference.hash!==snap.hash)throw new Error(name+' uninterrupted checkpoint state diverged before reload: '+JSON.stringify({savedHash:snap.hash,referenceHash:reference.hash,differences:firstDifferences(snap.state,reference.state),firstQuantumDivergence:firstBranchDivergence}));
  await reloadStable(a.page);
  await a.page.waitForFunction(()=>window.__saveLoadAudit&&window.__menuOpen!==false&&Number.isFinite(window.__saveLoadAudit.offlineMins()));
  const loaded=await a.page.evaluate(()=>{const state=window.__saveLoadAudit.state();return{state,hash:window.__saveLoadAudit.hashState(state),offline:window.__saveLoadAudit.offlineMins(),diagnostics:{skipping:window.__saveLoadAudit.state().clock.skipping,skipNow:window.__skippingNow,saveStatus:window.__saveStatus,people:window.__saveLoadAudit.state().people.map(p=>({id:p.id,x:p.x,y:p.y,wearCell:p._wearCell,path:p.path,pathTarget:p.pathTarget})),loadTrace:window.__saveLoadAudit.loadTrace()}}});
  if(loaded.offline>0)throw new Error(name+' checkpoint unexpectedly accrued offline minutes: '+loaded.offline);
  const loadDiffPaths=diff(canonical(snap.state),canonical(loaded.state),40);const loadDiffValues=loadDiffPaths.map(path=>({path,before:valueAt(snap.state,path),after:valueAt(loaded.state,path)}));const loadEqual=loaded.hash===snap.hash;
  await a.page.locator('#menuContinue').click();await a.page.waitForFunction(()=>window.__menuOpen===false);
  const replayed=await a.page.evaluate(()=>{const state=window.__saveLoadAudit.state();return{state,hash:window.__saveLoadAudit.hashState(state)}});
  const ah=replayed.hash,bh=reference.hash;
  points.push({name,mode,minutes,minute:snap.minute,activeActions:snap.activeActions,actionSamples:snap.actions,saveHash:snap.hash,loadedHash:loaded.hash,loadEqual,loadDifferences:firstDifferences(snap.state,loaded.state),saveDiagnostics:snap.saveDiagnostics,loadDiagnostics:loaded.diagnostics,firstBranchDivergence,uninterruptedHash:bh,replayedHash:ah,replayEqual:ah===bh,replayDifferences:firstDifferences(reference.state,replayed.state)});
  if(!loadEqual||ah!==bh)throw new Error(name+' checkpoint deterministic replay mismatch: '+JSON.stringify(points.at(-1)));
 };
 await checkpoint('early',60,'realtime');
 await checkpoint('mid-action',540,'realtime');
 // Save at the midpoint of a 600-minute skip, then resume the remaining skip.
 await checkpoint('mid-skip',300,'skip');
 const clockProbe=page=>page.evaluate(()=>({clock:window.__saveLoadAudit.state().clock,loadedSaveAt:window.__loadedSaveAt,offlineMins:window.__offlineMins,now:Date.now(),skipNow:window.__skippingNow,simMode:window.__simMode}));
 const [startA,startB]=await Promise.all([clockProbe(a.page),clockProbe(b.page)]);
 await Promise.all([a.page.evaluate(()=>window.__saveLoadAudit.resetTrace()),b.page.evaluate(()=>window.__saveLoadAudit.resetTrace())]);
 await Promise.all([a.page.evaluate(()=>window.__saveLoadAudit.capturePaths(true)),b.page.evaluate(()=>window.__saveLoadAudit.capturePaths(true))]);
 const [doneA,doneB]=await Promise.all([advanceMode(a.page,300,'skip'),advanceMode(b.page,300,'skip')]);
 await Promise.all([a.page.evaluate(()=>window.__saveLoadAudit.capturePaths(false)),b.page.evaluate(()=>window.__saveLoadAudit.capturePaths(false))]);
 const [finalStateA,finalStateB,finalTraceA,finalTraceB,finalPathA,finalPathB,finalGoapA,finalGoapB,finalNearestA,finalNearestB,endA,endB]=await Promise.all([
  a.page.evaluate(()=>window.__saveLoadAudit.state()),b.page.evaluate(()=>window.__saveLoadAudit.state()),
  a.page.evaluate(()=>window.__saveLoadAudit.trace()),b.page.evaluate(()=>window.__saveLoadAudit.trace()),
  a.page.evaluate(()=>window.__saveLoadAudit.pathTrace()),b.page.evaluate(()=>window.__saveLoadAudit.pathTrace()),
  a.page.evaluate(()=>window.__saveLoadAudit.goapTrace()),b.page.evaluate(()=>window.__saveLoadAudit.goapTrace()),
  a.page.evaluate(()=>window.__saveLoadAudit.nearestTrace()),b.page.evaluate(()=>window.__saveLoadAudit.nearestTrace()),
  clockProbe(a.page),clockProbe(b.page)
 ]);
 const [finalA,finalB]=await Promise.all([
  a.page.evaluate(state=>window.__saveLoadAudit.hashState(state),finalStateA),
  b.page.evaluate(state=>window.__saveLoadAudit.hashState(state),finalStateB)
 ]);
 const finalDiffPaths=diff(canonical(finalStateB),canonical(finalStateA),40);
 const finalBranchDivergence=firstAnimalTraceDivergence(finalTraceB,finalTraceA);
 const firstPathDivergence=(()=>{for(let i=0;i<Math.min(finalPathA.length,finalPathB.length);i++)if(JSON.stringify(finalPathA[i])!==JSON.stringify(finalPathB[i]))return{index:i,replayed:finalPathA[i],uninterrupted:finalPathB[i]};return finalPathA.length===finalPathB.length?null:{index:Math.min(finalPathA.length,finalPathB.length),replayed:finalPathA.length,uninterrupted:finalPathB.length}})();
 points.push({name:'post-skip-replay',minute:1200,uninterruptedHash:finalB,replayedHash:finalA,replayEqual:finalA===finalB,
  finalDifferences:diffValues(canonical(finalStateB),canonical(finalStateA),finalDiffPaths),firstBranchDivergence:finalBranchDivergence,
  advanceDiagnostics:{startA,startB,doneA,doneB,endA,endB,traceLengths:{a:finalTraceA.length,b:finalTraceB.length},pathTraceLengths:{a:finalPathA.length,b:finalPathB.length},firstPathDivergence,
  goapTraceLengths:{a:finalGoapA.length,b:finalGoapB.length},nearestTraceLengths:{a:finalNearestA.length,b:finalNearestB.length},
  firstGoapDivergence:(()=>{for(let i=0;i<Math.min(finalGoapA.length,finalGoapB.length);i++)if(JSON.stringify(finalGoapA[i])!==JSON.stringify(finalGoapB[i]))return{index:i,replayed:finalGoapA[i],uninterrupted:finalGoapB[i]};return null})(),
  firstNearestDivergence:(()=>{for(let i=0;i<Math.min(finalNearestA.length,finalNearestB.length);i++)if(JSON.stringify(finalNearestA[i])!==JSON.stringify(finalNearestB[i]))return{index:i,replayed:finalNearestA[i],uninterrupted:finalNearestB[i]};return null})()}});
 if(finalA!==finalB)throw new Error('post-skip deterministic replay mismatch: '+JSON.stringify(points.at(-1)));
 await a.context.close();await b.context.close();return points;
};
const diff=(a,b,limit=20)=>{const out=[];const walk=(x,y,p)=>{if(out.length>=limit||Object.is(x,y))return;if(!x||!y||typeof x!=='object'||typeof y!=='object'||Array.isArray(x)!==Array.isArray(y)){out.push(p||'<root>');return}for(const k of new Set([...Object.keys(x),...Object.keys(y)])){if(out.length>=limit)break;walk(x[k],y[k],p?p+'.'+k:k)}};walk(a,b,'');return out};
const canonical=x=>{const clean=(v,k)=>{if(Array.isArray(v))return v.map(q=>clean(q,'')).filter(q=>q!==undefined);if(v&&typeof v==='object'){const o={};for(const a of Object.keys(v).sort()){const b=v[a],q=clean(b,a);if(q!==undefined)o[a]=q}return o}return v};return clean(x,'')};
const valueAt=(obj,path)=>path.split('.').reduce((v,k)=>v==null?undefined:(Array.isArray(v)?v[Number(k)]:v[k]),obj);
const diffValues=(a,b,paths)=>paths.map(path=>({path,before:valueAt(a,path),after:valueAt(b,path)}));
const firstAnimalTraceDivergence=(a,b)=>{for(let i=0;i<Math.min(a.length,b.length);i++){
 const ap=diff(canonical(a[i].animals),canonical(b[i].animals),20),rp=diff(canonical(a[i].rngStates),canonical(b[i].rngStates),20),op=diff(canonical(a[i].obstacles),canonical(b[i].obstacles),20),pp=diff(canonical(a[i].people),canonical(b[i].people),20),cp=diff(canonical(a[i].clock),canonical(b[i].clock),20);
 if(ap.length||rp.length||op.length||pp.length||cp.length)return{quantum:i+1,clock:a[i].clock,clockDifferences:diffValues(canonical(a[i].clock),canonical(b[i].clock),cp),animalDifferences:diffValues(canonical(a[i].animals),canonical(b[i].animals),ap),rngDifferences:diffValues(canonical(a[i].rngStates),canonical(b[i].rngStates),rp),obstacleDifferences:diffValues(canonical(a[i].obstacles),canonical(b[i].obstacles),op),peopleDifferences:diffValues(canonical(a[i].people),canonical(b[i].people),pp),pathCache:{uninterrupted:{blockedSig:a[i].blockedSig,pathWearRev:a[i].pathWearRev,obstacleRev:a[i].obstacleRev,expectedObstacleRev:a[i].obstacleRevExpected,stale:a[i].obstacleRev!==a[i].obstacleRevExpected,grid:a[i].blockedGridPresent,buckets:a[i].obstacleBucketsPresent,checkedAt:a[i].obstacleCheckedAt,size:a[i].pathCacheSize},reloaded:{blockedSig:b[i].blockedSig,pathWearRev:b[i].pathWearRev,obstacleRev:b[i].obstacleRev,expectedObstacleRev:b[i].obstacleRevExpected,stale:b[i].obstacleRev!==b[i].obstacleRevExpected,grid:b[i].blockedGridPresent,buckets:b[i].obstacleBucketsPresent,checkedAt:b[i].obstacleCheckedAt,size:b[i].pathCacheSize}}}
 }return a.length===b.length?null:{quantum:Math.min(a.length,b.length)+1,uninterruptedTraceLength:a.length,reloadedTraceLength:b.length}};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const reload=await boot();
 const first=await reload.page.evaluate(async()=>{await window.__saveLoadAudit.advance(1440);const save=window.__saveLoadAudit.save();return{save,geometry:window.__saveLoadAudit.geometry(),state:window.__saveLoadAudit.state(),hash:window.__saveLoadAudit.hash(),traceAtSave:window.__saveLoadAudit.trace(),emissionsAtSave:(window.__auditChronicleEmissions||[]).slice()}});
 if(!first.save?.ok)throw new Error('First save failed: '+JSON.stringify(first.save));
 await reload.page.evaluate(n=>{const k='npc-behavior-v2-save',s=JSON.parse(localStorage.getItem(k));s.savedAt=Date.now()-((n-10)/1.5*1000);localStorage.setItem(k,JSON.stringify(s))},1440);
 await reloadStable(reload.page);
 await reload.page.waitForFunction(()=>window.__saveLoadAudit&&Number.isFinite(window.__saveLoadAudit.offlineMins()));
 const actualOffline=await reload.page.evaluate(()=>window.__saveLoadAudit.offlineMins());
 const cacheWasInvalidated=await reload.page.evaluate(()=>window.__saveLoadAudit.cache().wasNull);
 const restoredGeometry=await reload.page.evaluate(()=>window.__saveLoadAudit.geometry());
 const loadedState=await reload.page.evaluate(()=>window.__saveLoadAudit.state());
 const loadedHash=await reload.page.evaluate(()=>window.__saveLoadAudit.hash());
 const loadTrace=await reload.page.evaluate(()=>window.__saveLoadAudit.loadTrace());
 await reload.page.waitForFunction(()=>window.__menuOpen!==false);
 await reload.page.locator('#menuContinue').click();
 await reload.page.evaluate(()=>{window.__auditPauseOffline=false});
 await reload.page.waitForFunction(()=>!window.__skippingNow&&document.getElementById('liveMsg').textContent.startsWith('While you were away ('),{timeout:180000});
 const after=await reload.page.evaluate(()=>{const cache=window.__saveLoadAudit.cache(),save=window.__saveLoadAudit.save(),state=window.__saveLoadAudit.state();return{state,cache,save,hash:window.__saveLoadAudit.hash(),trace:window.__saveLoadAudit.trace()}});
 if(reload.errors.length)throw new Error('Reload browser errors: '+reload.errors.join('; '));
 const geometryDiff=diff(canonical(first.geometry),canonical(restoredGeometry)),saveRestoreDiff=diff(canonical(first.state),canonical(loadedState)),saveRestoreIdentical=first.hash===loadedHash,cacheValid=cacheWasInvalidated&&after.cache.gridReady&&after.cache.bucketsReady;
 const uninterrupted=await boot();
 const reference=await uninterrupted.page.evaluate(async n=>{await window.__saveLoadAudit.advance(1440);const saved=window.__saveLoadAudit.save();const chronicleLengthAtSave=window.__saveLoadAudit.state().chronicle.length;const traceAtSave=window.__saveLoadAudit.trace();const emissionsAtSave=(window.__auditChronicleEmissions||[]).slice();window.__saveLoadAudit.resetTrace();await window.__saveLoadAudit.advance(n);const finalSave=window.__saveLoadAudit.save();return{saved,chronicleLengthAtSave,traceAtSave,emissionsAtSave,finalSave,state:window.__saveLoadAudit.state(),hash:window.__saveLoadAudit.hash(),trace:window.__saveLoadAudit.trace()}},actualOffline);
 if(uninterrupted.errors.length)throw new Error('Uninterrupted browser errors: '+uninterrupted.errors.join('; '));
 const paths=diff(canonical(reference.state),canonical(after.state)),identical=reference.hash===after.hash;
 // Repeat two ordinary reloads before applying the same offline catch-up interval.
 const repeated=await boot();
 const repeatedStart=await repeated.page.evaluate(async()=>{await window.__saveLoadAudit.advance(1440);const saved=window.__saveLoadAudit.save();return{saved,geometry:window.__saveLoadAudit.geometry()}});
 if(!repeatedStart.saved?.ok)throw new Error('Repeated-reload branch initial save failed: '+JSON.stringify(repeatedStart.saved));
 for(let i=0;i<2;i++){
  await reloadStable(repeated.page);
  await repeated.page.waitForFunction(()=>window.__saveLoadAudit&&window.__menuOpen!==false&&Number.isFinite(window.__saveLoadAudit.offlineMins()));
  await repeated.page.locator('#menuContinue').click();
  await repeated.page.waitForFunction(()=>window.__menuOpen===false);
  const saved=await repeated.page.evaluate(()=>window.__saveLoadAudit.save());
  if(!saved?.ok)throw new Error('Repeated reload save '+(i+1)+' failed: '+JSON.stringify(saved));
 }
 await repeated.page.evaluate(n=>{const k='npc-behavior-v2-save',s=JSON.parse(localStorage.getItem(k));s.savedAt=Date.now()-((n-10)/1.5*1000);localStorage.setItem(k,JSON.stringify(s))},1440);
 await reloadStable(repeated.page);
 await repeated.page.waitForFunction(()=>window.__saveLoadAudit&&Number.isFinite(window.__saveLoadAudit.offlineMins()));
 const repeatedOffline=await repeated.page.evaluate(()=>window.__saveLoadAudit.offlineMins());
 const repeatedCacheInvalidated=await repeated.page.evaluate(()=>window.__saveLoadAudit.cache().wasNull);
 const repeatedGeometry=await repeated.page.evaluate(()=>window.__saveLoadAudit.geometry());
 await repeated.page.waitForFunction(()=>window.__menuOpen!==false);
 await repeated.page.locator('#menuContinue').click();
 await repeated.page.evaluate(()=>{window.__auditPauseOffline=false});
 await repeated.page.waitForFunction(()=>!window.__skippingNow&&document.getElementById('liveMsg').textContent.startsWith('While you were away ('),{timeout:180000});
 const repeatedAfter=await repeated.page.evaluate(()=>{const cache=window.__saveLoadAudit.cache(),save=window.__saveLoadAudit.save(),state=window.__saveLoadAudit.state();return{state,cache,save,hash:window.__saveLoadAudit.hash(),trace:window.__saveLoadAudit.trace()}});
 if(repeated.errors.length)throw new Error('Repeated-reload browser errors: '+repeated.errors.join('; '));
 const repeatedGeometryDiff=diff(canonical(repeatedStart.geometry),canonical(repeatedGeometry));
 const repeatedPaths=diff(canonical(reference.state),canonical(repeatedAfter.state));
 const repeatedIdentical=reference.hash===repeatedAfter.hash;
 const repeatedCacheValid=repeatedCacheInvalidated&&repeatedAfter.cache.gridReady&&repeatedAfter.cache.bucketsReady;
 const targetedValueDifferences=saveRestoreDiff.filter(p=>/^people\.\d+\._wearCell$/.test(p)||/^bushes\.\d+\.(depleted|regrowAt|harvests)$/.test(p)).map(path=>({path,before:valueAt(first.state,path),after:valueAt(loadedState,path)}));
 const firstChronicleTraceDivergence=(a,b)=>{for(let i=0;i<Math.min(a.length,b.length);i++){
  const cp=diff(canonical(a[i].chronicle),canonical(b[i].chronicle),20),tp=diff(canonical(a[i].clock),canonical(b[i].clock),20);
  if(cp.length||tp.length)return{quantum:i+1,clock:a[i].clock,chronicleDifferences:diffValues(canonical(a[i].chronicle),canonical(b[i].chronicle),cp),clockDifferences:diffValues(canonical(a[i].clock),canonical(b[i].clock),tp)}
 }return a.length===b.length?null:{quantum:Math.min(a.length,b.length)+1,uninterruptedTraceLength:a.length,reloadedTraceLength:b.length}};
 const firstEmissionDivergence=(a,b)=>{for(let i=0;i<Math.min(a.length,b.length);i++){const x=a[i].chronicleEmissions||[],y=b[i].chronicleEmissions||[],sig=z=>z.map(e=>({minute:e.minute,text:e.text,beforeLength:e.beforeLength}));if(JSON.stringify(sig(x))!==JSON.stringify(sig(y)))return{quantum:i+1,minute:a[i].clock,uninterrupted:x,reloaded:y,chronicleLength:{uninterrupted:a[i].chronicleLength,reloaded:b[i].chronicleLength}}}return a.length===b.length?null:{quantum:Math.min(a.length,b.length)+1,uninterruptedTraceLength:a.length,reloadedTraceLength:b.length}};
 const firstSaveEmissionDivergence=(a,b)=>{a=a||[];b=b||[];const sig=z=>z.map(e=>({minute:e.minute,text:e.text,beforeLength:e.beforeLength}));for(let i=0;i<Math.min(a.length,b.length);i++)if(JSON.stringify(sig([a[i]]))!==JSON.stringify(sig([b[i]])))return{eventIndex:i+1,uninterrupted:a[i],reloaded:b[i]};return a.length===b.length?null:{eventIndex:Math.min(a.length,b.length)+1,uninterruptedLength:a.length,reloadedLength:b.length}};
 console.log('PRIMARY SAVE/LOAD CONTINUITY REPORT');console.log(JSON.stringify({build:Number(html.match(/const MY_BUILD\s*=\s*(\d+)/)?.[1]||0),saveRestoreHashBefore:first.hash,saveRestoreHashAfter:loadedHash,saveRestoreIdentical,saveRestoreDiffPaths:saveRestoreDiff,uninterruptedHash:reference.hash,reloadHash:after.hash,identical,diffPaths:paths,firstFinalDifferences:diffValues(canonical(reference.state),canonical(after.state),paths),repeatedReloadHash:repeatedAfter.hash,repeatedReloadIdentical:repeatedIdentical,chronicleLengthAtSave:{uninterrupted:reference.chronicleLengthAtSave,reloaded:first.state.chronicle.length},firstChronicleEmissionDivergence:firstEmissionDivergence(reference.trace,after.trace),firstChronicleEmissionDivergenceBeforeSave:firstSaveEmissionDivergence(reference.emissionsAtSave,first.emissionsAtSave),firstRepeatedChronicleEmissionDivergence:firstEmissionDivergence(reference.trace,repeatedAfter.trace),traceQuanta:{uninterrupted:reference.trace.length,reloaded:after.trace.length,repeatedReload:repeatedAfter.trace.length},geometry:{generatedVsRestoredIdentical:geometryDiff.length===0,diffPaths:geometryDiff},caches:{invalidatedBeforeRebuild:cacheWasInvalidated,rebuilt:cacheValid,...after.cache},offlineMinutes:actualOffline,repeatedReloadOfflineMinutes:repeatedOffline},null,2));
 const checkpointReplayResults=await checkpointReplay();
 const report={kind:'save-load-continuity',checkpointReplay:checkpointReplayResults,loadTrace,targetedValueDifferences,chronicleLengthAtSave:{uninterrupted:reference.chronicleLengthAtSave,reloaded:first.state.chronicle.length},firstChronicleEmissionDivergence:firstEmissionDivergence(reference.trace,after.trace),firstChronicleDivergenceBeforeSave:firstSaveEmissionDivergence(reference.emissionsAtSave,first.emissionsAtSave),firstRepeatedChronicleEmissionDivergence:firstEmissionDivergence(reference.trace,repeatedAfter.trace),firstChronologicalDivergence:targetedValueDifferences.length?{stage:'immediate-save-load-restore',path:targetedValueDifferences[0].path,before:targetedValueDifferences[0].before,after:targetedValueDifferences[0].after}:null,traceQuanta:{uninterrupted:reference.trace.length,reloaded:after.trace.length,repeatedReload:repeatedAfter.trace.length},firstAnimalDivergence:firstAnimalTraceDivergence(reference.trace,after.trace),firstRepeatedAnimalDivergence:firstAnimalTraceDivergence(reference.trace,repeatedAfter.trace),firstChronicleDivergence:firstChronicleTraceDivergence(reference.trace,after.trace),firstRepeatedChronicleDivergence:firstChronicleTraceDivergence(reference.trace,repeatedAfter.trace),build:Number(html.match(/const MY_BUILD\s*=\s*(\d+)/)?.[1]||0),offlineMinutes:actualOffline,repeatedReloadOfflineMinutes:repeatedOffline,
 saveRestoreHashBefore: first.hash,saveRestoreHashAfter:loadedHash,saveRestoreIdentical,saveRestoreDiffPaths:saveRestoreDiff,saveRestoreDifferences:diffValues(canonical(first.state),canonical(loadedState),saveRestoreDiff),
 uninterruptedHash:reference.hash,reloadHash:after.hash,identical,diffPaths:paths,firstFinalDifferences:diffValues(canonical(reference.state),canonical(after.state),paths),
 repeatedReloads:2,repeatedReloadHash:repeatedAfter.hash,repeatedReloadIdentical:repeatedIdentical,repeatedReloadDiffPaths:repeatedPaths,firstRepeatedReloadDifferences:diffValues(canonical(reference.state),canonical(repeatedAfter.state),repeatedPaths),
 geometry:{generatedVsRestoredIdentical:geometryDiff.length===0,diffPaths:geometryDiff,repeatedReloadGeneratedVsRestoredIdentical:repeatedGeometryDiff.length===0,repeatedReloadDiffPaths:repeatedGeometryDiff},
 caches:{invalidatedBeforeRebuild:cacheWasInvalidated,rebuilt:cacheValid,...after.cache,repeatedReloadInvalidatedBeforeRebuild:repeatedCacheInvalidated,repeatedReloadRebuilt:repeatedCacheValid,...repeatedAfter.cache},
 saves:{first:first.save,afterReload:after.save,uninterrupted:reference.finalSave,repeatedReload:repeatedAfter.save},
 finalClock:{uninterrupted:reference.state.clock,reloaded:after.state.clock,repeatedReload:repeatedAfter.state.clock}};
 console.log('SAVE/LOAD WORLD CONTINUITY REPORT');console.log(JSON.stringify(report,null,2));
 if(checkpointReplayResults.some(x=>x.replayEqual===false||x.loadEqual===false)||!saveRestoreIdentical||!identical||!repeatedIdentical||geometryDiff.length||repeatedGeometryDiff.length||!cacheValid||!repeatedCacheValid||!first.save?.ok||!after.save?.ok||!reference.finalSave?.ok||!repeatedAfter.save?.ok){console.error('SAVE/LOAD CONTINUITY NOT MET');process.exitCode=1}
 await reload.context.close();await uninterrupted.context.close();
}catch(e){console.error(e);process.exitCode=1}
finally{try{if(browser)await browser.close()}finally{server.closeAllConnections?.();server.closeIdleConnections?.();if(server.listening)await new Promise(r=>server.close(r))}}
