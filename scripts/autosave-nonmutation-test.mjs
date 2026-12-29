#!/usr/bin/env node
// Executable sentinel: serialization and autosave must never mutate live NPC history.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const source = readFileSync('index.html', 'utf8');
const start = source.indexOf('function buildSaveString(level){');
const end = source.indexOf('\nfunction loadGame(){', start);
if (start < 0 || end < 0) throw new Error('Save functions not found');
const functions = source.slice(start, end);
const names = ['people','chronicle','SAVE_SCHEMA','seed','rngStates','gameMinutes','gameDay',
 'totalGameMins','deathSeq','simRemainder','settlementAcc','convoCooldownUntil','conversationLog',
 'serializeActiveConversations','serializeActiveGroup','weather','campfires','beds','stockpile',
 'hut','extraHuts','merchantShop','priceCache','governmentTreasury','settlements','crops','animals','furnaces',
 'minedOre','pathWearRev','pathWear','board','trees','rocks','mines','eventQueue','eventSeq',
 'executedEvents','bushes','skipping','window','localStorage','pendingPathJobs','flushPendingPathJobs','SAVE_KEY','saveDeferDepth','savePending'];
const state = {
 people:[{id:1,name:'Sentinel NPC',dead:false,path:null,pathTarget:null,
  memories:Array.from({length:135},(_,i)=>'memory-'+i),
  thoughts:Array.from({length:75},(_,i)=>'thought-'+i),
  conversations:Array.from({length:15},(_,i)=>'conversation-'+i),
  rels:{'2':{
   usedLines:Array.from({length:55},(_,i)=>'used-line-'+i),
   facts:Array.from({length:30},(_,i)=>'relationship-fact-'+i),
   history:Array.from({length:35},(_,i)=>'relationship-history-'+i)
  }}}],
 chronicle:[],SAVE_SCHEMA:1,seed:42,rngStates:{},gameMinutes:480,gameDay:1,
 totalGameMins:0,deathSeq:0,simRemainder:0,settlementAcc:0,convoCooldownUntil:0,
 conversationLog:[],serializeActiveConversations:()=>[],serializeActiveGroup:()=>[],
 weather:{},campfires:[],beds:[],stockpile:{},hut:null,extraHuts:[],merchantShop:null,priceCache:{},
 governmentTreasury:0,settlements:[],crops:[],animals:[],furnaces:[],minedOre:[],
 pathWearRev:0,pathWear:{},board:{},trees:[],rocks:[],mines:[],eventQueue:[],
 eventSeq:0,executedEvents:[],bushes:[],skipping:false,window:{__saveDeferStats:{deferred:0,flushed:0}},
 localStorage:{value:null,getItem(){return this.value},setItem(_key,value){this.value=value}},
 pendingPathJobs:[],flushPendingPathJobs(){},SAVE_KEY:'sentinel-save',saveDeferDepth:0,savePending:false
};
const runtime = new Function(...names,functions+'\nreturn {buildSaveString,saveGame,setSaveDeferDepth(v){saveDeferDepth=v},isSavePending(){return savePending}};')(
 ...names.map(name=>state[name]));
const p=state.people[0];
const historyArrays=()=>({
 memories:p.memories,thoughts:p.thoughts,conversations:p.conversations,
 relationshipUsedLines:p.rels['2'].usedLines,relationshipFacts:p.rels['2'].facts,
 relationshipHistory:p.rels['2'].history
});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const snapshot=()=>Object.fromEntries(Object.entries(historyArrays()).map(([k,v])=>
 [k,{length:v.length,hash:hash(v)}]));
const before=snapshot();
for(const level of [0,1,2]){
 runtime.buildSaveString(level);
 const after=snapshot();
 if(hash(after)!==hash(before))throw new Error('buildSaveString('+level+') mutated live arrays: '+JSON.stringify({before,after}));
}
// A skip-deferred save must mark the pending flush without touching storage.
runtime.setSaveDeferDepth(1);
const deferred=runtime.saveGame();
if(!deferred.deferred||!runtime.isSavePending()||state.localStorage.value!==null)
 throw new Error('saveGame did not defer safely during a simulation batch: '+JSON.stringify({deferred,pending:runtime.isSavePending(),stored:state.localStorage.value!==null}));
runtime.setSaveDeferDepth(0);
const status=runtime.saveGame();
if(!status.ok||runtime.isSavePending()||!state.localStorage.value)
 throw new Error('Deferred save did not flush when the batch ended: '+JSON.stringify({status,pending:runtime.isSavePending(),stored:!!state.localStorage.value}));
const afterSave=snapshot();
if(!status.ok)throw new Error('saveGame failed: '+JSON.stringify(status));
if(hash(afterSave)!==hash(before))throw new Error('saveGame mutated live arrays: '+JSON.stringify({before,afterSave}));
const caps={memories:120,thoughts:60,conversations:10,relationshipUsedLines:40,relationshipFacts:20,relationshipHistory:0};
for(const [key,value] of Object.entries(before))if(value.length<=caps[key])
 throw new Error('Fixture is not over-cap: '+key);
console.log('AUTOSAVE NON-MUTATION PASS: buildSaveString levels 0/1/2 + deferred/flush saveGame; six live history arrays unchanged by length and SHA-256; over-cap fixtures verified.');
