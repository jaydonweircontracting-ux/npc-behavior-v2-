#!/usr/bin/env node
// Phase 26 transcript capture and audit. Legacy input: __conversationLog() export.
// Rich input: __npcDialogueTrace() event snapshots (schema in docs/DIALOGUE-TRACE.md).
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
const args=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,x)=>{if(v.startsWith('--'))a.push([v.slice(2),x[i+1]&&!x[i+1].startsWith('--')?x[i+1]:true]);return a},[]));
if(args.help||(!args.input&&!args.url)){console.log('Usage: node scripts/dialogue-audit.mjs --input transcript.json [--output report.json]\\n   or: node scripts/dialogue-audit.mjs --url PAGES_URL --duration-ms 60000 --output report.json\\nBrowser mode requires Playwright: npm install --no-save playwright && npx playwright install chromium');process.exit(args.help?0:2)}
const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
const norm=v=>clean(v).toLowerCase().replace(/[“”"’']/g,'').replace(/[^\p{L}\p{N} ]/gu,'');
const arr=v=>Array.isArray(v)?v:[];
const pct=(n,d)=>d?Math.round(n/d*10000)/100:null;
async function capture(url,duration=60000,poll=1000){
 let chromium;try{({chromium}=await import('playwright'))}catch{throw Error('Browser mode requires Playwright: npm install --no-save playwright')}
 const browser=await chromium.launch({headless:true}),page=await browser.newPage(),items=new Map();
 try{await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});const start=Date.now();
  while(Date.now()-start<Number(duration)){const batch=await page.evaluate(()=>typeof window.__npcDialogueTrace==='function'?window.__npcDialogueTrace():typeof window.__conversationLog==='function'?window.__conversationLog():null);
   if(Array.isArray(batch))for(const x of batch){const k=JSON.stringify(x);if(!items.has(k))items.set(k,x)}
   await page.waitForTimeout(Number(poll))}
  return{source:'headless-browser-poll',capturedAt:new Date().toISOString(),url,events:[...items.values()]};
 }finally{await browser.close()}
}
async function load(){if(args.url)return capture(String(args.url),args['duration-ms']||60000,args['poll-ms']||1000);const raw=await fs.readFile(path.resolve(String(args.input)),'utf8');try{return JSON.parse(raw)}catch{return raw.split(/\r?\n/).filter(Boolean).map(x=>JSON.parse(x))}}
function audit(input){
 const data=Array.isArray(input)?{source:'legacy-or-event-array',events:input}:input;
 const events=arr(data.events??data.conversations),map=new Map();
 for(const e of events){
  if(Array.isArray(e.lines)){const k=String(e.id??String(e.day??'?')+':'+String(e.mins??'?')+':'+String(e.a??'')+':'+String(e.b??'')+':'+String(e.topic??'')+':'+map.size);map.set(k,{...e,lines:e.lines});continue}
  const id=String(e.conversationId??e.conversation_id??'event-'+map.size);
  if(!map.has(id))map.set(id,{id,day:e.day,mins:e.mins,time:e.time,topic:e.topic,a:e.participants?.[0]??e.a,b:e.participants?.[1]??e.b,firstMeeting:e.firstMeeting,lines:[]});
  map.get(id).lines.push(e)
 }
 const conversations=[...map.values()],lines=conversations.flatMap(c=>arr(c.lines).map(l=>({...l,_c:c,speaker:clean(l.speaker??l.speakerName),listener:clean(l.listener??l.listenerName??(l.speaker===c.a?c.b:l.speaker===c.b?c.a:'')),text:clean(l.text??l.line??l.content),day:l.day??c.day??null,mins:l.mins??l.gameMinute??c.mins??null,time:l.time??c.time??null,topic:l.topic??c.topic??null})));
 const findings=[],add=(rule,severity,detail,l)=>findings.push({rule,severity,detail,conversationId:l?._c?.id??null,day:l?.day??null,speaker:l?.speaker||null,listener:l?.listener||null,text:l?.text?.slice(0,180)??null});
 const coverage={
  speakerListener:!!lines.length&&lines.every(l=>l.speaker&&l.listener),
  dayTime:!!lines.length&&lines.every(l=>l.day!==null&&(l.mins!==null||l.time!==null)),
  topic:!!lines.length&&lines.every(l=>!!l.topic),
  knownNameState:!!lines.length&&lines.every(l=>typeof l.speakerKnowsListenerBefore==='boolean'&&typeof l.listenerKnowsSpeakerBefore==='boolean'),
  discoveryState:!!lines.length&&lines.every(l=>l.discoveryState!==undefined||l.speakerKnownFacts!==undefined),
  knowledgeGateEvidence:!!lines.length&&lines.every(l=>typeof l.knowledgeGatePassed==='boolean'||Array.isArray(l.knowledgeRequired)),
  bubbleIdentity:!!lines.length&&lines.every(l=>!!(l.bubbleId||l.eventId))
 };
 for(const c of conversations){const ls=arr(c.lines);
  for(let i=0;i<ls.length;i++){const l=ls[i],prev=ls[i-1],sp=clean(l.speaker),txt=String(l.text??l.line??l.content??'');
   if(prev&&clean(prev.speaker)&&clean(prev.speaker)===sp)add('strict-turn-taking','error','Adjacent lines have the same speaker.',{...l,_c:c,speaker:sp});
   if(c.a&&c.b&&![c.a,c.b].includes(sp))add('participant-integrity','error','Speaker is not a conversation participant.',{...l,_c:c,speaker:sp});
   if(!clean(txt))add('non-empty-line','error','Empty dialogue line.',{...l,_c:c,speaker:sp});
   if(/[\r\n]/.test(txt))add('one-line-per-bubble','error','Bubble contains an embedded newline.',{...l,_c:c,speaker:sp});
   if(l.listener&&sp&&l.listener===sp)add('speaker-listener-distinct','error','Speaker and listener are identical.',{...l,_c:c,speaker:sp});
   if(l.usesListenerName===true&&l.speakerKnowsListenerBefore===false&&l.introductionEvent!==true)add('name-knowledge','error','Listener is addressed by name before speaker knows listener name.',{...l,_c:c,speaker:sp});
   if(l.usesSpeakerName===true&&l.listenerKnowsSpeakerBefore===false&&l.introductionEvent!==true)add('name-knowledge','error','Speaker name is used before listener knows it.',{...l,_c:c,speaker:sp});
   if(l.knowledgeGatePassed===false)add('knowledge-gating','error','Runtime explicitly failed knowledge gate.',{...l,_c:c,speaker:sp});
   if(Array.isArray(l.knowledgeRequired)&&Array.isArray(l.speakerKnownFacts)){const missing=l.knowledgeRequired.filter(k=>!l.speakerKnownFacts.includes(k));if(missing.length&&l.knowledgeGatePassed!==false)add('knowledge-gating','error','Required facts not known: '+missing.join(', '),{...l,_c:c,speaker:sp})}
  }
  if(c.firstMeeting===true){const f=ls[0],t=String(f?.text??'');if(!f||!(f.introductionEvent===true||f.isIntroduction===true||/\b(i am|i'm|my name is)\b/i.test(t)))add('introduction-first','error','First meeting does not begin with an identifiable introduction.',{...(f||{}),_c:c})}
  if(c.firstMeeting===undefined)add('introduction-first','unverifiable','No stranger/first-meeting state was recorded.',{_c:c});
 }
 const normLines=lines.map(l=>norm(l.text)).filter(Boolean),counts=new Map(),bySpeaker=new Map();
 for(const l of lines){const k=norm(l.text);if(k){counts.set(k,(counts.get(k)||0)+1);const sk=l.speaker+'\\0'+k;bySpeaker.set(sk,(bySpeaker.get(sk)||0)+1)}}
 const repeated=[...counts].filter(x=>x[1]>1).sort((a,b)=>b[1]-a[1]).slice(0,25).map(([line,count])=>({line,count}));
 const repeatedBySpeaker=[...bySpeaker].filter(x=>x[1]>1).map(([k,count])=>{const [speaker,line]=k.split('\\0');return{speaker,line,count}}).sort((a,b)=>b.count-a.count).slice(0,25);
 const countsByRule={};for(const f of findings)countsByRule[f.rule]=(countsByRule[f.rule]||0)+1;
 const errors=findings.some(f=>f.severity==='error'),complete=Object.values(coverage).every(Boolean),uniq=new Set(normLines).size;
 return{schemaVersion:1,generatedAt:new Date().toISOString(),source:data.source||'provided-transcript',capturedAt:data.capturedAt||null,summary:{conversations:conversations.length,dialogueLines:lines.length,uniqueLinePercent:pct(uniq,normLines.length),repeatedLinePercent:pct(normLines.length-uniq,normLines.length),uniqueNormalizedLines:uniq,strictTurnTakingViolations:countsByRule['strict-turn-taking']||0,oneLinePerBubbleViolations:countsByRule['one-line-per-bubble']||0,introductionFirstFailures:findings.filter(f=>f.rule==='introduction-first'&&f.severity==='error').length,introductionFirstUnverifiable:findings.filter(f=>f.rule==='introduction-first'&&f.severity==='unverifiable').length,nameKnowledgeViolations:countsByRule['name-knowledge']||0,knowledgeGateViolations:countsByRule['knowledge-gating']||0},coverage,repetition:{mostRepeatedLines:repeated,repeatedBySpeaker},findingCounts:countsByRule,findings:findings.slice(0,500),verdict:!lines.length?'NO_DATA':errors?'FAIL':complete?'PASS':'PARTIAL_UNVERIFIABLE'};
}
const report=audit(await load()),out=JSON.stringify(report,null,2)+'\n';
if(args.output){await fs.writeFile(path.resolve(String(args.output)),out);console.log('Wrote '+path.resolve(String(args.output))+' — '+report.verdict)}else process.stdout.write(out);
process.exitCode=report.verdict==='FAIL'?1:report.verdict==='NO_DATA'?2:0;
