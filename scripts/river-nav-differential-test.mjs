#!/usr/bin/env node
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const source=readFileSync('index.html','utf8');
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(source)});
await new Promise(resolve=>server.listen(4176,'127.0.0.1',resolve));
let browser=null;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.on('pageerror',e=>{throw e});
 await page.addInitScript(()=>{localStorage.removeItem('npc-behavior-v2-save');localStorage.setItem('npcWorldSeed','42');let state=(42^0x9e3779b9)>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}});
 await page.goto('http://127.0.0.1:4176/?seed=42',{waitUntil:'load',timeout:60000});
 await page.waitForFunction(()=>typeof window.__riverAudit==='function'&&typeof window.__npc==='function',{timeout:30000});
 await page.locator('#menuContinue').click();
 await page.waitForTimeout(500);
 const result=await page.evaluate(()=>{
  const api=window.__riverAudit();
  api.nearestRiver(api.WORLD.w/2,api.WORLD.h/2);
  const candidates=api.riverBankCandidates(),queries=[];
  let state=0x5eed1234;
  const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  for(let i=0;i<64;i++)queries.push({x:80+rnd()*(api.WORLD.w-160),y:80+rnd()*(api.WORLD.h-160)});
  for(let i=0;i<Math.min(24,candidates.length);i++){
   const c=candidates[Math.floor(i*candidates.length/Math.min(24,candidates.length))];
   queries.push({x:c.x+(i%3-1)*40,y:c.y+((i+1)%3-1)*40});
  }
  const legacy=(x,y)=>{
   const nearest=[];
   for(const c of candidates){
    if(api.blockedAt(c.x,c.y)||api.riverAt(c.x,c.y))continue;
    const d=Math.hypot(c.x-x,c.y-y);
    if(d>30&&Math.floor(c.x/api.CELL)===Math.floor(x/api.CELL)&&Math.floor(c.y/api.CELL)===Math.floor(y/api.CELL))continue;
    let i=0;while(i<nearest.length&&nearest[i].d<=d)i++;
    if(i<32){nearest.splice(i,0,{x:c.x,y:c.y,flow:c.flow,d});if(nearest.length>32)nearest.pop()}
   }
   for(const c of nearest){
    if(api.lineClear(x,y,c.x,c.y))return {...c,pathLength:1};
    const path=api.findPath(x,y,c.x,c.y),last=path[path.length-1];
    if(path.length&&last&&Math.hypot(last.x-c.x,last.y-c.y)<=30&&
      (Math.hypot(last.x-x,last.y-y)>12||c.d<=30)&&api.lineClear(last.x,last.y,c.x,c.y))
      return {...c,pathLength:path.length};
   }
   return null;
  };
  api.resetStats();
  const mismatches=[];
  for(let i=0;i<queries.length;i++){
   const q=queries[i],expected=legacy(q.x,q.y),actual=api.nearestRiver(q.x,q.y);
   const keys=['x','y','flow','d','pathLength'];
   const same=(!expected&&!actual)||(!!expected&&!!actual&&keys.every(k=>Object.is(expected[k],actual[k])));
   if(!same)mismatches.push({i,q,expected,actual});
  }
  return{queries:queries.length,candidateCount:candidates.length,mismatches,stats:{...window.__riverNavStats}};
 });
 if(result.mismatches.length)throw new Error('River-bank differential mismatches: '+JSON.stringify(result.mismatches.slice(0,5)));
 console.log('RIVER_NAV_DIFFERENTIAL '+JSON.stringify(result));
}finally{if(browser)await browser.close();server.close();}
