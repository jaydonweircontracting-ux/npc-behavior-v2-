#!/usr/bin/env node
/** Phase85: audit a claimed alert delivery against a separately authorized Phase84 plan. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({plan,authorization,receipt,hashes,now=Date.now()}){
 const p=obj(plan),a=obj(authorization),r=obj(receipt),alert=obj(p.alertPlan),findings=[],checks={};
 const add=(name,pass,detail)=>{checks[name]={pass:Boolean(pass),detail};if(!pass)findings.push({check:name,detail});};
 add('phase84_plan_actionable',p.status==='ALERT_PLAN_READY'&&alert.requiresHumanReview===true&&alert.delivery==='PREPARED_NOT_SENT'&&p.authority?.notificationSent===false,{status:p.status??null,delivery:alert.delivery??null});
 add('plan_hash_and_fingerprint',hash(hashes.plan)&&text(alert.fingerprint)&&r.planSha256===hashes.plan&&r.fingerprint===alert.fingerprint,{planSha256:r.planSha256??null,expectedPlanSha256:hashes.plan,fingerprint:r.fingerprint??null,expectedFingerprint:alert.fingerprint??null});
 add('separate_delivery_authorization',a.decision==='AUTHORIZE_ALERT_DELIVERY'&&a.authorized===true&&text(a.authorizer)&&a.planSha256===hashes.plan&&a.fingerprint===alert.fingerprint,{decision:a.decision??null,authorized:a.authorized??false,authorizer:a.authorizer??null});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 add('delivery_receipt_complete',r.delivered===true&&text(r.provider)&&text(r.providerMessageId)&&text(r.recipientGroup)&&validDate(r.deliveredAt)&&text(r.operator),{delivered:r.delivered??false,provider:r.provider??null,providerMessageId:r.providerMessageId??null,recipientGroup:r.recipientGroup??null,deliveredAt:r.deliveredAt??null,operator:r.operator??null});
 add('delivery_evidence_integrity',hash(r.messageSha256)&&hash(r.providerReceiptSha256)&&hash(r.deliveryLogSha256),{messageSha256:r.messageSha256??null,providerReceiptSha256:r.providerReceiptSha256??null,deliveryLogSha256:r.deliveryLogSha256??null});
 add('delivery_time_after_authorization',validDate(r.deliveredAt)&&Date.parse(r.deliveredAt)>=issued&&Date.parse(r.deliveredAt)<=now,{deliveredAt:r.deliveredAt??null,authorizedAt:a.authorizedAt??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'ALERT_DELIVERY_RECEIPT_AUDITED':'ALERT_DELIVERY_RECEIPT_REJECTED',sourceHashes:{phase84PlanSha256:hashes.plan,authorizationSha256:hashes.authorization,receiptSha256:hashes.receipt},delivery:{provider:r.provider??null,providerMessageId:r.providerMessageId??null,recipientGroup:r.recipientGroup??null,deliveredAt:r.deliveredAt??null,fingerprint:r.fingerprint??null},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{receiptAuditOnly:true,messageSentByAuditor:false,notificationSentByAuditor:false,incidentTicketCreated:false,rollbackAuthorized:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false}};
}
function validDate(v){return Number.isFinite(Date.parse(v));}
async function selfTest(){
 const now=Date.now(),plan={status:'ALERT_PLAN_READY',alertPlan:{requiresHumanReview:true,delivery:'PREPARED_NOT_SENT',fingerprint:'fp-1'},authority:{notificationSent:false}};
 const authorization={decision:'AUTHORIZE_ALERT_DELIVERY',authorized:true,authorizer:'Owner',authorizedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString(),planSha256:'a'.repeat(64),fingerprint:'fp-1'};
 const receipt={planSha256:'a'.repeat(64),fingerprint:'fp-1',delivered:true,provider:'mail-service',providerMessageId:'msg-1',recipientGroup:'on-call',deliveredAt:new Date(now-1000).toISOString(),operator:'operator-1',messageSha256:'b'.repeat(64),providerReceiptSha256:'c'.repeat(64),deliveryLogSha256:'d'.repeat(64)};
 const input={plan,authorization,receipt,hashes:{plan:'a'.repeat(64),authorization:'e'.repeat(64),receipt:'f'.repeat(64)},now};
 const good=evaluate(input),badAuth=evaluate({...input,authorization:{...authorization,authorized:false}}),badReceipt=evaluate({...input,receipt:{...receipt,delivered:false}}),badFingerprint=evaluate({...input,receipt:{...receipt,fingerprint:'wrong'}});
 const pass=good.status==='ALERT_DELIVERY_RECEIPT_AUDITED'&&[badAuth,badReceipt,badFingerprint].every(x=>x.status==='ALERT_DELIVERY_RECEIPT_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingAuthorization:badAuth.status,undelivered:badReceipt.status,fingerprintMismatch:badFingerprint.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['plan','authorization','receipt','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase85-alert-delivery-receipt-audit.mjs --plan artifacts/phase84/alert-plan.json --authorization artifacts/phase85/delivery-authorization.json --receipt artifacts/phase85/delivery-receipt.json --out artifacts/phase85/delivery-audit.json');process.exitCode=2;return;}
 const files={plan:file(String(args.plan)),authorization:file(String(args.authorization)),receipt:file(String(args.receipt))};
 const [plan,authorization,receipt]=await Promise.all([read(files.plan),read(files.authorization),read(files.receipt)]);
 const hashes={plan:sha(await fs.readFile(files.plan)),authorization:sha(await fs.readFile(files.authorization)),receipt:sha(await fs.readFile(files.receipt))};
 const report=evaluate({plan,authorization,receipt,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='ALERT_DELIVERY_RECEIPT_AUDITED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'ALERT_DELIVERY_RECEIPT_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});
