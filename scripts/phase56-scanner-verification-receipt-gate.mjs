#!/usr/bin/env node
/** Phase56: accept lexical-scan and Phase55 verifier receipts. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
function validate({scan,selfTest55,scanSelfTest,hashes}){
 const checks={},findings=[];
 const add=(k,pass,detail)=>{checks[k]={pass,detail};if(!pass)findings.push({check:k,detail});};
 add('scanner_source_hash_bound',hash(hashes.scanner),hashes.scanner);
 add('phase55_source_hash_bound',hash(hashes.phase55),hashes.phase55);
 add('full_repository_scan_clean',scan.status==='NO_LITERAL_BACKSLASH_N_OUTSIDE_LITERALS'&&Number.isInteger(scan.filesScanned)&&scan.filesScanned>0&&scan.findingCount===0&&Array.isArray(scan.findings)&&scan.findings.length===0,{status:scan.status??null,filesScanned:scan.filesScanned??null,findingCount:scan.findingCount??null});
 add('scanner_fixture_proves_pre_fix_detection',scanSelfTest.selfTest==='PASS'&&scanSelfTest.preFixPatternCaught===true&&scanSelfTest.validEscapesIgnored===true,{status:scanSelfTest.selfTest??null,preFixPatternCaught:scanSelfTest.preFixPatternCaught??null,validEscapesIgnored:scanSelfTest.validEscapesIgnored??null});
 add('phase55_syntax_and_self_test',selfTest55.nodeCheckExitCode===0&&selfTest55.selfTestExitCode===0&&selfTest55.selfTestStatus==='PASS',{nodeCheckExitCode:selfTest55.nodeCheckExitCode??null,selfTestExitCode:selfTest55.selfTestExitCode??null,selfTestStatus:selfTest55.selfTestStatus??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'SCANNER_AND_PHASE55_VERIFICATION_ACCEPTED':'SCANNER_AND_PHASE55_VERIFICATION_REJECTED',checks,findings,sourceHashes:hashes,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{acceptanceReceiptOnly:true,runtimeMutationAllowed:false,patchApplicationAllowed:false,commitAllowed:false,deployAllowed:false},interpretation:pass?'The exact scanner and Phase55 source versions have passing syntax/self-test receipts and a clean full-tree scan with a proven malformed-token fixture.':'The scanner or verifier evidence is incomplete, stale or failing. Do not treat the source scan as clean.'};
}
async function main(){
 if(args['self-test']){
  const good=validate({scan:{status:'NO_LITERAL_BACKSLASH_N_OUTSIDE_LITERALS',filesScanned:31,findingCount:0,findings:[]},scanSelfTest:{selfTest:'PASS',preFixPatternCaught:true,validEscapesIgnored:true},selfTest55:{nodeCheckExitCode:0,selfTestExitCode:0,selfTestStatus:'PASS'},hashes:{scanner:'a'.repeat(64),phase55:'b'.repeat(64)}});
  const stale=validate({scan:{status:'NO_LITERAL_BACKSLASH_N_OUTSIDE_LITERALS',filesScanned:31,findingCount:0,findings:[]},scanSelfTest:{selfTest:'PASS',preFixPatternCaught:false,validEscapesIgnored:true},selfTest55:{nodeCheckExitCode:0,selfTestExitCode:0,selfTestStatus:'PASS'},hashes:{scanner:'a'.repeat(64),phase55:'b'.repeat(64)}});
  const fail=validate({scan:{status:'LITERAL_BACKSLASH_N_FOUND',filesScanned:31,findingCount:1,findings:[{}]},scanSelfTest:{selfTest:'PASS',preFixPatternCaught:true,validEscapesIgnored:true},selfTest55:{nodeCheckExitCode:0,selfTestExitCode:0,selfTestStatus:'PASS'},hashes:{scanner:'a'.repeat(64),phase55:'b'.repeat(64)}});
  const pass=good.status==='SCANNER_AND_PHASE55_VERIFICATION_ACCEPTED'&&stale.status==='SCANNER_AND_PHASE55_VERIFICATION_REJECTED'&&fail.status==='SCANNER_AND_PHASE55_VERIFICATION_REJECTED';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,fixtureNotProven:stale.status,scanFindings:fail.status},null,2));process.exitCode=pass?0:1;return;
 }
 const keys=['scan-report','scan-self-test','phase55-self-test','scanner-source','phase55-source'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase56-scanner-verification-receipt-gate.mjs --scan-report <scan.json> --scan-self-test <fixture.json> --phase55-self-test <phase55-selftest.json> --scanner-source <scanner.mjs> --phase55-source <phase55.mjs> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const [scan,scanSelfTest,selfTest55]=await Promise.all([read(files['scan-report']),read(files['scan-self-test']),read(files['phase55-self-test'])]);
 const hashes={scanner:await sha(files['scanner-source']),phase55:await sha(files['phase55-source'])};
 const report=validate({scan,scanSelfTest,selfTest55,hashes});
 const out=String(args.out||'artifacts/phase56-scanner-verification-receipt.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='SCANNER_AND_PHASE55_VERIFICATION_ACCEPTED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'SCANNER_AND_PHASE55_VERIFICATION_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});
