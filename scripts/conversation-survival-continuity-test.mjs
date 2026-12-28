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
 await context.addInitScript(()=>{localStorage.clear();localStorage.setItem('npcWorldSeed','73421')});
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
   b.food=9;b.water=9;a.path=[{x:1100,y:1000}];b.path=[{x:1200,y:1000}];
   if(!api.restore([make(a,b,a)]))throw new Error('urgent conversation fixture failed to restore');
   api.tick(1);
   const log=api.log(),state={active:api.active(),interrupted:log?.interrupted,
    friend:log?.outcome?.friend,trust:log?.outcome?.trust,tension:log?.outcome?.tension,
    speakers:log?.lines?.map(l=>l.speaker)};
   if(state.active!==0||state.interrupted!==true||state.friend!==0||state.trust!==0||
      state.tension!==0||!state.speakers?.includes(a.name)||!state.speakers?.includes(b.name))
    throw new Error('urgent '+need+' did not immediately release both participants with zero rewards '+JSON.stringify(state));
   return state;
  };
  const hunger=interrupt('hunger'),thirst=interrupt('thirst');
  const candidate=alive.find(p=>window.__nearestRiver(p.x,p.y));
  if(!candidate)throw new Error('no reachable river bank in generated-world fixture');
  const bank=window.__nearestRiver(candidate.x,candidate.y);
  candidate.x=bank.x;candidate.y=bank.y;candidate.food=4;candidate.water=4;
  candidate.known=candidate.known||{};delete candidate.known.pond;
  candidate.goapFood={phase:'travel',source:'gather',bushX:1,bushY:1,lastProgressAt:w.totalGameMins};
  if(window.__survivalAudit().goapFoodTick(candidate,1)!==false||candidate.goapFood)
   throw new Error('adult food plan did not yield to reachable river thirst');
  const child={x:bank.x,y:bank.y,water:4,known:{},age:10};
  const childTarget=window.__survivalAudit().waterTarget(child,true);
  if(!childTarget?.useRiver||!childTarget.target)throw new Error('child river water target was not reachable');
  return{threeDisjointRestored:true,duplicateSelfInitiatorSpeakerRejected:true,
   hunger,thirst,adultRiverPriority:true,childRiverTarget:childTarget.target};
 });
 console.log('CONVERSATION/SURVIVAL CONTINUITY PASS: '+JSON.stringify(result));
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
