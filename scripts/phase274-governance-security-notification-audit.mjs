#!/usr/bin/env node
/** Phase274 — Security exception notification and escalation evidence audit. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function evaluate(input) {
  const blockers=[],warnings=[],checks=[];
  const check=(ok,code,message,severity="BLOCK")=>{checks.push({code,passed:!!ok,severity});if(!ok)(severity==="BLOCK"?blockers:warnings).push({code,message});};
  const exceptions=Array.isArray(input?.exceptions)?input.exceptions:[];
  const notices=Array.isArray(input?.notifications)?input.notifications:[];
  check(Array.isArray(input?.exceptions),"EXCEPTIONS_ARRAY","exceptions must be an array");
  check(Array.isArray(input?.notifications),"NOTIFICATIONS_ARRAY","notifications must be an array");
  const byId=new Map(exceptions.map(e=>[e?.id,e]));
  const seen=new Set();
  for(const n of notices){
    const id=typeof n?.id==="string"?n.id.trim():"";
    check(!!id,"NOTICE_ID","notification id is required");
    if(id){check(!seen.has(id),"NOTICE_ID_UNIQUE",`duplicate notification id ${id}`);seen.add(id);}
    check(byId.has(n?.exceptionId),"NOTICE_EXCEPTION_LINK",`notification ${id||"unknown"} references missing exception`);
    check(["owner","approver","security_contact","escalation_contact"].includes(n?.recipientRole),"NOTICE_RECIPIENT_ROLE",`notification ${id||"unknown"} has invalid recipientRole`);
    check(["expiry_warning","review_due","overdue_escalation","revocation_confirmation"].includes(n?.noticeType),"NOTICE_TYPE",`notification ${id||"unknown"} has invalid noticeType`);
    check(["sent","delivered","failed","acknowledged"].includes(n?.deliveryStatus),"DELIVERY_STATUS",`notification ${id||"unknown"} has invalid deliveryStatus`);
    check(!!n?.sentAt,"NOTICE_SENT_AT",`notification ${id||"unknown"} lacks sentAt`);
    if(["delivered","acknowledged"].includes(n?.deliveryStatus)) check(!!n?.deliveryEvidenceRef,"DELIVERY_EVIDENCE",`notification ${id||"unknown"} lacks deliveryEvidenceRef`);
    if(n?.deliveryStatus==="failed") check(!!n?.failureReason,"FAILURE_REASON",`failed notification ${id||"unknown"} lacks failureReason`);
    if(n?.noticeType==="overdue_escalation") check(!!n?.escalationReason && !!n?.escalatedTo,"ESCALATION_DETAIL",`escalation ${id||"unknown"} lacks reason or escalation target`);
  }
  for(const e of exceptions.filter(x=>x?.status==="approved")){
    const linked=notices.filter(n=>n?.exceptionId===e.id);
    const expiry=Date.parse(e.expiresAt), due=Date.parse(e.reviewDueAt);
    if(Number.isFinite(expiry)){
      const hasExpiryNotice=linked.some(n=>n.noticeType==="expiry_warning"&&["sent","delivered","acknowledged"].includes(n.deliveryStatus));
      check(Date.now()>expiry || hasExpiryNotice,"EXPIRY_WARNING_COVERAGE",`exception ${e.id} has no successful expiry warning`,"WARN");
    }
    if(Number.isFinite(due)&&Date.now()>due){
      const escalated=linked.some(n=>n.noticeType==="overdue_escalation"&&["sent","delivered","acknowledged"].includes(n.deliveryStatus));
      check(escalated,"OVERDUE_ESCALATION_COVERAGE",`exception ${e.id} is overdue without successful escalation`);
    }
    check(linked.length>0,"NOTIFICATION_COVERAGE",`exception ${e.id} has no notification records`,"WARN");
  }
  return {phase:274,status:blockers.length?"BLOCKED":warnings.length?"WARN":"PASS",checks,blockers,warnings,totals:{exceptions:exceptions.length,notifications:notices.length,checks:checks.length}};
}
function selfTest(){
 const valid={exceptions:[{id:"E1",status:"approved",expiresAt:"2099-01-01T00:00:00Z",reviewDueAt:"2099-01-01T00:00:00Z"}],notifications:[{id:"N1",exceptionId:"E1",recipientRole:"owner",noticeType:"expiry_warning",deliveryStatus:"delivered",sentAt:"2026-12-01T00:00:00Z",deliveryEvidenceRef:"mail-1"}]};
 const invalid={exceptions:[{id:"E2",status:"approved",expiresAt:"2020-01-01T00:00:00Z",reviewDueAt:"2020-01-01T00:00:00Z"}],notifications:[{id:"N2",exceptionId:"missing",recipientRole:"other",noticeType:"x",deliveryStatus:"delivered"}]};
 const a=evaluate(valid),b=evaluate(invalid),passed=a.status==="PASS"&&b.status==="BLOCKED";
 return {test:"phase274-self-test",passed,validStatus:a.status,invalidStatus:b.status,negativeChecks:b.blockers.map(x=>x.code)};
}
const main=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 if(process.argv.includes("--self-test")){const r=selfTest();console.log(JSON.stringify(r,null,2));if(!r.passed)process.exitCode=1;}
 else{const i=process.argv.indexOf("--input");if(i<0||!process.argv[i+1]){console.error("Usage: node phase274-governance-security-notification-audit.mjs --input <register.json> | --self-test");process.exit(2);}
 const root=process.cwd(),file=path.resolve(root,process.argv[i+1]);if(file!==root&&!file.startsWith(root+path.sep)){console.error("Input must remain inside repository root");process.exit(2);}
 try{const r=evaluate(JSON.parse(fs.readFileSync(file,"utf8")));console.log(JSON.stringify(r,null,2));if(r.status==="BLOCKED")process.exitCode=2;}catch(e){console.error(e.message);process.exit(2);}}
}
