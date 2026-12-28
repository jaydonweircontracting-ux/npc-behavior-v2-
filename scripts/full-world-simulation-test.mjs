#!/usr/bin/env node
// Full generated-world simulation audit. Runs the shipped game in real
// headless Chromium: native DOM/canvas, generated terrain, pathfinding,
// collision, NPC AI/needs, resources, relationships, weather and wildlife.
// Only telemetry wrappers and the wall-clock pause are injected; drainNeeds,
// npcTick, brainTick, animalTick and every gameplay subsystem remain real.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const currentHtml = readFileSync('index.html','utf8');
const baselineHtml = execFileSync('git',['show','50558ca7073e8436d1ec3583edc93897d14ef5b8^:index.html'],{encoding:'utf8'});
const anchor = '\n})();\n\nconst MY_BUILD=';
const telemetry = `
 // Prevent the ordinary wall-clock loop from adding real time while a
 // deterministic test is running. Rendering continues normally.
 updateClock=()=>{};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const sample=day=>{
  const alive=people.filter(p=>!p.dead);
  const row={day};
  for(const kind of ['rabbit','fox','wolf','horse'])
   row[kind]=animals.filter(a=>a.kind===kind&&a.hp>0).length;
  row.humansAlive=alive.length;row.humansDead=people.length-alive.length;
  for(const key of ['food','water','hp'])
   row['avg'+key]=alive.length?alive.reduce((n,p)=>n+(p[key]||0),0)/alive.length:0;
  for(const key of ['energy','warmth'])
   row['avg'+key]=alive.length?alive.reduce((n,p)=>n+(p.brain?.body?.[key]||0),0)/alive.length:0;
  row.resources={wood:stockpile.Wood,berries:stockpile.Berries,wheat:stockpile.Wheat,
   trees:trees.length,rocks:rocks.filter(r=>!r.depleted).length,
   bushes:bushes.filter(b=>!b.depleted).length};
  return row;
 };
 const snapshot=()=>({
  clock:{gameMinutes,gameDay,totalGameMins,simRemainder},
  people:clone(people),animals:clone(animals),trees:clone(trees),rocks:clone(rocks),
  bushes:clone(bushes),crops:clone(crops),flowers:clone(flowers),mines:clone(mines),
  settlements:clone(settlements),weather:clone(weather),campfires:clone(campfires),
  beds:clone(beds),stockpile:clone(stockpile),hut:clone(hut),extraHuts:clone(extraHuts),
  furnaces:clone(furnaces),minedOre:clone(minedOre),board:clone(board),
  governmentTreasury,chronicle:clone(chronicle),pathWear:clone(pathWear),
  eventQueue:clone(eventQueue),executedEvents:[...executedEvents],
  rngStates:clone(rngStates),skipping
 });
 const hash=x=>{const s=JSON.stringify(x);let h=2166136261;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return (h>>>0).toString(16)};
 window.__runWorld=async(days,mode,chunk,viaUi=false)=>{
  const total=days*1440,daily=[sample(Math.floor(totalGameMins/1440))],deaths=[];
  let captured=Math.floor(totalGameMins/1440);
  const oldNpc=npcTick,oldKill=killPerson;
  killPerson=function(p,cause,context){
   deaths.push({name:p.name,cause,day:gameDay,minute:totalGameMins,
    food:p.food,water:p.water,hp:p.hp});
   return oldKill(p,cause,context)
  };
  npcTick=function(mins){
   oldNpc(mins);
   const day=Math.floor(totalGameMins/1440);
   if(day>captured){captured=day;daily.push(sample(day))}
  };
  const start=performance.now();
  try{
   if(viaUi){
    const btn=document.querySelector('#timeSkips button[data-mins="518400"]');
    if(!btn)throw new Error('actual long-skip control missing');
    btn.dataset.mins=String(total);btn.click();
    while(window.__skippingNow)await new Promise(requestAnimationFrame);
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
  }finally{npcTick=oldNpc;killPerson=oldKill}
  const wallMs=performance.now()-start,state=snapshot(),alive=people.filter(p=>!p.dead);
  return {days,mode,chunk,viaUi,wallMs,daily,deaths,stateHash:hash(state),
   stateSize:JSON.stringify(state).length,
   end:{clock:state.clock,humans:{alive:alive.length,dead:people.length-alive.length,
    agents:alive.map(p=>({name:p.name,food:+p.food.toFixed(3),water:+p.water.toFixed(3),
     hp:+p.hp.toFixed(3),energy:+(p.brain?.body?.energy||0).toFixed(3),
     warmth:+(p.brain?.body?.warmth||0).toFixed(3),action:p.action}))},
    animals:Object.fromEntries(['rabbit','fox','wolf','horse'].map(k=>
     [k,animals.filter(a=>a.kind===k&&a.hp>0).length])),
    resources:daily.at(-1)?.resources},state};
 };
 window.__pauseClockLoop=true;
`;
function instrument(html){
 if(html.split(anchor).length!==2)throw new Error('Could not locate runtime instrumentation point');
 return html.replace(anchor,'\n'+telemetry+'\n})();\n\nconst MY_BUILD=');
}
const server=createServer((req,res)=>{
 const html=req.url==='/baseline'?baselineHtml:currentHtml;
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(instrument(html));
});
await new Promise(resolve=>server.listen(4173,'127.0.0.1',resolve));
let browser;
const reports=[];
async function boot(seed,route='/'){
 const context=await browser.newContext();
 await context.addInitScript(seed=>{localStorage.clear();localStorage.setItem('npcWorldSeed',String(seed))},seed);
 const page=await context.newPage();page.setDefaultTimeout(30*60*1000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:4173'+route,{waitUntil:'load',timeout:60000});
 await page.waitForFunction(()=>typeof window.__runWorld==='function',{timeout:30000});
 return {context,page,errors};
}
function stats(report,days){
 const rows=report.daily.filter(x=>x.day<=days);
 const species={};
 for(const k of ['rabbit','fox','wolf','horse']){
  const vals=rows.map(x=>x[k]),zero=rows.find(x=>x[k]===0);
  species[k]={min:Math.min(...vals),max:Math.max(...vals),end:vals.at(-1),
   extinctionDay:zero?zero.day:null,daily:rows.map(x=>[x.day,x[k]])}
 }
 return {days,species,founders:{alive:report.end.humans.alive,dead:report.end.humans.dead},
  needs:report.end.humans.agents.map(p=>({name:p.name,food:p.food,water:p.water,hp:p.hp,energy:p.energy,warmth:p.warmth})),
  wallMs:report.wallMs}
}
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 // Full 90-day skip in the real game UI. Its own 12ms frame-budgeted loop
 // yields to Chromium between slices; daily data also gives the first 30d.
 const main=await boot(73421);
 const ninety=await main.page.evaluate(()=>window.__runWorld(90,'skip',5,true));
 if(main.errors.length)throw new Error('browser errors: '+main.errors.join('; '));
 const animal30=stats(ninety,30),animal90=stats(ninety,90);
 reports.push({kind:'wildlife-seed-73421',animal30,animal90,
  fullDaily:ninety.daily,deaths:ninety.deaths,hash:ninety.stateHash,
  end:ninety.end,wallMs:ninety.wallMs});
 // Second deterministic seed, 30 days, if the first world run completes.
 const second=await boot(42);
 const seed42=await second.page.evaluate(()=>window.__runWorld(30,'skip',5,true));
 if(second.errors.length)throw new Error('seed42 browser errors: '+second.errors.join('; '));
 reports.push({kind:'wildlife-seed-42',animal30:stats(seed42,30),
  fullDaily:seed42.daily,deaths:seed42.deaths,hash:seed42.stateHash,wallMs:seed42.wallMs});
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
  mode:x.mode,hash:x.hash,identical:x.hash===reference,clock:x.state.clock,
  humans:{alive:x.end.humans.alive,dead:x.end.humans.dead,
   needs:x.end.humans.agents.map(p=>({name:p.name,food:p.food,water:p.water,hp:p.hp,energy:p.energy,warmth:p.warmth}))},
  animals:x.end.animals,resources:x.end.resources,wallMs:x.wallMs})),
  exactFullStateIdentical:eq.every(x=>x.hash===reference)});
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
  speedup:oldPerf.wallMs/newPerf.wallMs,identicalState:oldPerf.stateHash===newPerf.stateHash});
 console.log('FULL GENERATED-WORLD SIMULATION REPORT');
 console.log(JSON.stringify(reports.map(r=>r.kind==='wildlife-seed-73421'?{
  ...r,fullDaily:r.fullDaily.map(x=>({day:x.day,rabbit:x.rabbit,fox:x.fox,wolf:x.wolf,horse:x.horse,
   humansAlive:x.humansAlive,humansDead:x.humansDead,avgFood:+x.avgfood.toFixed(3),
   avgWater:+x.avgwater.toFixed(3),avgHP:+x.avghp.toFixed(3),avgEnergy:+x.avgenergy.toFixed(3),
   avgWarmth:+x.avgwarmth.toFixed(3),resources:x.resources}))}:r),null,2));
 const wildlifePass=[animal30,animal90].every(r=>Object.values(r.species).every(s=>s.min>0&&s.max<=({rabbit:28,fox:14,wolf:10,horse:12})[Object.keys(r.species).find(k=>r.species[k]===s)]));
 if(!wildlifePass)console.error('WILDLIFE STABILITY NOT MET: at least one species reached zero or exceeded its cap.');
 if(!reports.find(r=>r.kind==='equivalence-seed-73421-1day').exactFullStateIdentical)
  console.error('FULL-STATE EQUIVALENCE NOT MET.');
 if(!reports.find(r=>r.kind==='performance-after-broadphase').identicalState)
  console.error('BROADPHASE CHANGED THE FULL-WORLD OUTCOME.');
 if(!wildlifePass||!reports.find(r=>r.kind==='equivalence-seed-73421-1day').exactFullStateIdentical||
    !reports.find(r=>r.kind==='performance-after-broadphase').identicalState)process.exitCode=1;
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
