#!/usr/bin/env node
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
let source=readFileSync('index.html','utf8');
const anchor="window.__npc=()=>({people,convo,convos,totalGameMins,hut,extraHuts,homeHutFor,weather,campfires,beds,stockpile,furnaces,chronicle,pathWear,trees";
const hook=`
window.__perfProfileEvents=[];window.__perfProfileTotals={};
window.__perfProfileRecord=(name,start)=>{const end=performance.now(),duration=end-start,t=window.__perfProfileTotals[name]||(window.__perfProfileTotals[name]={calls:0,totalMs:0,maxMs:0,over16:0});t.calls++;t.totalMs+=duration;t.maxMs=Math.max(t.maxMs,duration);if(duration>16.7)t.over16++;if(window.__perfProfileEvents.length<10000&&(duration>2||['quantum','npcTick','pathfinding','autosave','draw','longtask'].includes(name)))window.__perfProfileEvents.push({name,start,end,duration,gameMins:totalGameMins,people:people.length})};
const __profileWrap=(name,fn)=>function(...args){
 const start=performance.now();
 try{return fn.apply(this,args)}finally{window.__perfProfileRecord(name,start)}};
findPath=__profileWrap('pathfinding',findPath);
draw=__profileWrap('draw',draw);
window.__profileEnableTerrain=()=>{
 elevationAt=__profileWrap('elevationAt',elevationAt);
 lrBiomeRaw=__profileWrap('lrBiomeRaw',lrBiomeRaw);
 temperatureAt=__profileWrap('temperatureAt',temperatureAt);
};
goapFoodTick=__profileWrap('goapFoodTick',goapFoodTick);
refreshObstacleGrid=__profileWrap('refreshObstacleGrid',refreshObstacleGrid);
lineClear=__profileWrap('lineClear',lineClear);
fineGridPath=__profileWrap('fineGridPath',fineGridPath);
drawTree=__profileWrap('drawTree',drawTree);
drawRock=__profileWrap('drawRock',drawRock);
drawMine=__profileWrap('drawMine',drawMine);
drawPond=__profileWrap('drawPond',drawPond);
drawRivers=__profileWrap('drawRivers',drawRivers);
drawActionEmote=__profileWrap('drawActionEmote',drawActionEmote);
renderThoughts=__profileWrap('renderThoughts',renderThoughts);
findPath=__profileWrap('findPath',findPath);
processPendingPathJobs=__profileWrap('pathJobSlice',processPendingPathJobs);
const __nearestObjOriginal=nearestObj;nearestObj=function(p,k){const start=performance.now();try{return __nearestObjOriginal.apply(this,arguments)}finally{window.__perfProfileRecord(k==='berry bush'?'nearestObjBerry':'nearestObjOther',start)}};
socialTick=__profileWrap('socialTick',socialTick);
groupTick=__profileWrap('groupTick',groupTick);
animalTick=__profileWrap('animalTick',animalTick);
separatePeople=__profileWrap('separatePeople',separatePeople);
obstacleCollision=__profileWrap('obstacleCollision',obstacleCollision);
socialTickOne=__profileWrap('socialTickOne',socialTickOne);
buildPlan=__profileWrap('buildPlan',buildPlan);
walkTo=__profileWrap('walkTo',walkTo);
ensureSocial=__profileWrap('ensureSocial',ensureSocial);
nextConversationTurn=__profileWrap('nextConversationTurn',nextConversationTurn);
window.__perfProfileSnapshot=()=>{const totals=window.__perfProfileTotals;window.__perfProfileTotals={};return{events:window.__perfProfileEvents.splice(0),totals,gameMins:totalGameMins,people:people.length,alive:people.filter(p=>!p.dead).length,save:window.__saveStatus||null,pendingPaths:pendingPathJobs.length}};
`;
source=source.replace(anchor,hook+'\n'+anchor);
const instrument=(needle,replacement,all=false)=>{if(!source.includes(needle))throw new Error('profile callsite anchor missing: '+needle);source=all?source.replaceAll(needle,replacement):source.replace(needle,replacement)};
instrument("if(typeof npcTick==='function')npcTick(step)","if(typeof npcTick==='function'){const __nt=performance.now();npcTick(step);window.__perfProfileRecord('npcTick',__nt)}");
instrument("for(let gy=Math.floor(vy0/CELL)*CELL;gy<vy1;gy+=CELL","const __terrainStart=performance.now();for(let gy=Math.floor(vy0/CELL)*CELL;gy<vy1;gy+=CELL");
instrument("drawRivers(vx0,vy0,vx1,vy1);","window.__perfProfileRecord('drawTerrain',__terrainStart);drawRivers(vx0,vy0,vx1,vy1);");
instrument("// Irregular green founder meadow replaces the bare grey clearing.\n if(camera.zoom>0.075){","const __meadowStart=performance.now();\n // Irregular green founder meadow replaces the bare grey clearing.\n if(camera.zoom>0.075){");
instrument("// worn dirt paths where NPCs actually walk","window.__perfProfileRecord('drawMeadow',__meadowStart);\n // worn dirt paths where NPCs actually walk");
instrument("// infinite procedural detail: trees/rocks/bushes/flowers per cell hash\n {const hash=","const __proceduralStart=performance.now();\n // infinite procedural detail: trees/rocks/bushes/flowers per cell hash\n {const hash=");
instrument("// pond and shoreline","window.__perfProfileRecord('drawProcedural',__proceduralStart);\n // pond and shoreline");
instrument("// Viewport culling for ground detail + resources:","const __resourceStart=performance.now();\n // Viewport culling for ground detail + resources:");
instrument("for(const f of flowers){if(inView(f))ellipse(f.x,f.y,2.1,2.1,f.c)}","for(const f of flowers){if(inView(f))ellipse(f.x,f.y,2.1,2.1,f.c)}window.__perfProfileRecord('drawResources',__resourceStart);");
instrument("while(quanta>0){drainNeeds(q);simRemainder-=q;quanta--;","while(quanta>0){const __qt=performance.now();drainNeeds(q);window.__perfProfileRecord('quantum',__qt);simRemainder-=q;quanta--;");
instrument("if(!window.__skippingNow&&!skipping)saveGame()","if(!window.__skippingNow&&!skipping){const __st=performance.now();saveGame();window.__perfProfileRecord('autosave',__st)}");
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(source)});
await new Promise(r=>server.listen(4175,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const report={test:'realtime-frame-profile-baseline',build:738,requestedSecondsPerSpeed:60,skipProfileRequested:'one-day skip',speeds:[],passed:true};
const quantile=(a,q)=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor((b.length-1)*q))]};
try{
 for(const speed of [1,2,4]){
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:4175/',{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>typeof window.__perfProfileSnapshot==='function'&&typeof window.__npc==='function',null,{timeout:30000});
  await page.locator('#menuContinue').click();
  await page.evaluate(v=>{window.__displaySettings().speed=v},speed);
  await page.waitForTimeout(3000);
  const data=await page.evaluate(async()=>{
   const frames=[],events=[];let prev=performance.now(),start=prev,done=false;
   const observer=window.PerformanceObserver?new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.entryType==='longtask')events.push({name:'longtask',start:e.startTime,end:e.startTime+e.duration,duration:e.duration})}):null;
   try{observer?.observe({entryTypes:['longtask']})}catch{}
   await new Promise(resolve=>{
    const tick=now=>{frames.push({start:prev,end:now,dt:now-prev});prev=now;
     if(now-start<60000)requestAnimationFrame(tick);else resolve()};
    requestAnimationFrame(tick);
   });
   observer?.disconnect();
   const prof=window.__perfProfileSnapshot();events.push(...prof.events);
   return{frames,events,totals:prof.totals,world:{gameMins:prof.gameMins,people:prof.people,alive:prof.alive,save:prof.save}};
  });
  const d=data.frames.map(x=>x.dt),thresholds=[16.7,33,50,100];
  const spikeFrames=data.frames.filter(f=>f.dt>16.7);
  const correlations=Object.fromEntries(['quantum','npcTick','animalTick','socialTick','groupTick','separatePeople','obstacleCollision','refreshObstacleGrid','pathfinding','pathJobSlice','autosave','draw','longtask','other'].map(k=>[k,0]));
  const top=[];
  for(const f of spikeFrames){
   const hit=data.events.filter(e=>e.start<f.end&&e.end>f.start);
   const names=[...new Set(hit.map(e=>e.name))];
   if(!hit.length)correlations.other++;
   else for(const n of names)correlations[correlations[n]!==undefined?n:'other']++;
   top.push({frameMs:+f.dt.toFixed(2),events:hit.map(e=>({name:e.name,ms:+e.duration.toFixed(2)}))});top.sort((a,b)=>b.frameMs-a.frameMs);if(top.length>20)top.length=20;
  }
  const byName={};
  for(const [name,value] of Object.entries(data.totals||{})){byName[name]={calls:value.calls,totalMs:+value.totalMs.toFixed(2),maxMs:+value.maxMs.toFixed(2),over16:value.over16}}
  report.speeds.push({speed,durationSeconds:60,fps:+(d.length/60).toFixed(1),frames:d.length,frameMs:{mean:+(d.reduce((a,b)=>a+b,0)/Math.max(1,d.length)).toFixed(2),p50:+quantile(d,.50).toFixed(2),p95:+quantile(d,.95).toFixed(2),p99:+quantile(d,.99).toFixed(2),max:+Math.max(0,...d).toFixed(2)},counts:Object.fromEntries(thresholds.map(t=>['gt'+String(t).replace('.','_')+'ms',d.filter(x=>x>t).length])),correlatedSpikeFrames:correlations,eventCosts:byName,world:data.world,spikeExamples:top,browserErrors:errors});
  await page.close();
 }
 const skipPage=await browser.newPage({viewport:{width:1280,height:800}});
 const skipErrors=[];skipPage.on('pageerror',e=>skipErrors.push(String(e)));
 await skipPage.goto('http://127.0.0.1:4175/',{waitUntil:'load',timeout:60000});
 await skipPage.waitForFunction(()=>typeof window.__perfProfileSnapshot==='function'&&typeof window.__npc==='function',null,{timeout:30000});
 await skipPage.locator('#menuContinue').click();
 await skipPage.waitForTimeout(3000);
 await skipPage.evaluate(()=>{window.__perfProfileSnapshot();window.__profileEnableTerrain()}); // reset startup totals; profile terrain only during skip
 const skipStart=Date.now();
 await skipPage.locator('#worldClock').evaluate(el=>{el.open=true});
 await skipPage.locator('#timeSkips button[data-mins="1440"]').click();
 await skipPage.waitForFunction(()=>window.__skippingNow===false,{timeout:120000});
 const skipWallMs=Date.now()-skipStart;
 const skipProfile=await skipPage.evaluate(()=>window.__perfProfileSnapshot());
 const skipCosts={};
 for(const name of ['draw','drawTerrain','drawMeadow','drawProcedural','drawResources','elevationAt','lrBiomeRaw','temperatureAt','goapFoodTick','nearestObj','nearestObjBerry','nearestObjOther','socialTick','socialTickOne','groupTick','animalTick','separatePeople','obstacleCollision','refreshObstacleGrid','buildPlan','walkTo','ensureSocial','nextConversationTurn','pathfinding','fineGridPath','pathJobSlice','quantum','npcTick']){
  const v=skipProfile.totals?.[name]||{calls:0,totalMs:0,maxMs:0};
  skipCosts[name]={calls:v.calls,totalMs:+v.totalMs.toFixed(2),maxMs:+v.maxMs.toFixed(2),shareOfSkipWallPct:+(v.totalMs/Math.max(1,skipWallMs)*100).toFixed(2)};
 }
 report.skip={requestedGameMinutes:1440,wallMs:skipWallMs,gameMins:skipProfile.gameMins,people:skipProfile.people,alive:skipProfile.alive,costs:skipCosts,pendingPaths:skipProfile.pendingPaths,browserErrors:skipErrors};
 await skipPage.close();
 mkdirSync('full-world-reports',{recursive:true});
 writeFileSync('full-world-reports/realtime-frame-profile.json',JSON.stringify(report,null,2));
 console.log('REALTIME FRAME PROFILE BASELINE: '+JSON.stringify(report));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
