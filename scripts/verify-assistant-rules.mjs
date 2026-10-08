import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { liveAccess } from '../artifacts/tbilisi-acres/live-access.mjs';
/** Read the released source; no database reads or writes are needed. */
const access=await liveAccess(),project=access.base.match(/projects\/([^/]+)/)[1];
const get=async url=>{const r=await fetch(url,{headers:access.headers});assert.ok(r.ok,'Rules read HTTP '+r.status);return r.json();};
const release=await get('https://firebaserules.googleapis.com/v1/projects/'+project+'/releases/cloud.firestore');
const ruleset=await get('https://firebaserules.googleapis.com/v1/'+release.rulesetName),local=await readFile('firestore.rules','utf8');
assert.equal(ruleset.source.files.find(f=>f.name==='firestore.rules').content,local);
const output='Live rules equal firestore.rules byte-for-byte.\nRelease: '+release.rulesetName+'\nSHA-256: '+createHash('sha256').update(local).digest('hex')+'\nNo project, board or draft writes.\n';console.log(output);await writeFile(process.argv[2]??'artifacts/qa/founder-part-1-rules-live.txt',output);
