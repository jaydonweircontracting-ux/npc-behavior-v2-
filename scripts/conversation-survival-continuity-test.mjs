#!/usr/bin/env node
// Conversation participant integrity and urgent survival interruption boundary.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const html=readFileSync('index.html','utf8');
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
const fail=(message,data)=>{throw new Error(message+': '+JSON.stringify(data))};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext();
 await context.addInitScript(()=>{localStorage.clear();localStorage.setItem('npcWorldSeed','73421');let state=(73421^0x9e3779b9)>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}});
 const page=await context.newPage();page.on('pageerror',e=>{throw e});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const result=await page.evaluate(()=>{
  const w=window.__npc(),alive=w.people.filter(p=>!p.dead&&p.age>=13);
  if(alive.length<6)throw new Error('need six living NPCs for three disjoint conversation fixtures');
  const make=(a,b,initiator=a,speakers=[a,b])=>({
   aId:a.id,bId:b.id,initiatorId:initiator.id,idx:0,timer:0,approachSince:null,interrupting:false,record:[],
   plan:{topic:'continuity test',outcome:{friend:5,trust:4,tension:0,promise:null,romance:false,group:null},
    lines:speakers.map((p,i)=>({whoId:p.id,text:'test line '+i})),share:null,rumour:null,
    kindnessDrift:0,firstMeeting:false,recall:false,directionExchange:false}
  });
  const api=window.__conversationAudit(),three=[make(alive[0],alive[1]),make(alive[2],alive[3]),make(alive[4],alive[5])];
  if(!api.restore(three)||api.active()!==3)throw new Error('three disjoint conversations did not restore');
  if(api.restore([three[0],make(alive[1],alive[4])])||api.active()!==0)throw new Error('duplicate participant collection was not rejected atomically');
  if(api.restore([make(alive[0],alive[0])])||api.active()!==0)throw new Error('self-conversation was accepted');
  if(api.restore([make(alive[0],alive[1],alive[2])])||api.active()!==0)throw new Error('initiator outside pair was accepted');
  if(api.restore([make(alive[0],alive[1],alive[0],[alive[0],alive[2]])])||api.active()!==0)throw new Error('outside-pair dialogue speaker was accepted');
  if(!api.restore([three[0]])||api.active()!==1)throw new Error('valid conversation failed to restore');
  if(!api.restore(api.serialize())||api.active()!==1)throw new Error('repeated active conversation restore failed');
  const interrupt=(need)=>{
   api.restore([]);
   const a=alive[0],b=alive[1];
   for(let i=2;i<alive.length;i++){alive[i].food=5;alive[i].water=5}
   a.x=1000;a.y=1000;b.x=1200;b.y=1000;
   a.food=need==='hunger'?5:8;a.water=need==='thirst'?5:8;
   a.brain=a.brain||{};a.brain.body=a.brain.body||{};
   a.brain.body.energy=need==='rest'?2:8;
   a.brain.body.warmth=need==='cold'?2:8;
   b.food=9;b.water=9;a.path=[{x:1100,y:1000}];b.path=[{x:1200,y:1000}];
   if(!api.restore([make(a,b,a)]))throw new Error('urgent conversation fixture failed to restore');
   api.tick(1);
   const log=api.log(),state={active:api.active(),interrupted:log?.interrupted,
    friend:log?.outcome?.friend,trust:log?.outcome?.trust,tension:log?.outcome?.tension,
    speakers:log?.lines?.map(l=>l.speaker),texts:log?.lines?.map(l=>l.text)};
   if(state.active!==0||state.interrupted!==true||state.friend!==0||state.trust!==0||
      state.tension!==0||!state.speakers?.includes(a.name)||!state.speakers?.includes(b.name))
    throw new Error('urgent '+need+' did not immediately release both participants with zero rewards '+JSON.stringify(state));
   const phrase={hunger:'food',thirst:'water',rest:'rest',cold:'warm'}[need];
   if(!state.texts?.some(line=>String(line).toLowerCase().includes(phrase)))
    throw new Error('urgent '+need+' farewell did not name the real survival need '+JSON.stringify(state));
   return state;
  };
  const hunger=interrupt('hunger'),thirst=interrupt('thirst'),
   rest=interrupt('rest'),cold=interrupt('cold');
  const candidate=alive.find(p=>window.__nearestRiver(p.x,p.y));
  if(!candidate)throw new Error('no reachable river bank in generated-world fixture');
  const bank=window.__nearestRiver(candidate.x,candidate.y);
  candidate.x=bank.x;candidate.y=bank.y;candidate.food=4;candidate.water=4;
  candidate.known=candidate.known||{};delete candidate.known.pond;
  candidate.goapFood={phase:'travel',source:'gather',bushX:1,bushY:1,lastProgressAt:w.totalGameMins};
  if(window.__survivalAudit().goapFoodTick(candidate,1)!==false||candidate.goapFood)
   throw new Error('adult food plan did not yield to reachable river thirst');
  const child={x:bank.x,y:bank.y,water:4,known:{},age:10};
  const survival=window.__survivalAudit();
  const childTarget=survival.waterTarget(child,true);
  if(!childTarget?.useRiver||!childTarget.target)throw new Error('child river water target was not reachable');

  // A market approach must route to a clear point around the shop, not a
  // hard-coded coordinate that can sit inside an obstacle.
  const buyer=alive[4],owner=alive[3];
  buyer.food=2;buyer.water=8;buyer.inventory=buyer.inventory||{};
  buyer.inventory['Silver coin']=20;buyer.inventory['Gold chunk']=100;buyer.known=buyer.known||{};buyer.known['berry bush']=true;
  buyer.goapFood=null;owner.dead=false;owner.age=Math.max(20,owner.age);owner.inventory={};
  for(const person of w.people){person.inventory=person.inventory||{};delete person.inventory.Berries;delete person.inventory.Bread;delete person.inventory.Meat}
  for(const bush of survival.bushes()){bush.berries=0;bush.depleted=true}
  survival.prepareMarketTest();
  let market=null,approach=null,marketPath=null,blockedMarketPoint=null,marketAttempts=[];
  const land=b=>b!=='water'&&b!=='mountain';
  for(let x=256;x<survival.world.w-500&&!market;x+=128){
   for(let y=256;y<survival.world.h-500&&!market;y+=128){
    if(!land(survival.biomeAt(x,y)))continue;
    const shop={x:x+240,y:y+160,ownerId:owner.id,name:'Town Market',
     stock:{Berries:20,Bread:0},sales:0,profit:0};
    if(!land(survival.biomeAt(shop.x,shop.y)))continue;
    buyer.x=x;buyer.y=y;buyer.inside=false;buyer.insideHut=null;buyer.carriedBy=null;
    survival.setMerchantShop(shop);
    const rock={x:shop.x+65,y:shop.y+35,s:8,depleted:false};
    if(!land(survival.biomeAt(rock.x,rock.y)))continue;
    w.rocks.push(rock);survival.refreshObstacleGrid();
    const candidate=survival.foodShopApproach(buyer),path=candidate&&survival.pathTo(buyer,candidate);
    const attempt={x,y,shopX:shop.x,shopY:shop.y,blocked:survival.isBlocked(rock.x,rock.y),
     approach:candidate,pathLength:path?.length||0,approachBlocked:candidate?survival.isBlocked(candidate.x,candidate.y):null};
    marketAttempts.push(attempt);
    if(attempt.blocked&&candidate&&!attempt.approachBlocked&&path&&path.length){
     market=shop;approach=candidate;marketPath=path;blockedMarketPoint=rock;break;
    }
    w.rocks.pop();survival.refreshObstacleGrid();
   }
  }
  if(!market)throw new Error('market did not select a clear reachable approach around blocked default target: '+JSON.stringify(marketAttempts.slice(0,12)));
  survival.goapFoodTick(buyer,5);
  const marketPlan=buyer.goapFood;
  if(!marketPlan?.shop||!Number.isFinite(marketPlan.shopTargetX)||
     !Number.isFinite(marketPlan.shopTargetY)||
     survival.isBlocked(marketPlan.shopTargetX,marketPlan.shopTargetY)||
     (marketPlan.shopTargetX===market.x+65&&marketPlan.shopTargetY===market.y+35))
   throw new Error('food plan did not retain the clear market approach: '+JSON.stringify({plan:marketPlan,action:buyer.action,goap:window.__goap(buyer),owner:{id:owner.id,age:owner.age,dead:owner.dead},shop:market,wealth:buyer.inventory['Gold chunk']*25+(buyer.inventory['Silver coin']||0),approach,marketPathLength:marketPath.length}));

  // A stalled market trip must set a cooldown; the next replan cannot
  // immediately choose the same inaccessible shop or seller.
  buyer.goapFood={phase:'travel',source:'buy',shop:true,sellerId:owner.id,item:'Berries',
   shopTargetX:blockedMarketPoint.x,shopTargetY:blockedMarketPoint.y,
   lastProgressAt:w.totalGameMins-61,lastDistance:0,started:w.totalGameMins-61,failures:0,replans:0};
  survival.goapFoodTick(buyer,5);
  if(buyer.goapFood?.lastFailure!=='travel stalled'||
     buyer.goapFood?.avoidShopUntil<w.totalGameMins+1000||
     buyer.goapFood?.avoidSellerId!==owner.id)
   throw new Error('stalled market trip did not establish shop/seller cooldown: '+JSON.stringify(buyer.goapFood));
  buyer.goapFood.retryAt=w.totalGameMins-1;
  survival.goapFoodTick(buyer,5);
  if(buyer.goapFood?.shop||buyer.goapFood?.avoidShopUntil<w.totalGameMins)
   throw new Error('failed market route was retried or its cooldown was discarded');

  // Infants inherit their carrier's shelter, remain carried outside shelter,
  // and sleep safely so energy and warmth recover.
  const parent=alive[5],baby=survival.makePerson(parent.x+16,parent.y+12,true);
  baby.age=0.2;baby.food=4;baby.water=4;baby.parentIds=[parent.id];baby.carriedBy=parent.id;
  survival.ensureMind(baby);baby.brain.body.energy=0;baby.brain.body.warmth=2;
  parent.childIds=parent.childIds||[];parent.childIds.push(baby.id);
  parent.food=8;parent.water=8;parent.inside=true;parent.insideHut={x:parent.x,y:parent.y,stage:2};
  parent.sleeping=true;parent.action='Sleeping';
  w.people.push(baby);
  survival.familyTick(5);survival.bodyTick(baby,5);
  if(baby.carriedBy||!baby.inside||baby.insideHut!==parent.insideHut||
     !baby.sleeping||baby.food<=5||baby.water<=5||baby.brain.body.energy<=0||baby.brain.body.warmth<=2)
   throw new Error('infant shelter/sleep recovery failed: '+JSON.stringify({
    carriedBy:baby.carriedBy,inside:baby.inside,sleeping:baby.sleeping,
    food:baby.food,water:baby.water,energy:baby.brain.body.energy,warmth:baby.brain.body.warmth}));
  return{threeDisjointRestored:true,duplicateSelfInitiatorSpeakerRejected:true,
   hunger,thirst,rest,cold,adultRiverPriority:true,childRiverTarget:childTarget.target,
   marketApproach:{x:approach.x,y:approach.y,blockedDefault:true,pathLength:marketPath.length},
   marketCooldown:true,infantCare:{inside:baby.inside,sleeping:baby.sleeping,
    food:baby.food,water:baby.water,energy:baby.brain.body.energy,warmth:baby.brain.body.warmth}};
 });
 console.log('CONVERSATION/SURVIVAL CONTINUITY PASS: '+JSON.stringify(result));
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
