import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { scanStaticProjects } from "../scripts/static-project-scan.mjs";

// These are synthetic build outputs, not client data. Both adapter layouts
// must keep the privacy gate effective, including its fail-closed inventory.
async function fixture(run: (root: string, vip: string) => Promise<void>) {
  const root=await mkdtemp(join(tmpdir(),"adress-static-scan-"));
  assert.match(relative(tmpdir(),root),/^adress-static-scan-[^/\\]+$/);
  try {
    await mkdir(join(root,".next/static"),{recursive:true});
    await writeFile(join(root,".next/static/app.js"),"safe");
    const vip=join(root,".next/server/app/en");
    await mkdir(vip,{recursive:true});await writeFile(join(vip,"vip.html"),"safe teaser");
    await run(root,vip);
  } finally { await rm(root,{recursive:true,force:true}); }
}
test("VIP privacy scan accepts HTML-only output but checks every emitted serialization",()=>fixture(async(root,vip)=>{
  assert.equal((await scanStaticProjects(root,["Private example"],["en"])).failures.length,0);
  await mkdir(join(vip,"vip.segments"));
  await writeFile(join(vip,"vip.segments/tree.segment.rsc"),"Private example");
  const result=await scanStaticProjects(root,["Private example"],["en"]);
  assert.equal(result.failures.length,1);assert.match(result.failures[0].file,/tree\.segment\.rsc$/);
}));
test("VIP privacy scan detects ordinary RSC, HTML and browser bundle leaks",()=>fixture(async(root,vip)=>{
  for(const path of [join(vip,"vip.rsc"),join(vip,"vip.html"),join(root,".next/static/app.js")]) await writeFile(path,"Private example");
  assert.equal((await scanStaticProjects(root,["Private example"],["en"])).failures.length,3);
}));
test("VIP privacy scan refuses missing public HTML rather than passing an empty inventory",()=>fixture(async(root,vip)=>{
  await rm(join(vip,"vip.html"));
  await assert.rejects(()=>scanStaticProjects(root,["Private example"],["en"]),/Missing public VIP HTML/);
}));
