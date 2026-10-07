// Local calculation from the completed real token count. No API or private
// conversation content: only the recorded cache-token total enters this quote.
import { writeFileSync } from 'node:fs';
const tokens=181933,cachedTokens=77225,output=[];
const print=s=>{output.push(s);console.log(s);};
print('Corrected Cinema City estimate: real counted synthetic 35-image request 181933 reserved input tokens; recorded prior cache usage 74324 + 2901 = 77225 tokens.');
for(const [label,cached] of [['warm',cachedTokens],['cold',0]]){
  const input=Math.ceil(cached*.2+Math.ceil((tokens-cached)*1.15)*8);
  print(`${label}: buffered input/cache-write upper estimate $${(input/1e6).toFixed(6)}; with minimum 1024 output tokens $${((input+20480)/1e6).toFixed(6)}; with full 16000 output tokens $${((input+320000)/1e6).toFixed(6)}; REFUSED by $0.50 cap before inference.`);
}
print('The earlier counted-prefix warm illustration assumed 146936 cached tokens; it is superseded by this recorded-cache estimate. No new API or paid inference calls.');
writeFileSync('artifacts/qa/stage-2e-estimate.txt',output.join('\n')+'\n');
