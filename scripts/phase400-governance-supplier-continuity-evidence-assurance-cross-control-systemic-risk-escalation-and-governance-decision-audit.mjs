#!/usr/bin/env node
/** Phase 400 — Cross-Control Systemic Risk Escalation and Governance Decision Audit. Read-only. */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const t=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null};
const a=v=>Array.isArray(v)?v:[];
const add=(issues,severity,code,message,refs=[])=>issues.push({severity,code,message,refs});
export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z"){
 const now=t(nowValue);if(now===null)throw new TypeError("Invalid evaluation date");
 const issues=[], controls=a(input.controls), dependencies=a(input.dependencies), escalations=a(input.escalations), decisions=a(input.decisions);
 const controlMap=new Map();
 for(let i=0;i<controls.length;i++){
  const c=controls[i],id=s(c?.id)||`control-${i+1}`;
  if(controlMap.has(id))add(issues,"BLOCKER","DUPLICATE_CONTROL",`Duplicate control id ${id}`,[id]);
  const score=Number(c?.residualRiskScore);
  if(!Number.isFinite(score)||score<0)add(issues,"REVIEW","INVALID_RESIDUAL_RISK_SCORE",`Control ${id} has no valid non-negative residualRiskScore.`,[id]);
  controlMap.set(id,{id,owner:s(c?.owner),score:Number.isFinite(score)?score:null,status:s(c?.status)||"unspecified"});
  if(!s(c?.owner))add(issues,"REVIEW","CONTROL_OWNER_MISSING",`Control ${id} has no accountable owner.`,[id]);
 }
 const graph=new Map([...controlMap.keys()].map(k=>[k,new Set()]));
 const edgeSet=new Set();
 for(let i=0;i<dependencies.length;i++){
  const d=dependencies[i],from=s(d?.fromControlId),to=s(d?.toControlId),id=s(d?.id)||`dependency-${i+1}`;
  if(!controlMap.has(from)||!controlMap.has(to)){add(issues,"REVIEW","UNKNOWN_DEPENDENCY_CONTROL",`Dependency ${id} references an unknown control.`,[id,from,to]);continue;}
  if(from===to){add(issues,"REVIEW","SELF_DEPENDENCY",`Dependency ${id} links a control to itself.`,[id]);continue;}
  const key=[from,to].sort().join("::");
  if(edgeSet.has(key))add(issues,"REVIEW","DUPLICATE_DEPENDENCY",`Dependency ${id} duplicates an existing control pair.`,[id,from,to]);
  edgeSet.add(key);graph.get(from).add(to);graph.get(to).add(from);
 }
 const components=[],visited=new Set();
 for(const id of graph.keys()){
  if(visited.has(id))continue;
  const queue=[id],members=[];visited.add(id);
  while(queue.length){const x=queue.shift();members.push(x);for(const y of graph.get(x))if(!visited.has(y)){visited.add(y);queue.push(y);}}
  if(members.length>1)components.push(members.sort());
 }
 const componentByControl=new Map();components.forEach((members,i)=>members.forEach(id=>componentByControl.set(id,i+1)));
 const policies=input.policy&&typeof input.policy==="object"?input.policy:{};
 const threshold=Number.isFinite(policies.highResidualRiskScore)?policies.highResidualRiskScore:8;
 const maxAckDays=Number.isFinite(policies.maxAcknowledgementDays)?policies.maxAcknowledgementDays:7;
 const escalationIds=new Set(), escalationRows=[];
 for(let i=0;i<escalations.length;i++){
  const e=escalations[i],id=s(e?.id)||`escalation-${i+1}`,controlId=s(e?.controlId),raised=t(e?.raisedAt),ack=t(e?.acknowledgedAt),due=t(e?.decisionDueAt);
  if(escalationIds.has(id))add(issues,"BLOCKER","DUPLICATE_ESCALATION_ID",`Duplicate escalation id ${id}`,[id]);escalationIds.add(id);
  if(!controlMap.has(controlId))add(issues,"REVIEW","ESCALATION_UNKNOWN_CONTROL",`Escalation ${id} references unknown control ${controlId}.`,[id,controlId]);
  if(!raised)add(issues,"REVIEW","ESCALATION_DATE_MISSING",`Escalation ${id} has no valid raisedAt date.`,[id]);
  if(raised&&raised>now)add(issues,"REVIEW","FUTURE_ESCALATION_DATE",`Escalation ${id} is dated in the future.`,[id]);
  if(ack&&raised&&ack<raised)add(issues,"REVIEW","ACK_BEFORE_ESCALATION",`Escalation ${id} acknowledgement predates its raise date.`,[id]);
  const age=raised?Math.floor((now-raised)/86400000):null;
  const unacknowledged=!ack&&age!==null&&age>maxAckDays;
  if(unacknowledged)add(issues,"REVIEW","ESCALATION_UNACKNOWLEDGED",`Escalation ${id} remains unacknowledged beyond ${maxAckDays} days.`,[id]);
  if(!s(e?.recipient))add(issues,"REVIEW","ESCALATION_RECIPIENT_MISSING",`Escalation ${id} has no recipient.`,[id]);
  if(!s(e?.rationale))add(issues,"REVIEW","ESCALATION_RATIONALE_MISSING",`Escalation ${id} has no rationale.`,[id]);
  if(due&&due<now&&!t(e?.decisionAt))add(issues,"REVIEW","GOVERNANCE_DECISION_OVERDUE",`Escalation ${id} has an overdue decision deadline.`,[id]);
  escalationRows.push({id,controlId:controlId||null,raisedAt:raised?new Date(raised).toISOString():null,
   acknowledgedAt:ack?new Date(ack).toISOString():null,unacknowledged,decisionDueAt:due?new Date(due).toISOString():null});
 }
 const decisionIds=new Set(),decisionRows=[];
 for(let i=0;i<decisions.length;i++){
  const d=decisions[i],id=s(d?.id)||`decision-${i+1}`,escalationId=s(d?.escalationId),date=t(d?.decidedAt),authority=s(d?.authority),outcome=s(d?.outcome);
  if(decisionIds.has(id))add(issues,"BLOCKER","DUPLICATE_DECISION_ID",`Duplicate decision id ${id}`,[id]);decisionIds.add(id);
  if(!escalationIds.has(escalationId))add(issues,"REVIEW","DECISION_WITHOUT_ESCALATION",`Decision ${id} is not linked to a known escalation.`,[id,escalationId]);
  if(!date)add(issues,"REVIEW","DECISION_DATE_MISSING",`Decision ${id} has no valid decidedAt date.`,[id]);
  if(!authority)add(issues,"REVIEW","DECISION_AUTHORITY_MISSING",`Decision ${id} has no recorded authority.`,[id]);
  if(!outcome)add(issues,"REVIEW","DECISION_OUTCOME_MISSING",`Decision ${id} has no recorded outcome.`,[id]);
  if(!s(d?.rationale))add(issues,"REVIEW","DECISION_RATIONALE_MISSING",`Decision ${id} has no rationale.`,[id]);
  decisionRows.push({id,escalationId:escalationId||null,decidedAt:date?new Date(date).toISOString():null,authority:authority||null,outcome:outcome||null});
 }
 const clusters=components.map((members,index)=>{
  const high=members.filter(id=>(controlMap.get(id)?.score??-Infinity)>=threshold);
  const linkedEscalations=escalationRows.filter(e=>members.includes(e.controlId));
  return {clusterId:index+1,controlIds:members,highResidualRiskControlIds:high,
   escalationIds:linkedEscalations.map(e=>e.id),unacknowledgedEscalations:linkedEscalations.filter(e=>e.unacknowledged).map(e=>e.id),
   highRiskCluster:high.length>0};
 });
 for(const c of clusters)if(c.highRiskCluster&&c.escalationIds.length===0)
  add(issues,"REVIEW","HIGH_RISK_DEPENDENCY_CLUSTER_NOT_ESCALATED",`Dependency cluster ${c.clusterId} contains high residual risk but has no recorded escalation.`,c.controlIds);
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:400,audit:"cross-control-systemic-risk-escalation-and-governance-decision",
  readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
  summary:{controls:controls.length,dependencyClusters:clusters.length,escalations:escalationRows.length,
   unacknowledgedEscalations:escalationRows.filter(x=>x.unacknowledged).length,governanceDecisions:decisionRows.length,
   highRiskClusters:clusters.filter(x=>x.highRiskCluster).length},
  clusters,escalations:escalationRows,decisions:decisionRows};
}
function selfTest(){
 const f={controls:[{id:"A",owner:"x",residualRiskScore:9},{id:"B",owner:"y",residualRiskScore:3}],
 dependencies:[{fromControlId:"A",toControlId:"B"}],
 escalations:[{id:"E",controlId:"A",raisedAt:"2027-01-01T00:00:00Z",recipient:"board",rationale:"cross-control exposure"}],
 decisions:[{id:"D",escalationId:"E",decidedAt:"2027-01-02T00:00:00Z",authority:"committee",outcome:"monitor",rationale:"review"}]};
 const x=evaluate(f),y=evaluate(f);
 if(JSON.stringify(x)!==JSON.stringify(y)||x.summary.dependencyClusters!==1||x.mutated!==false)throw Error("Phase 400 self-test failed");
 console.log("Phase 400 self-test: PASS");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href){
 const args=process.argv.slice(2),i=args.indexOf("--input");
 if(i<0||!args[i+1]){console.error("Usage: node phase400...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
 const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";
 if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
