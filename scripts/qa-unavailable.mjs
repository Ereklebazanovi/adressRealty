import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, unlink, rmdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { availabilityRows } from '../lib/availability.ts';
import { parseProjectDoc } from '../lib/projects.ts';
import { decodeFields } from '../lib/firebase/projects-read.ts';

/** Actual UI components on an ephemeral local route, never a shipped QA
 * mode. Run with a separate next dev on port 3211. Every browser service is
 * mocked, saves are refused, and the route is removed even after failure. */
const prefix=process.env.ASSISTANT_STATUS_QA_PREFIX??'founder-part-4';assert.match(prefix,/^[a-z0-9-]+$/);
const base='http://localhost:3211',dir='app/[locale]/founder-status-qa',path=dir+'/page.tsx',out='artifacts/qa';
const fixture=JSON.parse(await readFile('tests/fixtures/project-drafts/tbilisi-acres.json','utf8'));
const project=parseProjectDoc('unavailable-qa',decodeFields(fixture.projects.fields));
project.name='Status QA';project.image='/logo1.png';project.gallery=[];project.layoutImages=[];project.motion=null;
project.plans=[];
const statuses=['available','reserved','sold','unavailable'];
const units=statuses.map((status,i)=>({block:'A',floor:4,number:String(406+i),plan:'Studio',areaSqm:i===0?60:10+i,priceUsd:i===0?120000:1,status,views:[]}));
const sheets=[{name:'NEXT',hidden:false,rows:availabilityRows(units),dates:[],colouredRows:[]}];
const source=`"use client";
import { useState } from "react";
import { AvailabilityBoard } from "@/components/project/availability-board";
import { FloorPlans } from "@/components/project/floor-plans";
import { SelectionView } from "@/components/selection/selection-view";
import { AvailabilityDirectEdit } from "@/components/admin/availability-direct-edit";
import { AvailabilityImport } from "@/components/admin/availability-import";
import { AssistantReview } from "@/components/admin/assistant-review";
import { AuthProvider } from "@/components/admin/auth-provider";
import { toProject } from "@/lib/projects";
import { projectWithBoard } from "@/lib/project-board";
import { createProjectDraft } from "@/lib/project-draft";
import { chooseSheet } from "@/lib/availability-import";
import { resolveItems } from "@/lib/selections";
import type { AvailabilityUnit } from "@/lib/availability";
const doc=${JSON.stringify(project)};
const units=${JSON.stringify(units)} as AvailabilityUnit[];
const board={units,updatedAt:null};
const project=toProject(projectWithBoard(doc,board));
const notReleased=toProject(projectWithBoard(doc,{...board,units:units.map(u=>({...u,status:"unavailable"}))}));
const sheets=${JSON.stringify(sheets)}.map(s=>({...s,dates:new Set<string>(),colouredRows:new Set<number>()}));
const items=resolveItems({items:[{projectSlug:project.slug,planId:notReleased.plans[0].id,note:"",snapshot:{projectName:project.name,planName:"Studio",areaSqm:60,priceFromUsd:120000}}]},[notReleased]);
const draft={...createProjectDraft({id:"qa",ownerUid:"qa-broker",slug:project.slug,now:"2026-10-08T10:00:00Z"}),project:doc,units};
const refuse=()=>{throw Error("QA refuses every write");};
export default function Page(){const [tab,setTab]=useState("board");return <AuthProvider><main className="mx-auto w-full max-w-7xl p-5 sm:p-8">
<nav className="mb-8 flex flex-wrap gap-2">{["board","plans","selection","editor","import","assistant"].map(t=><button key={t} onClick={()=>setTab(t)} className="rounded-lg border border-rule px-3 py-2">{t}</button>)}</nav>
{tab==="board"&&<section aria-label="QA board"><p className="mb-6">From: \${project.priceUsd}; area: {project.minAreaSqm} m²</p><AvailabilityBoard project={project} availability={board}/></section>}
{tab==="plans"&&<section aria-label="QA plans"><p className="mb-6">From: \${notReleased.priceUsd}; area: {notReleased.minAreaSqm} m²</p><FloorPlans project={notReleased} activeIndex={-1} onSelect={refuse}/></section>}
{tab==="selection"&&<SelectionView id="QaSelection1" recipientName="" intro="" prepared={null} updated={null} items={items}/>}
{tab==="editor"&&<AvailabilityDirectEdit slug={project.slug} board={{units,fileName:"NEXT.xlsx",updatedAt:null}} onChanged={refuse}/>}
{tab==="import"&&<AvailabilityImport current={[]} initialInput={{name:"NEXT.xlsx",sheets,choices:sheets.map(s=>chooseSheet(s)),basis:[]}} startReviewing onApply={async()=>refuse()}/>}
{tab==="assistant"&&<div className="admin-ui h-[850px] max-w-xl"><AssistantReview draft={draft} busy={false} closed={false} published={false} bad={{}} onBad={refuse} onConfirm={refuse} onDrawing={refuse} onConfigure={refuse} onRemove={refuse} onRecut={refuse} onDrawings={refuse} onAnswer={refuse}/></div>}
</main></AuthProvider>;}
`;
await assert.rejects(readFile(path),e=>e.code==='ENOENT');await mkdir(dir,{recursive:true});await writeFile(path,source);
const errors=[],screens=[];let browser,page;
try {
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());
  if(u.origin===base){if(u.pathname.startsWith('/api/')&&req.method()!=='GET')throw Error('Forbidden live write '+u.pathname);return route.continue();}
  if(u.hostname==='identitytoolkit.googleapis.com')return route.fulfill({contentType:'application/json',body:'{"users":[]}'});
  throw Error('Unexpected browser network '+u.hostname);
 });
 page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/ka/founder-status-qa');await page.getByRole('button',{name:'board',exact:true}).waitFor();
 await page.addStyleTag({content:'nextjs-portal{display:none}'});
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:1000});
  async function shot(name){const filename=prefix+'-'+name+'-'+width+'.png';await page.screenshot({path:out+'/'+filename,fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screens.push(filename);}
  await page.getByRole('button',{name:'board',exact:true}).click();
  const board=page.getByRole('region',{name:'QA board'});await board.getByText('From: $120000; area: 60 m²',{exact:true}).waitFor();
  assert.equal(await board.getByRole('button',{name:/ბინა \d+,/}).count(),4);
  await board.getByRole('button',{name:'ბინა 409, სართული 4, მიუწვდომელი',exact:true}).click();
  await board.getByRole('heading',{name:'ბინა 409',exact:true}).waitFor();
  assert.equal(await board.getByText('$1',{exact:true}).count(),0);assert.equal(await board.locator('.line-through').filter({hasText:'409'}).count(),0);
  await shot('board');
  await board.getByRole('button',{name:'მიუწვდომელი 1',exact:true}).click();
  assert.equal(await board.getByRole('button',{name:/ბინა \d+,/}).count(),1);await shot('filter');
  await board.getByRole('button',{name:'მხოლოდ თავისუფალი',exact:true}).click();assert.equal(await board.getByRole('button',{name:/ბინა \d+,/}).count(),1);assert.equal(await board.getByRole('button',{name:/ბინა 409,/}).count(),0);
  await page.getByRole('button',{name:'plans',exact:true}).click();await page.getByRole('region',{name:'QA plans'}).getByText('From: $0; area: 0 m²',{exact:true}).waitFor();
  await page.getByText('ამჟამად თავისუფალი არ არის',{exact:true}).waitFor();assert.equal(await page.getByText('გაყიდულია',{exact:true}).count(),0);
  assert.ok(decodeURIComponent(await page.getByRole('link',{name:'მსგავსი ბინის მოთხოვნა'}).getAttribute('href')).includes('ამჟამად თავისუფალი არ არის'));await shot('plans');
  await page.getByRole('button',{name:'selection',exact:true}).click();assert.equal(await page.getByText('გაყიდულია',{exact:true}).count(),0);await page.getByText('ამჟამად თავისუფალი არ არის',{exact:true}).first().waitFor();await shot('selection');
  await page.getByRole('button',{name:'editor',exact:true}).click();await page.getByRole('button',{name:'ბინა A 409, მიუწვდომელი',exact:true}).click();
  assert.equal(await page.getByRole('combobox').filter({has:page.getByRole('option',{name:'მიუწვდომელი',exact:true})}).inputValue(),'unavailable');await shot('editor');
  await page.getByRole('button',{name:'import',exact:true}).click();await page.getByText(/1 მიუწვდომელი/).waitFor();await shot('import');
  await page.getByRole('button',{name:'assistant',exact:true}).click();const review=page.getByLabel('პროექტის შემოწმება');await review.getByText('მიუწვდომელი',{exact:true}).first().waitFor();await shot('assistant');
 }
 assert.deepEqual(errors,[]);const result={screens,assertions:['four separate labels/counts','unavailable dashed without strike or public price','all-status legend filters and only available','from price/area ignores cheaper unreleased stock','all unreleased headline is zero','plans and selection never say sold','editor fourth choice','Excel review and assistant counts'],modelCalls:0,liveWrites:0};
 console.log(JSON.stringify(result,null,2));await writeFile(out+'/'+prefix+'-browser.json',JSON.stringify(result,null,2)+'\n');
} catch(error){if(page)console.log(JSON.stringify({body:await page.locator("body").innerText(),errors},null,2));throw error;} finally {if(browser)await browser.close();await unlink(path);await rmdir(dir);}
