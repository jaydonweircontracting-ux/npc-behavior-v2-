#!/usr/bin/env node
/** Phase110: seal the reconciled governance evidence ledger with an independent, time-bounded witness. Audit-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const digest=v=>{const x={...v};delete x.sealSha256;return sha(canonical(x));};
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({ledger,seal,hashes,now=Date.now()}){
 const l=obj(ledger),s=obj(seal),excluded=arr(s.excludedIdentities),findings=[],witness=s.witness;
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('source_ledger_reconciled_and_exactly_hash_bound',l.status==='GOVERNANCE_EVIDENCE_LEDGER_RECONCILED'&&hash(hashes.ledger)&&s.ledgerReportSha256===hashes.ledger&&s.ledgerEntryCount===l.entries?.length&&l.phaseRange?.first===103&&l.phaseRange?.last===108&&l.phaseRange?.count===6&&arr(l.findings).length===0&&l.summary?.failed===0,{ledgerStatus:l.status??null,entryCount:l.entries?.length??null,hashMatches:s.ledgerReportSha256===hashes.ledger});
 add('independent_witness_and_limitations_acknowledged',text(witness)&&excluded.length>=5&&excluded.every(text)&&new Set(excluded).size===excluded.length&&new Set([...excluded,witness]).size===excluded.length+1&&s.witnessIndependenceConfirmed===true&&s.limitationsAcknowledged===true&&text(s.acknowledgement),{witness:witness??null,excludedIdentityCount:excluded.length});
 const issued=Date.parse(s.sealedAt),expires=Date.parse(s.expiresAt),windowOk=Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000;
 add('seal_window_current_and_max_24_hours',windowOk,{sealedAt:s.sealedAt??null,expiresAt:s.expiresAt??null});
 add('seal_digest_valid_and_unique_id',hash(s.sealSha256)&&s.sealSha256===digest(s)&&text(s.sealId)&&text(s.nonce)&&s.nonce.length>=16,{sealId:s.sealId??null,digestMatches:s.sealSha256===digest(s)});
 add('seal_cannot_authorize_execution_or_mutation',s.recoveryExecutionAuthorized===false&&s.executionEnabled===false&&s.executionInvoked===false&&s.archiveMutationRequested===false&&s.productionWriteRequested===false&&s.runtimeMutationRequested===false,{executionEnabled:s.executionEnabled??null,executionInvoked:s.executionInvoked??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'GOVERNANCE_EVIDENCE_LEDGER_SEALED':'GOVERNANCE_EVIDENCE_LEDGER_SEAL_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{ledgerReportSha256:hashes.ledger,sealEvidenceSha256:hashes.seal},sealId:s.sealId??null,witness:witness??null,ledgerEntryCount:l.entries?.length??0,packageId:l.packageId??null,sealedAt:s.sealedAt??null,expiresAt:s.expiresAt??null,findings,summary:{failed:findings.length},authority:{ledgerSealAuditOnly:true,recoveryExecutionAuthorized:false,recoveryExecutedByVerifier:false,executionEnabled:false,executionInvoked:false,archiveMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),h={ledger:'a'.repeat(64),seal:'b'.repeat(64)},ledger={status:'GOVERNANCE_EVIDENCE_LEDGER_RECONCILED',phaseRange:{first:103,last:108,count:6},entries:Array.from({length:6},(_,i)=>({phase:103+i,reportSha256:String(i+1).padStart(64,'0')})),packageId:'pkg-1',findings:[],summary:{failed:0}},seal={sealId:'seal-1',nonce:'nonce-0123456789-abcd',ledgerReportSha256:h.ledger,ledgerEntryCount:6,witness:'witness-z',excludedIdentities:['operator-a','owner-b','approver-c','reviewer-d','custodian-e'],witnessIndependenceConfirmed:true,limitationsAcknowledged:true,acknowledgement:'I acknowledge this is a report-level evidence seal only.',sealedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+60000).toISOString(),recoveryExecutionAuthorized:false,executionEnabled:false,executionInvoked:false,archiveMutationRequested:false,productionWriteRequested:false,runtimeMutationRequested:false};
 seal.sealSha256=digest(seal);
 const input={ledger,seal,hashes:h,now},good=evaluate(input),wrongHash=evaluate({...input,seal:{...seal,ledgerReportSha256:'0'.repeat(64)}}),sameIdentity=evaluate({...input,seal:{...seal,witness:'operator-a'}}),duplicateExcluded=evaluate({...input,seal:{...seal,excludedIdentities:[...seal.excludedIdentities,'operator-a']}}),expired=evaluate({...input,seal:{...seal,expiresAt:new Date(now-1).toISOString()}}),tampered=evaluate({...input,seal:{...seal,acknowledgement:'changed'}}),unsafe=evaluate({...input,seal:{...seal,executionEnabled:true}}),blocked=evaluate({...input,ledger:{...ledger,status:'GOVERNANCE_EVIDENCE_LEDGER_BLOCKED'}});
 const pass=good.status==='GOVERNANCE_EVIDENCE_LEDGER_SEALED'&&[wrongHash,sameIdentity,duplicateExcluded,expired,tampered,unsafe,blocked].every(x=>x.status==='GOVERNANCE_EVIDENCE_LEDGER_SEAL_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,wrongLedgerHash:wrongHash.status,witnessCollision:sameIdentity.status,duplicateExcludedIdentity:duplicateExcluded.status,expiredSeal:expired.status,tamperedSeal:tampered.status,executionEnabled:unsafe.status,blockedLedger:blocked.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.ledger||!args.seal||!args.out){console.error('Usage: node scripts/phase110-governance-ledger-seal.mjs --ledger artifacts/phase109/evidence-ledger-report.json --seal artifacts/phase110/ledger-seal-evidence.json --out artifacts/phase110/ledger-seal-report.json');process.exitCode=2;return;}
 const paths={ledger:file(String(args.ledger)),seal:file(String(args.seal))},[ledger,seal]=await Promise.all([read(paths.ledger),read(paths.seal)]),hashes={ledger:sha(await fs.readFile(paths.ledger)),seal:sha(await fs.readFile(paths.seal))},report=evaluate({ledger,seal,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EVIDENCE_LEDGER_SEALED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_EVIDENCE_LEDGER_SEAL_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});
