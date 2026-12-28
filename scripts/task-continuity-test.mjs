#!/usr/bin/env node
// Browser-level save/reload boundary checks for active NPC work and navigation.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const html=readFileSync('index.html','utf8');
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address=server.address();
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext();
 await context.addInitScript(()=>{if(!sessionStorage.getItem('__taskContinuityInitialized')){localStorage.clear();localStorage.setItem('npcWorldSeed','73421');sessionStorage.setItem('__taskContinuityInitialized','1')}});
 const page=await context.newPage();
 page.on('pageerror',e=>{throw e});
 await page.goto('http://127.0.0.1:'+address.port,{waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const fixture=await page.evaluate(()=>{
  const world=window.__npc(),p=world.people.find(q=>!q.dead&&q.age>=13);
  if(!p)throw new Error('no living adult fixture NPC');
  const now=world.totalGameMins;
  p.path=[{x:p.x+20,y:p.y+20}];
  p.pathTarget={x:p.x+100,y:p.y+80};p.pathAt=now;
  p.pathBlockedUntil=now+120;p.lastPos={x:p.x,y:p.y};p.lastPosAt=now-120;p.stuck=4;
  p.goapFood={phase:'consume',source:'gather',item:'Berries',failures:1};
  p.fireTask={type:'tend',x:p.x+40,y:p.y,ready:false};
  p.pastime={kind:'study',subject:'tree',started:now,until:now+500,done:false};
  p.reading={book:{kind:'recipe',pages:1,title:'Continuity recipe',author:'Test author',recipe:'Continuity stew'},pagesRead:0};
  const saved=window.saveGame();
  if(!saved||!saved.ok)throw new Error('fixture save failed: '+JSON.stringify(saved));
  return{id:p.id,booksRead:p.booksRead||0};
 });
 await page.reload({waitUntil:'load'});
 await page.locator('#menuContinue').click();
 const restored=await page.evaluate(id=>{
  const p=window.__npc().people.find(q=>q.id===id);
  if(!p)throw new Error('fixture NPC missing after reload');
  const nav={path:p.path??null,target:p.pathTarget??null,pathAt:p.pathAt??0,
   blockedUntil:p.pathBlockedUntil??0,lastPos:p.lastPos??null,lastPosAt:p.lastPosAt??0,stuck:p.stuck??0};
  const tasks={goapFood:p.goapFood,fireTask:p.fireTask,pastime:p.pastime,
   reading:p.reading&&{title:p.reading.book.title,pagesRead:p.reading.pagesRead}};
  return{nav,tasks,now:window.__npc().totalGameMins};
 },fixture.id);
 for(const [k,v] of Object.entries(restored.nav)){
  const expected=['path','target','lastPos'].includes(k)?null:k==='lastPosAt'?restored.now:0;
  if(JSON.stringify(v)!==JSON.stringify(expected))throw new Error('stale navigation state after reload ('+k+'): '+JSON.stringify(v));
 }
 if(restored.tasks.goapFood?.phase!=='consume'||restored.tasks.fireTask?.type!=='tend'||
    restored.tasks.pastime?.kind!=='study'||restored.tasks.reading?.title!=='Continuity recipe')
  throw new Error('active task progress did not survive reload: '+JSON.stringify(restored.tasks));
 const completion=await page.evaluate(id=>{
  const p=window.__npc().people.find(q=>q.id===id),before=p.booksRead||0;
  const first=window.__learn.readBookTick(p,240);
  const afterFirst=p.booksRead||0;
  const second=window.__learn.readBookTick(p,240);
  const afterSecond=p.booksRead||0;
  const saved=window.saveGame();
  if(!saved||!saved.ok)throw new Error('post-completion save failed');
  return{first,second,before,afterFirst,afterSecond,recipe:!!p.recipes?.['Continuity stew'],reading:p.reading};
 },fixture.id);
 if(!completion.first||completion.second!==false||completion.afterFirst!==completion.before+1||
    completion.afterSecond!==completion.afterFirst||!completion.recipe||completion.reading!==null)
  throw new Error('reading completion was not exactly once: '+JSON.stringify(completion));
 await page.reload({waitUntil:'load'});
 const persisted=await page.evaluate(id=>{
  const p=window.__npc().people.find(q=>q.id===id);
  return{booksRead:p.booksRead||0,recipe:!!p.recipes?.['Continuity stew'],reading:p.reading};
 },fixture.id);
 if(persisted.booksRead!==completion.afterFirst||!persisted.recipe||persisted.reading!==null)
  throw new Error('completed reading reward changed after reload: '+JSON.stringify(persisted));
 const fireCompletion=await page.evaluate(id=>{
  const world=window.__npc(),p=world.people.find(q=>q.id===id);
  let fire=world.campfires.find(q=>q.burning&&Math.hypot(q.x-p.x,q.y-p.y)<=90);
  if(!fire){fire={x:p.x+40,y:p.y,burning:true,until:world.totalGameMins+10,by:p.name};world.campfires.push(fire)}
  p.inventory=p.inventory||{};p.inventory.Wood=1;
  p.fireTask={type:'tend',x:fire.x,y:fire.y,ready:true};
  const before=fire.until,first=window.__completeFireTask(p);
  const after=fire.until,wood=p.inventory.Wood||0;
  const second=window.__completeFireTask(p);
  const saved=window.saveGame();if(!saved||!saved.ok)throw new Error('fire completion save failed');
  return{first,second,before,after,wood,task:p.fireTask};
 },fixture.id);
 if(!fireCompletion.first?.success||fireCompletion.second!==false||
    fireCompletion.after!==fireCompletion.before+240||fireCompletion.wood!==0||fireCompletion.task!==null)
  throw new Error('fire task reward was not exactly once: '+JSON.stringify(fireCompletion));
 await page.reload({waitUntil:'load'});
 const fireReload=await page.evaluate(id=>{
  const world=window.__npc(),p=world.people.find(q=>q.id===id);
  return{wood:p.inventory.Wood||0,task:p.fireTask,fireUntil:world.campfires.find(q=>q.burning&&Math.hypot(q.x-p.x,q.y-p.y)<=90)?.until};
 },fixture.id);
 if(fireReload.wood!==0||fireReload.task!==null||fireReload.fireUntil!==fireCompletion.after)
  throw new Error('completed fire task changed after reload: '+JSON.stringify(fireReload));
 console.log('TASK CONTINUITY PASS: active food/fire/pastime/reading state survives reload; stale navigation state is cleared; reading and fire rewards complete exactly once across save/reload.');
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
