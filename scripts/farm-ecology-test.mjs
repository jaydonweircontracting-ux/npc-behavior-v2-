#!/usr/bin/env node
// BUILD #0791 crop-soil runtime regression: exercises the shipped page in Chromium.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const html=readFileSync('index.html','utf8');
const anchor='\n})();\n\nconst MY_BUILD=';
if(html.split(anchor).length!==2)throw new Error('Runtime instrumentation anchor missing');
const telemetry=String.raw`
window.__farmEcologyTest={
 run:()=>{
  const saved={crops,weather,totalGameMins};
  try{
   totalGameMins=1000;
   weather={kind:'Clear',temp:20};
   crops=[{x:100,y:100,plantedAt:1000,soil:0.5,fertility:0.7,organicMatter:0.35,growth:0,health:1}];
   farmTick(1440);
   const normal={...crops[0]};
   if(!(normal.growth>0&&normal.growth<2))throw new Error('Healthy soil should advance but not instantly mature');
   if(!(normal.soil<0.5&&normal.fertility<0.7))throw new Error('Growth must consume moisture and fertility');

   crops=[{x:100,y:100,plantedAt:1000,soil:0.001,fertility:0,organicMatter:0,growth:0,health:1}];
   farmTick(1440);
   const drought={...crops[0]};
   if(drought.growth>0.01)throw new Error('Drought and exhausted nutrients must stall growth');

   crops=[{x:100,y:100,plantedAt:1000,soil:0.62,fertility:0,organicMatter:0,growth:0,health:1}];
   farmTick(1440);
   const exhausted={...crops[0]};
   if(exhausted.growth!==0)throw new Error('A fertile-watered plot with zero nutrients must not grow');

   crops=[{x:100,y:100,plantedAt:1000,soil:0.2,fertility:0.7,organicMatter:0.35,growth:0,health:1}];
   weather={kind:'Rain',temp:20};
   farmTick(1440);
   const rain={...crops[0]};
   if(!(rain.soil>0.2&&rain.growth>0))throw new Error('Rain must replenish moisture and permit growth');

   crops=[{x:100,y:100,plantedAt:1000,soil:0.7,fertility:0.8,organicMatter:0.4,growth:0.5,health:0.9}];
   const savedCrop=JSON.parse(buildSaveString(0)).crops[0];
   for(const k of ['soil','fertility','organicMatter','growth','health'])
    if(savedCrop[k]!==crops[0][k])throw new Error('Save payload omitted crop field '+k);

   crops=[{x:100,y:100,plantedAt:1000}];
   weather={kind:'Clear',temp:20};
   farmTick(30);
   const migrated={...crops[0]};
   if(!Number.isFinite(migrated.soil)||!Number.isFinite(migrated.fertility)||
      !Number.isFinite(migrated.organicMatter)||!Number.isFinite(migrated.growth))
    throw new Error('Legacy crop did not receive valid soil-state defaults');

   return{build:window.__AG_BUILD,normal,drought,exhausted,rain,savedCrop,migrated,
    snapshot:window.__farmEcologySnapshot(),schema:SAVE_SCHEMA};
  }finally{crops=saved.crops;weather=saved.weather;totalGameMins=saved.totalGameMins}
 }
};
`;
const instrumented=html.replace(anchor,'\n'+telemetry+anchor);
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(instrumented)});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.__farmEcologyTest,{timeout:15000});
 const result=await page.evaluate(()=>window.__farmEcologyTest.run());
 if(errors.length)throw new Error('Browser errors: '+errors.join(' | '));
 if(result.schema!==10)throw new Error('Expected save schema 10, got '+result.schema);
 console.log(JSON.stringify({ok:true,...result},null,2));
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
