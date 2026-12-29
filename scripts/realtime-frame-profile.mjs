#!/usr/bin/env node
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
let source=readFileSync('index.html','utf8');
const anchor="window.__npc=()=>({people,convo,convos,totalGameMins,hut,extraHuts,homeHutFor,weather,campfires,beds,stockpile,furnaces,chronicle,pathWear,trees";
const hook=`
window.__perfProfileEvents=[];
const __profileWrap=(name,fn)=>function(...args){
 const start=performance.now();
 try{return fn.apply(this,args)}finally{
  const end=performance.now();
  if(window.__perfProfileEvents.length<30000)window.__perfProfileEvents.push({name,start,end,duration:end-start,gameMins:totalGameMins,people:people.length});
 }};
drainNeeds=__profileWrap('quantum',drainNeeds);
npcTick=__profileWrap('npcTick',npcTick);
findPath=__profileWrap('pathfinding',findPath);
saveGame=__profileWrap('autosave',saveGame);
draw=__profileWrap('draw',draw);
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
window.__perfProfileSnapshot=()=>({events:window.__perfProfileEvents.splice(0),gameMins:totalGameMins,people:people.length,alive:people.filter(p=>!p.dead).length,save:window.__saveStatus||null});
`;
source=source.replace(anchor,hook+'\n'+anchor);
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(source)});
await new Promise(r=>server.listen(4175,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const report={test:'realtime-frame-profile-baseline',build:721,requestedSecondsPerSpeed:60,speeds:[],passed:true};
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
   return{frames,events,world:{gameMins:prof.gameMins,people:prof.people,alive:prof.alive,save:prof.save}};
  });
  const d=data.frames.map(x=>x.dt),thresholds=[16.7,33,50,100];
  const spikeFrames=data.frames.filter(f=>f.dt>16.7);
  const correlations=Object.fromEntries(['quantum','npcTick','pathfinding','autosave','draw','longtask','other'].map(k=>[k,0]));
  const top=[];
  for(const f of spikeFrames){
   const hit=data.events.filter(e=>e.start<f.end&&e.end>f.start);
   const names=[...new Set(hit.map(e=>e.name))];
   if(!hit.length)correlations.other++;
   else for(const n of names)correlations[correlations[n]!==undefined?n:'other']++;
   if(top.length<40)top.push({frameMs:+f.dt.toFixed(2),events:hit.map(e=>({name:e.name,ms:+e.duration.toFixed(2)}))});
  }
  const byName={};
  for(const e of data.events.filter(e=>e.name!=='longtask')){const x=byName[e.name]||(byName[e.name]={calls:0,totalMs:0,maxMs:0,over16:0});x.calls++;x.totalMs+=e.duration;x.maxMs=Math.max(x.maxMs,e.duration);if(e.duration>16.7)x.over16++}
  for(const k of Object.keys(byName)){byName[k].totalMs=+byName[k].totalMs.toFixed(2);byName[k].maxMs=+byName[k].maxMs.toFixed(2)}
  report.speeds.push({speed,durationSeconds:60,frames:d.length,frameMs:{mean:+(d.reduce((a,b)=>a+b,0)/Math.max(1,d.length)).toFixed(2),p50:+quantile(d,.50).toFixed(2),p95:+quantile(d,.95).toFixed(2),p99:+quantile(d,.99).toFixed(2),max:+Math.max(0,...d).toFixed(2)},counts:Object.fromEntries(thresholds.map(t=>['gt'+String(t).replace('.','_')+'ms',d.filter(x=>x>t).length])),correlatedSpikeFrames:correlations,eventCosts:byName,world:data.world,spikeExamples:top,browserErrors:errors});
  await page.close();
 }
 mkdirSync('full-world-reports',{recursive:true});
 writeFileSync('full-world-reports/realtime-frame-profile.json',JSON.stringify(report,null,2));
 console.log('REALTIME FRAME PROFILE BASELINE: '+JSON.stringify(report));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
