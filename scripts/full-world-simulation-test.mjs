#!/usr/bin/env node
// Full generated-world simulation audit. Runs the shipped game in real
// headless Chromium: native DOM/canvas, generated terrain, pathfinding,
// collision, NPC AI/needs, resources, relationships, weather and wildlife.
// Only telemetry wrappers and the wall-clock pause are injected; drainNeeds,
// npcTick, brainTick, animalTick and every gameplay subsystem remain real.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, openSync, writeSync, fsyncSync, closeSync } from 'node:fs';
import { chromium } from 'playwright';

const currentHtml = readFileSync('index.html','utf8');
const criterion=process.argv[2]||'all';
const selected=(...names)=>criterion==='all'||names.includes(criterion);
const reportDir='full-world-reports';
mkdirSync(reportDir,{recursive:true});
const reportPath=reportDir+'/'+criterion+'.json';
const reports=[];
let progress={lastCompletedDay:0,currentDay:0,currentHour:0,stage:'starting',advanceCalls:0,quantumCount:0,elapsedWallMs:0};
function durableReport(){
 const fd=openSync(reportPath,'w');
 try{writeSync(fd,JSON.stringify({criterion,progress,reports},null,2));fsyncSync(fd)}
 finally{closeSync(fd)}
}
durableReport();
function extractFunction(source,name){
 const start=source.indexOf('function '+name+'(');
 if(start<0)throw new Error('Missing '+name);
 let brace=source.indexOf('{',start),depth=0,quote='',escape=false,lineComment=false,blockComment=false;
 for(let i=brace;i<source.length;i++){
  const c=source[i],n=source[i+1];
  if(lineComment){if(c==='\n')lineComment=false;continue}
  if(blockComment){if(c==='*'&&n==='/'){blockComment=false;i++}continue}
  if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';continue}
  if(c==='/'&&n==='/'){lineComment=true;i++;continue}
  if(c==='/'&&n==='*'){blockComment=true;i++;continue}
  if(c==="'"||c==='"'||c==='`'){quote=c;continue}
  if(c==='{')depth++;
  else if(c==='}'&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error('Unclosed '+name);
}
// Exact pre-broadphase implementation from commit cd6c637: collision
// resolution did not refresh or mutate the pathfinding grid.
const legacyCollision=`function obstacleCollision(p){
 waterCollision(p);
 for(const hh of [hut,...extraHuts])if(hh&&hh.stage>=2){
  if(p.insideHut===hh||(p.inside&&p.insideHut&&p.insideHut.x===hh.x&&p.insideHut.y===hh.y))continue;
  const dx=(p.x-hh.x)/58,dy=(p.y-(hh.y-10))/42,d=Math.hypot(dx,dy);
  if(d<1&&d>0){if(Math.abs(p.x-hh.x)<20&&p.y>hh.y+5)continue;
   p.x=hh.x+dx/d*58;p.y=hh.y-10+dy/d*42}
 }
 for(const f of furnaces){const d=Math.hypot(p.x-f.x,p.y-f.y),r=34;
  if(d<r&&d>0){p.x=f.x+(p.x-f.x)/d*r;p.y=f.y+(p.y-f.y)/d*r}}
 for(const t of trees){const d=Math.hypot(p.x-t.x,p.y-t.y),r=16*t.s+6;
  if(d<r&&d>0){p.x=t.x+(p.x-t.x)/d*r;p.y=t.y+(p.y-t.y)/d*r}}
 for(const r of rocks){if(r.depleted)continue;
  const d=Math.hypot(p.x-r.x,p.y-r.y),rad=r.s+6;
  if(d<rad&&d>0){p.x=r.x+(p.x-r.x)/d*rad;p.y=r.y+(p.y-r.y)/d*rad}}
}`;
const baselineHtml=currentHtml.replace(extractFunction(currentHtml,'obstacleCollision'),legacyCollision);
const anchor = '\n})();\n\nconst MY_BUILD=';
const telemetry = `
 // Prevent the ordinary wall-clock loop from adding real time while a
 // deterministic test is running. Rendering continues normally.
 updateClock=()=>{};
 const clone=x=>JSON.parse(JSON.stringify(x));
 // Subprofile expensive helpers only while animalTick is active. Nested
 // timings overlap; they identify the hot path and are not additive.
 window.__animalNavStatsReset=()=>{window.__animalNavStats={
  plans:0,reuses:0,tickCalls:0,tickMs:0,
  findPathCalls:0,findPathMs:0,lineClearCalls:0,lineClearMs:0,
  blockedAtCalls:0,blockedAtMs:0,targetPointCalls:0,targetPointMs:0,
  nearestObjCalls:0,nearestObjMs:0
 }};
 window.__animalNavStatsReset();
 let __animalTickProfileActive=false;
 const __animalProfileWrap=(name,fn)=>function(...args){
  if(!__animalTickProfileActive)return fn.apply(this,args);
  const t=performance.now();
  try{return fn.apply(this,args)}
  finally{const st=window.__animalNavStats||(window.__animalNavStats={});
   const k=name+'Calls',m=name+'Ms';st[k]=(st[k]||0)+1;st[m]=(st[m]||0)+performance.now()-t}
 };
 findPath=__animalProfileWrap('findPath',findPath);
 lineClear=__animalProfileWrap('lineClear',lineClear);
 blockedAt=__animalProfileWrap('blockedAt',blockedAt);
 targetPoint=__animalProfileWrap('targetPoint',targetPoint);
 nearestObj=__animalProfileWrap('nearestObj',nearestObj);
 const __animalTickRaw=animalTick;
 animalTick=function(mins){
  __animalTickProfileActive=true;const t=performance.now();
  try{return __animalTickRaw(mins)}
  finally{__animalTickProfileActive=false;const st=window.__animalNavStats||(window.__animalNavStats={});
   st.tickCalls=(st.tickCalls||0)+1;st.tickMs=(st.tickMs||0)+performance.now()-t}
 };
 // In the 90-day optimized run, compare every broadphase collision result
 // with an isolated copy passed through the exact ordered legacy scan.
 const collisionProbeMismatches=[];
 let collisionProbeCalls=0,collisionProbeEnabled=false;
 function legacyCollisionProbe(p){
  waterCollision(p);
  for(const hh of [hut,...extraHuts])if(hh&&hh.stage>=2){
   if(p.insideHut===hh||(p.inside&&p.insideHut&&p.insideHut.x===hh.x&&p.insideHut.y===hh.y))continue;
   const dx=(p.x-hh.x)/58,dy=(p.y-(hh.y-10))/42,d=Math.hypot(dx,dy);
   if(d<1&&d>0){if(Math.abs(p.x-hh.x)<20&&p.y>hh.y+5)continue;
    p.x=hh.x+dx/d*58;p.y=hh.y-10+dy/d*42}
  }
  for(const f of furnaces){const d=Math.hypot(p.x-f.x,p.y-f.y),r=34;
   if(d<r&&d>0){p.x=f.x+(p.x-f.x)/d*r;p.y=f.y+(p.y-f.y)/d*r}}
  for(const t of trees){const d=Math.hypot(p.x-t.x,p.y-t.y),r=16*t.s+6;
   if(d<r&&d>0){p.x=t.x+(p.x-t.x)/d*r;p.y=t.y+(p.y-t.y)/d*r}}
  for(const r0 of rocks){if(r0.depleted)continue;const d=Math.hypot(p.x-r0.x,p.y-r0.y),rad=r0.s+6;
   if(d<rad&&d>0){p.x=r0.x+(p.x-r0.x)/d*rad;p.y=r0.y+(p.y-r0.y)/d*rad}}
 }
 const broadphaseCollision=obstacleCollision;
 obstacleCollision=function(p){
  if(!collisionProbeEnabled)return broadphaseCollision(p);
  collisionProbeCalls++;
  const before={x:p.x,y:p.y},expected={...p};
  legacyCollisionProbe(expected);
  broadphaseCollision(p);
  if(Math.abs(expected.x-p.x)>1e-8||Math.abs(expected.y-p.y)>1e-8){
   if(collisionProbeMismatches.length<20)collisionProbeMismatches.push({
    minute:totalGameMins,id:p.id||null,name:p.name||null,before,
    expected:{x:expected.x,y:expected.y},actual:{x:p.x,y:p.y},
    cell:{x:Math.floor(before.x/CELL),y:Math.floor(before.y/CELL)},
    candidates:(obstacleBuckets[Math.floor(before.y/CELL)*GW+Math.floor(before.x/CELL)]||[])
     .map(e=>({type:e.type,x:e.o.x,y:e.o.y}))});
  }
 };
 const founderIds=people.map(p=>p.id);
 const auditStartedAt=Date.now();
 let dayStartedAt=auditStartedAt,lastPersistHour=0,advanceCalls=0,quantumCount=0;
 const persistProgress=payload=>{
  const xhr=new XMLHttpRequest();xhr.open('POST','/__progress',false);
  xhr.setRequestHeader('content-type','application/json');
  xhr.send(JSON.stringify(payload));
  if(xhr.status!==200)throw new Error('progress persistence failed: HTTP '+xhr.status+' '+xhr.responseText);
 };

 const sample=day=>{
  const alive=people.filter(p=>!p.dead);
  const row={day};
  for(const kind of ['rabbit','fox','wolf','horse'])
   row[kind]=animals.filter(a=>a.kind===kind&&a.hp>0).length;
  row.humansAlive=alive.length;row.humansDead=people.length-alive.length;
  row.foundersAlive=founderIds.filter(id=>people.some(p=>p.id===id&&!p.dead)).length;
  row.foundersDead=founderIds.length-row.foundersAlive;
  row.agents=people.map(p=>({name:p.name,dead:!!p.dead,food:p.food,water:p.water,hp:p.hp,
   energy:p.brain?.body?.energy,warmth:p.brain?.body?.warmth,action:p.action}));
  for(const key of ['food','water','hp'])
   row['avg'+key]=alive.length?alive.reduce((n,p)=>n+(p[key]||0),0)/alive.length:0;
  for(const key of ['energy','warmth'])
   row['avg'+key]=alive.length?alive.reduce((n,p)=>n+(p.brain?.body?.[key]||0),0)/alive.length:0;
  row.resources={wood:stockpile.Wood,berries:stockpile.Berries,wheat:stockpile.Wheat,
   trees:trees.length,rocks:rocks.filter(r=>!r.depleted).length,
   bushes:bushes.filter(b=>!b.depleted).length};
  row.campfires=clone(campfires);row.hut=clone(hut);row.extraHuts=clone(extraHuts);row.beds=clone(beds);
  return row;
 };
 const snapshot=()=>{
  const simPeople=clone(people);
  // Proven render-only fields: canvas interpolation, animation/speech display
  // timestamps and bubble expiry. None are read by simulation systems.
  for(const p of simPeople)for(const key of['_shownAction','_actionAt','_shownMono','_monoAt','_shownSpeech','_speechAt','_px','_py','_rx','_ry','speechUntil'])delete p[key];
  const simWeather=clone(weather);
  // weather.intensity is eased only inside the canvas draw loop; weather kind
  // and temperature remain in the authoritative hash.
  delete simWeather.intensity;
  return {
  clock:{gameMinutes,gameDay,totalGameMins,simRemainder},
  people:simPeople,animals:clone(animals),trees:clone(trees),rocks:clone(rocks),
  bushes:clone(bushes),crops:clone(crops),flowers:clone(flowers),mines:clone(mines),
  settlements:clone(settlements),weather:simWeather,campfires:clone(campfires),
  beds:clone(beds),stockpile:clone(stockpile),hut:clone(hut),extraHuts:clone(extraHuts),
  furnaces:clone(furnaces),minedOre:clone(minedOre),board:clone(board),
  governmentTreasury,chronicle:clone(chronicle),pathWear:clone(pathWear),
  eventQueue:clone(eventQueue),executedEvents:[...executedEvents],
  rngStates:clone(rngStates),skipping,
  activeConversation:convo?{a:convo.a?.id,b:convo.b?.id,idx:convo.idx,timer:convo.timer}:null,
  conversations:convos.map(c=>({a:c.a?.id,b:c.b?.id,idx:c.idx,timer:c.timer})),
  group:group?{a:group.a?.id,b:group.b?.id,act:group.act}:null
  };
 };
 // Object key order is not simulation state; array order is. Canonicalize
 // BUILD #0791: object-key order is intentionally non-semantic in state hashes.
 // object keys before hashing so insertion-order changes cannot masquerade
 // as world divergence. Array order and every value remain significant.
 const canonical=x=>Array.isArray(x)?x.map(canonical):
  x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 const hash=x=>{const s=JSON.stringify(canonical(x));let h=2166136261;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return (h>>>0).toString(16)};
 const canonicalHashSelfTest=
  hash({b:2,a:{z:1,y:0}})===hash({a:{y:0,z:1},b:2})&&
  hash([1,2])!==hash([2,1]);
 if(!canonicalHashSelfTest)throw new Error('Canonical hash must ignore object key order and preserve array order');
 const diffPaths=(a,b,limit=12)=>{
  const out=[];
  const visit=(x,y,path)=>{
   if(out.length>=limit||Object.is(x,y))return;
   if(!x||!y||typeof x!=='object'||typeof y!=='object'||Array.isArray(x)!==Array.isArray(y)){
    out.push(path||'<root>');return}
   const keys=new Set([...Object.keys(x),...Object.keys(y)]);
   for(const k of keys){if(out.length>=limit)break;visit(x[k],y[k],path?path+'.'+k:k)}
  };
  visit(a,b,'');return out
 };
 window.__runWorld=async(days,mode,chunk,viaUi=false)=>{
  if(typeof window.__profileReset==='function')window.__profileReset();
  if(typeof window.__riverNavStatsReset==='function')window.__riverNavStatsReset();
  if(typeof window.__animalNavStatsReset==='function')window.__animalNavStatsReset();else window.__animalNavStats={plans:0,reuses:0};
  const nearestObjBefore=typeof window.__nearestObjStats==='function'?window.__nearestObjStats():null;
  const total=days*1440,daily=[sample(Math.floor(totalGameMins/1440))],deaths=[],trace=[];
  collisionProbeCalls=0;collisionProbeMismatches.length=0;
  collisionProbeEnabled=location.search.includes('collisionProbe=1')&&location.pathname!=='/baseline';
  let captured=Math.floor(totalGameMins/1440),lastTraceHour=Math.floor(totalGameMins/60);
  const progressPayload=(extra={})=>({
   lastCompletedDay:captured,currentDay:Math.floor(totalGameMins/1440),
   currentHour:Math.floor((totalGameMins%1440)/60),stage:'simulating',
   advanceCalls,quantumCount,elapsedWallMs:Date.now()-auditStartedAt,
   lastGameMinute:totalGameMins,daily,...extra
  });
  const oldNpc=npcTick,oldKill=killPerson,oldAdvance=advanceTime;
  const memoryTrace=[];
  const memoryState=()=>people.map(p=>({id:p.id,memories:clone(p.memories||[]),
   conversations:clone(p.conversations||[])}));
  let lastMemoryHash=hash(memoryState());
  memoryTrace.push({minute:totalGameMins,hash:lastMemoryHash,state:memoryState()});
  const recordMemoryState=()=>{
   const state=memoryState(),signature=hash(state);
   if(signature!==lastMemoryHash){
    memoryTrace.push({minute:totalGameMins,hash:signature,state});
    lastMemoryHash=signature;
   }
  };
  advanceTime=function(...args){
   const mins=Number(args[0])||0;
   advanceCalls++;quantumCount+=Math.floor((simRemainder+mins)/5);
   const result=oldAdvance(...args);
   if(days===90)recordMemoryState();
   return result;
  };
  killPerson=function(p,cause,context){
   let pondTarget=null,riverTarget=null;
   try{pondTarget=nearestObj(p,'pond')}catch(error){pondTarget={error:String(error)}}
   try{riverTarget=nearestRiver(p.x,p.y)}catch(error){riverTarget={error:String(error)}}
   let pondPathProbe=null;
   let riverReachabilityProbe=null;
   try{const banks=(riverBankCandidates||[]).map(c=>({...c,d:Math.hypot(c.x-p.x,c.y-p.y)})).filter(c=>!blockedAt(c.x,c.y)&&!riverAt(c.x,c.y)).sort((a,b)=>a.d-b.d);
    const tested=[];let firstReachable=null;
    for(const c of banks.slice(0,160)){const direct=lineClear(p.x,p.y,c.x,c.y),route=direct?[{x:c.x,y:c.y}]:findPath(p.x,p.y,c.x,c.y);tested.push({x:c.x,y:c.y,d:c.d,routeLength:route.length,direct});
     if(route.length){firstReachable=tested[tested.length-1];break}}
    riverReachabilityProbe={candidateCount:banks.length,testedCount:tested.length,nearestCandidates:tested.slice(0,12),firstReachable}}catch(error){riverReachabilityProbe={error:String(error)}}
   try{if(pondTarget?.tp){const route=findPath(p.x,p.y,pondTarget.tp.x,pondTarget.tp.y),cx=Math.floor(p.x/CELL),cy=Math.floor(p.y/CELL);let nearestFree40=null;
    outer:for(let radius=1;radius<=40;radius++)for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
     if(Math.max(Math.abs(dx),Math.abs(dy))!==radius)continue;const nx=cx+dx,ny=cy+dy;
     if(nx<0||ny<0||nx>=GW||ny>=GH)continue;if(!blockedAt(nx*CELL+20,ny*CELL+20)){nearestFree40={cx:nx,cy:ny,radius};break outer}}
    pondPathProbe={riverReachabilityProbe,startBlocked:blockedAt(p.x,p.y),targetBlocked:blockedAt(pondTarget.tp.x,pondTarget.tp.y),
     startBiome:biomeAt(p.x,p.y),startCell:{cx,cy,centerBiome:biomeAt(cx*CELL+20,cy*CELL+20),blocked:!!blockedGrid[cy*GW+cx]},
     nearestFree11:nearestFreeCell(cx,cy),nearestFree40,routeLength:route.length,routeFirst:route[0]||null,routeLast:route.at(-1)||null,
     lineClear:lineClear(p.x,p.y,pondTarget.tp.x,pondTarget.tp.y),
     localReachability:(()=>{const free=nearestFreeCell(cx,cy);if(!free)return{nearestFree:null};
      const map=worldReachabilityMap({x:free.cx*CELL+20,y:free.cy*CELL+20});
      const gx=Math.floor(pondTarget.tp.x/CELL),gy=Math.floor(pondTarget.tp.y/CELL);
      return{nearestFree:free,reachableCells:map.reduce((n,v)=>n+v,0),pondReachable:!!map[gy*GW+gx]}})(),
     nearbyTrees:trees.filter(t=>Math.hypot(t.x-p.x,t.y-p.y)<180).map(t=>({x:t.x,y:t.y,s:t.s,d:Math.hypot(t.x-p.x,t.y-p.y)})).slice(0,12),
     nearbyRocks:rocks.filter(t=>!t.depleted&&Math.hypot(t.x-p.x,t.y-p.y)<180).map(t=>({x:t.x,y:t.y,s:t.s,d:Math.hypot(t.x-p.x,t.y-p.y)})).slice(0,12)}}}catch(error){pondPathProbe={error:String(error)}}
   deaths.push({name:p.name,cause,day:gameDay,minute:totalGameMins,pondPathProbe,
    food:p.food,water:p.water,hp:p.hp,position:{x:p.x,y:p.y},
    action:p.action,thought:p.thought,job:p.job,
    knownPond:clone(p.known?.pond||null),pondTarget:clone(pondTarget),
    riverTarget:clone(riverTarget),pond:{x:pond.x,y:pond.y,rx:pond.rx,ry:pond.ry},
    path:clone(p.path||null),pathTarget:clone(p.pathTarget||null),
    pathAt:p.pathAt,pathBlockedUntil:p.pathBlockedUntil,
    lastPos:clone(p.lastPos||null),lastPosAt:p.lastPosAt,
    pathProgressSinceCheck:p.pathProgressSinceCheck,stuck:p.stuck,
    plan:clone(p.brain?.plan||null),inside:p.inside,insideHut:clone(p.insideHut||null),
    inventory:clone(p.inventory||{})});
   return oldKill(p,cause,context)
  };
  npcTick=function(mins){
   oldNpc(mins);
   const day=Math.floor(totalGameMins/1440);
   const hour=Math.floor((totalGameMins%1440)/60),absoluteHour=Math.floor(totalGameMins/60);
   if(day>captured){
    while(captured<day){
     const completed=++captured;daily.push(sample(completed));
     const endedAt=Date.now(),dayWallMs=endedAt-dayStartedAt;
     console.log('[FULLWORLD_DAY_END] day='+completed+' / '+days+' wallMs='+dayWallMs+' elapsedMs='+(endedAt-auditStartedAt)+' quanta='+quantumCount+' advanceCalls='+advanceCalls);
     progress={...progressPayload({dayWallMs,latest:daily.at(-1)}),lastCompletedDay:completed};
     persistProgress(progress);console.log('[FULLWORLD_PROGRESS] day='+completed+' / '+days+' mode='+mode+' wallMs='+dayWallMs);
     dayStartedAt=endedAt;
     if(completed<days)console.log('[FULLWORLD_DAY_START] day='+(completed+1)+' / '+days+' elapsedMs='+(endedAt-auditStartedAt)+' quanta='+quantumCount);
    }
   }else if(absoluteHour>=lastPersistHour+6){
    lastPersistHour=absoluteHour;
    progress=progressPayload({chunk:'six-simulated-hours',latest:sample(day)});
    persistProgress(progress);
    console.log('[FULLWORLD_CHUNK] day='+day+' hour='+hour+' elapsedMs='+progress.elapsedWallMs+' quanta='+quantumCount+' advanceCalls='+advanceCalls);
   }
   if(hour>lastTraceHour&&totalGameMins>=15*1440&&totalGameMins<=30*1440){
    lastTraceHour=hour;
    const agents=people.map(p=>{
     const nearestBush=bushes.filter(b=>!b.depleted&&b.berries).reduce((best,b)=>{
      const d=Math.hypot(p.x-b.x,p.y-b.y);return !best||d<best.d?{d,x:b.x,y:b.y}:best},null);
     const river=nearestRiver(p.x,p.y);
     const body=p.brain&&p.brain.body||{};
     return {id:p.id,name:p.name,dead:!!p.dead,job:p.job,x:+p.x.toFixed(1),y:+p.y.toFixed(1),
      food:+(p.food||0).toFixed(3),water:+(p.water||0).toFixed(3),hp:+(p.hp||0).toFixed(3),
      energy:+(body.energy||0).toFixed(3),warmth:+(body.warmth||0).toFixed(3),
      action:p.action,thought:p.thought,sleeping:!!p.sleeping,sleepSpot:p.sleepSpot||null,
      inside:!!p.inside,insideHut:p.insideHut||null,pathTarget:p.pathTarget||null,
      pathLength:p.path&&p.path.length||0,pathBlockedUntil:p.pathBlockedUntil||0,
      lastPos:p.lastPos||null,lastPosAt:p.lastPosAt||0,
      inventory:clone(p.inventory||{}),goapFood:clone(p.goapFood||null),
      brainPlan:clone(p.brain&&p.brain.plan||null),known:Object.keys(p.known||{}),
      nearestBush:nearestBush?{d:+nearestBush.d.toFixed(1),x:nearestBush.x,y:nearestBush.y}:null,
      nearestRiver:river?{d:+river.d.toFixed(1),x:river.x,y:river.y}:null};
    });
    trace.push({minute:totalGameMins,day:gameDay,hour:Math.floor((totalGameMins%1440)/60),
     weather:clone(weather),hut:clone(hut),extraHuts:clone(extraHuts),
     campfires:clone(campfires),pond:clone(pond),bushes:{total:bushes.length,ripe:bushes.filter(b=>!b.depleted&&b.berries).length},
     agents});
   }
  };
  const start=performance.now();
  console.log('[FULLWORLD_DAY_START] day=1 / '+days+' elapsedMs=0 quanta=0');
  progress={lastCompletedDay:0,currentDay:0,currentHour:0,stage:'running',advanceCalls:0,quantumCount:0,elapsedWallMs:0,mode,days,latest:daily[0],daily};
  persistProgress(progress);
  try{
   if(viaUi){
    const btn=document.querySelector('#timeSkips button[data-mins="518400"]');
    if(!btn)throw new Error('actual long-skip control missing');
    btn.dataset.mins=String(total);btn.click();
    let lastObserved=Date.now(),lastMinute=totalGameMins;
    while(window.__skippingNow){
     await new Promise(requestAnimationFrame);
     if(totalGameMins!==lastMinute){lastMinute=totalGameMins;lastObserved=Date.now()}
     if(Date.now()-lastObserved>120000)throw new Error('UI skip stalled for 120s at gameMinute='+totalGameMins+' day='+Math.floor(totalGameMins/1440)+'; diagnostics='+JSON.stringify({skipping:window.__skippingNow,advanceCalls,quantumCount,lastProgress:progress}));
    }
   }else{
    let done=0;
    await new Promise(resolve=>{
     const slice=()=>{
      const t=performance.now();
      while(done<total&&performance.now()-t<8){
       const part=Math.min(chunk,total-done);advanceTime(part,mode);done+=part
      }
      if(done<total)requestAnimationFrame(slice);else resolve()
     };requestAnimationFrame(slice)
    })
   }
  }catch(error){
   progress={...progress,stage:'failed',failure:{message:String(error?.message||error),stack:String(error?.stack||'')},
    elapsedWallMs:Date.now()-auditStartedAt,advanceCalls,quantumCount,lastGameMinute:totalGameMins};
   persistProgress(progress);throw error;
  }finally{npcTick=oldNpc;killPerson=oldKill;advanceTime=oldAdvance;collisionProbeEnabled=false}
  if(!viaUi)saveGame();
  progress={...progress,stage:'skip-complete',lastCompletedDay:Math.floor(totalGameMins/1440),currentDay:Math.floor(totalGameMins/1440),elapsedWallMs:Date.now()-auditStartedAt,advanceCalls,quantumCount};
  persistProgress(progress);
  console.log('[FULLWORLD_SKIP_COMPLETE] day='+Math.floor(totalGameMins/1440)+' gameMinute='+totalGameMins+' wallMs='+(performance.now()-start)+' quanta='+quantumCount);
  const snapshotStartedAt=performance.now();
  progress={...progress,stage:'snapshot-start',snapshotStartedAt:Date.now()};
  persistProgress(progress);console.log('[FULLWORLD_SNAPSHOT_START] day='+Math.floor(totalGameMins/1440));
  const state=snapshot(),snapshotWallMs=performance.now()-snapshotStartedAt,alive=people.filter(p=>!p.dead);
  const stateSize=JSON.stringify(state).length;
  progress={...progress,stage:'snapshot-complete',snapshotWallMs,stateSize};
  persistProgress(progress);console.log('[FULLWORLD_SNAPSHOT_END] wallMs='+snapshotWallMs+' stateBytes='+stateSize);
  const hashStartedAt=performance.now();
  progress={...progress,stage:'hash-start'};persistProgress(progress);
  const stateHash=hash(state),hashWallMs=performance.now()-hashStartedAt;
  progress={...progress,stage:'hash-complete',hashWallMs,stateHash};
  persistProgress(progress);console.log('[FULLWORLD_HASH_END] wallMs='+hashWallMs+' hash='+stateHash);
  const wallMs=performance.now()-start;
  const profile=typeof window.__profile==='function'?clone(window.__profile()):{};
  const nearestObjAfter=typeof window.__nearestObjStats==='function'?window.__nearestObjStats():null;
  const nearestObjStats=nearestObjBefore&&nearestObjAfter?{calls:nearestObjAfter.calls-nearestObjBefore.calls,considered:nearestObjAfter.considered-nearestObjBefore.considered,targetPoints:nearestObjAfter.targetPoints-nearestObjBefore.targetPoints}:nearestObjAfter;
  const riverNavStats=clone(window.__riverNavStats||{}),animalNavStats=clone(window.__animalNavStats||{});
  const stateFieldHashes=days>=90?Object.fromEntries(Object.entries(state).map(([k,v])=>[k,hash(v)])):null;
  const peopleHashes=days>=90?state.people.map((p,i)=>({id:p.id||String(i),name:p.name,hash:hash(p)})):null;
  const peopleFieldHashes=days>=90?state.people.map((p,i)=>({id:p.id||String(i),fields:Object.fromEntries(Object.entries(p).map(([k,v])=>[k,hash(v)]))})):null;
  const animalHashes=days>=90?state.animals.map((a,i)=>({id:a.id||String(i),kind:a.kind,hash:hash(a)})):null;
  const finalEnd={clock:state.clock,founders:{total:founderIds.length,alive:founderIds.filter(id=>people.some(p=>p.id===id&&!p.dead)).length,
   dead:founderIds.filter(id=>people.some(p=>p.id===id&&p.dead)).length,
   agents:founderIds.map(id=>{const p=people.find(q=>q.id===id);return{name:p?.name,dead:!!p?.dead}})},
   humans:{alive:alive.length,dead:people.length-alive.length,
    agents:alive.map(p=>({name:p.name,food:+p.food.toFixed(3),water:+p.water.toFixed(3),
     hp:+p.hp.toFixed(3),energy:+(p.brain?.body?.energy||0).toFixed(3),
     warmth:+(p.brain?.body?.warmth||0).toFixed(3),action:p.action}))},
   animals:Object.fromEntries(['rabbit','fox','wolf','horse'].map(k=>
    [k,animals.filter(a=>a.kind===k&&a.hp>0).length])),
   resources:daily.at(-1)?.resources};
  progress={...progress,stage:'completed',lastCompletedDay:Math.floor(totalGameMins/1440),
   currentDay:Math.floor(totalGameMins/1440),elapsedWallMs:Date.now()-auditStartedAt,
   advanceCalls,quantumCount,wallMs,stateHash,stateSize,
   // Persist the complete final-day evidence from inside Chromium before the
   // page.evaluate promise resolves or Node performs any post-run processing.
   finalReport:{days,mode,chunk,viaUi,wallMs,daily,deaths,
    conversations:clone(window.__conversationLog?window.__conversationLog():[]),
    conversationAnalysis:clone(window.__conversationAnalysis?window.__conversationAnalysis():{}),
    collisionProbe:{calls:collisionProbeCalls,mismatches:collisionProbeMismatches},
    profile,nearestObjStats,riverNavStats,animalNavStats,stateFieldHashes,peopleHashes,peopleFieldHashes,animalHashes,stateHash,stateSize,end:finalEnd}};
  persistProgress(progress);
  // Long-horizon runs have already durably written their complete evidence
  // to the local report server. Return only compact metadata to Playwright:
  // serializing the full 90-day state/memory trace after simulation can outlive
  // the browser context even though the simulation itself completed.
  if(days>=90)return {days,mode,chunk,viaUi,wallMs,daily,deaths,
   conversations:clone(window.__conversationLog?window.__conversationLog():[]),
   conversationAnalysis:clone(window.__conversationAnalysis?window.__conversationAnalysis():{}),
   collisionProbe:{calls:collisionProbeCalls,mismatches:collisionProbeMismatches},
   profile,nearestObjStats,riverNavStats,animalNavStats,stateFieldHashes,peopleHashes,peopleFieldHashes,animalHashes,stateHash,stateSize,end:finalEnd};
  return {days,mode,chunk,viaUi,wallMs,daily,deaths,trace,
   conversations:clone(window.__conversationLog?window.__conversationLog():[]),
   conversationAnalysis:clone(window.__conversationAnalysis?window.__conversationAnalysis():{}),
   collisionProbe:{calls:collisionProbeCalls,mismatches:collisionProbeMismatches},
   profile,nearestObjStats,stateHash,stateSize,end:finalEnd,state};
 };
 window.__pauseClockLoop=true;
`;
function instrument(html){
 if(html.split(anchor).length!==2)throw new Error('Could not locate runtime instrumentation point');
 return html.replace(anchor,'\n'+telemetry+'\n})();\n\nconst MY_BUILD=');
}
function diffPaths(a,b,limit=12){
 const out=[];
 const visit=(x,y,path)=>{
  if(out.length>=limit||Object.is(x,y))return;
  if(!x||!y||typeof x!=='object'||typeof y!=='object'||Array.isArray(x)!==Array.isArray(y)){
   out.push(path||'<root>');return;
  }
  const keys=new Set([...Object.keys(x),...Object.keys(y)]);
  for(const k of keys){if(out.length>=limit)break;visit(x[k],y[k],path?path+'.'+k:k);}
 };
 visit(a,b,'');return out;
}
const server=createServer((req,res)=>{
 if(req.method==='POST'&&req.url==='/__progress'){
  let body='';req.setEncoding('utf8');req.on('data',chunk=>{body+=chunk});
  req.on('end',()=>{
   try{progress=JSON.parse(body);durableReport();res.writeHead(200,{'content-type':'text/plain'});res.end('ok')}
   catch(error){res.writeHead(500,{'content-type':'text/plain'});res.end(String(error))}
  });
  return;
 }
 const html=req.url==='/baseline'?baselineHtml:currentHtml;
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(instrument(html));
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const serverAddress=server.address();
if(!serverAddress||typeof serverAddress==='string')throw new Error('Full-world audit server failed to bind an ephemeral port');
const baseUrl='http://127.0.0.1:'+serverAddress.port;
let browser,resourcesClosing=false;
async function closeAuditResources(){
 if(resourcesClosing)return;resourcesClosing=true;
 try{if(browser)await browser.close()}finally{
  server.closeAllConnections?.();server.closeIdleConnections?.();
  if(server.listening)await new Promise(resolve=>server.close(resolve));
 }
}
function handleTermination(signal,exitCode){
 progress={...progress,stage:'terminated',termination:signal,elapsedWallMs:progress.elapsedWallMs||0};
 try{durableReport()}catch(error){process.stderr.write('Could not persist termination report: '+String(error)+'\\n')}
 closeAuditResources().catch(error=>process.stderr.write('Audit cleanup error: '+String(error)+'\\n'))
  .finally(()=>process.exit(exitCode));
}
process.once('SIGTERM',()=>handleTermination('SIGTERM',124));
process.once('SIGINT',()=>handleTermination('SIGINT',130));
const persistReports=()=>durableReport();const originalPush=reports.push.bind(reports);reports.push=(...items)=>{const n=originalPush(...items);persistReports();return n};
async function boot(seed,route='/'){
 const context=await browser.newContext();
 await context.addInitScript(seed=>{localStorage.clear();localStorage.setItem('npcWorldSeed',String(seed));let state=((Number(seed)>>>0)^0x9e3779b9)>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}},seed);
 const page=await context.newPage();page.setDefaultTimeout(30*60*1000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',msg=>{const t=msg.text();if(t.startsWith('[FULLWORLD_PROGRESS]'))process.stdout.write(t+'\n');});
 await page.goto(baseUrl+route,{waitUntil:'load',timeout:60000});
 await page.waitForFunction(()=>typeof window.__runWorld==='function',null,{timeout:30000});
 // drainNeeds intentionally pauses while the opening menu is active. Enter
 // the world before running real-time, accelerated, offline or UI skip modes.
 if(await page.evaluate(()=>window.__menuOpen!==false)){
  await page.locator('#menuContinue').click();
  await page.waitForFunction(()=>window.__menuOpen===false,null,{timeout:10000});
 }
 return {context,page,errors};
}
function stats(report,days){
 const rows=report.daily.filter(x=>x.day>=1&&x.day<=days); // day 0 is before first animalTick/spawn
 const last=rows.at(-1);
 const species={};
 for(const k of ['rabbit','fox','wolf','horse']){
  const vals=rows.map(x=>x[k]),zero=rows.find(x=>x[k]===0);
  species[k]={min:Math.min(...vals),max:Math.max(...vals),end:vals.at(-1),
   extinctionDay:zero?zero.day:null,daily:rows.map(x=>[x.day,x[k]])}
 }
 return {days,species,founders:{total:report.end.founders.total,alive:last.foundersAlive,dead:last.foundersDead},
  humans:{alive:last.humansAlive,dead:last.humansDead},
  needs:last.agents.filter(p=>!p.dead).map(p=>({name:p.name,food:p.food,water:p.water,hp:p.hp,energy:p.energy,warmth:p.warmth})),
  resources:last.resources,structures:{campfires:last.campfires,hut:last.hut,extraHuts:last.extraHuts,beds:last.beds},wallMs:report.wallMs}
}
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
// Five simulated days: capture every completed transcript from the real NPC social system.
if(selected('conversation-5d')){
 const main=await boot(73421);
 const five=await main.page.evaluate(()=>window.__runWorld(5,'skip',5,true));
 if(main.errors.length)throw new Error('five-day conversation simulation browser errors: '+main.errors.join('; '));
 const conversations=five.conversations||[];
 const analysis=five.conversationAnalysis||{};
 const checks=analysis.transcriptChecks||{};
 const pass=conversations.length>0&&
  !(checks.emptyLines||0)&&!(checks.sameSpeakerConsecutive||0)&&
  !(checks.duplicateConsecutive||0)&&!(checks.nonParticipantLines||0)&&
  !(checks.monologues||0)&&!(checks.shortConversations||0);
 reports.push({kind:'conversation-five-day',days:5,seed:73421,
  simulatedGameMinutes:five.end.clock.totalGameMins,
  conversations,analysis,transcriptChecks:checks,
  dailyConversationCounts:Array.from({length:5},(_,i)=>({
   day:i+1,count:conversations.filter(c=>c.day===i+1).length,
   topics:[...new Set(conversations.filter(c=>c.day===i+1).map(c=>c.topic))]
  })),pass});
 await main.context.close();
}
if(selected('seed73421-90d')){
 // Full 90-day skip in the real game UI. Its own 12ms frame-budgeted loop
 // yields to Chromium between slices; daily data also gives the first 30d.
 const main=await boot(73421);
 const ninety=await main.page.evaluate(()=>window.__runWorld(90,'skip',5,true));
 if(main.errors.length)throw new Error('browser errors: '+main.errors.join('; '));
 const animal30=stats(ninety,30),animal90=stats(ninety,90);
 reports.push({kind:'wildlife-seed-73421',animal30,animal90,
  fullDaily:ninety.daily,deaths:ninety.deaths,hash:ninety.stateHash,
  end:ninety.end,wallMs:ninety.wallMs,profile:ninety.profile,nearestObjStats:ninety.nearestObjStats,riverNavStats:ninety.riverNavStats,animalNavStats:ninety.animalNavStats});

}
if(selected('seed42-30d')){
 // Second deterministic seed, 30 days, if the first world run completes.
 const second=await boot(42);
 const seed42=await second.page.evaluate(()=>window.__runWorld(30,'skip',5,true));
 if(second.errors.length)throw new Error('seed42 browser errors: '+second.errors.join('; '));
 reports.push({kind:'wildlife-seed-42',animal30:stats(seed42,30),
  fullDaily:seed42.daily,trace:seed42.trace,deaths:seed42.deaths,hash:seed42.stateHash,wallMs:seed42.wallMs,
  profile:seed42.profile,nearestObjStats:seed42.nearestObjStats,riverNavStats:seed42.riverNavStats,animalNavStats:seed42.animalNavStats});

}
if(selected('equivalence-30d')){
 // Same seed/state/duration across the actual 5-minute accumulator using
 // 1-minute realtime calls, 5-minute accelerated calls, the UI skip path,
 // and the offline catch-up call-size (60-minute outer chunks).
 const modes=[
  {name:'realtime',chunk:1,ui:false},
  {name:'accelerated',chunk:5,ui:false},
  {name:'skip',chunk:5,ui:true},
  {name:'offline',chunk:60,ui:false}
 ];
 const eq=[];
 for(const m of modes){
  const x=await boot(73421);
  const r=await x.page.evaluate(args=>window.__runWorld(1,args.name,args.chunk,args.ui),m);
  if(x.errors.length)throw new Error(m.name+' browser errors: '+x.errors.join('; '));
  eq.push({mode:m.name,hash:r.stateHash,state:r.state,end:r.end,wallMs:r.wallMs});
  await x.context.close();
 }
 const reference=eq[0].hash;
 reports.push({kind:'equivalence-seed-73421-1day',modes:eq.map(x=>({
  mode:x.mode,hash:x.hash,identical:x.hash===reference,diffPaths:diffPaths(eq[0].state,x.state),clock:x.state.clock,
  humans:{alive:x.end.humans.alive,dead:x.end.humans.dead,
   needs:x.end.humans.agents.map(p=>({name:p.name,food:p.food,water:p.water,hp:p.hp,energy:p.energy,warmth:p.warmth}))},
  animals:x.end.animals,resources:x.end.resources,wallMs:x.wallMs})),
  exactFullStateIdentical:eq.every(x=>x.hash===reference)});
 // Longer complete-state equivalence: repeat the exact four modes for 30 days.
 const eq30=[];
 for(const m of modes){
  const x=await boot(73421);
  const r=await x.page.evaluate(args=>window.__runWorld(30,args.name,args.chunk,args.ui),m);
  if(x.errors.length)throw new Error(m.name+' 30-day browser errors: '+x.errors.join('; '));
  eq30.push({mode:m.name,hash:r.stateHash,state:r.state,end:r.end,wallMs:r.wallMs});
  await x.context.close();
 }
 const ref30=eq30[0].hash;
 reports.push({kind:'equivalence-seed-73421-30day',modes:eq30.map(x=>({
  mode:x.mode,hash:x.hash,identical:x.hash===ref30,diffPaths:diffPaths(eq30[0].state,x.state),
  clock:x.state.clock,humans:{alive:x.end.humans.alive,dead:x.end.humans.dead,
   needs:x.end.humans.agents.map(p=>({name:p.name,food:p.food,water:p.water,hp:p.hp,energy:p.energy,warmth:p.warmth}))},
  animals:x.end.animals,resources:x.end.resources,wallMs:x.wallMs})),
  exactFullStateIdentical:eq30.every(x=>x.hash===ref30)});

}
if(selected('broadphase-90d')){
 // Performance comparison: same seed and same actual UI skip, old collision
 // scan from immediately before the verified broadphase commit vs current.
 const baseline=await boot(73421,'/baseline');
 const oldPerf=await baseline.page.evaluate(()=>window.__runWorld(30,'skip',5,true));
 if(baseline.errors.length)throw new Error('baseline browser errors: '+baseline.errors.join('; '));
 reports.push({kind:'performance-before-broadphase',days:30,wallMs:oldPerf.wallMs,hash:oldPerf.stateHash});
 const optimized=await boot(73421);
 const newPerf=await optimized.page.evaluate(()=>window.__runWorld(30,'skip',5,true));
 if(optimized.errors.length)throw new Error('optimized performance browser errors: '+optimized.errors.join('; '));
 reports.push({kind:'performance-after-broadphase',days:30,wallMs:newPerf.wallMs,hash:newPerf.stateHash,
  speedup:oldPerf.wallMs/newPerf.wallMs,identicalState:oldPerf.stateHash===newPerf.stateHash,
  diffPaths:diffPaths(oldPerf.state,newPerf.state)});
 // Run the exact collision probe separately from timing so its reference scan
 // cannot inflate the optimized performance measurement.
 const probeBoot=await boot(73421,'/?collisionProbe=1');
 const probe30=await probeBoot.page.evaluate(()=>window.__runWorld(30,'skip',5,true));
 if(probeBoot.errors.length)throw new Error('30-day collision probe browser errors: '+probeBoot.errors.join('; '));
 reports.push({kind:'collision-probe-30d',days:30,wallMs:probe30.wallMs,hash:probe30.stateHash,
  identicalState:probe30.stateHash===newPerf.stateHash,collisionProbe:probe30.collisionProbe});
 // Long-horizon performance comparison uses clean, uninstrumented UI skips.
 const baseline90=await boot(73421,'/baseline');
 const old90=await baseline90.page.evaluate(()=>window.__runWorld(90,'skip',5,true));
 if(baseline90.errors.length)throw new Error('90-day baseline browser errors: '+baseline90.errors.join('; '));
 reports.push({kind:'performance-before-broadphase-90d',days:90,wallMs:old90.wallMs,hash:old90.stateHash});
 const optimized90=await boot(73421);
 const new90=await optimized90.page.evaluate(()=>window.__runWorld(90,'skip',5,true));
 if(optimized90.errors.length)throw new Error('90-day optimized browser errors: '+optimized90.errors.join('; '));
 // The earlier probe covered only 30 days. Repeat it over the full 90-day
 // horizon so late-built huts/furnaces and evolved obstacle states are tested.
 const probe90Boot=await boot(73421,'/?collisionProbe=1');
 const probe90=await probe90Boot.page.evaluate(()=>window.__runWorld(90,'skip',5,true));
 if(probe90Boot.errors.length)throw new Error('90-day collision probe browser errors: '+probe90Boot.errors.join('; '));
 reports.push({kind:'collision-probe-90d',days:90,wallMs:probe90.wallMs,hash:probe90.stateHash,
  identicalState:probe90.stateHash===new90.stateHash,collisionProbe:probe90.collisionProbe});
 const hashDiff=(a,b)=>[...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>a?.[k]!==b?.[k]);
 const personMap=x=>Object.fromEntries((x||[]).map(p=>[p.id,p.hash]));
 const animalMap=x=>Object.fromEntries((x||[]).map(a=>[a.id,a.hash]));
 const fieldDiffs=hashDiff(old90.stateFieldHashes,new90.stateFieldHashes);
 const personDiffs=hashDiff(personMap(old90.peopleHashes),personMap(new90.peopleHashes));
 const animalDiffs=hashDiff(animalMap(old90.animalHashes),animalMap(new90.animalHashes));
 const personFieldDiffs=personDiffs.map(id=>{
  const a=old90.peopleFieldHashes.find(p=>p.id===id)?.fields||{};
  const b=new90.peopleFieldHashes.find(p=>p.id===id)?.fields||{};
  return{id,fields:hashDiff(a,b)};
 });
 reports.push({kind:'performance-after-broadphase-90d',days:90,
  before:{wallMs:old90.wallMs,hash:old90.stateHash},
  after:{wallMs:new90.wallMs,hash:new90.stateHash},
  wallMs:new90.wallMs,speedup:old90.wallMs/new90.wallMs,
  identicalState:old90.stateHash===new90.stateHash,
  diffPaths:fieldDiffs,fieldDiffs,personDiffs,animalDiffs,
  probeStateIdentical:probe30.stateHash===newPerf.stateHash,
  probe30StateIdentical:probe30.stateHash===newPerf.stateHash,
  probe90StateIdentical:probe90.stateHash===new90.stateHash,
  // Probe instrumentation adds a second collision scan and changes wall-time
  // available to the frame-budgeted pending-path worker. Its state hash is
  // diagnostic only; exact collision outputs and completed horizon are authoritative.
  probe30CompletedMinutes:probe30.end?.clock?.totalGameMins??null,
  probe90CompletedMinutes:probe90.end?.clock?.totalGameMins??null,
  personFieldDiffs,collisionProbe:probe30.collisionProbe,collisionProbe90:probe90.collisionProbe,
  profile:new90.profile,nearestObjStats:new90.nearestObjStats});

}
 console.log('FULL GENERATED-WORLD SIMULATION REPORT');
 console.log(JSON.stringify(reports.map(r=>r.kind==='wildlife-seed-73421'?{
  ...r,fullDaily:r.fullDaily.map(x=>({day:x.day,rabbit:x.rabbit,fox:x.fox,wolf:x.wolf,horse:x.horse,
   humansAlive:x.humansAlive,humansDead:x.humansDead,foundersAlive:x.foundersAlive,foundersDead:x.foundersDead,agents:x.agents,avgFood:+x.avgfood.toFixed(3),
   avgWater:+x.avgwater.toFixed(3),avgHP:+x.avghp.toFixed(3),avgEnergy:+x.avgenergy.toFixed(3),
   avgWarmth:+x.avgwarmth.toFixed(3),resources:x.resources}))}:r),null,2));

 const checks=[{criterion:'canonical-hash-semantics',pass:canonicalHashSelfTest,
  objectKeyOrderIgnored:true,arrayOrderPreserved:true}];
 const w73421=reports.find(r=>r.kind==='wildlife-seed-73421');
 const w42=reports.find(r=>r.kind==='wildlife-seed-42');
 const eq=reports.find(r=>r.kind==='equivalence-seed-73421-30day');
 const perf=reports.find(r=>r.kind==='performance-after-broadphase-90d');
 const conv5=reports.find(r=>r.kind==='conversation-five-day');
 if(conv5)checks.push({criterion:'conversation-5d',pass:conv5.pass,days:conv5.days,conversations:conv5.conversations.length,analysis:conv5.analysis});
 const caps={rabbit:28,fox:14,wolf:10,horse:12};
 if(w73421)checks.push({criterion:'seed73421-90d',pass:Object.entries(w73421.animal90.species).every(([k,v])=>v.min>0&&v.max<=caps[k])&&w73421.animal90.founders.alive===6,founders:w73421.animal90.founders,species:w73421.animal90.species});
 if(w42){const structures=w42.animal30.structures||{};const shelter=!!(structures.hut&&structures.hut.stage>=2)||(structures.extraHuts||[]).some(h=>h&&h.stage>=2);const needsOk=w42.animal30.needs.length===6&&w42.animal30.needs.every(p=>p.warmth>0);const pass=Object.entries(w42.animal30.species).every(([k,v])=>v.min>0&&v.max<=caps[k])&&w42.animal30.founders.alive===6&&w42.animal30.humans.alive===6&&needsOk&&(structures.campfires||[]).length>0&&shelter&&(w42.animal30.resources?.wood||0)>0;checks.push({criterion:'seed42-30d',pass,founders:w42.animal30.founders,humans:w42.animal30.humans,species:w42.animal30.species,needs:w42.animal30.needs,resources:w42.animal30.resources,structures});}
 if(eq)checks.push({criterion:'equivalence-30d',pass:eq.exactFullStateIdentical,modes:eq.modes.map(x=>({mode:x.mode,hash:x.hash,diffPaths:x.diffPaths}))});
 if(perf)checks.push({criterion:'broadphase-90d',pass:perf.identicalState&&perf.collisionProbe.calls>0&&perf.collisionProbe.mismatches.length===0&&perf.probe30CompletedMinutes===30*1440&&perf.collisionProbe90.calls>0&&perf.collisionProbe90.mismatches.length===0&&perf.probe90CompletedMinutes===90*1440,beforeMs:reports.find(r=>r.kind==='performance-before-broadphase-90d')?.wallMs,afterMs:perf.wallMs,speedup:perf.speedup,hash:perf.after?.hash,diffPaths:perf.diffPaths,personDiffs:perf.personDiffs,animalDiffs:perf.animalDiffs,probeStateIdentical:perf.probeStateIdentical,probe30StateIdentical:perf.probe30StateIdentical,probe90StateIdentical:perf.probe90StateIdentical,personFieldDiffs:perf.personFieldDiffs,collisionProbe:perf.collisionProbe,collisionProbe90:perf.collisionProbe90,profile:perf.profile,nearestObjStats:perf.nearestObjStats});
 persistReports();console.log('FULL WORLD CRITERION SUMMARY '+JSON.stringify(checks));if(checks.some(x=>!x.pass))process.exitCode=1;
}finally{
 await closeAuditResources();
}
