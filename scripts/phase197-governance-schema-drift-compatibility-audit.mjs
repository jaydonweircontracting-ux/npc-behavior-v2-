#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0;
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({baseline,current,now=Date.now()}){
 const b=obj(baseline),c=obj(current),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('schema_documents_are_versioned',b.schemaVersion===1&&c.schemaVersion===1&&txt(b.contractId)&&b.contractId===c.contractId&&Number.isInteger(b.version)&&Number.isInteger(c.version)&&c.version>=b.version,{baselineVersion:b.version??null,currentVersion:c.version??null});
 add('schema_review_is_current_and_read_only',c.readOnlyAttested===true&&Number.isFinite(Date.parse(c.reviewedAt))&&Date.parse(c.reviewedAt)<=now&&now-Date.parse(c.reviewedAt)<=30*86400000,{reviewedAt:c.reviewedAt??null});
 const bf=obj(b.fields),cf=obj(c.fields),removed=Object.keys(bf).filter(k=>!(k in cf)),changed=Object.keys(bf).filter(k=>k in cf&&bf[k]!==cf[k]),added=Object.keys(cf).filter(k=>!(k in bf));
 add('no_required_field_was_removed',removed.length===0,{removed});
 add('existing_field_types_remain_compatible',changed.length===0,{changed:changed.map(k=>({field:k,from:bf[k],to:cf[k]}))});
 const required=arr(b.requiredFields),missing=required.filter(k=>!(k in cf));
 add('baseline_required_fields_remain_present',missing.length===0,{missing});
 const declared=arr(c.requiredFields),invalidRequired=declared.filter(k=>!(k in cf));
 add('current_required_fields_are_declared',invalidRequired.length===0,{invalidRequired});
 add('version_increment_matches_contract_changes',(added.length+removed.length+changed.length===0)||c.version>b.version,{added,removed,changed,baselineVersion:b.version,currentVersion:c.version});
 add('no_unreviewed_or_mutating_change',c.unreviewedChanges===0&&c.schemaMutated===false&&c.productionWritePerformed===false&&c.runtimeMutationPerformed===false,{unreviewedChanges:c.unreviewedChanges??null,schemaMutated:c.schemaMutated??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_SCHEMA_COMPATIBILITY_VERIFIED_READ_ONLY':'GOVERNANCE_SCHEMA_COMPATIBILITY_BLOCKED',generatedAt:new Date(now).toISOString(),contractId:c.contractId??null,baselineVersion:b.version??null,currentVersion:c.version??null,findings,summary:{failed:findings.length,added:added.length,removed:removed.length,typeChanges:changed.length},authority:{auditOnly:true,schemaMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),baseline={schemaVersion:1,contractId:'EVIDENCE-CHAIN',version:1,fields:{entryId:'string',sequence:'integer',digest:'sha256'},requiredFields:['entryId','sequence','digest']};
 const current={...baseline,reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,unreviewedChanges:0,schemaMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const base={baseline,current,now},good=evaluate(base);
 const removed=evaluate({...base,current:{...current,fields:{entryId:'string',digest:'sha256'}}});
 const typeChange=evaluate({...base,current:{...current,version:2,fields:{...current.fields,sequence:'string'}}});
 const stale=evaluate({...base,current:{...current,reviewedAt:new Date(now-40*86400000).toISOString()}});
 const unversioned=evaluate({...base,current:{...current,version:1,fields:{...current.fields,newField:'string'}}});
 const mutation=evaluate({...base,current:{...current,schemaMutated:true}});
 const pass=good.status==='GOVERNANCE_SCHEMA_COMPATIBILITY_VERIFIED_READ_ONLY'&&[removed,typeChange,stale,unversioned,mutation].every(x=>x.status==='GOVERNANCE_SCHEMA_COMPATIBILITY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[removed,typeChange,stale,unversioned,mutation].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.baseline||!args.current||!args.out){console.error('Usage: node scripts/phase197-governance-schema-drift-compatibility-audit.mjs --baseline <schema.json> --current <schema.json> --out <report.json>');process.exitCode=2;return;}
 const bp=path.resolve(ROOT,String(args.baseline)),cp=path.resolve(ROOT,String(args.current)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,bp)||!inside(ROOT,cp)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({baseline:await read(bp),current:await read(cp)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_SCHEMA_COMPATIBILITY_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_SCHEMA_COMPATIBILITY_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});
