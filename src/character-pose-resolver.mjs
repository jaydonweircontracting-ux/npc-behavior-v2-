/* Presentation-only character pose resolver.
 * No DOM, canvas, simulation writes, or random-number use.
 * Integration contract: pass a read-only snapshot of one actor.
 */
'use strict';

 const ACTIONS=[
  ['sleep',/sleep|resting safely|sheltering safely/],
  ['dead',/dead|deceased/],
  ['hurt',/hurt|injur|wound|recovering/],
  ['attack',/attacking|fighting|hunting|striking/],
  ['chop',/chop|hitting the tree|woodcut|fell the tree/],
  ['mine',/\bmin(?:e|ing)\b|quarry|gathering stone|collecting stone/],
  ['build',/build|construct|crafting|making a /],
  ['gather',/gather|collect|forag|harvest|pick berries/],
  ['carry',/hauling|carrying|bringing|transporting|delivering/],
  ['eat',/^eating|^ate /],
  ['drink',/^drinking|^drank |^going to drink/],
  ['talk',/talk|convers|introduc|meeting the others|discussing|teaching/],
  ['walk',/walking|heading|going to|returning|seeking|finding|following|exploring/]
 ];
 function finite(n,fallback){return Number.isFinite(Number(n))?Number(n):fallback}
 function resolveCharacterPose(actor,display){
  const a=actor||{},d=display||{};
  const action=String(a.action||'').toLowerCase();
  let state='idle';
  if(a.dead)state='dead';
  else if(a.sleeping)state='sleep';
  else for(const pair of ACTIONS){if(pair[0]!=='dead'&&pair[0]!=='sleep'&&pair[1].test(action)){state=pair[0];break}}
  const dx=finite(d.dx,0),dy=finite(d.dy,0);
  const moving=Math.hypot(dx,dy)>0.01&&!a.sleeping&&!a.dead;
  if(moving&&(state==='idle'||state==='walk'))state='walk';
  const face=finite(a.face,0);
  const facing= Math.cos(face)<0 ? -1 : 1;
  const phase=finite(d.phase,0);
  const gait=moving?Math.sin(phase):0;
  const held=a.heldItem&&typeof a.heldItem==='object'?{
   item:String(a.heldItem.item||''),
   slot:String(a.heldItem.slot||'hand'),
   side:a.heldItem.side==='left'?'left':'right'
  }:null;
  const active=state==='attack'||state==='chop'||state==='mine'||state==='build'||state==='gather';
  const toolKind=state==='chop'?'axe':state==='mine'?'pick':state==='build'&&/building|construct/i.test(action)?'hammer':null;
  const handSide=(held?(held.side==='left'?-1:1):1)*facing;
  const hand={x:handSide*(9+Math.abs(gait)*1.5),y:3+(active?Math.sin(phase*1.7)*3:gait*2)};
  return Object.freeze({
   state,facing,moving,phase,gait,active,toolKind,
   torsoBob:moving?Math.abs(Math.sin(phase))*1.15:0,
   armSwing:moving?gait*3.2:0,
   hand:Object.freeze(hand),
   heldItem:held?Object.freeze(held):null,
   toolSwing:active?Math.sin(phase*1.7)*0.35:0
  });
 }
if(typeof window!=='undefined')window.CharacterPoseResolver=Object.freeze({resolveCharacterPose});
export { resolveCharacterPose };
