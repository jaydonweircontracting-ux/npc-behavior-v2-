#!/usr/bin/env node
// Core runtime regression guard. Node.js built-ins only.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const sourcePath = process.argv.slice(2).find(arg => !arg.startsWith('--')) || 'index.html';
const htmlPath = resolve(process.cwd(), sourcePath);
const source = readFileSync(htmlPath, 'utf8');
const OVERRIDE_PATH = 'development/INDEX_HTML_CHANGE_OVERRIDE.md';

const requiredFunctions = [
  'advanceTime',   'drainNeeds',   'updateClock',   'walkTo',   'targetPoint',
  'npcTick',   'goapFoodTick',   'brainTick',   'idleRoutine',   'recoverSleepRoute',   'bodyTick',   'mindTick',
  'civTick',   'socialTick',   'socialTickOne',   'familyTick',   'relationshipTick',
  'feelingTick',   'happinessTick',   'bathroomTick',   'clothingTick',   'weatherTick',
  'seasonOf',   'farmTick',   'animalTick',   'generate',   'riverSystem',
  'nearestRiver',   'waterCollision',   'refreshObstacleGrid',   'blockedAt',   'lineClear',
  'nearestFreeCell',   'findPath',   'worldReachabilityMap',   'resourceApproachReachable',   'pruneUnreachableResources',
  'atApproach',   'nearestObj',   'nearestOreTile',   'extractOre',   'fellTree',
  'gatherRock',   'consumeBush',   'plantSapling',   'growSaplings',   'constructionStep',
  'ensureBrain',   'ensureMind',   'ensureDrives',   'ensurePersonality',   'ensureThoughts',
  'updateThoughts',   'ensureSchedule',   'goapPlan',   'perceive',   'peopleContextLine',
  'conversationRecall',   'rememberConversationExchange',   'pickLine',   'genLine',   'nextConversationTurn',
  'startGroup',   'endGroup',   'groupTick',   'validTeachingPair',   'learn',
  'readBookTick',   'experimentTick',   'associate',   'internalThought',   'birth',
  'normalizeLegacyFamily',   'lodFamilyTick',   'lifeStage',   'personById',   'homeHutFor',
  'isLivingParentOf',   'romanceSegment',   'ensureDeathChronicle',   'killPerson',   'recordDeath',
  'reconcileDeath',   'reconcileAllDeaths',   'buildDeathRecord',   'validDeathRecord',   'chronicleHasDeath',
  'notifyFamilyOfDeath',   'eligibleRelatives',   'reconcilePartnerDeath',   'reconcileSettlementDeath',   'reconcileHutDeath',
  'ensureWorldLeader',   'merchantSuccession',   'ensureMerchant',   'hutOwner',   'shopOwner',
  'serializeActiveConversation',   'restoreActiveConversation',   'serializeActiveGroup',   'restoreActiveGroup',   'buildSaveString',
  'saveGame',   'loadGame',   'readSaveSlots',   'scheduleEvent',   'runEvents',
  'validEvent',   'restoreRngStates',   'renderFamily',   'renderSaves',   'renderPeople',
  'renderHistory',   'renderDeath',   'mkPerson',   'rngFactory',   'mulberry32',
  'simRandom',   'walkDownhill',   'waterNeighbour',   'biomeAt',   'elevationAt',
  'temperatureAt',   'rainfallAt',   'valueNoise',   'fbm',   'riverAt',
  'riverTiles',   'ensurePerson',   'ensureSocial',   'areKin',   'ancestry',
  'knownAs',   'relOf',   'renderRel',   'renderConv',   'endConvo',
  'applyConversationRumour',   'buildPlan',   'drivePressure',   'satisfyDrive',   'updateDrives',
  'scheduleNow',   'scheduleBias',   'ensureTraits',   'settlementTick',   'haulTick',
  'jobTick',   'diseaseTick',   'chronicleEvent',   'deathTime',   'needsDeath',
  'validDeathContext',   'mapLegacyCause',   'repairDeathRecord',   'spawnAnimals',   'wander',
  'readableBook',   'bookUseful',   'gainXp',   'seedFromText',   'checkBuildConsistency',
  'clockLoop',   'frameOpeningFounders',   'findWorldSpawn',   'hutFootprintClear',   'settlementBuildSpot',
  'resourceClearance',   'resourceSpotClear',   'ensureTownResources',   'obstacleCollision',   'refreshTabs',
  'renderDiscovery',   'renderGoals',   'choosePastime',   'preoccupy',   'separatePeople',
  'stageSpeed',   'relScore',   'relationshipReplyContext',   'moodLabel',   'alternateDialogueTurns',
  'needCurve',   'dream',   'compatibility',   'attractionTo',   'settlementStage',
  'deathCauses',   'cloneDeathData',   'deepFreezeDeath',   'warmthOf',   'isHumanPerson',
  'spawnGroundClear',   'makeBook',   'skillLevel',   'learnerMult',   'saveDisplaySettings',
  'checkUpdate',   'canSee',   'showMenu',   'applyDisplaySettings',   'renderStats',
  'drawHexView',   'drawRivers',   'drawTree',   'drawMine',   'drawRock',
  'drawPond',   'draw',   'drawConstructionPile',   'screenToWorld',   'zoomAt',
  'resize',   'renderThoughts',   'renderCraft',   'renderStudy',   'renderBrain',
  'renderSkills',   'renderSettings',   'renderFeelings',   'wearKey',   'depositWear',
  'wearAt',   'roadTier',   'rollTrait',   'disasterTick',   'volcanoAtTile',
  'technologyTick',   'boardTick',   'deepTimeTick',   'affectionTick',   'mineKey',
  'ensureMine',   'upgradeMine',   'industryAct',   'clothingWarmth',   'equipItem',
  'unequipItem',   'nearbySocialPairs',   'countSocialPairs',   'utilityPick',   'itemWeight',
  'carryWeight',   'carryCapacity',   'encumbered',   'ignoreTick',   'drawActionEmote',
  'actionEmote',   'resourceActionShake',   'endPointer',   'objsOf',   'inStartClearing',
  'shopFood',   'merchantShopTick',   'tradeShopItem',   'settlementPillars',   'backpackTick',
  'ellipse',   'hash2',   'clamp01',   'smoothT',   'smoothstep',
  'mountainStrength',   'lrBiomeAt',   'lrBiomeRaw',   'oreAtTile',   'placeName',
  'societyTick',   'knowledgeTick',   'furnaceTick',   'pickSmelt',   'chopWoodFor',
  'spatialHash',   'marketPrice',   'migrateLegacyGold',   'currencySelection',   'wealth',
  'pay',   'tradeItem',   'coinEra',   'mintCoins',   'treasuryEntry',
  'governmentTick',   'monologue',   'unlockIdeas',   'prof',   'pastimeTopics',
  'driftKindness',   'directionDescription',   'contextualAcknowledgement',   'driveBias',   'rollConditions',
  'hasCondition',   'conditionSeverity',   'acquireCondition',   'addThought',   'fulfilWant',
  'tradeTick',   'drySpot',   'escLearn',   'bookBonus' 
];

const requiredMarkers = [
  // Family and save UI.
  'const parents=(p.parentIds||[]).map(personById).filter(Boolean);',
  'const kids=(p.childIds||[]).map(personById).filter(Boolean);',
  'gens.map(g=>','people.filter(p=>genOf.get(p.id)===g)',
  'const slots=readSaveSlots();','Export save file','Import save file',
  'data-slot-load=','data-slot-del=',
  // Survival and movement.
  'const atWaterEdge=',
  'const base=Math.atan2(tp.y-p.y,tp.x-p.x),move=Math.min(step,td+24)',
  'p.food>2&&p.water<=5&&p.water<=p.food',
  "const q=mode==='skip'&&window.__skipQuantum>0?window.__skipQuantum:5;",
  "const stepSize=5;",
  "const budgeted=!!window.__realtimeFrame&&mode==='realtime';",
  'const deadline=budgeted?performance.now()+8:Infinity;',
  'if(budgeted&&performance.now()>=deadline)break',
  'if((expanded%32)===0)yield null;','processPendingPathJobs(6)','owner.pathPending=true','if(pendingPathJobs.length)flushPendingPathJobs();',
  'requestIdleCallback(save,{timeout:4000})',
  'return smooth;\n}\nfunction fineGridPath(sx,sy,tx,ty,cacheKey){',
  'for(const a of animals){',
  // Recovery, scheduler, travel and sleep.
  'window.__loadedSaveAt=Number.isFinite(s.savedAt)?s.savedAt:0',
  'blockedGrid=null;obstacleBuckets=null;obstacleCheckedAt=-1;',
  'const savedAt=window.__loadedSaveAt','p.pathTarget={x:tp.x,y:tp.y}',
  'p.pathAt=totalGameMins','const start=!blockedAt(sx,sy)?{cx:startCx,cy:startCy}:nearestFreeCell(startCx,startCy);',
  'function fineGridPath(sx,sy,tx,ty,cacheKey){','if(!found)return fineGridPathOrQueue(sx,sy,tx,ty,cacheKey,owner);',
  'if(uniformClearStamp[cell]===obstacleGridGeneration){if(uniformClearValue[cell]===1)return false}',
  'const entry=obstacleBucketObjects[candidates[ci]]',
  'const raw=buckets?buckets[cell]:null;',
  'pondCellNear=ex*ex+ey*ey<=(r+0.001)*(r+0.001);',
  'else{cands=raw;pondCellNear=true}',
  'else pondCellNear=pondSegNear',
  'const u=den?Math.max(0,Math.min(1,((px-ax)*sdx+(py-ay)*sdy)/den)):0;',
  'uniformClearStamp[cell]===generation',
  'obstacleBucketObjects.push({type,o,kind:',
  'const canLazyExpand=!!blockedGrid&&!!obstacleBuckets&&terrainGridSeed===seed&&',
  'obstacleCheckedAt===totalGameMins;',
  'for(let need=1;need<=16;need++){',
  'const candidate=sorted[need-1];',
  'const nearest=(cx,cy)=>{\n  if(inside(cx,cy)){const p=point(cx,cy);if(!blockedAt(p.x,p.y))return{cx,cy}}\n  for(let r=1;r<15;r++)',
  'if(!lineClear(from.x,from.y,pts[i].x,pts[i].y))return fail();',
  'if(!start||!goal)return fineGridPathOrQueue(sx,sy,tx,ty,null,owner);','Number.isFinite(p.sleepStart)?p.sleepStart:totalGameMins',
  'p.pathBlockedUntil=0;p.lastPos=null;p.lastPosAt=totalGameMins;p.stuck=0',
  'eventQueue,eventSeq','executedEvents:[...executedEvents]',
  // Family/death/succession and interaction integrity.
  'if(!childSpawn)return null','chronicleHasDeath(p,cause)',
  'successionResolvedFromId','vacancyRecordedForId','familyAccessIds',
  'child.parentIds','teacher.hp<=0','speaker.hp<=0','speaker.dead||speaker.hp<=0',
  // NPC separation must re-resolve terrain collisions after every relaxation pass.
  'for(const p of alive)obstacleCollision(p);',
  'if(!moved)break;',
  'relax(32);',
  // A broadphase hit must retain the exact ordered full-scan collision fallback.
  'if(!overlap)return;\n // Exact legacy order is authoritative whenever a collision occurs. This',
  // Merchant role must yield to critical hunger, thirst, exhaustion and cold.
  'const merchantNeedsSurvival=p.food<=7||p.water<=6||',
  // Harvesting must pass the real tree object, not nearestObj's wrapper.
  'if(fellTree(p,n.t.o)){',
  // Unreachable sleep targets must time out into safe rest instead of permanent travel.
  'p.sleepSpot=spot;p.sleepSpotStartedAt=totalGameMins;',
  'else if(totalGameMins-p.sleepSpotStartedAt>=120){',
  // Task completions and resource yields must remain idempotent across saves.
  'if(r.pagesRead>=b.pages){\n  p.reading=null;p.booksRead=(p.booksRead||0)+1;',
  'if(site.progress>=workThreshold){site.progress=0;site.deliveredWood-=cost;site.stage++;',
  // First shelter must be eligible before the 30-day survival checkpoint.
  'if(p.age>=13&&p.inventory[\'Stone axe\']&&(!hut||hut.stage<3)){',
  'if(p.age<13){ // children stay near parents and depend on them\n   // Children return before the adult brain tail; keep their body clock active too.\n   bodyTick(p,360);',
  'const urgentCare=p.food<=5||p.water<=5||warmthOf(p)<4||',
  'p.brain&&p.brain.body&&p.brain.body.energy<=9',
  'if(!p||!r||r.depleted||!rocks.includes(r))return false;',
  'if(!p||!tr||tr.sapling||tr.depleted||!trees.includes(tr))return false;',
  'window.__npc=()=>({people,convo,convos,totalGameMins,hut,extraHuts,homeHutFor,weather,campfires,beds,stockpile,furnaces,chronicle,pathWear,trees,rocks,settlements});',
  'window.__settlementAudit=()=>({haulTick,tradeTick});',
  'const partnerId=deceased.partnerId||\n   (deceased.formerPartnerDeathId===deceased.id?deceased.formerPartnerId:null);',
  'person.formerPartnerDeathId=deceased.id;',
  'const spouseId=deceased.partnerId||\n  (deceased.formerPartnerDeathId===deceased.id?deceased.formerPartnerId:null);',
  'survivor.formerPartnerDeathId=deceased.id;',
  'person.formerPartnerId=other.id;person.formerPartnerName=other.name;',
  'site.deliveredWood+=load;site.lastDeliveryAt=totalGameMins;',
  // Path endpoints must never fall back to a blocked cell after bounded search.
  'if(!start||!goal)return fail();',
  'traversal.dynamicReplan&&traversal.stuckRecovery&&',
  'let riverBankCandidates=null,riverBankSeed=null,riverBankHash=null;',
  'if(riverBankSeed!==seed){riverBankCandidates=null;riverBankHash=null;riverBankSeed=seed}',
  'riverBankHash=spatialHash(points,128)',
  'window.__riverNavStatsReset',
  'const river=nearestRiver(x,y);',
  'waterHome:nearestAnimalWaterAnchor(x,y)',
  'waterHome:nearestAnimalWaterAnchor(spawn.x,spawn.y)',
  'waterHomeValid=homeLand&&findPath(origin.x,origin.y,waterHome.x,waterHome.y).length>0&&',
  'for(let n=0;n<anchors.length&&!spawn;n++){',
  'spawn=findWorldSpawn(anchor.x,anchor.y,null,null,20);',
  ' return null}\nfunction* fineGridPathGenerator('
];

export function countDeclaredFunctions(text) {
  return [...text.matchAll(/^\s*(?:async\s+)?function\s+[A-Za-z_$][\w$]*\s*\(/gm)].length;
}

export function evaluateChange({ deletedLines, previousLines, previousFunctions, currentFunctions, overrideValid }) {
  const deletionLimit = Math.max(200, Math.ceil(previousLines * 0.025));
  const functionDropLimit = Math.max(3, Math.ceil(previousFunctions * 0.02));
  const functionDrop = previousFunctions - currentFunctions;
  const reasons = [];
  if (deletedLines > deletionLimit) reasons.push('deleted lines ' + deletedLines + ' exceed limit ' + deletionLimit);
  if (functionDrop > functionDropLimit) reasons.push('function count dropped by ' + functionDrop + ' (limit ' + functionDropLimit + ')');
  return { reasons, blocked: reasons.length > 0 && !overrideValid, overrideRequired: reasons.length > 0 };
}

export function auditRuntime(text) {
  const failures = [];
  for (const name of requiredFunctions) {
    if (!new RegExp('\\bfunction\\s+' + name + '\\s*\\(').test(text)) failures.push('missing function: ' + name);
  }
  for (const marker of requiredMarkers) {
    if (!text.includes(marker)) failures.push('missing sentinel: ' + marker);
  }
  const header = text.match(/id="buildNumber">BUILD #(\d+)/);
  const menu = text.match(/class="sub">BUILD #(\d+)\s*·\s*A living world/);
  const runtime = text.match(/const MY_BUILD\s*=\s*(\d+)/);
  if (!header) failures.push('missing build-number header');
  if (!menu) failures.push('missing build-number menu subtitle');
  if (!runtime) failures.push('missing MY_BUILD runtime constant');
  if (header && menu && runtime &&
      (Number(header[1]) !== Number(menu[1]) || Number(header[1]) !== Number(runtime[1]))) {
    failures.push('build identity mismatch: header=' + header[1] + ', menu=' + menu[1] + ', MY_BUILD=' + runtime[1]);
  }
  return failures;
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
}

export function validateOverrideEvidence(evidence, baseCommit, changedPaths) {
  if (!changedPaths.includes(OVERRIDE_PATH)) return { valid: false, reason: 'override evidence file was not changed in this commit' };
  const fields = ['reason','scope','reviewer','tests','risk_review'];
  const get = key => evidence.match(new RegExp('^' + key + ':\\s*(.+)$','m'))?.[1]?.trim() || '';
  if (get('override') !== 'approved') return { valid: false, reason: 'override must state override: approved' };
  if (get('base_commit') !== baseCommit) return { valid: false, reason: 'base_commit must match compared parent/base SHA ' + baseCommit };
  for (const key of fields) {
    const value = get(key);
    if (!value || ['todo','tbd','n/a','placeholder','none'].includes(value.toLowerCase())) return { valid: false, reason: 'override field missing or placeholder: ' + key };
  }
  return { valid: true, reason: 'explicit same-change evidence override accepted' };
}

function validateOverride(baseCommit, changedPaths) {
  let evidence;
  try { evidence = readFileSync(resolve(process.cwd(), OVERRIDE_PATH), 'utf8'); }
  catch { return { valid: false, reason: 'override evidence file is missing' }; }
  return validateOverrideEvidence(evidence, baseCommit, changedPaths);
}

function auditCommitDelta() {
  let baseCommit;
  if (process.env.GITHUB_EVENT_NAME === 'pull_request') {
    const branch = process.env.GITHUB_BASE_REF;
    if (!branch) throw new Error('GITHUB_BASE_REF missing for pull request comparison');
    baseCommit = git(['merge-base','HEAD','origin/' + branch]);
  } else {
    baseCommit = git(['rev-parse','HEAD^']);
  }
  const headCommit = git(['rev-parse','HEAD']);
  const changedPaths = git(['diff','--name-only',baseCommit,headCommit]).split('\n').filter(Boolean);
  if (!changedPaths.includes(sourcePath)) return { skipped: true, message: sourcePath + ' unchanged in compared commit range' };

  const oldSource = git(['show',baseCommit + ':' + sourcePath]);
  const oldLines = oldSource.split('\n').length;
  const newLines = source.split('\n').length;
  const oldFunctions = countDeclaredFunctions(oldSource);
  const newFunctions = countDeclaredFunctions(source);
  const numstat = git(['diff','--numstat',baseCommit,headCommit,'--',sourcePath]).split('\t');
  const deletedLines = Number(numstat[1] || 0);
  const assessment = evaluateChange({
    deletedLines, previousLines: oldLines,
    previousFunctions: oldFunctions, currentFunctions: newFunctions,
    overrideValid: false
  });
  if (!assessment.overrideRequired) {
    return { skipped: false, passed: true, deletedLines, oldLines, oldFunctions, newFunctions,
      deletionLimit: Math.max(200,Math.ceil(oldLines*0.025)),
      functionDropLimit: Math.max(3,Math.ceil(oldFunctions*0.02)) };
  }
  const override = validateOverride(baseCommit, changedPaths);
  if (!override.valid) {
    throw new Error('LARGE index.html CHANGE BLOCKED: ' + assessment.reasons.join('; ') +
      '. Explicit same-commit evidence override required (' + override.reason + ').');
  }
  return { skipped: false, passed: true, override: override.reason, deletedLines, oldLines, oldFunctions, newFunctions };
}

const failures = auditRuntime(source);
if (process.argv.includes('--self-test')) {
  const sentinel = requiredMarkers[0];
  const damaged = source.split(sentinel).join('/* deliberately removed sentinel */');
  if (!auditRuntime(damaged).some(x => x === 'missing sentinel: ' + sentinel)) {
    console.error('SELF-TEST FAILED: missing sentinel accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: missing sentinel rejected');

  const endpointMarker = requiredMarkers.find(marker => marker.startsWith('if(!start||!goal)'));
  const endpointRegression = source.replace(endpointMarker,'/* blocked endpoint guard removed */');
  if (!auditRuntime(endpointRegression).some(x => x === 'missing sentinel: ' + endpointMarker)) {
    console.error('SELF-TEST FAILED: blocked path endpoint regression accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: missing blocked-endpoint rejection sentinel rejected');

  const fineEndpointRadiusMarker = requiredMarkers.find(marker => marker.startsWith('const nearest=(cx,cy)=>{'));
  const unboundedFineEndpoint = source.replace(fineEndpointRadiusMarker,
    fineEndpointRadiusMarker.replace('r<15','r<Math.max(FW,FH)'));
  if (!auditRuntime(unboundedFineEndpoint).some(x => x === 'missing sentinel: ' + fineEndpointRadiusMarker)) {
    console.error('SELF-TEST FAILED: unbounded fine-grid endpoint snap accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: fine-grid endpoint recovery remains locally bounded');

  const fineGridMarker = requiredMarkers.find(marker => marker.startsWith('if(!found)return fineGridPathOrQueue('));
  const fineGridRegression = source.replace(fineGridMarker,'if(!found)return[];');
  if (!auditRuntime(fineGridRegression).some(x => x === 'missing sentinel: ' + fineGridMarker)) {
    console.error('SELF-TEST FAILED: fine-grid fallback removal accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: fine-grid fallback is protected');

  const shorelineStartMarker = requiredMarkers.find(marker => marker.startsWith('const start=!blockedAt(sx,sy)?'));
  const shorelineRegression = source.replace(shorelineStartMarker,'const start=nearestFreeCell(startCx,startCy);');
  if (!auditRuntime(shorelineRegression).some(x => x === 'missing sentinel: ' + shorelineStartMarker)) {
    console.error('SELF-TEST FAILED: conservative shoreline cell rejected exact walkable path origin'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: exact walkable shoreline path origin is protected');

  const shorelineEdgeMarker = requiredMarkers.find(marker => marker.startsWith('if(!lineClear(from.x,from.y,pts[i].x,pts[i].y))'));
  const shorelineEdgeRegression = source.replace(shorelineEdgeMarker,'/* exact first-edge and smoothed-segment validation removed */');
  if (!auditRuntime(shorelineEdgeRegression).some(x => x === 'missing sentinel: ' + shorelineEdgeMarker)) {
    console.error('SELF-TEST FAILED: shoreline route edge validation removal accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: shoreline route edge validation is protected');

  const riverMarker = requiredMarkers.find(marker => marker.startsWith('if(riverBankSeed!==seed)'));
  const riverRegression = source.replace(riverMarker,'/* stale river bank cache guard removed */');
  if (!auditRuntime(riverRegression).some(x => x === 'missing sentinel: ' + riverMarker)) {
    console.error('SELF-TEST FAILED: stale river-bank cache regression accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: missing seed-aware river-bank cache guard rejected');

  const collisionMarker = requiredMarkers.find(marker => marker.startsWith('if(!overlap)return;'));
  const collisionRegression = source.replace(collisionMarker,'/* broadphase collision fallback removed */');
  if (!auditRuntime(collisionRegression).some(x => x === 'missing sentinel: ' + collisionMarker)) {
    console.error('SELF-TEST FAILED: broadphase collision fallback removal accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: missing exact broadphase collision fallback rejected');

  const navigationResetMarker = requiredMarkers.find(marker => marker.startsWith('p.pathBlockedUntil=0;p.lastPos=null;'));
  const navigationResetRegression = source.replace(navigationResetMarker,'/* stale navigation state retained across load */');
  if (!auditRuntime(navigationResetRegression).some(x => x === 'missing sentinel: ' + navigationResetMarker)) {
    console.error('SELF-TEST FAILED: stale navigation state after load was accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: stale NPC navigation state after load rejected');

  const merchantPriorityMarker = requiredMarkers.find(marker => marker.startsWith('const merchantNeedsSurvival='));
  const merchantPriorityRegression = source.replace(merchantPriorityMarker,'const merchantNeedsSurvival=false;');
  if (!auditRuntime(merchantPriorityRegression).some(x => x === 'missing sentinel: ' + merchantPriorityMarker)) {
    console.error('SELF-TEST FAILED: merchant survival priority removal accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: merchant survival priority removal rejected');

  const sleepRecoveryMarker = requiredMarkers.find(marker => marker.startsWith('else if(totalGameMins-p.sleepSpotStartedAt>=120)'));
  const sleepRecoveryRegression = source.replace(sleepRecoveryMarker,'else if(false){');
  if (!auditRuntime(sleepRecoveryRegression).some(x => x === 'missing sentinel: ' + sleepRecoveryMarker)) {
    console.error('SELF-TEST FAILED: unreachable sleep recovery removal accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: unreachable sleep recovery removal rejected');

  const treeHarvestMarker = requiredMarkers.find(marker => marker === 'if(fellTree(p,n.t.o)){');
  const treeHarvestRegression = source.replace(treeHarvestMarker,'if(fellTree(p,n.t)){');
  if (!auditRuntime(treeHarvestRegression).some(x => x === 'missing sentinel: ' + treeHarvestMarker)) {
    console.error('SELF-TEST FAILED: tree wrapper passed to fellTree accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: tree wrapper passed to fellTree rejected');

  const shelterGateMarker = requiredMarkers.find(marker => marker.startsWith("if(p.age>=13&&p.inventory['Stone axe']"));
  const delayedShelterRegression = source.replace(shelterGateMarker,"if(totalGameMins>=30*1440&&p.age>=13&&p.inventory['Stone axe']&&(!hut||hut.stage<3)){");
  if (!auditRuntime(delayedShelterRegression).some(x => x === 'missing sentinel: ' + shelterGateMarker)) {
    console.error('SELF-TEST FAILED: day-30-only shelter construction gate was accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: day-30-only shelter construction gate rejected');

  const badIdentity = source.replace(/const MY_BUILD\s*=\s*\d+/, 'const MY_BUILD=0');
  if (!auditRuntime(badIdentity).some(x => x.startsWith('build identity mismatch:'))) {
    console.error('SELF-TEST FAILED: inconsistent build identity accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: inconsistent build identity rejected');

  const deletion = evaluateChange({deletedLines:450,previousLines:7722,previousFunctions:299,currentFunctions:299,overrideValid:false});
  if (!deletion.blocked || !deletion.overrideRequired) {
    console.error('SELF-TEST FAILED: large deletion was not blocked'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: large deletion requires evidence override');

  const drop = evaluateChange({deletedLines:0,previousLines:7722,previousFunctions:299,currentFunctions:280,overrideValid:false});
  if (!drop.blocked || !drop.overrideRequired) {
    console.error('SELF-TEST FAILED: function-count drop was not blocked'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: function-count drop requires evidence override');

  const approved = evaluateChange({deletedLines:450,previousLines:7722,previousFunctions:299,currentFunctions:299,overrideValid:true});
  if (approved.blocked || !approved.overrideRequired) {
    console.error('SELF-TEST FAILED: explicit evidence override not honored'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: explicit evidence override permits reviewed large refactor');

  const noOverride = validateOverrideEvidence('override: approved\nbase_commit: base-sha\nreason: valid refactor\nscope: runtime refactor\nreviewer: maintainer\ntests: full suite\nrisk_review: reviewed\n','base-sha',['index.html']);
  if (noOverride.valid) {
    console.error('SELF-TEST FAILED: missing same-commit override accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: override file must change in same commit');

  const validOverride = validateOverrideEvidence('override: approved\nbase_commit: base-sha\nreason: refactor required\nscope: replace obsolete path solver\nreviewer: maintainer\ntests: browser and regression suite\nrisk_review: reviewed and accepted\n','base-sha',['index.html',OVERRIDE_PATH]);
  if (!validOverride.valid) {
    console.error('SELF-TEST FAILED: valid explicit evidence override rejected'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: complete same-commit evidence override accepted');

  const wrongBase = validateOverrideEvidence('override: approved\nbase_commit: wrong-sha\nreason: refactor required\nscope: path solver\nreviewer: maintainer\ntests: full suite\nrisk_review: reviewed\n','base-sha',['index.html',OVERRIDE_PATH]);
  if (wrongBase.valid) {
    console.error('SELF-TEST FAILED: stale override base SHA accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: stale override base SHA rejected');

  const placeholder = validateOverrideEvidence('override: approved\nbase_commit: base-sha\nreason: TODO\nscope: path solver\nreviewer: maintainer\ntests: full suite\nrisk_review: reviewed\n','base-sha',['index.html',OVERRIDE_PATH]);
  if (placeholder.valid) {
    console.error('SELF-TEST FAILED: placeholder evidence accepted'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: placeholder evidence rejected');

  const smallChange = evaluateChange({deletedLines:100,previousLines:7722,previousFunctions:299,currentFunctions:299,overrideValid:false});
  if (smallChange.blocked || smallChange.overrideRequired) {
    console.error('SELF-TEST FAILED: ordinary targeted edit incorrectly blocked'); process.exitCode = 1;
  } else console.log('SELF-TEST PASS: ordinary targeted edit remains allowed');
}

if (failures.length) {
  console.error('RUNTIME REGRESSION GUARD FAILED');
  for (const failure of failures) console.error(' - ' + failure);
  process.exitCode = 1;
} else {
  console.log('RUNTIME REGRESSION GUARD PASS: ' + requiredFunctions.length +
    ' function checks, ' + requiredMarkers.length + ' sentinels, consistent build identity.');
  try {
    const delta = auditCommitDelta();
    if (delta.skipped) console.log('COMMIT DELTA CHECK: ' + delta.message);
    else console.log('COMMIT DELTA CHECK PASS: ' + JSON.stringify(delta));
  } catch (error) {
    console.error(String(error.message || error));
    process.exitCode = 1;
  }
}
