#!/usr/bin/env node
/** Phase71: compare original-root and relocated-root Phase69 replay receipts by evidence identity and check outcomes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
function compare(original,relocated,hashes){
 const checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 const a=obj(original),b=obj(relocated),af=obj(a.manifest).verifiedFiles??a.manifest?.verifiedFiles,bf=obj(b.manifest).verifiedFiles??b.manifest?.verifiedFiles;
 add('both_phase69_reproduced',a.status==='PHASE69_REPLAY_REPRODUCED'&&b.status==='PHASE69_REPLAY_REPRODUCED',{original:a.status??null,relocated:b.status??null});
 add('same_original_phase67_hash',!!a.manifest?.phase67OriginalSha256&&a.manifest.phase67OriginalSha256===b.manifest?.phase67OriginalSha256,{original:a.manifest?.phase67OriginalSha256??null,relocated:b.manifest?.phase67OriginalSha256??null});
 const map=x=>new Map(arr(x).map(v=>[String(v.role),v]));
 const am=map(af),bm=map(bf),roles=[...am.keys()].sort(),other=[...bm.keys()].sort();
 add('same_ten_evidence_roles',roles.length===10&&JSON.stringify(roles)===JSON.stringify(other),{original:roles,relocated:other});
 const fileMatches=roles.map(role=>{const x=am.get(role),y=bm.get(role);return{role,pathMatches:x?.path===y?.path,bytesMatches:x?.bytes===y?.bytes,sha256Matches:x?.sha256===y?.sha256};});
 add('all_evidence_bytes_identical',fileMatches.length===10&&fileMatches.every(x=>x.pathMatches&&x.bytesMatches&&x.sha256Matches),fileMatches);
 const ac=obj(a.checks),bc=obj(b.checks),an=Object.keys(ac).sort(),bn=Object.keys(bc).sort();
 add('same_replay_check_set',JSON.stringify(an)===JSON.stringify(bn)&&an.length>0,{original:an,relocated:bn});
 const checkMatches=an.map(k=>({check:k,original:ac[k]?.pass===true,relocated:bc[k]?.pass===true,matched:ac[k]?.pass===bc[k]?.pass}));
 add('same_replay_check_outcomes',checkMatches.length===an.length&&checkMatches.every(x=>x.matched&&x.original&&x.relocated),checkMatches);
 add('phase51_decision_consistent',a.decision?.phase51Status===b.decision?.phase51Status&&a.decision?.humanReviewReexecuted===false&&b.decision?.humanReviewReexecuted===false,{original:a.decision??null,relocated:b.decision??null});
 add('same_phase51_report_hash',!!a.decision?.phase51ReportSha256&&a.decision.phase51ReportSha256===b.decision?.phase51ReportSha256,{original:a.decision?.phase51ReportSha256??null,relocated:b.decision?.phase51ReportSha256??null});
 const status=findings.length?'PHASE71_RELOCATION_REPLAY_MISMATCH':'PHASE71_RELOCATION_REPLAY_EQUIVALENT';
 return{schemaVersion:1,status,sourceHashes:hashes,checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},interpretation:'Equivalent replay receipts show the same frozen evidence bytes and the same replay check outcomes from two package roots. This supports path-independent reproduction, not additional causal proof or runtime authorization.',safety:{readOnly:true,runtimeMutationAllowed:false,automaticFixAllowed:false,deploymentAllowed:false}};
}
async function selfTest(){
 const files=[{role:'phase66-receipt',path:'chain/p66.json',bytes:10,sha256:'a'},{role:'phase44-input',path:'raw/a44.json',bytes:20,sha256:'b'},{role:'phase44-report',path:'chain/a44.json',bytes:30,sha256:'c'},{role:'phase45-input',path:'raw/a45.json',bytes:40,sha256:'d'},{role:'phase45-report',path:'chain/a45.json',bytes:50,sha256:'e'},{role:'phase47-report',path:'chain/a47.json',bytes:60,sha256:'f'},{role:'phase46-report',path:'chain/a46.json',bytes:70,sha256:'g'},{role:'phase48-receipt',path:'chain/a48.json',bytes:80,sha256:'h'},{role:'phase50-report',path:'chain/a50.json',bytes:90,sha256:'i'},{role:'phase51-report',path:'chain/a51.json',bytes:100,sha256:'j'}];
 const make=(root)=>({status:'PHASE69_REPLAY_REPRODUCED',manifest:{phase67OriginalSha256:'p67',verifiedFiles:files.map(x=>({...x}))},checks:{a:{pass:true},b:{pass:true}},decision:{phase51Status:'INVESTIGATION_REQUIRED_CANDIDATE_ONLY',phase51ReportSha256:'p51',humanReviewReexecuted:false},root});
 const a=make('one'),b=make('two'),good=compare(a,b,{original:'h1',relocated:'h2'}),tampered=compare(a,{...b,manifest:{...b.manifest,verifiedFiles:files.map((x,i)=>i===5?{...x,sha256:'tampered'}:x)}},{}),failed=compare(a,{...b,checks:{a:{pass:true},b:{pass:false}}},{});
 const pass=good.status==='PHASE71_RELOCATION_REPLAY_EQUIVALENT'&&tampered.status==='PHASE71_RELOCATION_REPLAY_MISMATCH'&&failed.status==='PHASE71_RELOCATION_REPLAY_MISMATCH';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',equivalent:good.status,byteTamper:tampered.status,checkMismatch:failed.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.original||!args.relocated||!args.out){console.error('Usage: node scripts/phase71-relocation-replay-equivalence.mjs --original <original-phase69.json> --relocated <relocated-phase69.json> --out <phase71-report.json>');process.exitCode=2;return;}
 const [original,relocated]=await Promise.all([read(String(args.original)),read(String(args.relocated))]);
 const hashes={originalPhase69Sha256:await sha(String(args.original)),relocatedPhase69Sha256:await sha(String(args.relocated))};
 const report=compare(original,relocated,hashes),out=String(args.out);await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='PHASE71_RELOCATION_REPLAY_EQUIVALENT'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'PHASE71_RELOCATION_REPLAY_MISMATCH',error:String(e?.stack||e)},null,2));process.exitCode=2;});
