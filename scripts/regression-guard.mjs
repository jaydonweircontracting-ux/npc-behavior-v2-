#!/usr/bin/env node
// Core runtime regression guard. No third-party dependencies.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const sourcePath = process.argv.slice(2).find(arg => !arg.startsWith('--')) || 'index.html';
const htmlPath = resolve(process.cwd(), sourcePath);
const source = readFileSync(htmlPath, 'utf8');

const requiredFunctions = [
  'advanceTime', 'walkTo', 'npcTick', 'goapFoodTick',
  'birth', 'ensureDeathChronicle', 'killPerson',
  'ensureWorldLeader', 'merchantSuccession', 'reconcileHutDeath',
  'homeHutFor', 'normalizeLegacyFamily', 'romanceSegment',
  'restoreActiveConversation', 'isLivingParentOf',
  'validTeachingPair', 'restoreActiveGroup', 'groupTick', 'endGroup',
  'renderFamily', 'renderSaves'
];

const requiredMarkers = [
  // Family tree rendering: ancestry, generations, partner and child links.
  'const parents=(p.parentIds||[]).map(personById).filter(Boolean);',
  'const kids=(p.childIds||[]).map(personById).filter(Boolean);',
  'gens.map(g=>',
  'people.filter(p=>genOf.get(p.id)===g)',
  // Save UI: named slots, import/export, and explicit load/delete actions.
  'const slots=readSaveSlots();',
  'Export save file',
  'Import save file',
  'data-slot-load=',
  'data-slot-del=',
  // Survival and fixed-step invariants.
  'const atWaterEdge=',
  'const base=Math.atan2(tp.y-p.y,tp.x-p.x),move=Math.min(step,td+24)',
  'p.food>2&&p.water<=5&&p.water<=p.food',
  'const q=5',
  'while(quanta-->0)drainNeeds(q)',
  // Save recovery, scheduler and sleep/travel continuity.
  'window.__loadedSaveAt=Number.isFinite(s.savedAt)?s.savedAt:0',
  'const savedAt=window.__loadedSaveAt',
  'p.pathTarget={x:tp.x,y:tp.y}',
  'p.pathAt=totalGameMins',
  'Number.isFinite(p.sleepStart)?p.sleepStart:totalGameMins',
  'eventQueue,eventSeq',
  'executedEvents:[...executedEvents]',
  // Death, succession, family and knowledge integrity.
  'if(!childSpawn)return null',
  'chronicleHasDeath(p,cause)',
  'successionResolvedFromId',
  'vacancyRecordedForId',
  'familyAccessIds',
  'child.parentIds',
  'teacher.hp<=0',
  'speaker.hp<=0',
  'speaker.dead||speaker.hp<=0'
];

export function auditRuntime(text) {
  const failures = [];
  const add = message => failures.push(message);

  for (const name of requiredFunctions) {
    if (!new RegExp('\\bfunction\\s+' + name + '\\s*\\(').test(text)) {
      add('missing function: ' + name);
    }
  }
  for (const marker of requiredMarkers) {
    if (!text.includes(marker)) add('missing sentinel: ' + marker);
  }

  const header = text.match(/id="buildNumber">BUILD #(\d+)/);
  const menu = text.match(/class="sub">BUILD #(\d+)\s*·\s*A living world/);
  const runtime = text.match(/const MY_BUILD\s*=\s*(\d+)/);
  if (!header) add('missing build-number header');
  if (!menu) add('missing build-number menu subtitle');
  if (!runtime) add('missing MY_BUILD runtime constant');
  if (header && menu && runtime) {
    if (Number(header[1]) !== Number(menu[1]) || Number(header[1]) !== Number(runtime[1])) {
      add('build identity mismatch: header=' + header[1] +
          ', menu=' + menu[1] + ', MY_BUILD=' + runtime[1]);
    }
  }
  return failures;
}

const failures = auditRuntime(source);
if (process.argv.includes('--self-test')) {
  const sentinel = requiredMarkers[0];
  const damaged = source.split(sentinel).join('/* deliberately removed regression sentinel */');
  const negativeFailures = auditRuntime(damaged);
  if (!negativeFailures.some(x => x === 'missing sentinel: ' + sentinel)) {
    console.error('SELF-TEST FAILED: guard did not reject a removed sentinel');
    process.exitCode = 1;
  } else {
    console.log('SELF-TEST PASS: deliberately removed sentinel was rejected');
  }
  const badIdentity = source.replace(/const MY_BUILD\s*=\s*\d+/, 'const MY_BUILD=0');
  if (!auditRuntime(badIdentity).some(x => x.startsWith('build identity mismatch:'))) {
    console.error('SELF-TEST FAILED: guard did not reject inconsistent build identity');
    process.exitCode = 1;
  } else {
    console.log('SELF-TEST PASS: inconsistent build identity was rejected');
  }
}
if (failures.length) {
  console.error('RUNTIME REGRESSION GUARD FAILED');
  for (const failure of failures) console.error(' - ' + failure);
  process.exitCode = 1;
} else {
  console.log('RUNTIME REGRESSION GUARD PASS: ' +
    requiredFunctions.length + ' functions, ' + requiredMarkers.length +
    ' sentinels, and consistent build identity.');
}
