#!/usr/bin/env node
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright';

const minutes=Number(process.argv[2]);
const label=String(process.argv[3]||minutes+' minutes');
const allowed=[60,600,1440,518400,5184000,51840000];
if(!allowed.includes(minutes))throw new Error('Unsupported skip horizon: '+minutes);
const source=readFileSync('index.html','utf8');
const instrumentedSource=source.replace("function npcTick(mins){",
 "function npcTick(mins){window.__skipSimulationStepCount=(window.__skipSimulationStepCount||0)+1;");
if(instrumentedSource===source)throw new Error('Could not instrument npcTick simulation-step counter');
const buildMatch=source.match(/const MY_BUILD\s*=\s*(\d+)/);
if(!buildMatch)throw new Error('Cannot read runtime build identity');
const build=Number(buildMatch[1]);
const viewport={width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true};
const reportPath='full-world-reports/skip-horizon-'+minutes+'.json';
mkdirSync('full-world-reports',{recursive:true});
const report={test:'skip-horizon-benchmark',build,seed:42,label,horizonMinutes:minutes,pollIntervalMs:50,
 viewport,stage:'starting',complete:false,passed:false,checkpoints:[],browserErrors:[]};
const write=()=>writeFileSync(reportPath,JSON.stringify(report,null,2));
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(instrumentedSource)});
await new Promise(resolve=>server.listen(4175,'127.0.0.1',resolve));
let browser=null;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:viewport.width,height:viewport.height},
  deviceScaleFactor:viewport.deviceScaleFactor,isMobile:viewport.isMobile,hasTouch:viewport.hasTouch});
 page.on('pageerror',e=>report.browserErrors.push(String(e)));
 await page.addInitScript(()=>{localStorage.removeItem('npc-behavior-v2-save');localStorage.setItem('npcWorldSeed','42');let state=(42^0x9e3779b9)>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}});
 await page.goto('http://127.0.0.1:4175/?seed=42',{waitUntil:'load',timeout:60000});
 await page.waitForFunction(()=>typeof window.__stateHash==='function'&&
  typeof window.__npc==='function'&&typeof window.__movementSnapshot==='function'&&
  typeof window.__resourceSnapshot==='function',{timeout:30000});
 // Observe infant needs after every body update and population transitions at
 // every in-world day boundary. This is telemetry only: it never changes
 // needs, goals, sleep, carrying, births, deaths or simulation scheduling.
 await page.evaluate(()=>{
  const body=window.bodyTick,npc=window.npcTick,birth=window.birth;
  if(typeof body!=='function'||typeof npc!=='function'||typeof birth!=='function')
   throw new Error('Cannot install full-horizon infant/population telemetry');
  const t=window.__horizonTelemetry={
   bodySamples:0,birthSamples:0,infants:Object.create(null),daily:[],births:0,deaths:0,
   knownIds:null,deadIds:new Set(),lastDay:null,riskEvents:[]};
  const recordInfant=(p,phase)=>{
   if(!p||p.dead||!(p.age<3)||!p.brain?.body)return;
   const id=String(p.id),energy=Number(p.brain.body.energy??0),
    warmth=Number(p.brain.body.warmth??0),food=Number(p.food||0),water=Number(p.water||0);
   let q=t.infants[id];
   if(!q)q=t.infants[id]={id,name:p.name,firstAge:Number(p.age)||0,
    birthMinute:phase==='birth'?window.__npc().totalGameMins:null,
    samples:0,minEnergy:10,minWarmth:10,minFood:10,minWater:10,
    energyAtMin:null,warmthAtMin:null};
   q.samples++;
   const minute=window.__npc().totalGameMins;
   if(energy<q.minEnergy){q.minEnergy=energy;q.energyAtMin={age:p.age,gameMinute:minute,phase,action:p.action||''}}
   if(warmth<q.minWarmth){q.minWarmth=warmth;q.warmthAtMin={age:p.age,gameMinute:minute,phase,action:p.action||''}}
   q.minFood=Math.min(q.minFood,food);q.minWater=Math.min(q.minWater,water);
   if((energy<=2||warmth<=2)&&t.riskEvents.length<100)
    t.riskEvents.push({id,name:p.name,age:p.age,energy,warmth,food,water,
     gameMinute:minute,phase,action:p.action||'',sleeping:!!p.sleeping,
     carriedBy:p.carriedBy||null,inside:!!p.inside});
  };
  // Birth is sampled before the newborn can be skipped, carried or die.
  window.birth=function(...args){
   const child=birth.apply(this,args);
   if(child){t.birthSamples++;recordInfant(child,'birth')}
   return child;
  };
  // BUILD #0792 — verified telemetry coverage before year/decade/century runs.
 // BUILD #0792: lifetime minimums include birth and both sides of each update.
 // Capture both sides of every infant body update. A low value that recovers
  // inside the same update must still fail the lifetime safety gate.
  window.bodyTick=function(p,mins){
   if(p&&p.age<3){t.bodySamples++;recordInfant(p,'before-bodyTick')}
   const result=body.apply(this,arguments);
   if(p&&p.age<3)recordInfant(p,'after-bodyTick');
   return result;
  };
  window.npcTick=function(mins){
   const result=npc.apply(this,arguments),w=window.__npc(),day=Math.floor(w.totalGameMins/1440);
   if(t.lastDay===null){
    t.lastDay=day;t.knownIds=new Set(w.people.map(p=>String(p.id)));
    for(const p of w.people)if(p.dead)t.deadIds.add(String(p.id));
   }else if(day>t.lastDay){
    const people=w.people,ids=new Set(people.map(p=>String(p.id)));
    const born=people.filter(p=>!t.knownIds.has(String(p.id)));
    const newlyDead=people.filter(p=>p.dead&&!t.deadIds.has(String(p.id)));
    t.births+=born.length;t.deaths+=newlyDead.length;
    for(const p of people)if(p.dead)t.deadIds.add(String(p.id));
    t.knownIds=ids;t.lastDay=day;
    const alive=people.filter(p=>!p.dead),infants=alive.filter(p=>p.age<3);
    const energy=infants.map(p=>Number(p.brain&&p.brain.body&&p.brain.body.energy||0));
    const warmth=infants.map(p=>Number(p.brain&&p.brain.body&&p.brain.body.warmth||0));
    t.daily.push({day,gameMinute:w.totalGameMins,people:people.length,alive:alive.length,
     dead:people.length-alive.length,births:born.length,deaths:newlyDead.length,
     infants:infants.length,minInfantEnergy:energy.length?Math.min(...energy):null,
     minInfantWarmth:warmth.length?Math.min(...warmth):null});
   }
   return result;
  };
 });
 await page.locator('#menuContinue').click();
 await page.locator('#worldClock').evaluate(el=>{el.open=true});
 await page.evaluate(()=>{if(typeof window.__displaySettings==='function')window.__displaySettings().speed=0});
 await page.waitForTimeout(1000);
 await page.evaluate(()=>{window.__skipSimulationStepCount=0;if(window.__riverNavStatsReset)window.__riverNavStatsReset();window.__animalNavStats={plans:0,reuses:0}});
 const snapshot=()=>page.evaluate((buttonMins)=>{
  const world=window.__npc(),people=world.people||[],alive=people.filter(p=>!p.dead);
  return{
   skipping:!!window.__skippingNow,totalGameMins:world.totalGameMins,
   storageSeed:localStorage.getItem('npcWorldSeed'),
   savedSeed:(()=>{try{return JSON.parse(localStorage.getItem('npc-behavior-v2-save')||'null')?.seed??null}catch(e){return null}})(),
   lastSkipQuantum:window.__lastSkipQuantum||5,
   skipQuantumCount:window.__skipQuantumCount||0,
   simulationSteps:window.__skipSimulationStepCount||0,
   simRemainder:typeof window.__simRemainder==='function'?window.__simRemainder():null,
   day:Math.floor(world.totalGameMins/1440)+1,stateHash:window.__stateHash(),
   peopleCount:people.length,alive:alive.length,dead:people.length-alive.length,
   actionCounts:alive.reduce((out,p)=>{const k=p.action||'Idle';out[k]=(out[k]||0)+1;return out},{}),
   horizonTelemetry:(()=>{const t=window.__horizonTelemetry;if(!t)return null;
    return{bodySamples:t.bodySamples,infants:Object.values(t.infants).map(q=>({...q})),
     daily:t.daily.slice(),births:t.births,deaths:t.deaths,riskEvents:t.riskEvents.slice()}})(),
   infantEnergy:alive.filter(p=>p.age<3).map(p=>({id:p.id,name:p.name,age:+(p.age||0).toFixed(2),
    energy:+(p.brain&&p.brain.body&&p.brain.body.energy||0).toFixed(2),
    warmth:+(p.brain&&p.brain.body&&p.brain.body.warmth||0).toFixed(2),
    food:+(p.food||0).toFixed(2),water:+(p.water||0).toFixed(2),sleeping:!!p.sleeping,
    carriedBy:p.carriedBy||null,action:p.action||'',inside:!!p.inside})),
   people:people.map(p=>({id:p.id,name:p.name,age:+(p.age||0).toFixed(2),dead:!!p.dead,
    hp:+(p.hp||0).toFixed(2),food:+(p.food||0).toFixed(2),water:+(p.water||0).toFixed(2),
    energy:+(p.brain&&p.brain.body&&p.brain.body.energy||0).toFixed(2),
    warmth:+(p.brain&&p.brain.body&&p.brain.body.warmth||0).toFixed(2),
    action:p.action||'',thought:p.thought||'',job:p.job||'',
    memories:(p.memories||[]).slice(-5),lastMoments:(p.lastMoments||[]).slice(-5),
    inventory:{...(p.inventory||{})},known:Object.keys(p.known||{}),
    inside:!!p.inside,insideHut:p.insideHut?{x:p.insideHut.x,y:p.insideHut.y,stage:p.insideHut.stage}:null,
    sleeping:!!p.sleeping,carriedBy:p.carriedBy||null,stuck:p.stuck||0,
    pathTarget:p.pathTarget?{x:p.pathTarget.x,y:p.pathTarget.y}:null,
    goapFood:p.goapFood?{phase:p.goapFood.phase,source:p.goapFood.source,shop:!!p.goapFood.shop,
     sellerId:p.goapFood.sellerId,shopTargetX:p.goapFood.shopTargetX,shopTargetY:p.goapFood.shopTargetY,
     lastFailure:p.goapFood.lastFailure,avoidShopUntil:p.goapFood.avoidShopUntil}:null})),
   chronicleLength:world.chronicle.length,
   chronicle:world.chronicle.slice(-30).map(e=>typeof e==='string'?e:{year:e.year,text:e.text}),
   movement:window.__movementSnapshot(),resources:window.__resourceSnapshot(),
   riverNavStats:{...(window.__riverNavStats||{})},animalNavStats:{...(window.__animalNavStats||{})},
   atRiskInfants:alive.filter(p=>p.age<3&&(p.food<=5||p.water<=5||((p.brain&&p.brain.body&&p.brain.body.warmth)||0)<=4||((p.brain&&p.brain.body&&p.brain.body.energy)||0)<=2)).map(p=>({id:p.id,name:p.name,food:p.food,water:p.water,warmth:p.brain?.body?.warmth,energy:p.brain?.body?.energy})),
   huts:[world.hut,...(world.extraHuts||[])].filter(Boolean).map(h=>({x:h.x,y:h.y,stage:h.stage,by:h.by,progress:h.progress})),
   campfires:(world.campfires||[]).map(f=>({x:f.x,y:f.y,burning:f.burning,until:f.until,by:f.by})),
   progressText:document.querySelector('#timeSkips button[data-mins="'+buttonMins+'"]')?.textContent||''
  };
 },minutes);
 const before=await snapshot(),startMins=before.totalGameMins,targetMins=startMins+minutes;
 const expectedQuantum=5;
 const expectedQuanta=Math.floor(((before.simRemainder||0)+minutes)/expectedQuantum);
 const expectedSimulationSteps=expectedQuanta;
 report.startedAt=new Date().toISOString();report.startGameMinutes=startMins;
 report.before=before;report.stage='running';report.startedWallClockMs=Date.now();write();
 const button=page.locator('#timeSkips button[data-mins="'+minutes+'"]');
 await button.click({timeout:30000});
 const readProgress=()=>page.evaluate(()=>{
  const world=window.__npc();
  return{totalGameMins:world.totalGameMins,skipping:!!window.__skippingNow,
   day:Math.floor(world.totalGameMins/1440)+1};
 });
 let lastCheckpointAt=Date.now(),current=before,skipWallMs=0;
 const budgetMs=325*60*1000;
 while(true){
  const progress=await readProgress();
  const elapsed=Date.now()-report.startedWallClockMs;
  report.wallMs=elapsed;
  report.progressPct=Math.max(0,Math.min(100,(progress.totalGameMins-startMins)/minutes*100));
  if(progress.totalGameMins>=targetMins&&!progress.skipping){skipWallMs=elapsed;break}
  if(elapsed>=budgetMs){
   current=await snapshot();report.current=current;
   report.stage='budget-exceeded';report.failure='Horizon exceeded 325-minute step budget; latest progress checkpoint retained.';
   report.latestCheckpoint={wallMs:elapsed,totalGameMins:current.totalGameMins,stateHash:current.stateHash,
    alive:current.alive,chronicleLength:current.chronicleLength,progressText:current.progressText};
   write();throw new Error(report.failure);
  }
  if(Date.now()-lastCheckpointAt>=60000){
   current=await snapshot();report.current=current;
   report.checkpoints.push({wallMs:elapsed,totalGameMins:current.totalGameMins,
    day:current.day,stateHash:current.stateHash,alive:current.alive,dead:current.dead,
    chronicleLength:current.chronicleLength,progressText:current.progressText});
   lastCheckpointAt=Date.now();write();
   console.log('[SKIP_HORIZON_PROGRESS] '+label+' '+report.progressPct.toFixed(2)+'% day='+current.day+
    ' wallMs='+elapsed+' hash='+current.stateHash+' alive='+current.alive);
  }
  await page.waitForTimeout(50);
 }
 current=await snapshot();report.current=current;
 report.after=current;report.wallMs=skipWallMs;report.skipWallMs=skipWallMs;
 report.stage='complete';report.complete=true;report.completedAt=new Date().toISOString();
 report.outerBatchMinutes=current.lastSkipQuantum;report.outerBatchCalls=current.skipQuantumCount;
 report.expectedOuterBatchCalls=expectedQuanta;
 report.simulationStepMinutes=5;
 report.simulationSteps=current.simulationSteps;report.expectedSimulationSteps=expectedSimulationSteps;
 report.quantumMinutes=report.outerBatchMinutes;report.quantumCalls=report.outerBatchCalls;
 report.expectedQuantumCalls=report.expectedOuterBatchCalls;
 report.passed=report.browserErrors.length===0&&current.totalGameMins===targetMins&&
  current.storageSeed==='42'&&current.alive>0&&current.lastSkipQuantum===expectedQuantum&&
  current.skipQuantumCount===expectedQuanta&&current.simulationSteps===expectedSimulationSteps&&
  current.stateHash!==before.stateHash&&
  (minutes<518400||(()=>{const t=current.horizonTelemetry;
   return !!t&&t.bodySamples>0&&t.infants.length>0&&
    t.infants.every(p=>p.minEnergy>2&&p.minWarmth>2)})());
 const beforeById=new Map(before.people.map(p=>[String(p.id),p]));
 const afterById=new Map(current.people.map(p=>[String(p.id),p]));
 const newPeople=current.people.filter(p=>!beforeById.has(String(p.id)));
 const newlyDead=current.people.filter(p=>beforeById.has(String(p.id))&&!beforeById.get(String(p.id)).dead&&p.dead);
 report.populationDelta={peopleBefore:before.peopleCount,peopleAfter:current.peopleCount,
  aliveBefore:before.alive,aliveAfter:current.alive,deadBefore:before.dead,deadAfter:current.dead,
  birthsObserved:newPeople.length,birthIds:newPeople.map(p=>p.id),
  deathsObserved:newlyDead.length,deathIds:newlyDead.map(p=>p.id),
  birthsAcrossHorizon:current.horizonTelemetry?.births??null,
  deathsAcrossHorizon:current.horizonTelemetry?.deaths??null,
  dailyPopulation:current.horizonTelemetry?.daily??[]};
 report.actionEvidence={before:before.actionCounts,after:current.actionCounts};
 report.infantEnergyOutcome={gateApplied:minutes>=518400,infantsAtEnd:current.infantEnergy,
  atRiskAtEnd:current.atRiskInfants,bodySamples:current.horizonTelemetry?.bodySamples??0,
  infantsObservedAcrossHorizon:current.horizonTelemetry?.infants??[],
  riskEventsAcrossHorizon:current.horizonTelemetry?.riskEvents??[],
  allInfantsAboveEnergyGate:(current.horizonTelemetry?.infants||[]).length>0&&
   current.horizonTelemetry.infants.every(p=>p.minEnergy>2),
  allInfantsAboveWarmthGate:(current.horizonTelemetry?.infants||[]).length>0&&
   current.horizonTelemetry.infants.every(p=>p.minWarmth>2)};
 report.historyDelta={chronicleEntries:current.chronicleLength-before.chronicleLength,
  recentEvents:current.chronicle};
 write();
 console.log('[SKIP_HORIZON_COMPLETE] '+label+' wallMs='+report.wallMs+
  ' gameMinutes='+current.totalGameMins+' hash='+current.stateHash+
  ' alive='+current.alive+' chronicleDelta='+report.historyDelta.chronicleEntries);
 if(!report.passed)throw new Error('Skip horizon completed but simulation proof gate failed');
}catch(error){
 report.failure=String(error&&error.stack||error);
 if(report.stage==='running')report.stage='failed';
 write();
 throw error;
}finally{
 if(browser)await browser.close().catch(()=>{});
 await new Promise(resolve=>server.close(resolve));
}
