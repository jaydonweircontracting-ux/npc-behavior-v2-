#!/usr/bin/env node
/**
 * Phase 26 differential failure recorder.
 * Compares two deterministic run snapshots and audits pregnancy/dialogue evidence.
 *
 * node scripts/phase26-differential-recorder.mjs --input artifacts/diff-input.json --out artifacts/diff-report.json
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const args=Object.fromEntries(process.argv.slice(2).reduce((out,value,index,all)=>{
  if(value.startsWith('--'))out.push([value.slice(2),all[index+1]&&!all[index+1].startsWith('--')?all[++index]:true]);
  return out;
},[]));
if(!args.input){
  console.error('Usage: node scripts/phase26-differential-recorder.mjs --input <evidence.json> [--out <report.json>]');
  process.exitCode=2;
}else{
  const input=JSON.parse(await fs.readFile(args.input,'utf8'));
  const stable=value=>{
    if(Array.isArray(value))return value.map(stable);
    if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])]));
    return value;
  };
  const encode=value=>JSON.stringify(stable(value));
  const rows=value=>Array.isArray(value)?value:
    value&&typeof value==='object'?Object.values(value):[];
  const personMap=run=>{
    const state=run?.state||run?.snapshot||run||{};
    const people=rows(state.people);
    return new Map(people.filter(p=>p&&typeof p==='object').map(p=>[String(p.id??p.name??'unknown'),p]));
  };
  const a=input.runA||{},b=input.runB||{};
  const pa=personMap(a),pb=personMap(b);
  const personIds=[...new Set([...pa.keys(),...pb.keys()])].sort();
  const peopleDiff=[];
  for(const id of personIds){
    const left=pa.get(id),right=pb.get(id);
    if(!left||!right){peopleDiff.push({id,kind:left?'removed':'added',fields:[]});continue}
    const keys=[...new Set([...Object.keys(left),...Object.keys(right)])].sort();
    const fields=keys.filter(key=>encode(left[key])!==encode(right[key])).map(key=>({
      field:key,before:left[key]??null,after:right[key]??null
    }));
    if(fields.length)peopleDiff.push({id,kind:'changed',fields});
  }
  const sa=a.state||a.snapshot||{},sb=b.state||b.snapshot||{};
  const topKeys=[...new Set([...Object.keys(sa),...Object.keys(sb)])].sort();
  const topLevelDiff=topKeys.filter(key=>key!=='people'&&encode(sa[key])!==encode(sb[key]))
    .map(field=>({field,before:sa[field]??null,after:sb[field]??null}));

  const reproduction=input.reproduction||{};
  const termAttempts=rows(reproduction.termAttempts||reproduction.attempts);
  const rejectionCounts={};
  for(const attempt of termAttempts){
    const reason=String(attempt?.reason||attempt?.rejectionReason||'UNSPECIFIED');
    rejectionCounts[reason]=(rejectionCounts[reason]||0)+1;
  }
  const ledger=reproduction.ledger||null;
  const spawnFailures=termAttempts.filter(x=>x&&(x.reason==='spawnUnavailable'||x.spawnFound===false)).length;

  const dialogue=input.dialogue||{};
  const auditDialogue=(mode,conversations)=>{
    const list=rows(conversations);
    const groups=new Map();
    let totalLines=0,interruptedConversations=0,interruptedLines=0;
    for(const conversation of list){
      const interrupted=!!conversation.interrupted;
      if(interrupted)interruptedConversations++;
      const topic=String(conversation.topic||'unknown');
      const pair=[String(conversation.a||''),String(conversation.b||'')].sort().join(' <> ');
      for(const line of rows(conversation.lines)){
        totalLines++;
        if(interrupted)interruptedLines++;
        const speaker=String(line.speaker||line.who||'unknown');
        const text=String(line.text||'').trim().replace(/\s+/g,' ');
        const normalized=text.toLocaleLowerCase();
        const key=JSON.stringify([interrupted,topic,pair,speaker,normalized]);
        const entry=groups.get(key)||{interrupted,topic,pair,speaker,text,count:0};
        entry.count++;groups.set(key,entry);
      }
    }
    const repeats=[...groups.values()].filter(x=>x.count>1)
      .sort((x,y)=>y.count-x.count||x.topic.localeCompare(y.topic)).slice(0,100);
    return{
      mode,conversations:list.length,totalLines,interruptedConversations,interruptedLines,
      uniqueScopedLines:groups.size,uniqueScopedLinePct:totalLines?Number((groups.size/totalLines*100).toFixed(2)):null,
      repeatedGroups:repeats.length,topRepeatedGroups:repeats
    };
  };
  const dialogueReport={
    realtime:auditDialogue('realtime',dialogue.realtime||[]),
    skip:auditDialogue('skip',dialogue.skip||[])
  };
  const report={
    schemaVersion:1,generatedAt:new Date().toISOString(),
    source:{build:input.build??null,url:input.url??null,seed:input.seed??null},
    determinism:{
      available:!!input.runA&&!!input.runB,
      hashA:a.hash??null,hashB:b.hash??null,hashEqual:a.hash!=null&&b.hash!=null?String(a.hash)===String(b.hash):null,
      peopleDiffCount:peopleDiff.length,peopleDiff,
      topLevelDiffCount:topLevelDiff.length,topLevelDiff,
      firstDivergence:peopleDiff.length?{kind:'person',...peopleDiff[0],field:peopleDiff[0].fields[0]?.field??null}:
        topLevelDiff.length?{kind:'top-level',...topLevelDiff[0]}:null
    },
    reproduction:{
      ledger,termAttemptCount:termAttempts.length,rejectionCounts,spawnFailures,
      missingTermReasonCount:termAttempts.filter(x=>!x?.reason&&!x?.rejectionReason).length
    },
    dialogue:dialogueReport,
    limitations:[
      'The recorder only reports differences and event evidence present in the input artifact.',
      'A missing term-attempt ledger is not evidence that births were not attempted.',
      'Dialogue uniqueness is scoped by interruption state, topic, participant pair and speaker; it is not the same as the game aggregate uniqueness metric.'
    ]
  };
  const output=JSON.stringify(report,null,2);
  if(args.out)await fs.writeFile(args.out,output+'\n');
  console.log(output);
  process.exitCode=report.determinism.available&&
    (report.determinism.peopleDiffCount>0||report.determinism.topLevelDiffCount>0)?1:0;
}
