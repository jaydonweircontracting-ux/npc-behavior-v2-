#!/usr/bin/env node
// End-to-end resource accounting for harvesting, hauling and construction.
// Exercises interruption, long skip, offline catch-up and every durable boundary.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const html=readFileSync('index.html','utf8');
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address=server.address();let browser;
const fail=(message,data)=>{throw new Error(message+': '+JSON.stringify(data))};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext();
 await context.addInitScript(()=>{if(!sessionStorage.getItem('__constructionContinuityInitialized')){
  localStorage.clear();localStorage.setItem('npcWorldSeed','73421');
  sessionStorage.setItem('__constructionContinuityInitialized','1')}});
 const page=await context.newPage();
 page.on('pageerror',e=>{throw e});
 await page.goto('http://127.0.0.1:'+address.port,{waitUntil:'load'});
 await page.locator('#menuContinue').click();

 const harvest=await page.evaluate(()=>{
  const w=window.__npc(),p=w.people.find(q=>!q.dead&&q.age>=13);
  if(!p)throw new Error('no living adult fixture NPC');
  p.age=12;p.food=10;p.water=10;p.hp=10;p.energy=10;p.settlement=null;p.job=null;p.recipes={};p.unlocked=[];p.goapFood=null;p.fireTask=null;p.pastime=null;p.reading=null;
  p.inventory=p.inventory||{};p.inventory.Wood=0;p.inventory.Sapling=0;
  const candidates=w.trees.filter(t=>!t.sapling&&!t.depleted).slice(0,2);
  if(candidates.length!==2)throw new Error('need two mature trees');
  const before=w.trees.length;
  for(const tree of candidates){
   if(!window.__fellTree(p,tree))throw new Error('mature tree harvest failed');
   if(window.__fellTree(p,tree)!==false)throw new Error('same tree yielded twice');
  }
  const result={id:p.id,wood:p.inventory.Wood||0,saplings:p.inventory.Sapling||0,
   treesBefore:before,treesAfter:window.__npc().trees.length};
  if(result.wood!==6||result.saplings!==2||result.treesAfter!==before-2)
   throw new Error('harvest accounting mismatch '+JSON.stringify(result));
  const site={x:p.x+300,y:p.y,stage:0,by:'CONTINUITY_TEST',progress:0,deliveredWood:0,
   testContinuityId:'construction-continuity-0684'};
  w.extraHuts.push(site);
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save after harvest failed');
  return result;
 });
 await page.reload({waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const carried=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  return{wood:p?.inventory?.Wood||0,saplings:p?.inventory?.Sapling||0,
   trees:w.trees.length,site:w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684')};
 },harvest.id);
 if(carried.wood!==6||carried.saplings!==2||!carried.site||carried.site.deliveredWood!==0)
  fail('harvested cargo did not survive interrupted save/reload',carried);
 const interruptedHaul=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  const result=window.__constructionStep(p,site,0,'continuity test',100,1);
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save during hauling failed');
  return{result,wood:p.inventory.Wood||0,deliveredWood:site.deliveredWood};
 },harvest.id);
 if(interruptedHaul.result!=='moving_material'||interruptedHaul.wood!==6||interruptedHaul.deliveredWood!==0)
  fail('interrupted haul changed cargo before arrival',interruptedHaul);
 await page.reload({waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const haulReload=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  return{wood:p.inventory.Wood||0,deliveredWood:site?.deliveredWood,stage:site?.stage};
 },harvest.id);
 if(haulReload.wood!==6||haulReload.deliveredWood!==0||haulReload.stage!==0)
  fail('cargo was lost or duplicated during interrupted hauling reload',haulReload);

 // Long skip occurs before delivery; the inventory and unbuilt site must remain conserved.
 const skip=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const before={wood:p.inventory.Wood||0,saplings:p.inventory.Sapling||0,
   stage:w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684').stage};
  window.advanceTime(1440,'skip');
  const after={wood:p.inventory.Wood||0,saplings:p.inventory.Sapling||0,
   stage:w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684').stage};
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save after long skip failed');
  return{before,after,totalGameMins:window.__npc().totalGameMins};
 },harvest.id);
 if(JSON.stringify(skip.before)!==JSON.stringify(skip.after))
  fail('long skip duplicated or lost construction resources',skip);

 // Deliver all six logs, save exactly at the delivery boundary, then reload.
 const delivered=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  p.x=site.x+10;p.y=site.y+10;
  const result=window.__constructionStep(p,site,0,'continuity test',100,1);
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save at delivery boundary failed');
  return{result,wood:p.inventory.Wood||0,deliveredWood:site.deliveredWood,
   stage:site.stage,saplings:p.inventory.Sapling||0};
 },harvest.id);
 if(delivered.result!=='delivered'||delivered.wood!==0||delivered.deliveredWood!==6||
    delivered.stage!==0||delivered.saplings!==2)
  fail('delivery did not transfer exactly six wood',delivered);
 await page.reload({waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const afterDeliveryReload=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  return{wood:p.inventory.Wood||0,saplings:p.inventory.Sapling||0,
   deliveredWood:site?.deliveredWood,stage:site?.stage,progress:site?.progress||0};
 },harvest.id);
 if(afterDeliveryReload.wood!==0||afterDeliveryReload.saplings!==2||
    afterDeliveryReload.deliveredWood!==6||afterDeliveryReload.stage!==0)
  fail('delivery transaction duplicated or disappeared after reload',afterDeliveryReload);
 const partialWork=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  p.x=site.x+10;p.y=site.y+10;
  const result=window.__constructionStep(p,site,40,'continuity test',100,1);
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save during partial construction failed');
  return{result,wood:p.inventory.Wood||0,deliveredWood:site.deliveredWood,
   stage:site.stage,progress:site.progress};
 },harvest.id);
 if(partialWork.result!=='working'||partialWork.wood!==0||
    partialWork.deliveredWood!==6||partialWork.stage!==0||partialWork.progress!==40)
  fail('partial construction work did not retain its material ledger',partialWork);
 const skipDuringBuild=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  const before={wood:p.inventory.Wood||0,deliveredWood:site.deliveredWood,
   stage:site.stage,progress:site.progress};
  window.advanceTime(1440,'skip');
  const current=window.__npc(),afterSite=current.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  const after={wood:current.people.find(q=>q.id===id).inventory.Wood||0,
   deliveredWood:afterSite.deliveredWood,stage:afterSite.stage,progress:afterSite.progress};
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save after construction skip failed');
  return{before,after};
 },harvest.id);
 if(JSON.stringify(skipDuringBuild.before)!==JSON.stringify(skipDuringBuild.after))
  fail('long skip changed partially completed construction ledger',skipDuringBuild);
 await page.reload({waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const afterBuildSkipReload=await page.evaluate(()=>{
  const site=window.__npc().extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  return{deliveredWood:site?.deliveredWood,stage:site?.stage,progress:site?.progress};
 });
 if(afterBuildSkipReload.deliveredWood!==6||afterBuildSkipReload.stage!==0||afterBuildSkipReload.progress!==40)
  fail('partial construction state did not survive long skip save/reload',afterBuildSkipReload);

 // Exercise a full day of offline progression after delivery.
 const offlineSetup=await page.evaluate(()=>{
  const keys=Object.keys(localStorage);
  const key=keys.find(k=>{try{const v=JSON.parse(localStorage.getItem(k));return v&&Array.isArray(v.people)&&v.extraHuts?.some(h=>h.testContinuityId==='construction-continuity-0684')}catch{return false}});
  if(!key)throw new Error('cannot locate saved world for offline fixture');
  const save=JSON.parse(localStorage.getItem(key));save.savedAt=Date.now()-16*60*1000;
  localStorage.setItem(key,JSON.stringify(save));return key;
 });
 await page.reload({waitUntil:'load'});
 await page.waitForFunction(()=>Number.isFinite(window.__offlineMins)&&window.__offlineMins>=1440);
 await page.locator('#menuContinue').click();
 await page.waitForFunction(()=>!window.__skippingNow&&
  document.getElementById('liveMsg')?.textContent.includes('While you were away ('),
  {timeout:120000});
 const afterOffline=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  return{wood:p?.inventory?.Wood||0,saplings:p?.inventory?.Sapling||0,
   deliveredWood:site?.deliveredWood,stage:site?.stage,progress:site?.progress,offlineMins:window.__offlineMins,
   offlineError:window.__offlineErr||null};
 },harvest.id);
 if(afterOffline.wood!==0||afterOffline.saplings!==2||afterOffline.deliveredWood!==6||
    afterOffline.stage!==0||afterOffline.progress!==40||afterOffline.offlineMins<1440||afterOffline.offlineError)
  fail('offline progression changed conserved construction materials',afterOffline);
 await page.reload({waitUntil:'load'});
 await page.locator('#menuContinue').click();

 // Set the exact completion boundary: 99/100 work, then one final work unit.
 const completion=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  p.x=site.x+10;p.y=site.y+10;site.progress=99;
  const before={stage:site.stage,deliveredWood:site.deliveredWood,wood:p.inventory.Wood||0};
  const first=window.__constructionStep(p,site,1,'continuity test',100,1);
  const once={stage:site.stage,deliveredWood:site.deliveredWood,progress:site.progress,wood:p.inventory.Wood||0};
  const second=window.__constructionStep(p,site,1,'continuity test',100,1);
  const afterSecond={stage:site.stage,deliveredWood:site.deliveredWood,progress:site.progress,wood:p.inventory.Wood||0};
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save at completion boundary failed');
  return{before,first,once,second,afterSecond,saved:saved.ok};
 },harvest.id);
 if(completion.before.stage!==0||completion.before.deliveredWood!==6||
    completion.first!=='completed_stage'||completion.once.stage!==1||
    completion.once.deliveredWood!==0||completion.once.wood!==0||
    completion.second==='completed_stage'||completion.afterSecond.stage!==1||
    completion.afterSecond.deliveredWood!==0||completion.afterSecond.wood!==0)
  fail('construction stage did not complete exactly once',completion);
 await page.reload({waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const final=await page.evaluate(id=>{
  const w=window.__npc(),p=w.people.find(q=>q.id===id);
  const site=w.extraHuts.find(h=>h.testContinuityId==='construction-continuity-0684');
  return{wood:p?.inventory?.Wood||0,saplings:p?.inventory?.Sapling||0,
   stage:site?.stage,deliveredWood:site?.deliveredWood,progress:site?.progress||0,
   trees:w.trees.length,gameMinutes:w.totalGameMins};
 },harvest.id);
 if(final.wood!==0||final.saplings!==2||final.stage!==1||
    final.deliveredWood!==0||final.progress!==0)
  fail('completed stage or resource ledger changed after final reload',final);
 console.log('CONSTRUCTION CONTINUITY PASS: two trees yielded exactly 6 Wood + 2 Saplings; interrupted cargo survived reload; one-day skip and offline progression conserved resources; delivery persisted exactly once; stage 1 completed exactly once and remained complete after reload.');
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
