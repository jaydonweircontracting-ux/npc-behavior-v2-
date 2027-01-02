#!/usr/bin/env node
/** Phase62: map existing lane-B evidence to Phase50/51 requirements without inventing missing artifacts. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const targets=[
 'phase50.phase44Input.baseline.runs','phase50.phase44Input.candidate.runs','phase50.phase44Report.comparisons',
 'phase50.phase45Input.runs','phase50.phase45Report.reports','phase50.phase47Report.replicates',
 'phase50.phase46Report.replicates','phase50.phase48Receipt.sourceHashes','phase50.phase48Receipt.adapter',
 'phase50.phase48Receipt.phase46','phase51.phase46Status','phase51.phase50ReportSha256','phase51.phase46ReportSha256'
];
const sourceKinds=['determinism','gates1169','resetInventory'];
const requiredByKind={
 determinism:['hashes.runA','hashes.runB','declaredDiffs.peopleDiff','declaredDiffs.fieldDiff','snapshotComparison.available','snapshotComparison.equal'],
 gates1169:['identity.expectedBuild','identity.servedBuild','identity.servedIndexBlob','population.alive','population.deaths','population.births','population.hutless','horizon.exactTicks','saveLoad.diff'],
 resetInventory:['status','symbols']
};
const knownGaps=[
 {id:'GAP-P44-RAW',target:'phase50.phase44Input.baseline.runs + phase50.phase44Input.candidate.runs',why:'Determinism snapshots/hashes are not the three raw baseline and candidate run records with per-replicate identity and lifecycle events.'},
 {id:'GAP-P44-REPORT',target:'phase50.phase44Report.comparisons',why:'A matching determinism hash does not supply three Phase44 first-divergence comparisons or owner attribution.'},
 {id:'GAP-P45-RAW',target:'phase50.phase45Input.runs',why:'Aggregate population gates do not supply three raw population ledgers and event/person IDs.'},
 {id:'GAP-P45-REPORT',target:'phase50.phase45Report.reports',why:'No three reconciled Phase45 ledger reports and anomaly records are established by a gate summary.'},
 {id:'GAP-P47',target:'phase50.phase47Report.replicates',why:'The Phase47 adapter output and its exact SHA-256 are required; Phase38 static inventory is not a substitute.'},
 {id:'GAP-P46',target:'phase50.phase46Report.replicates',why:'Phase46 owner-path closure, three aligned replicate records, identityFailures and report hash are not supplied by these source classes.'},
 {id:'GAP-P48',target:'phase50.phase48Receipt.sourceHashes + adapter + phase46',why:'The receipt binding Phase44/45 inputs and reports, Phase47, Phase46 and their statuses is absent.'},
 {id:'GAP-P51-REVIEW',target:'phase51 human policy review',why:'A confirmed owner path and named reviewer approval, rationale, scope, rollback and exact Phase50/46 hashes are separate requirements.'},
 {id:'GAP-EXTRACTOR-CALLGRAPH',target:'Phase46 owner.writeSites/resetSites reviewed evidence',why:'Phase38 emits heuristic static candidates and requires manual call-graph review; it cannot prove complete ownership or reset coverage.'}
];
function validate(pkg,actual={}){
 const p=obj(pkg),artifacts=arr(p.artifacts),claims=arr(p.claims),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 const byId=new Map(artifacts.map(a=>[String(obj(a).id??''),obj(a)]));
 add('package_schema',p.schemaVersion===1&&text(p.packageId),{schemaVersion:p.schemaVersion??null,packageId:p.packageId??null});
 const dupIds=artifacts.map(a=>String(obj(a).id??'')).filter((id,i,a)=>!id||a.indexOf(id)!==i);
 add('unique_artifact_ids',dupIds.length===0,{duplicates:dupIds});
 const artifactChecks=artifacts.map(a=>{const x=obj(a),id=String(x.id??''),actualHash=actual[id]??null;return{id,kind:x.kind??null,path:x.path??null,declaredSha256:x.sha256??null,actualSha256:actualHash,hashMatches:hash(x.sha256)&&hash(actualHash)&&x.sha256===actualHash,verified:x.verified===true,observedFields:arr(x.observedFields)};});
 add('three_lane_b_source_classes',sourceKinds.every(k=>artifacts.some(a=>obj(a).kind===k)),{required:sourceKinds,present:artifacts.map(a=>obj(a).kind)});
 add('artifact_paths_and_hashes',artifacts.length>=3&&artifactChecks.every(x=>text(x.path)&&x.hashMatches&&x.verified),artifactChecks);
 const missingSourceFields=[];
 for(const kind of sourceKinds){const a=artifacts.find(x=>obj(x).kind===kind);for(const field of requiredByKind[kind])if(!a||!arr(obj(a).observedFields).includes(field))missingSourceFields.push({kind,field});}
 add('minimum_lane_b_fields_declared',missingSourceFields.length===0,missingSourceFields);
 const claimMap=new Map();
 for(const c of claims){const x=obj(c),target=String(x.target??'');if(!claimMap.has(target))claimMap.set(target,[]);claimMap.get(target).push(x);}
 const targetCoverage=targets.map(target=>{const rows=claimMap.get(target)||[];const valid=rows.filter(c=>{const a=byId.get(String(c.artifactId??''));return !!a&&text(c.sourcePath)&&arr(a.observedFields).includes(c.sourcePath)&&actual[String(c.artifactId)]===a.sha256&&xStatus(c.status)==='OBSERVED';});return{target,claimCount:rows.length,validClaims:valid.length,covered:valid.length>0};});
 const ungrounded=claims.filter(c=>{const x=obj(c),a=byId.get(String(x.artifactId??''));return !a||!text(x.sourcePath)||!arr(a.observedFields).includes(x.sourcePath)||actual[String(x.artifactId)]!==a.sha256||xStatus(x.status)!=='OBSERVED';}).map(c=>({target:obj(c).target??null,artifactId:obj(c).artifactId??null,sourcePath:obj(c).sourcePath??null,status:obj(c).status??null}));
 add('claims_are_hash_bound_observations',ungrounded.length===0,{ungrounded});
 const uncovered=targetCoverage.filter(x=>!x.covered).map(x=>x.target);
 add('phase50_51_target_coverage_complete',uncovered.length===0,{uncovered,targetCoverage});
 const gaps=knownGaps.map(g=>({...g,status:uncovered.some(t=>g.target.split(' + ').some(part=>uncovered.some(u=>u.includes(part)||part.includes(u))))?'OPEN':'REVIEW_REQUIRED'}));
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'LANE_B_PACKAGE_COMPLETE_FOR_PHASE50_51_REVIEW':'LANE_B_PACKAGE_INCOMPLETE',checks,findings,artifactChecks,targetCoverage,gaps,
  sourceClasses:{determinism:'Supports replay/snapshot equality only; does not create Phase44/45 raw runs.',gates1169:'Supports the explicitly observed aggregate gate and identity fields only; does not create per-replicate ledgers or owner attribution.',resetInventory:'Static heuristic review queue only; never owner/reset proof.'},
  nextRequired:uncovered,authority:{mappingOnly:true,phase50InputConstructionAllowed:false,phase51DecisionAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,deployAllowed:false},
  interpretation:pass?'Every required Phase50/51 field has an explicit hash-bound source observation. This is still a mapping receipt, not a Phase50 chain validation or Phase51 decision.':'The package does not contain enough hash-bound observations to satisfy Phase50/51. Missing fields remain named gaps; no defaults or inferred passes are supplied.'};
}
function xStatus(v){return v==='OBSERVED'?v:'MISSING';}
function selfTest(){
 const kinds=sourceKinds.map((kind,i)=>({id:kind,kind,path:kind+'.json',sha256:String(i+1).repeat(64),verified:true,observedFields:requiredByKind[kind]}));
 const actual=Object.fromEntries(kinds.map(a=>[a.id,a.sha256]));
 const fullClaims=targets.map((target,i)=>({target,artifactId:sourceKinds[i%3],sourcePath:requiredByKind[sourceKinds[i%3]][i%requiredByKind[sourceKinds[i%3]].length],status:'OBSERVED'}));
 const incomplete=validate({schemaVersion:1,packageId:'fixture',artifacts:kinds,claims:[]},actual);
 const forged=validate({schemaVersion:1,packageId:'fixture',artifacts:kinds,claims:[{target:targets[0],artifactId:'determinism',sourcePath:'invented.field',status:'OBSERVED'}]},actual);
 const stale=validate({schemaVersion:1,packageId:'fixture',artifacts:kinds,claims:fullClaims},{...actual,determinism:'f'.repeat(64)});
 const pass=incomplete.status==='LANE_B_PACKAGE_INCOMPLETE'&&forged.findings.some(x=>x.check==='claims_are_hash_bound_observations')&&stale.findings.some(x=>x.check==='artifact_paths_and_hashes');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',emptyPackage:incomplete.status,forgedFieldRejected:forged.status,staleHashRejected:stale.status,requiredTargets:targets.length,knownGaps:knownGaps.length},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 if(!args.package){console.error('Usage: node scripts/phase62-lane-b-evidence-package.mjs --package <lane-b-package.json> [--out <report.json>]');process.exitCode=2;return;}
 const file=String(args.package),pkg=await read(file),actual={};
 for(const a of arr(obj(pkg).artifacts)){const x=obj(a),id=String(x.id??''),f=String(x.path??'');if(!id||!f||path.isAbsolute(f)||f.split(/[\\/]/).some(s=>s==='..'||s==='.'||!s))continue;try{actual[id]=await sha(f);}catch{}}
 const report=validate(pkg,actual),out=String(args.out||'artifacts/phase62-lane-b-evidence-package.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='LANE_B_PACKAGE_COMPLETE_FOR_PHASE50_51_REVIEW'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'LANE_B_PACKAGE_INCOMPLETE',error:String(e?.stack||e)},null,2));process.exitCode=2;});
