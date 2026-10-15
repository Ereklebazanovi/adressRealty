import { mkdir, writeFile } from 'node:fs/promises';
import { requestFor, sdkModel } from '../lib/assistant/model.ts';
/** Free count_tokens preflight only. No generation, originals, conversation
 * text, uploads or database access; never retry a paid request here. */
process.loadEnvFile('.env.local');
const request = requestFor([{ role: 'user', content: 'Tool schema acceptance check.' }]);
const tokens = await sdkModel().count(request, AbortSignal.timeout(45000));
const report = { at: new Date().toISOString(), acceptedTools: request.tools.length, inputTokens: tokens, paidCalls: 0, liveWrites: 0, uploads: 0 };
await mkdir('artifacts/qa', { recursive: true });
await writeFile('artifacts/qa/flatshow-schema-check.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
