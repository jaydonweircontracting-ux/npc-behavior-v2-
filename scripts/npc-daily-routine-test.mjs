#!/usr/bin/env node
// Behaviour proof: hourly brain replanning, evening home/sleep, overnight rest,
// purposeful idle company-seeking, and non-repeating knowledge-gated small talk.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const html=readFileSync('index.html','utf8');
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
const fail=(m,d)=>{throw new Error(m+': '+JSON.stringify(d))};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext();
 await context.addInitScript(()=>{localStorage.clear();localStorage.setItem('npcWorldSeed','73421');let state=(73421^0x9e3779b9)>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}});
 const page=await context.newPage();page.on('pageerror',e=>{throw e});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const report=await page.evaluate(()=>{
  const w=window.__npc(),adults=w.people.filter(p=>!p.dead&&p.age>=18);
  if(adults.length<2)throw new Error('need two living adults for routine proof');
  const p=adults.find(x=>!w.homeHutFor(x)&&!w.convos.some(c=>c&&(c.a===x||c.b===x)))||adults[0];
  const mind=ensureMind(p);mind.lastBrain=w.totalGameMins-61;
  const beforeBrain=mind.lastBrain,beforeTime=w.totalGameMins;
  window.advanceTime(5,'skip');
  const brainAfter=ensureMind(p).lastBrain;
  const brainReplanned=brainAfter>beforeBrain&&brainAfter<=window.__npc().totalGameMins;
  const current=window.__npc().gameMinutes,delta=(1200-current+1440)%1440;
  if(delta)window.advanceTime(delta,'skip');
  const now=window.__npc();
  // Put a completed family home directly at the NPC's current location so
  // this test measures bedtime policy, not terrain/pathfinding luck.
  p.food=10;p.water=10;p.hp=10;mind.body.energy=10;mind.body.warmth=8;
  p.sleeping=false;p.sleepSpot=null;p.inside=false;p.partnerId=null;
  const home={x:p.x+(p.gender==='Female'?25:-25),y:p.y-10,stage:3,
   ownerId:p.id,familyAccessIds:[p.id],by:p.name};
  now.extraHuts.push(home);
  now.convos.splice(0,now.convos.length);
  window.advanceTime(5,'skip');
  const bedtime=window.__npc(),asleepAt20=p.sleeping,
   insideHome=p.inside&&bedtime.homeHutFor(p)===home,bedtimeMinute=bedtime.gameMinutes;
  const toTwoAm=(120-window.__npc().gameMinutes+1440)%1440;
  window.advanceTime(toTwoAm,'skip');
  const overnight=window.__npc(),stillAsleepAt2am=p.sleeping,
   atTwoAm=overnight.gameMinutes===120;
  // Exercise route recovery with an impossible first shelter and a nearby
  // alternate. The recovery must select a different path-valid destination.
  p.sleeping=false;p.path=null;p.pathTarget=null;p.pathPending=false;
  const recoveryFrom={x:p.x,y:p.y};
  const recoveredSleepSpot=window.__npc().recoverSleepRoute(p,[
   {x:-5000,y:-5000,s:1},{x:recoveryFrom.x+20,y:recoveryFrom.y,s:1}]);
  const recoveredRoute=!!recoveredSleepSpot&&
   Math.hypot(recoveredSleepSpot.x-recoveryFrom.x,recoveredSleepSpot.y-recoveryFrom.y)>30&&
   (p.pathPending||(Array.isArray(p.path)&&p.path.length>0)||
    Math.hypot(recoveredSleepSpot.x-p.x,recoveredSleepSpot.y-p.y)<=30);
  // Isolate two adults and exercise the actual idle fallback directly.
  const q=adults.find(x=>x!==p);
  p.sleeping=false;p.x=500;p.y=500;q.sleeping=false;q.x=580;q.y=500;
  let far=0;for(const x of w.people)if(!x.dead&&x.age>=13&&x!==p&&x!==q){x.x=2200+far*100;x.y=2200;far++}
  p.known={tree:{x:1,y:1},pond:{x:2,y:2}};
  q.known={tree:{x:1,y:1},pond:{x:2,y:2}};
  p.rels={};ensureSocial(p);const rel=relOf(p,q);rel.met=true;rel.idleTalkedTopics=[];
  p.action='Idle';p.speech='';
  const firstRoutine=window.__npc().idleRoutine(p,5),firstSpeech=p.speech,
   firstReply=q.speech,firstTopics=[...rel.idleTalkedTopics];
  rel.lastIdleTalkAt=-999999;p.speech='';
  const secondRoutine=window.__npc().idleRoutine(p,5);
  const secondTopicNotRepeated=rel.idleTalkedTopics.length===2&&
   rel.idleTalkedTopics[0]!==rel.idleTalkedTopics[1];
  return{brainReplanned,beforeBrain,brainAfter,beforeTime,
   bedtime:{gameMinute:bedtimeMinute,asleep:asleepAt20,insideHome},
   overnight:{gameMinute:overnight.gameMinutes,atTwoAm,stillAsleepAt2am},
   sleepRouteRecovery:{recovered:!!recoveredSleepSpot,recoveredRoute,from:recoveryFrom,to:recoveredSleepSpot||null,notSleepingInPlace:!!recoveredSleepSpot&&!p.sleeping},
   idle:{firstRoutine,firstSpeech,firstTopics,secondRoutine,
    topics:rel.idleTalkedTopics,secondTopicNotRepeated,action:p.action}};
 });
 if(!report.brainReplanned)fail('hourly brain replan was not observed',report);
 if(!report.bedtime.asleep||!report.bedtime.insideHome)fail('NPC did not reach home and sleep by 20:00',report);
 if(!report.overnight.atTwoAm||!report.overnight.stillAsleepAt2am)fail('NPC did not remain asleep through 02:00',report);
 if(!report.sleepRouteRecovery.recovered||!report.sleepRouteRecovery.recoveredRoute||!report.sleepRouteRecovery.notSleepingInPlace)fail('blocked sleep route did not recover to a distinct reachable target',report);
 if(!report.idle.firstRoutine||!report.idle.firstSpeech||!report.idle.firstReply||!report.idle.secondRoutine||!report.idle.secondTopicNotRepeated)fail('idle social routine repeated or failed to speak',report);
 console.log(JSON.stringify({passed:true,...report},null,2));
}finally{if(browser)await browser.close();server.close()}
