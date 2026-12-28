#!/usr/bin/env node
// Settlement storage accounting across transfer, death/succession, skip, offline and reload.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const html=readFileSync('index.html','utf8');
const auditPrelude="window.__woodAudit=window.__woodAudit||{seq:0,rows:[],harvests:0,counters:{haulStorage:0,constructionHaul:0,constructionConsumption:0,fireConsumption:0,tradeWoodVolume:0,tradeEvents:0}};\nwindow.__woodAudit.snapshot=()=>{const ps=people||[],ss=settlements||[],sites=[...(typeof hut!=='undefined'&&hut?[hut]:[]),...(typeof extraHuts!=='undefined'?extraHuts:[])];return{minute:totalGameMins+gameMinutes,trees:trees.length,harvests:window.__woodAudit.harvests,inventory:ps.reduce((n,p)=>n+((p.inventory||{}).Wood||0),0),storage:ss.reduce((n,s)=>n+((s.storage||{}).Wood||0),0),delivered:sites.reduce((n,h)=>n+(h.deliveredWood||0),0),stockpileWood:stockpile?.Wood||0,counters:{...window.__woodAudit.counters},members:ps.map(p=>({id:p.id,name:p.name,dead:!!p.dead,settlement:p.settlement,wood:(p.inventory||{}).Wood||0,action:p.action||null,thought:p.thought||null,pastime:p.pastime?.kind||p.pastime||null,memoryCount:(p.memories||[]).length,lastMemory:(p.memories||[]).at(-1)||null,lastJournal:(p.journal||[]).at(-1)||null})),settlements:ss.map(s=>({name:s.name,wood:(s.storage||{}).Wood||0,mayor:s.mayor,history:(s.history||[]).slice()})),huts:sites.map(h=>({ownerId:h.ownerId,ownerName:h.ownerName,by:h.by,successionToId:h.successionToId,successionResolvedFromId:h.successionResolvedFromId,successionEventForId:h.successionEventForId,deliveredWood:h.deliveredWood||0})),campfires:(campfires||[]).map(f=>({burning:f.burning,until:f.until,by:f.by}))}};\nwindow.__woodAudit.last=window.__woodAudit.snapshot();\ntry{const prior=JSON.parse(sessionStorage.getItem('__woodAuditState')||'null');if(prior){window.__woodAudit.seq=prior.seq||0;window.__woodAudit.rows=prior.rows||[];window.__woodAudit.harvests=prior.harvests||0;window.__woodAudit.counters=prior.counters||window.__woodAudit.counters}}catch(e){}";
const auditInstrumentation=String.raw`const __woodInv=()=>people.reduce((n,p)=>n+((p.inventory||{}).Wood||0),0);
const __woodStore=()=>settlements.reduce((n,s)=>n+((s.storage||{}).Wood||0),0);
const __woodOldHaul=haulTick;haulTick=function(mins){const ib=__woodInv(),sb=__woodStore();const r=__woodOldHaul(mins);const moved=Math.max(0,__woodStore()-sb);if(moved&&ib-__woodInv()>=moved)window.__woodAudit.counters.haulStorage+=moved;return r};
const __woodOldConstruction=constructionStep;constructionStep=function(p,site,...args){const before=site?.deliveredWood||0,stage=site?.stage||0;const r=__woodOldConstruction(p,site,...args);const after=site?.deliveredWood||0;if(after>before)window.__woodAudit.counters.constructionHaul+=after-before;if((site?.stage||0)>stage)window.__woodAudit.counters.constructionConsumption+=Math.max(0,before-after);return r};
const __woodOldFire=window.__completeFireTask;if(typeof __woodOldFire==='function')window.__completeFireTask=function(p){const before=p?.inventory?.Wood||0;const r=__woodOldFire(p);const after=p?.inventory?.Wood||0;if(r?.success)window.__woodAudit.counters.fireConsumption+=Math.max(0,before-after);return r};
const __woodOldTrade=tradeTick;tradeTick=function(mins){const before=settlements.map(s=>({name:s.name,wood:s.storage?.Wood||0}));const r=__woodOldTrade(mins);let volume=0;for(const s of settlements){const b=before.find(x=>x.name===s.name)?.wood||0;volume+=Math.max(0,(s.storage?.Wood||0)-b)}if(volume){window.__woodAudit.counters.tradeWoodVolume+=volume;window.__woodAudit.counters.tradeEvents++}return r};`;

const instrumentedHtml=html.replace("\n})();\n\nconst MY_BUILD=", '\n' + auditPrelude + '\n' + auditInstrumentation + "\n})();\n\nconst MY_BUILD=")
 .replace("while(quanta-->0)drainNeeds(q)", "while(quanta-->0){const __wb=window.__woodAudit?.snapshot?.();drainNeeds(q);const __wa=window.__woodAudit?.snapshot?.();if(__wb&&__wa){const __h=__wa.harvests-__wb.harvests;const __b=__wb.inventory+__wb.storage+__wb.delivered+__wb.stockpileWood;const __a=__wa.inventory+__wa.storage+__wa.delivered+__wa.stockpileWood;window.__woodAudit.rows.push({minute:__wa.minute,treesBefore:__wb.trees,treesAfter:__wa.trees,harvestCount:__h,harvestWood:__h*3,haulStorage:__wa.counters.haulStorage-__wb.counters.haulStorage,constructionHaul:__wa.counters.constructionHaul-__wb.counters.constructionHaul,constructionConsumption:__wa.counters.constructionConsumption-__wb.counters.constructionConsumption,fireConsumption:__wa.counters.fireConsumption-__wb.counters.fireConsumption,tradeWoodVolume:__wa.counters.tradeWoodVolume-__wb.counters.tradeWoodVolume,tradeEvents:__wa.counters.tradeEvents-__wb.counters.tradeEvents,inventoryBefore:__wb.inventory,inventoryAfter:__wa.inventory,storageBefore:__wb.storage,storageAfter:__wa.storage,deliveredBefore:__wb.delivered,deliveredAfter:__wa.delivered,inventoryDelta:__wa.inventory-__wb.inventory,storageDelta:__wa.storage-__wb.storage,deliveredDelta:__wa.delivered-__wb.delivered,stockpileBefore:__wb.stockpileWood,stockpileAfter:__wa.stockpileWood,totalBefore:__b,totalAfter:__a,netAfterHarvest:__a-__b-__h*3,memberWoodDelta:__wa.members.map(m=>{const b=__wb.members.find(p=>p.id===m.id);return{id:m.id,name:m.name,beforeWood:b?.wood||0,afterWood:m.wood||0,delta:(m.wood||0)-(b?.wood||0),action:m.action,thought:m.thought,memoryCount:m.memoryCount,lastMemory:m.lastMemory,lastJournal:m.lastJournal}}).filter(m=>m.delta!==0)});window.__woodAudit.seq++;try{sessionStorage.setItem('__woodAuditState',JSON.stringify({seq:window.__woodAudit.seq,rows:window.__woodAudit.rows,harvests:window.__woodAudit.harvests,counters:window.__woodAudit.counters}))}catch(e){}}}")
 .replace("function fellTree(p,tr){\n if(!p||!tr||tr.sapling||tr.depleted||!trees.includes(tr))return false;", "function fellTree(p,tr){\n if(!p||!tr||tr.sapling||tr.depleted||!trees.includes(tr))return false;\n if(window.__woodAudit)window.__woodAudit.harvests++;");
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(instrumentedHtml)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address=server.address();let browser;
const fail=(message,data)=>{throw new Error(message+': '+JSON.stringify(data))};
const stableRecord=value=>JSON.stringify(Object.entries(value||{}).sort(([a],[b])=>a.localeCompare(b)));
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext();
 await context.addInitScript(()=>{if(!sessionStorage.getItem('__settlementStorageInitialized')){
  localStorage.clear();localStorage.setItem('npcWorldSeed','73421');
  sessionStorage.setItem('__settlementStorageInitialized','1')}});
 const page=await context.newPage();
 page.on('pageerror',e=>{throw e});
 await page.goto('http://127.0.0.1:'+address.port,{waitUntil:'load'});
 await page.locator('#menuContinue').click();

 const fixture=await page.evaluate(()=>{window.__woodAudit.rows=[];window.__woodAudit.seq=0;window.__woodAudit.harvests=0;window.__woodAudit.counters={haulStorage:0,constructionHaul:0,constructionConsumption:0,fireConsumption:0,tradeWoodVolume:0,tradeEvents:0};sessionStorage.removeItem('__woodAuditState');
  const w=window.__npc(),adults=w.people.filter(p=>!p.dead&&p.age>=18);
  if(adults.length<4)throw new Error('need four adult NPCs for three-generation succession');
  const owner=adults[0],successor=adults[1],child=adults[2],grandchild=adults[3];
  let reserveAdults=0;
  for(const p of w.people){if(p===owner||p===successor||p===child||p===grandchild)continue;
   if(p.dead)continue;
   p.settlement=null;p.job=null;p.inventory={};p.food=10;p.water=10;p.hp=10;
   p.partnerId=null;p.formerPartnerId=null;p.childIds=[];p.parentIds=[];
   if(reserveAdults<2){p.age=Math.max(18,p.age);reserveAdults++}
   else p.age=Math.min(p.age,12)}
  if(w.people.filter(p=>p&&!p.dead&&p.age>=18).length<6)
   throw new Error('merchant succession fixture needs six living adults')
  for(const p of [owner,successor,child,grandchild]){
   p.dead=false;p.hp=10;p.food=10;p.water=10;p.age=40;p.partnerId=null;
   p.formerPartnerId=null;p.formerPartnerDeathId=null;p.childIds=[];p.parentIds=[];
   p.rels={};p.relationships=p.rels;p.affairId=null}
  owner.age=60;successor.age=55;child.age=35;grandchild.age=20;
  owner.partnerId=successor.id;successor.partnerId=owner.id;
  owner.childIds=[child.id];successor.childIds=[child.id];
  child.parentIds=[owner.id,successor.id];child.childIds=[grandchild.id];
  grandchild.parentIds=[child.id];
  const name='LedgerTestSettlement';
  const st={name,x:owner.x,y:owner.y,founder:owner.name,foundedDay:1,
   members:[owner.name,successor.name,child.name,grandchild.name],mayor:owner.name,
   storage:{Wood:10,Berries:10,Bread:10,Wheat:10},history:['Test settlement founded']};
  w.settlements.push(st);window.__settlements=w.settlements;
  for(const p of [owner,successor,child,grandchild])p.settlement=name;
  owner.x=st.x;owner.y=st.y;successor.x=st.x+20;successor.y=st.y+20;
  owner.inventory={Wood:8,Berries:8,Bread:8,Wheat:8,'Silver coin':100};
  successor.inventory={'Silver coin':80};child.inventory={'Silver coin':60};
  grandchild.inventory={'Silver coin':40};
  const merchant=window.__merchantAudit().ensureMerchant();
  if(!merchant||merchant.id!==owner.id)throw new Error('fixture failed to create parent-owned market');
  const market=window.__merchantAudit().shop();market.stock={Bread:5,Berries:3};
  market.sales=4;market.profit=20;
  const hut={x:st.x+50,y:st.y+50,stage:2,by:owner.name,builtBy:owner.name,
   ownerId:owner.id,ownerName:owner.name,progress:100,
   continuityFixture:'settlement-storage-test'};
  w.extraHuts.push(hut);
  const audit=window.__settlementAudit();
  audit.haulTick(5);
  const transferred={inventory:{...owner.inventory},storage:{...st.storage}};
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save after storage transfer failed');
  return{ownerId:owner.id,successorId:successor.id,childId:child.id,
   grandchildId:grandchild.id,ownerName:owner.name,successorName:successor.name,
   childName:child.name,grandchildName:grandchild.name,settlement:name,
   marketOwnerId:window.__merchantShop()?.ownerId,baseline:{Wood:10,Berries:10,Bread:10,Wheat:10},
   transferred,hutIndex:w.extraHuts.length-1};
 });
 const expected={Wood:16,Berries:16,Bread:16,Wheat:16};
 if(Object.keys(expected).some(k=>fixture.transferred.inventory[k]!==2||
    fixture.transferred.storage[k]!==expected[k]))
  fail('settlement haul transfer did not conserve exact resources',fixture.transferred);
 await page.reload({waitUntil:'load'});await page.locator('#menuContinue').click();
 const transferCheck=await page.evaluate(({name,ownerId,successorId})=>{
  const w=window.__npc(),st=w.settlements.find(s=>s.name===name),p=w.people.find(q=>q.id===ownerId),mate=w.people.find(q=>q.id===successorId);
  return{storage:st?.storage,inventory:p?.inventory,partnerId:p?.partnerId,matePartnerId:mate?.partnerId};
 },{name:fixture.settlement,ownerId:fixture.ownerId,successorId:fixture.successorId});
 if(!transferCheck.storage||!transferCheck.inventory||
    transferCheck.partnerId!==fixture.successorId||transferCheck.matePartnerId!==fixture.ownerId||
    ['Wood','Berries','Bread','Wheat'].some(k=>transferCheck.storage[k]!==16||transferCheck.inventory[k]!==2))
  fail('storage transfer changed or duplicated after reload',transferCheck);

 const idempotent=await page.evaluate(({name,ownerId})=>{
  const w=window.__npc(),st=w.settlements.find(s=>s.name===name),p=w.people.find(q=>q.id===ownerId);
  window.__settlementAudit().haulTick(5);
  return{storage:{...st.storage},inventory:{...p.inventory}};
 },{name:fixture.settlement,ownerId:fixture.ownerId});
 if(['Wood','Berries','Bread','Wheat'].some(k=>idempotent.storage[k]!==16||idempotent.inventory[k]!==2))
  fail('repeated haul tick duplicated a completed transfer',idempotent);

  // Keep the designated successor alive during the offline interval without
  // adding carried goods that could change the completed-haul ledger.
  await page.evaluate(({successorId})=>{
   const successor=window.__npc().people.find(p=>p.id===successorId);
   if(!successor)throw new Error('settlement successor missing before offline continuity check');
   successor.food=100;successor.water=100;
  },{successorId:fixture.successorId});

 const death=await page.evaluate(({name,ownerId,successorId,ownerName,successorName})=>{
  const w=window.__npc(),owner=w.people.find(q=>q.id===ownerId),successor=w.people.find(q=>q.id===successorId);
  const st=w.settlements.find(s=>s.name===name),hut=w.extraHuts.find(h=>h.continuityFixture==='settlement-storage-test');
  const partnerBefore=owner.partnerId,successorPartnerBefore=successor.partnerId;
  owner.hp=0;
  const context={source:'combat',attackerId:successor.id,attackerName:successor.name,
   victimId:owner.id,victimName:owner.name,damage:100,day:1,totalMins:w.totalGameMins};
  const outcome=window.__death.killPerson(owner,'Combat',context);
  const market=window.__merchantShop();
  return{outcome,dead:owner.dead,ownerId:owner.id,successorId:successor.id,
   partnerBefore,successorPartnerBefore,ownerPartnerAfter:owner.partnerId,
   successorPartnerAfter:successor.partnerId,successorFormerPartnerId:successor.formerPartnerId,
   successorFormerPartnerDeathId:successor.formerPartnerDeathId,
   ownerHistory:owner.partnerHistory,successorHistory:successor.partnerHistory,
   formerPartnerId:owner.formerPartnerId,formerPartnerDeathId:owner.formerPartnerDeathId,
   merchantOwnerId:market?.ownerId,merchantFormerOwnerId:market?.formerOwnerId,
   merchantSuccessionToId:market?.successionToId,merchantStock:market?.stock,
   partnerHistoryCount:(owner.partnerHistory||[]).filter(h=>h&&h.endedByDeathId===owner.id).length,inventory:{...owner.inventory},storage:{...st.storage},
   mayor:st.mayor,hutOwnerId:hut?.ownerId,formerPartnerId:owner.formerPartnerId,
   successionToId:hut?.successionToId,history:st.history.slice()};
 },{name:fixture.settlement,ownerId:fixture.ownerId,successorId:fixture.successorId,
  ownerName:fixture.ownerName,successorName:fixture.successorName});
 if(death.outcome!=='recorded'||!death.dead||death.formerPartnerId!==fixture.successorId||death.partnerHistoryCount!==1||
    death.hutOwnerId!==fixture.successorId||death.successionToId!==fixture.successorId||
    death.mayor!==fixture.successorName||death.merchantOwnerId!==fixture.successorId||
    death.merchantFormerOwnerId!==fixture.ownerId||death.merchantSuccessionToId!==fixture.successorId||
    death.merchantStock?.Bread!==5||death.merchantStock?.Berries!==3||
    ['Wood','Berries','Bread','Wheat'].some(k=>death.inventory[k]!==2||death.storage[k]!==16))
  fail('death/succession did not preserve storage and remaining carried resources',death);
 const savedDeath=await page.evaluate(()=>window.saveGame());
 if(!savedDeath?.ok)fail('save after owner death failed',savedDeath);
 await page.reload({waitUntil:'load'});await page.locator('#menuContinue').click();
 const afterDeathReload=await page.evaluate(({name,ownerId,successorId})=>{
  window.__death.reconcileAllDeaths();window.__death.reconcileAllDeaths();
  const w=window.__npc(),st=w.settlements.find(s=>s.name===name),p=w.people.find(q=>q.id===ownerId);
  const hut=w.extraHuts.find(h=>h.continuityFixture==='settlement-storage-test');
  const market=window.__merchantShop();
  return{dead:p?.dead,inventory:p?.inventory,storage:st?.storage,mayor:st?.mayor,
   merchantOwnerId:market?.ownerId,merchantFormerOwnerId:market?.formerOwnerId,
   merchantSuccessionToId:market?.successionToId,merchantStock:market?.stock,
   partnerHistoryCount:(p?.partnerHistory||[]).filter(h=>h&&h.endedByDeathId===ownerId).length,
   hutOwnerId:hut?.ownerId,successionToId:hut?.successionToId,
   successionEvents:hut?.successionEventForId,history:st?.history};
 },{name:fixture.settlement,ownerId:fixture.ownerId,successorId:fixture.successorId});
 if(!afterDeathReload.dead||afterDeathReload.partnerHistoryCount!==1||afterDeathReload.successionEvents!==fixture.ownerId||afterDeathReload.hutOwnerId!==fixture.successorId||
    afterDeathReload.mayor!==fixture.successorName||
    afterDeathReload.merchantOwnerId!==fixture.successorId||
    afterDeathReload.merchantSuccessionToId!==fixture.successorId||
    afterDeathReload.merchantStock?.Bread!==5||afterDeathReload.merchantStock?.Berries!==3||
    ['Wood','Berries','Bread','Wheat'].some(k=>afterDeathReload.inventory[k]!==2||afterDeathReload.storage[k]!==16))
  fail('death and succession were not idempotent after reload',afterDeathReload);

 // Advance one full game day, save, then emulate a one-day offline interval.
 const skipped=await page.evaluate(({name,ownerId})=>{
  const w=window.__npc(),before=w.settlements.find(s=>s.name===name);
  const owner=w.people.find(p=>p.id===ownerId);
  const woodTotal=()=> (before.storage.Wood||0)+w.people.filter(p=>p.settlement===name)
   .reduce((sum,p)=>sum+((p.inventory||{}).Wood||0),0);
  const snapshot={minute:window.__woodAudit.snapshot().minute,storage:{...before.storage},inventory:{...owner.inventory},woodTotal:woodTotal()};
  window.advanceTime(1440,'skip');
  const current=window.__npc(),after=current.settlements.find(s=>s.name===name),
   deadOwner=current.people.find(p=>p.id===ownerId);
  const saved=window.saveGame();if(!saved?.ok)throw new Error('save after settlement long skip failed');
  const afterWood=(after.storage.Wood||0)+current.people.filter(p=>p.settlement===name)
   .reduce((sum,p)=>sum+((p.inventory||{}).Wood||0),0);
  return{snapshot,after:{storage:{...after.storage},inventory:{...deadOwner.inventory},woodTotal:afterWood},ledger:window.__woodAudit.rows.slice()};
 },{name:fixture.settlement,ownerId:fixture.ownerId});
 if(['Wood','Berries','Bread','Wheat'].some(k=>
    skipped.snapshot.inventory[k]!==skipped.after.inventory[k])||
    skipped.after.woodTotal<skipped.snapshot.woodTotal||
    Object.values(skipped.after.storage).some(v=>!Number.isFinite(v)||v<0))
  fail('long skip lost dead-owner cargo or durable settlement wood',skipped);
 await page.evaluate(()=>{
  const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k));return v&&Array.isArray(v.people)&&v.settlements?.some(s=>s.name==='LedgerTestSettlement')}catch{return false}});
  if(!key)throw new Error('saved settlement not found for offline test');
  const save=JSON.parse(localStorage.getItem(key));save.savedAt=Date.now()-16*60*1000;
  localStorage.setItem(key,JSON.stringify(save));
 });
 await page.reload({waitUntil:'load'});await page.locator('#menuContinue').click();
 await page.waitForFunction(()=>document.getElementById('liveMsg')?.textContent.includes('population'),
  {timeout:120000});
 const afterOffline=await page.evaluate(({name,ownerId,successorId,startMinute})=>{
  const w=window.__npc(),st=w.settlements.find(s=>s.name===name),p=w.people.find(q=>q.id===ownerId),
   successor=w.people.find(q=>q.id===successorId);
  const hut=w.extraHuts.find(h=>h.continuityFixture==='settlement-storage-test');
  const woodTotal=(st?.storage?.Wood||0)+w.people.filter(q=>q.settlement===name)
   .reduce((sum,q)=>sum+((q.inventory||{}).Wood||0),0);
  const rows=window.__woodAudit.rows.filter(r=>r.minute>startMinute);const sum=k=>rows.reduce((n,r)=>n+(r[k]||0),0);const firstRow=rows[0],lastRow=rows.at(-1);const craftingWoodConsumption=rows.reduce((n,r)=>n+(r.memberWoodDelta||[]).reduce((m,d)=>m+(d.action==='Crafting a stone axe'&&d.delta<0?-d.delta:0),0),0);const woodLedger={rows:rows.length,harvestCount:sum('harvestCount'),harvestWood:sum('harvestWood'),haulToSettlementStorage:sum('haulStorage'),haulToConstructionSites:sum('constructionHaul'),constructionConsumption:sum('constructionConsumption'),fireConsumption:sum('fireConsumption'),craftingWoodConsumption,tradeWoodVolume:sum('tradeWoodVolume'),tradeEvents:sum('tradeEvents'),inventoryDelta:sum('inventoryDelta'),storageDelta:sum('storageDelta'),deliveredDelta:sum('deliveredDelta'),stockpileDelta:sum('stockpileAfter')-sum('stockpileBefore'),netAfterHarvest:sum('netAfterHarvest'),otherWoodNet:sum('netAfterHarvest')+sum('constructionConsumption')+sum('fireConsumption'),first:{minute:firstRow?.minute,inventory:firstRow?.inventoryBefore,storage:firstRow?.storageBefore,delivered:firstRow?.deliveredBefore,stockpile:firstRow?.stockpileBefore,total:firstRow?.totalBefore},last:{minute:lastRow?.minute,inventory:lastRow?.inventoryAfter,storage:lastRow?.storageAfter,delivered:lastRow?.deliveredAfter,stockpile:lastRow?.stockpileAfter,total:lastRow?.totalAfter}};
  const ranking=w.people.filter(q=>!q.dead&&q.age>=16&&q.settlement===name).map(q=>({id:q.id,name:q.name,genius:q.traits8?.genius||0,charm:q.traits8?.charm||0,loyalty:q.traits8?.loyalty||0,scoreWithLoyalty:(q.traits8?.genius||0)+(q.traits8?.charm||0)+(q.traits8?.loyalty||0)/10,scoreWithoutLoyalty:(q.traits8?.genius||0)+(q.traits8?.charm||0)}));
  const expectedMayor=w.people.filter(q=>!q.dead&&q.age>=16&&q.settlement===name)
   .sort((a,b)=>((b.traits8?b.traits8.genius+b.traits8.charm+b.traits8.loyalty/10:0)-
    (a.traits8?a.traits8.genius+a.traits8.charm+a.traits8.loyalty/10:0)))[0];
  const mayorEvent=st?.mayor+' became Mayor of '+name;
  return{dead:p?.dead,inventory:p?.inventory,storage:st?.storage,mayor:st?.mayor,
   expectedMayor:expectedMayor?.name,ranking,mayorEventCount:(st?.history||[]).filter(x=>x===mayorEvent).length,
   hutOwnerId:hut?.ownerId,successionToId:hut?.successionToId,
   hutSuccessionResolvedFromId:hut?.successionResolvedFromId,
   hutSuccessionEventForId:hut?.successionEventForId,
   successor:{id:successor?.id,name:successor?.name,dead:successor?.dead,hp:successor?.hp,
    age:successor?.age,food:successor?.food,water:successor?.water,x:successor?.x,y:successor?.y,distanceFromSettlement:Math.hypot((successor?.x||0)-(st?.x||0),(successor?.y||0)-(st?.y||0)),
    action:successor?.action,thought:successor?.thought,deathRecord:successor?.deathRecord,
    inventory:successor?.inventory,settlement:successor?.settlement},
   settlementMembers:w.people.filter(q=>q.settlement===name).map(q=>({id:q.id,name:q.name,dead:q.dead,
    hp:q.hp,age:q.age,food:q.food,water:q.water,deathRecord:q.deathRecord})),
   woodTotal,offlineMins:window.__offlineMins,offlineError:window.__offlineErr||null,woodLedger,ledgerRows:rows.length,unclassifiedRows:rows.filter(r=>(r.netAfterHarvest||0)+(r.constructionConsumption||0)+(r.fireConsumption||0)!==0).map(r=>({minute:r.minute,netAfterHarvest:r.netAfterHarvest,fireConsumption:r.fireConsumption,constructionConsumption:r.constructionConsumption,harvestWood:r.harvestWood,inventoryDelta:r.inventoryDelta,storageDelta:r.storageDelta,stockpileDelta:(r.stockpileAfter||0)-(r.stockpileBefore||0),memberWoodDelta:r.memberWoodDelta||[]}))};
 },{name:fixture.settlement,ownerId:fixture.ownerId,successorId:fixture.successorId,startMinute:skipped.snapshot.minute});
 // Carried wood may be legitimately spent on crafting; verify audited sinks rather than requiring carried totals to stay flat.\n if(!afterOffline.dead||afterOffline.successor.dead||afterOffline.hutOwnerId!==fixture.successorId||
    afterOffline.mayor!==afterOffline.expectedMayor||afterOffline.mayorEventCount!==1||
    afterOffline.offlineMins<1440||afterOffline.offlineError||
    ['Wood','Berries','Bread','Wheat'].some(k=>afterOffline.inventory[k]!==2)||
    Math.abs(afterOffline.woodLedger.otherWoodNet+afterOffline.woodLedger.craftingWoodConsumption+afterOffline.woodLedger.tradeWoodVolume)>0.001||
    Object.values(afterOffline.storage).some(v=>!Number.isFinite(v)||v<0))
  fail('offline progression lost dead-owner cargo or durable settlement wood',{afterOffline,expected:{successorId:fixture.successorId,successorName:fixture.successorName,woodTotalAfterSkip:skipped.after.woodTotal}});
 // Continue the same ownership chain through spouse -> child -> grandchild.
 // Each death is reconciled twice, saved, reloaded, and reconciled twice again.
 async function successionStep(deceasedId,expectedId,expectedName,deceasedName){
  const before=await page.evaluate(()=>window.__merchantShop()?.stock||{});
  const deathResult=await page.evaluate(({deceasedId,expectedId,name,expectedName})=>{
   const w=window.__npc(),deceased=w.people.find(p=>p.id===deceasedId),
    successor=w.people.find(p=>p.id===expectedId),st=w.settlements.find(s=>s.name===name);
   if(!deceased||!successor||deceased.dead||successor.dead)throw new Error('invalid multi-generation death fixture');
   deceased.hp=0;
   const context={source:'combat',attackerId:successor.id,attackerName:successor.name,
    victimId:deceased.id,victimName:deceased.name,damage:100,day:1,totalMins:w.totalGameMins};
   const outcome=window.__death.killPerson(deceased,'Combat',context);
   window.__death.reconcileAllDeaths();window.__death.reconcileAllDeaths();
   const hut=w.extraHuts.find(h=>h.continuityFixture==='settlement-storage-test'),
    market=window.__merchantShop();
   const mayorEvent=expectedName+' became Mayor of '+name;
   return{outcome,dead:deceased.dead,eventId:deceased.deathRecord?.eventId,
    hutOwnerId:hut?.ownerId,hutTo:hut?.successionToId,hutEvent:hut?.successionEventForId,
    mayor:st?.mayor,mayorEventCount:(st?.history||[]).filter(x=>x===mayorEvent).length,
    marketOwnerId:market?.ownerId,marketFormerOwnerId:market?.formerOwnerId,
    marketTo:market?.successionToId,marketFrom:market?.successionResolvedFromId,
    marketStock:market?.stock,
    hutMemoryCount:successor.memories.filter(x=>x==='I inherited the family hut from '+deceased.name).length,
    hutList:[w.hut,...w.extraHuts].filter(Boolean).map(h=>({ownerId:h.ownerId,by:h.by,from:h.successionResolvedFromId,to:h.successionToId})),
    deceasedId,expectedId,deceasedName:deceased.name,successorName:successor.name,successorAlive:!successor.dead,
    marketMemoryCount:successor.memories.filter(x=>x==='I inherited '+market?.name+' and its remaining stock from '+deceased.name).length};
  },{deceasedId,expectedId,name:fixture.settlement,expectedName});
  if(deathResult.outcome!=='recorded'||!deathResult.dead||!deathResult.eventId||
   deathResult.hutOwnerId!==expectedId||deathResult.hutTo!==expectedId||
   deathResult.hutEvent!==deceasedId||deathResult.mayor!==expectedName||
   deathResult.mayorEventCount!==1||deathResult.marketOwnerId!==expectedId||
   deathResult.marketFormerOwnerId!==deceasedId||deathResult.marketTo!==expectedId||
   deathResult.marketFrom!==deceasedId||stableRecord(deathResult.marketStock)!==stableRecord(before)||
   deathResult.hutMemoryCount!==1||deathResult.marketMemoryCount!==1)
   fail('multi-generation succession failed at death boundary',deathResult);
  const saved=await page.evaluate(()=>window.saveGame());
  if(!saved?.ok)fail('save after multi-generation succession failed',saved);
  await page.reload({waitUntil:'load'});await page.locator('#menuContinue').click();
  const restored=await page.evaluate(({deceasedId,expectedId,name,expectedName})=>{
   window.__death.reconcileAllDeaths();window.__death.reconcileAllDeaths();
   const w=window.__npc(),deceased=w.people.find(p=>p.id===deceasedId),
    successor=w.people.find(p=>p.id===expectedId),st=w.settlements.find(s=>s.name===name),
    hut=w.extraHuts.find(h=>h.continuityFixture==='settlement-storage-test'),market=window.__merchantShop();
   // Explicitly replay the stale death event after the next generation owns all assets.
   window.__merchantAudit().merchantSuccession(deceased);
   window.__death.reconcileAllDeaths();
   return{dead:deceased?.dead,eventId:deceased?.deathRecord?.eventId,
    hutOwnerId:hut?.ownerId,hutTo:hut?.successionToId,hutEvent:hut?.successionEventForId,
    mayor:st?.mayor,mayorEventCount:(st?.history||[]).filter(x=>x===expectedName+' became Mayor of '+name).length,
    marketOwnerId:market?.ownerId,marketFormerOwnerId:market?.formerOwnerId,
    marketTo:market?.successionToId,marketFrom:market?.successionResolvedFromId,
    marketStock:market?.stock,
    hutMemoryCount:successor?.memories.filter(x=>x==='I inherited the family hut from '+deceased.name).length,
    marketMemoryCount:successor?.memories.filter(x=>x==='I inherited '+market?.name+' and its remaining stock from '+deceased.name).length};
  },{deceasedId,expectedId,name:fixture.settlement,expectedName});
  if(!restored.dead||restored.eventId!==deathResult.eventId||
   restored.hutOwnerId!==expectedId||restored.hutTo!==expectedId||restored.hutEvent!==deceasedId||
   restored.mayor!==expectedName||restored.mayorEventCount!==1||
   restored.marketOwnerId!==expectedId||restored.marketFormerOwnerId!==deceasedId||
   restored.marketTo!==expectedId||restored.marketFrom!==deceasedId||
   stableRecord(restored.marketStock)!==stableRecord(before)||
   restored.hutMemoryCount!==1||restored.marketMemoryCount!==1)
   fail('multi-generation succession duplicated or changed after reload',restored);
 }
 await successionStep(fixture.successorId,fixture.childId,fixture.childName,fixture.successorName);
 await successionStep(fixture.childId,fixture.grandchildId,fixture.grandchildName,fixture.childName);
 console.log('WOOD LEDGER REPORT');console.log(JSON.stringify({skipped,afterOffline},null,2));
 console.log('SETTLEMENT STORAGE CONTINUITY PASS: exact Wood/Berries/Bread/Wheat transfer; no repeat-haul duplication; dead owner inventory retained; spouse hut succession and mayor succession exactly once; storage and inventory survived repeated reload, one-day skip and offline progression.');
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
