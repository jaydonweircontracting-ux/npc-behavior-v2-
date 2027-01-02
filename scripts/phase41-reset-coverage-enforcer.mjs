#!/usr/bin/env node
/** Phase41: fail-closed reset coverage enforcer. Static review plus runtime fingerprints. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
function identityGate(e){const i=obj(e.identity),checks={
 rawLabel:same(i.rawLabel,i.expectedBuild),servedBuild:same(i.servedBuild,i.expectedBuild),
 servedBlob:same(i.servedBlob,i.expectedBlob),
 pageErrors:Array.isArray(e.pageErrors)&&e.pageErrors.length===0,
 unhandledRejections:Array.isArray(e.unhandledRejections)&&e.unhandledRejections.length===0
 };return{status:Object.values(checks).every(Boolean)?'PASS':'IDENTITY_REJECTED',checks};}
function symbolGate(row,evidence){
 const name=row.symbol,ev=obj(evidence[name]),checks={
 reviewed:row.reviewed===true,
 writeSitesVerified:row.writeSitesVerified===true,
 resetCallsite:nonblank(row.resetCallsite),
 ownerScope:nonblank(row.ownerScope),
 preResetFingerprint:nonblank(ev.preResetFingerprint),
 postResetFingerprint:nonblank(ev.postResetFingerprint),
 beforeTickOneFingerprint:nonblank(ev.beforeTickOneFingerprint),
 resetExitObserved:ev.resetExitObserved===true,
 firstTickObserved:ev.firstTickObserved===true,
 postResetEqualsBaseline:nonblank(ev.expectedEmptyFingerprint)&&same(ev.postResetFingerprint,ev.expectedEmptyFingerprint),
 beforeTickOneEqualsBaseline:nonblank(ev.expectedEmptyFingerprint)&&same(ev.beforeTickOneFingerprint,ev.expectedEmptyFingerprint)
 };
 const missing=Object.entries(checks).filter(([,v])=>!v).map(([k])=>k);
 return{symbol:name,status:missing.length?'UNPROVEN':'COVERED',checks,missing,writes:row.writes??[],resetCallsite:row.resetCallsite??null};
}
function audit(input){
 const inv=arr(obj(input.inventory).symbols),evidence=obj(input.runtimeEvidence??input),id=identityGate(input);
 const seen=new Set(),duplicates=[];for(const row of inv){if(seen.has(row.symbol))duplicates.push(row.symbol);seen.add(row.symbol);}
 const symbols=inv.map(row=>symbolGate(row,evidence.symbols));
 const missingEvidence=inv.length===0||duplicates.length>0||symbols.some(x=>x.status!=='COVERED');
 const fingerprintMismatches=inv.flatMap(row=>{const ev=obj(obj(evidence.symbols)[row.symbol]),checks={postResetEqualsBaseline:nonblank(ev.expectedEmptyFingerprint)&&nonblank(ev.postResetFingerprint)&&!same(ev.postResetFingerprint,ev.expectedEmptyFingerprint),beforeTickOneEqualsBaseline:nonblank(ev.expectedEmptyFingerprint)&&nonblank(ev.beforeTickOneFingerprint)&&!same(ev.beforeTickOneFingerprint,ev.expectedEmptyFingerprint)};return Object.values(checks).some(Boolean)?[{symbol:row.symbol,checks}]:[];});
 const uncovered=symbols.filter(x=>x.status!=='COVERED');
 const extraEvidence=Object.keys(obj(evidence.symbols)).filter(k=>!seen.has(k));
 const summary={inventoryCount:inv.length,covered:symbols.length-uncovered.length,uncovered:uncovered.length,duplicateSymbols:duplicates,unmatchedEvidenceSymbols:extraEvidence};
 let status;
 if(id.status!=='PASS')status='IDENTITY_REJECTED';
 else if(fingerprintMismatches.length)status='RESET_FINGERPRINT_MISMATCH_CANDIDATE';
 else if(missingEvidence)status='PARTIAL_UNVERIFIABLE';
 else status='RESET_COVERAGE_PROVEN_FOR_REVIEWED_INVENTORY';
 return{status,identity:id,summary,symbols,uncovered,fingerprintMismatches,policy:'This proves only the reviewed inventory and supplied runtime observations. It does not prove the static inventory is exhaustive; omitted declarations, aliases, closures, indirect writes and unreviewed scopes remain outside the claim.'};
}
function selfTest(){
 const identity={rawLabel:41,expectedBuild:41,servedBuild:41,servedBlob:'blob41',expectedBlob:'blob41'};
 const row={symbol:'memo',reviewed:true,writeSitesVerified:true,resetCallsite:'resetRun:12',ownerScope:'simulationIIFE',writes:[{line:4,kind:'collection-mutation'}]};
 const ev={preResetFingerprint:'digest-old',postResetFingerprint:'empty',beforeTickOneFingerprint:'empty',expectedEmptyFingerprint:'empty',resetExitObserved:true,firstTickObserved:true};
 const good=audit({identity,pageErrors:[],unhandledRejections:[],inventory:{symbols:[row]},runtimeEvidence:{symbols:{memo:ev}}});
 const omitted=audit({identity,pageErrors:[],unhandledRejections:[],inventory:{symbols:[row]},runtimeEvidence:{symbols:{}}});
 const stale=audit({identity:{...identity,rawLabel:40},pageErrors:[],unhandledRejections:[],inventory:{symbols:[row]},runtimeEvidence:{symbols:{memo:ev}}});
 const mismatch=audit({identity,pageErrors:[],unhandledRejections:[],inventory:{symbols:[row]},runtimeEvidence:{symbols:{memo:{...ev,beforeTickOneFingerprint:'dirty'}}}});
 const pass=good.status==='RESET_COVERAGE_PROVEN_FOR_REVIEWED_INVENTORY'&&omitted.status==='PARTIAL_UNVERIFIABLE'&&stale.status==='IDENTITY_REJECTED'&&mismatch.status==='RESET_FINGERPRINT_MISMATCH_CANDIDATE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,omitted:omitted.status,stale:stale.status,mismatch:mismatch.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.inventory||!args.evidence){console.error('Usage: node scripts/phase41-reset-coverage-enforcer.mjs --inventory <phase38-inventory.json> --evidence <reset-runtime-evidence.json> [--out <coverage.json>]');process.exitCode=2;}
else{try{const read=async p=>JSON.parse(await fs.readFile(String(p),'utf8'));const report=audit({inventory:await read(args.inventory),...await read(args.evidence)});const out=String(args.out||'artifacts/phase41-reset-coverage.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RESET_COVERAGE_PROVEN_FOR_REVIEWED_INVENTORY'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}
