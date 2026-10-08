import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { liveAccess } from '../artifacts/tbilisi-acres/live-access.mjs';
import { createProjectDraft } from '../lib/project-draft.ts';

/** Rules :test only simulates these synthetic documents. It neither writes
 * test data nor changes a rules release, and prints no credential. */
const access=await liveAccess(),project=access.base.match(/projects\/([^/]+)/)[1];
const source={files:[{name:'firestore.rules',content:await readFile('firestore.rules','utf8')}]};
const invoke=async payload=>{const response=await fetch(`https://firebaserules.googleapis.com/v1/projects/${project}:test`,{method:'POST',headers:access.headers,body:JSON.stringify(payload)});const body=await response.json();assert.ok(response.ok,'Rules API HTTP '+response.status);return body;};
const output=[],log=line=>{output.push(line);console.log(line);};
const compiled=await invoke({source});log('Rules API compile: '+JSON.stringify(compiled));assert.ok(!(compiled.issues??[]).some(i=>i.severity==='ERROR'));
const time='2026-10-08T18:00:00Z',uid='qa-status-owner';
const unit={block:'A',number:'406',floor:4,plan:'Studio',areaSqm:40,priceUsd:80000,status:'unavailable',views:[]};
const draft=createProjectDraft({id:'qa-status',ownerUid:uid,slug:'qa-status',now:time});draft.units=[unit];
const data={units:[unit],fileName:'NEXT.xlsx',updatedAt:time,updatedBy:uid};
const cases=[],labels=[];
for(const [collection,value] of [['availability',data],['projectDrafts',draft]])for(const method of ['create','update'])for(const admin of [true,false]){
 const request={path:`/databases/(default)/documents/${collection}/qa-status`,method,auth:{uid,token:{admin}},time,resource:{data:value}};
 cases.push({expectation:admin?'ALLOW':'DENY',request,...(method==='update'?{resource:{data:value}}:{})});labels.push(`${collection} ${method} ${admin?'office ALLOW':'non-office DENY'}`);
}
const result=await invoke({source,testSuite:{testCases:cases}});assert.equal(result.testResults?.length,cases.length);
for(const [i,r] of result.testResults.entries()){log(labels[i]+': '+r.state);if(r.state!=='SUCCESS')log(JSON.stringify(r));assert.equal(r.state,'SUCCESS');}
log('unavailable rules simulations: 8 passed; unchanged rules accept the fourth status; no live writes or deployment.');
await writeFile('artifacts/qa/founder-part-4-rules.txt',output.join('\n')+'\n');
