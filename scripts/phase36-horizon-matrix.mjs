#!/usr/bin/env node
/**
 * Phase 36 validates a multi-seed, multi-horizon world certification matrix.
 * Muse captures served-run evidence; this tool audits completeness and health.
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((out,value,index,all)=>{
  if(value.startsWith('--'))out.push([value.slice(2),all[index+1]&&!all[index+1].startsWith('--')?all[++index]:true]);
  return out;
},[]));
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const list=value=>Array.isArray(value)?value:[];
function identity(capture){
  const id=object(capture?.identity);
  const expectedBuild=id.expectedBuild??id.buildExpected;
  const servedBuild=id.servedBuild??id.actualBuild??id.build;
  const expectedBlob=id.expectedIndexBlob??id.indexBlobExpected??id.expectedBlob;
  const servedBlob=id.servedIndexBlob??id.indexBlob??id.servedBlob;
  const raw=id.rawServedLabel??id.rawServed??id.rawLabel;
  const checks={
    declared:id.status==='PASS'||id.identityPass===true||id.verified===true,
    build:expectedBuild!==undefined&&servedBuild!==undefined&&String(expectedBuild)===String(servedBuild),
    blob:expectedBlob!==undefined&&servedBlob!==undefined&&String(expectedBlob)===String(servedBlob),
    rawLabel:raw!==undefined&&servedBuild!==undefined&&String(raw)===String(servedBuild),
    pageErrors:Array.isArray(capture?.pageErrors)?capture.pageErrors.length===0:id.checks?.noPageErrors===true
  };
  return{status:Object.values(checks).every(Boolean)?'PASS':'REJECTED',checks,build:servedBuild,blob:servedBlob};
}
function validateCase(item,minutesPerYear){
  const errors=[];
  const id=identity(item);
  if(id.status!=='PASS')errors.push('served identity rejected');
  const run=item.run||item.snapshot;
  if(!run||typeof run!=='object')errors.push('run snapshot missing');
  for(const field of ['hash','state','seed','build','simulationMinutes'])if(run?.[field]===undefined||run[field]===null)errors.push('run.'+field+' missing');
  if(run?.state===null||typeof run?.state!=='object')errors.push('run.state must be complete object/array');
  if(item.seed===undefined||item.seed===null)errors.push('case seed missing');
  if(run?.seed!==undefined&&item.seed!==undefined&&String(run.seed)!==String(item.seed))errors.push('case/run seed mismatch');
  if(run?.build!==undefined&&id.build!==undefined&&String(run.build)!==String(id.build))errors.push('run build differs from served identity');
  const years=Number(item.horizonYears),expected=years*minutesPerYear;
  if(!Number.isFinite(years)||years<=0)errors.push('horizonYears must be positive');
  if(!Number.isFinite(Number(run?.simulationMinutes))||Number(run.simulationMinutes)!==expected)errors.push('simulation-minute horizon mismatch');
  const metrics=object(item.metrics);
  for(const field of ['alive','births','deaths','reserveMin','hutless','intervals'])if(metrics[field]===undefined||metrics[field]===null||!Number.isFinite(Number(metrics[field])))errors.push('metrics.'+field+' missing or nonnumeric');
  const health={
    populationSurvives:Number.isFinite(Number(metrics.alive))&&Number(metrics.alive)>0,
    reserveNonnegative:Number.isFinite(Number(metrics.reserveMin))&&Number(metrics.reserveMin)>=0,
    noPageErrors:id.checks.pageErrors===true
  };
  const healthFailures=Object.entries(health).filter(([,pass])=>!pass).map(([name])=>name);
  return{key:String(item.seed)+'@'+String(item.horizonYears)+'y',status:errors.length?'INCOMPLETE':healthFailures.length?'WORLD_HEALTH_FAIL':'PASS',
    seed:item.seed,horizonYears:years,expectedMinutes:expected,actualMinutes:run?.simulationMinutes??null,
    identity:id,metrics,health,healthFailures,errors,hash:run?.hash??null};
}
function build(input){
  const seeds=list(input.requiredSeeds),horizons=list(input.requiredHorizonsYears);
  const minutesPerYear=Number(input.minutesPerYear??518400);
  const cases=list(input.cases);
  const results=cases.map(item=>validateCase(item,minutesPerYear));
  const keys=results.map(result=>result.key);
  const duplicates=[...new Set(keys.filter((key,index)=>keys.indexOf(key)!==index))];
  const required=[];
  for(const seed of seeds)for(const years of horizons)required.push(String(seed)+'@'+String(years)+'y');
  const present=new Set(keys),missing=required.filter(key=>!present.has(key));
  const unexpected=keys.filter(key=>!required.includes(key));
  const errors=[];
  if(!seeds.length)errors.push('requiredSeeds missing');
  if(!horizons.length)errors.push('requiredHorizonsYears missing');
  if(!Number.isFinite(minutesPerYear)||minutesPerYear<=0)errors.push('minutesPerYear invalid');
  if(duplicates.length)errors.push('duplicate seed/horizon cases: '+duplicates.join(', '));
  if(missing.length)errors.push('required cases missing: '+missing.join(', '));
  if(unexpected.length)errors.push('unexpected cases: '+unexpected.join(', '));
  const incomplete=results.filter(result=>result.status==='INCOMPLETE');
  const unhealthy=results.filter(result=>result.status==='WORLD_HEALTH_FAIL');
  const complete=errors.length===0&&incomplete.length===0&&results.length===required.length;
  const healthy=complete&&unhealthy.length===0;
  return{
    schemaVersion:1,overall:healthy?'MATRIX_PASS':complete?'MATRIX_COMPLETE_WORLD_HEALTH_FAIL':'PARTIAL_UNVERIFIABLE',
    configuration:{requiredSeeds:seeds,requiredHorizonsYears:horizons,minutesPerYear,requiredCaseCount:required.length},
    counts:{received:results.length,passed:results.filter(result=>result.status==='PASS').length,
      incomplete:incomplete.length,worldHealthFail:unhealthy.length,missing:missing.length,duplicates:duplicates.length},
    errors,missing,duplicates,unexpected,results,
    semantics:'MATRIX_PASS means every required seed/horizon has identity-passing complete evidence, alive population > 0, and nonnegative sampled reserve minimum. It does not imply zero deaths or prove unmeasured horizons.',
    nextAction:healthy?'Preserve this matrix as the current certified baseline and extend with additional seeds/platforms.':'Run missing or incomplete cases; investigate population extinction or negative reserve troughs. Never substitute a shorter horizon for the requested one.'
  };
}
function selfTest(){
  const makeId=build=>({status:'PASS',identityPass:true,expectedBuild:build,servedBuild:build,
    expectedIndexBlob:'blob-'+build,servedIndexBlob:'blob-'+build,rawServedLabel:build});
  const makeCase=(seed,years)=>({identity:makeId(1200),pageErrors:[],seed,horizonYears:years,
    run:{hash:'h-'+seed+'-'+years,state:{people:[{id:1}]},seed,build:1200,simulationMinutes:years*518400},
    metrics:{alive:4,births:2,deaths:0,reserveMin:3,hutless:0,intervals:100}});
  const good=build({requiredSeeds:[42],requiredHorizonsYears:[1,10],cases:[makeCase(42,1),makeCase(42,10)]});
  const missing=build({requiredSeeds:[42],requiredHorizonsYears:[1,10],cases:[makeCase(42,1)]});
  const extinct=makeCase(42,1);extinct.metrics.alive=0;
  const failed=build({requiredSeeds:[42],requiredHorizonsYears:[1],cases:[extinct]});
  const pass=good.overall==='MATRIX_PASS'&&missing.overall==='PARTIAL_UNVERIFIABLE'&&
    failed.overall==='MATRIX_COMPLETE_WORLD_HEALTH_FAIL';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.overall,missing:missing.overall,
    extinction:failed.overall,requiredMissing:missing.missing},null,2));
  process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){
  console.error('Usage: node scripts/phase36-horizon-matrix.mjs --input artifacts/phase36-horizon-matrix.json [--out artifacts/phase36-matrix-report.json]');
  process.exitCode=2;
}else{
  try{
    const input=JSON.parse(await fs.readFile(String(args.input),'utf8'));
    const result=build(input),output=String(args.out||'artifacts/phase36-matrix-report.json');
    const directory=output.includes('/')?output.slice(0,output.lastIndexOf('/')):'.';
    await fs.mkdir(directory,{recursive:true});
    await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result,null,2));
    process.exitCode=result.overall==='MATRIX_PASS'?0:2;
  }catch(error){
    console.error('PARTIAL_UNVERIFIABLE: '+String(error?.message||error));
    process.exitCode=2;
  }
}
