import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** Compile and simulate synthetic writes only. No Firestore write, rules
 * release or model call. Owner OAuth credentials are never printed. */
const require = createRequire(import.meta.url);
const cli = join(process.env.APPDATA, 'npm/node_modules/firebase-tools/lib');
const auth = require(join(cli, 'auth.js')), scopes = require(join(cli, 'scopes.js'));
const account = auth.getAllAccounts().find(entry => entry.user.email === 'ebazanovi@gmail.com');
assert.ok(account?.tokens?.refresh_token, 'Owner Firebase login is missing');
let token;
try { token = await auth.getAccessToken(account.tokens.refresh_token, [scopes.CLOUD_PLATFORM, scopes.FIREBASE_PLATFORM, scopes.USERINFO_EMAIL, scopes.OPENID, scopes.EMAIL, scopes.CLOUD_PROJECTS_READONLY]); }
catch { throw new Error('Could not obtain owner access'); }
const access = { headers: { authorization: `Bearer ${token.access_token}`, 'content-type': 'application/json' } };
const project = JSON.parse(await readFile('.firebaserc', 'utf8')).projects.default;
const source = { files: [{ name: 'firestore.rules', content: await readFile('firestore.rules', 'utf8') }] };
const invoke = async payload => {
  const response = await fetch(`https://firebaserules.googleapis.com/v1/projects/${project}:test`, { method: 'POST', headers: access.headers, body: JSON.stringify(payload) });
  assert.ok(response.ok, `Rules API HTTP ${response.status}`);
  return response.json();
};
const compiled = await invoke({ source });
assert.ok(!(compiled.issues ?? []).some(issue => issue.severity === 'ERROR'), JSON.stringify(compiled.issues));
const uid = 'qa-price-office', time = '2026-10-13T10:00:00Z';
const data = { name: 'Synthetic project', developer: 'Developer', location: { ka: 'Georgia' }, status: 'construction', plans: [], visibility: 'public', updatedAt: time, updatedBy: uid };
const cases = [], labels = [];
for (const flag of [undefined, false, true, 'true', 1, null]) for (const method of ['create', 'update']) for (const admin of [true, false]) {
  const valid = flag === undefined || typeof flag === 'boolean';
  const value = { ...data, ...(flag !== undefined ? { pricesHidden: flag } : {}) };
  cases.push({ expectation: admin && valid ? 'ALLOW' : 'DENY', request: { path: '/databases/(default)/documents/projects/qa-price', method, auth: { uid, token: { admin } }, time, resource: { data: value } }, ...(method === 'update' ? { resource: { data } } : {}) });
  labels.push(`${method} flag=${JSON.stringify(flag) ?? 'absent'} admin=${admin}`);
}
const result = await invoke({ source, testSuite: { testCases: cases } });
assert.equal(result.testResults?.length, cases.length);
for (const [index, entry] of result.testResults.entries()) assert.equal(entry.state, 'SUCCESS', `${labels[index]}: ${JSON.stringify(entry)}`);
await mkdir('artifacts/qa', { recursive: true });
await writeFile('artifacts/qa/price-visibility-rules.json', JSON.stringify({ compiled, labels, result, liveWrites: 0, modelCalls: 0 }, null, 2));
console.log(`Rules compile and ${cases.length} simulations passed. No live writes.`);
