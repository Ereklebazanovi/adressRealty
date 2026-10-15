import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { LINK_COPY, ORIGINAL_BYTES, WORKBOOK_BYTES, parseGoogleLink, googleLinksIn, withoutGoogleLinks, selectionProblem, plainLinkError } from "../lib/assistant-links";
import { allowedGoogleURL, privateAddress, listGoogleLink, selectGoogleFiles, downloadGoogleFile, type GoogleIO } from "../lib/assistant/google-links";
import { handleGoogleLink } from "../lib/assistant/google-link-route";
import { downloadLinkFile } from "../lib/assistant-link-client";

/** The free Google contract is exercised at the production HTTP/stream boundary.
 * Mocks reject unsupported hosts and preserve real metadata, redirect and MIME
 * semantics. No inference, office write or real developer transfer runs here. */
const folderId="folder_public_123",fileId="file_public_123",sheetId="sheet_public_123",key="server-test-secret",uid="broker-one";
const stamp="2026-10-08T08:00:00.000Z",pdf=new TextEncoder().encode("%PDF-1.7\n"+"x".repeat(2048));
const meta=(overrides:object={})=>({id:fileId,name:"Price List.pdf",mimeType:"application/pdf",size:String(pdf.length),modifiedTime:stamp,version:"1",capabilities:{canDownload:true},...overrides});
function fixture(options:{ root?:object; children?:object[]; body?:Uint8Array; type?:string; status?:number; length?:string|null; redirect?:string; addresses?:string[]; pages?:object[][]; change?:object }={}){
  const requests:{url:string;init:RequestInit}[]=[];let page=0,cancelled=0;
  const io:GoogleIO={resolve:async()=> (options.addresses??["142.250.1.1"]).map(address=>({address})),fetch:async(input,init={})=>{
    const u=new URL(String(input));requests.push({url:u.href,init});assert.ok(["www.googleapis.com","drive.usercontent.google.com"].includes(u.hostname));assert.equal(init.redirect,"manual");assert.equal(init.cache,"no-store");assert.equal(new Headers(init.headers).has("authorization"),false);
    if(u.searchParams.has("alt")||u.pathname.endsWith("/export")||u.hostname==="drive.usercontent.google.com"){
      if(options.redirect&&u.hostname==="www.googleapis.com")return new Response(null,{status:302,headers:{location:options.redirect}});
      if(options.status)return new Response("private",{status:options.status});
      const bytes=options.body??pdf;let offset=0;
      const stream=new ReadableStream({pull(c){if(offset===bytes.length){c.close();return;}c.enqueue(bytes.slice(offset,offset+1024));offset=Math.min(offset+1024,bytes.length);},cancel(){cancelled++;}});
      return new Response(stream,{headers:{"content-type":options.type??"application/pdf",...(options.length===null?{}:{"content-length":options.length??String(bytes.length)})}});
    }
    if(u.pathname.endsWith("/files")){const list=options.pages?.[page++]??options.children??[];return Response.json({files:list,...(options.pages&&page<options.pages.length?{nextPageToken:"page-"+page}:{})});}
    return Response.json(options.change??options.root??meta());
  }};
  return {io,requests,get cancelled(){return cancelled;}};
}
async function selected(f:ReturnType<typeof fixture>,url="https://drive.google.com/file/d/"+fileId+"/view"){
  const listing=await listGoogleLink(url,uid,key,AbortSignal.timeout(10000),f.io);return {listing,selection:selectGoogleFiles(listing.files.filter(x=>!x.disabled).map(x=>x.ticket),uid,key)};
}
const request=(body:object,origin="http://localhost:3100")=>new Request("http://localhost:3100/api/admin/assistant/links",{method:"POST",headers:{origin,"content-type":"application/json",authorization:"Bearer mock"},body:JSON.stringify(body)});
describe("Google link parsing and display budgets",()=>{
  it("accepts only recognized HTTPS Google routes and preserves resource keys",()=>{
    assert.equal(parseGoogleLink("https://drive.google.com/drive/folders/"+folderId)?.kind,"folder");
    assert.equal(parseGoogleLink("https://drive.google.com/drive/u/0/folders/"+folderId)?.id,folderId);
    assert.equal(parseGoogleLink("https://docs.google.com/spreadsheets/d/"+sheetId+"/edit#gid=0")?.kind,"sheet");
    assert.equal(parseGoogleLink("https://drive.google.com/open?id="+fileId+"&resourcekey=resource_key_123")?.resourceKey,"resource_key_123");
    for(const s of ["http://drive.google.com/file/d/"+fileId,"https://drive.google.com.evil.test/file/d/"+fileId,"https://user@drive.google.com/file/d/"+fileId,"https://drive.google.com:444/file/d/"+fileId,"https://drive.google.com/not-a-file", "https://flat.show/test"])assert.equal(parseGoogleLink(s),null);
  });
  it("removes consumed Google links without changing surrounding text or other URLs",()=>{
    const link="https://drive.google.com/file/d/"+fileId+"/view";
    assert.deepEqual(googleLinksIn("read "+link+", "+link),[link]);assert.equal(withoutGoogleLinks("read "+link+" please"),"read  please");assert.equal(withoutGoogleLinks("https://flat.show/test"),"https://flat.show/test");
  });
  it("refuses 61 files, above 160 MiB, and budgets unknown Sheets at 8 MiB",()=>{
    const f={name:"a.pdf",mime:"application/pdf",size:1};assert.equal(selectionProblem(Array(61).fill(f)),LINK_COPY.total);assert.equal(selectionProblem([{...f,size:ORIGINAL_BYTES},{...f,size:ORIGINAL_BYTES},{...f,size:1}]),LINK_COPY.total);
    assert.equal(selectionProblem(Array(21).fill({name:"a.xlsx",mime:"application/vnd.google-apps.spreadsheet",size:null})),LINK_COPY.total);
  });
});
describe("Google route authorization and setup",()=>{
  it("never shows browser or upstream diagnostics to the office",()=>{
    assert.equal(plainLinkError(new TypeError("Failed to fetch")),LINK_COPY.temporary);
    assert.equal(plainLinkError(new SyntaxError("Unexpected token '<'")),LINK_COPY.temporary);
    assert.equal(plainLinkError(new Error(LINK_COPY.setup)),LINK_COPY.setup);
  });
  it("authenticates before setup or any upstream work",async()=>{
    const f=fixture();const response=await handleGoogleLink(request({action:"list",url:"bad"}),{verify:async()=>({ok:false,status:401}),key:"",io:f.io});assert.equal(response.status,401);assert.equal(f.requests.length,0);
  });
  it("gives plain setup copy when the server key is missing",async()=>{
    const f=fixture(),r=await handleGoogleLink(request({action:"list",url:"https://drive.google.com/file/d/"+fileId}),{verify:async()=>({ok:true,uid}),key:"",io:f.io});assert.equal(r.status,503);assert.equal((await r.json()).error,LINK_COPY.setup);assert.equal(f.requests.length,0);
  });
  it("refuses cross-origin requests and oversized metadata",async()=>{
    for(const r of [request({action:"list"},"https://evil.test"),request({action:"list",url:"x".repeat(100001)})]){
      const f=fixture(),response=await handleGoogleLink(r,{verify:async()=>({ok:true,uid}),key,io:f.io});assert.ok([403,413].includes(response.status));assert.equal(f.requests.length,0);
    }
  });
});
describe("Google listing and owner-sealed selections",()=>{
  it("lists root plus one level, paginates, and disables large brochures/videos/shortcuts",async()=>{
    const sub="subfolder_public_123",f=fixture({root:meta({id:folderId,name:"Cinema City",mimeType:"application/vnd.google-apps.folder",size:undefined}),pages:[[meta(),meta({id:sub,name:"Presentation",mimeType:"application/vnd.google-apps.folder",size:undefined})],[meta({id:"large_brochure_123",name:"Brochure.pdf",size:String(90_000_000)}),meta({id:"video_public_123",name:"film.mp4",mimeType:"video/mp4"}),meta({id:"contract_public_123",name:"Contract.pdf"}),meta({id:"shortcut_public_123",name:"Shortcut",mimeType:"application/vnd.google-apps.shortcut"})]]});
    const listing=await listGoogleLink("https://drive.google.com/drive/folders/"+folderId,uid,key,AbortSignal.timeout(10000),f.io);
    assert.ok(listing.files.find(f=>f.name==="Brochure.pdf")?.disabled===LINK_COPY.large);assert.equal(listing.files.find(f=>f.name==="film.mp4")?.selected,false);assert.equal(listing.files.find(f=>f.name==="Contract.pdf")?.selected,false);assert.ok(listing.files.find(f=>f.name==="Shortcut")?.disabled);
  });
  it("names an extensionless Drive PDF by its type and downloads it under that name",async()=>{
    const f=fixture({root:meta({name:"Commercial Proposal, TB Downtown"})}),{listing,selection}=await selected(f);
    assert.equal(listing.files[0].name,"Commercial Proposal, TB Downtown.pdf");assert.equal(listing.files[0].disabled,undefined);
    const r=await downloadGoogleFile(selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),f.io);const original=await downloadLinkFile(r,listing.files[0],AbortSignal.timeout(10000),()=>{});assert.equal(original.name,"Commercial Proposal, TB Downtown.pdf");
    const unknown=fixture({root:meta({name:"Notes",mimeType:"application/msword"})}),l=await listGoogleLink("https://drive.google.com/file/d/"+fileId,uid,key,AbortSignal.timeout(10000),unknown.io);assert.equal(l.files[0].disabled,LINK_COPY.unsupported);
  });
  it("lists an OLD folder's files unchecked, without catching words like Golden",async()=>{
    // Answers by parent: the shared fixture pages one listing, not a folder tree.
    const folder=(id:string,name:string)=>meta({id,name,mimeType:"application/vnd.google-apps.folder",size:undefined}),tree:Record<string,object[]>={[folderId]:[meta({id:"current_price_123",name:"Commercial Proposal"}),folder("old_price_folder_123","OLD price"),folder("golden_folder_1234","Golden Tower")],old_price_folder_123:[meta({id:"old_price_list_123",name:"Price List - ENG.pdf"})],golden_folder_1234:[meta({id:"golden_list_1234",name:"Golden.pdf"})]};
    const f={io:{resolve:async()=>[{address:"142.250.1.1"}],fetch:async(input:RequestInfo|URL)=>{const u=new URL(String(input));return u.pathname.endsWith("/files")?Response.json({files:tree[u.searchParams.get("q")!.split("'")[1]]}):Response.json(folder(folderId,"Pricelist"));}} as GoogleIO};
    const listing=await listGoogleLink("https://drive.google.com/drive/folders/"+folderId,uid,key,AbortSignal.timeout(10000),f.io),by=(name:string)=>listing.files.find(f=>f.name===name);
    assert.equal(by("Commercial Proposal.pdf")?.selected,true);assert.equal(by("Price List - ENG.pdf")?.selected,false);assert.equal(by("Price List - ENG.pdf")?.disabled,undefined);assert.equal(by("Golden.pdf")?.selected,true);
  });
  it("lists two folder levels, points deeper, and starts a whole project folder unchecked",async()=>{
    const folder=(id:string,name:string)=>meta({id,name,mimeType:"application/vnd.google-apps.folder",size:undefined}),pdfs=(prefix:string,n:number,size=String(30_000_000))=>Array.from({length:n},(_,i)=>meta({id:prefix+"_file_"+String(i).padStart(4,"0"),name:prefix+i+".pdf",size}));
    const tree:Record<string,object[]>={[folderId]:[folder("photos_folder_123","Photos"),folder("price_folder_1234","Pricelist")],photos_folder_123:[folder("exterior_folder_1","exterior")],exterior_folder_1:[...pdfs("render",8),folder("deep_folder_12345","raw")],price_folder_1234:pdfs("price",1,"1000")};
    const io={resolve:async()=>[{address:"142.250.1.1"}],fetch:async(input:RequestInfo|URL)=>{const u=new URL(String(input));return u.pathname.endsWith("/files")?Response.json({files:tree[u.searchParams.get("q")!.split("'")[1]]??[]}):Response.json(folder(folderId,"Downtown"));}} as GoogleIO;
    const listing=await listGoogleLink("https://drive.google.com/drive/folders/"+folderId,uid,key,AbortSignal.timeout(10000),io);
    assert.equal(listing.files.filter(f=>f.folder==="exterior_folder_1").length,8);assert.deepEqual(listing.folders.find(f=>f.id==="exterior_folder_1"),{id:"exterior_folder_1",name:"Photos / exterior",deeper:false});
    assert.deepEqual(listing.folders.find(f=>f.id==="deep_folder_12345"),{id:"deep_folder_12345",name:"Photos / exterior / raw",deeper:true});
    // 8 x 30 MB preselected would exceed 160 MB: nothing starts checked.
    assert.equal(listing.files.some(f=>f.selected),false);assert.equal(listing.files.some(f=>f.disabled),false);
    tree.exterior_folder_1=pdfs("render",2);const small=await listGoogleLink("https://drive.google.com/drive/folders/"+folderId,uid,key,AbortSignal.timeout(10000),io);assert.equal(small.files.every(f=>f.selected),true);
  });
  it("refuses incomplete oversized listings",async()=>{
    const f=fixture({root:meta({id:folderId,mimeType:"application/vnd.google-apps.folder"}),children:Array.from({length:501},(_,i)=>meta({id:"public_file_"+i}))});await assert.rejects(listGoogleLink("https://drive.google.com/drive/folders/"+folderId,uid,key,AbortSignal.timeout(10000),f.io));
  });
  it("binds tickets to owner, expiry, exact selection and untampered metadata",async()=>{
    const f=fixture(),{listing,selection}=await selected(f);
    assert.throws(()=>selectGoogleFiles([listing.files[0].ticket],"other-broker",key),/./);assert.throws(()=>selectGoogleFiles([listing.files[0].ticket+"x"],uid,key));assert.throws(()=>selectGoogleFiles([listing.files[0].ticket],uid,key,Date.now()+610000));assert.throws(()=>selectGoogleFiles([listing.files[0].ticket,listing.files[0].ticket],uid,key));
    await assert.rejects(downloadGoogleFile(selection.ticket,"different_file_123",uid,key,AbortSignal.timeout(10000),f.io));await assert.rejects(downloadGoogleFile(selection.ticket,fileId,"other-broker",key,AbortSignal.timeout(10000),f.io));
  });
});
describe("Manual redirects and transit streams",()=>{
  it("refuses unsafe hosts, protocols, credentials, ports and private addresses",()=>{
    for(const u of ["http://www.googleapis.com/x","https://user@www.googleapis.com/x","https://www.googleapis.com:444/x","https://evil.test/x","https://127.0.0.1/x","https://[::1]/x","https://drive.google.com.evil.test/x"])assert.throws(()=>allowedGoogleURL(u));
    for(const a of ["127.0.0.1","10.0.0.1","172.16.0.1","192.168.1.1","169.254.169.254","::1","fc00::1","fe80::1","::ffff:7f00:1"])assert.equal(privateAddress(a),true,a);
    assert.equal(privateAddress("142.250.1.1"),false);assert.equal(privateAddress("2607:f8b0:4000::1"),false);
  });
  it("validates redirects and does not forward the API key off the API host",async()=>{
    const f=fixture({redirect:"https://drive.usercontent.google.com/download"}),{selection}=await selected(f);const r=await downloadGoogleFile(selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),f.io);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),pdf);
    assert.equal(new Headers(f.requests.at(-1)!.init.headers).has("X-Goog-Api-Key"),false);
    for(const address of ["10.0.0.1","::1"]){const bad=fixture({redirect:"https://drive.usercontent.google.com/download",addresses:[address]}),s=await selected(bad);await assert.rejects(downloadGoogleFile(s.selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),bad.io));}
  });
  it("streams originals larger than Vercel's buffered limit without base64",async()=>{
    const bytes=new Uint8Array(19_000_000);bytes.set(new TextEncoder().encode("%PDF-1.7\n"));const f=fixture({root:meta({size:String(bytes.length)}),body:bytes}),{selection}=await selected(f);
    const response=await downloadGoogleFile(selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),f.io);assert.equal(response.headers.get("cache-control"),"no-store");assert.equal((await response.arrayBuffer()).byteLength,bytes.length);
  });
  it("checks MIME, signature, content-length, streamed cap and changed versions",async()=>{
    for(const options of [{type:"text/html"},{body:new TextEncoder().encode("<html>login</html>".repeat(300)),length:null},{length:String(ORIGINAL_BYTES+1)}]){
      const f=fixture(options),{selection}=await selected(f);await assert.rejects(downloadGoogleFile(selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),f.io));assert.ok(f.cancelled>0);
    }
    const f=fixture(),s=await selected(f),changed=fixture({change:meta({version:"2"})});await assert.rejects(downloadGoogleFile(s.selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),changed.io));
    const truncated=fixture({length:null,body:pdf.slice(0,1000)}),t=await selected(truncated);const r=await downloadGoogleFile(t.selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),truncated.io);await assert.rejects(r.arrayBuffer());
    const huge=fixture({root:meta({size:String(ORIGINAL_BYTES)}),body:new Uint8Array(ORIGINAL_BYTES+1),length:null});huge.io.fetch=async()=>new Response(new ReadableStream({start(c){const head=new Uint8Array(512);head.set(new TextEncoder().encode("%PDF-1.7"));c.enqueue(head);c.enqueue(new Uint8Array(ORIGINAL_BYTES));c.close();}}),{headers:{"content-type":"application/pdf"}});
    const r2=await downloadGoogleFile(s.selection.ticket,fileId,uid,key,AbortSignal.timeout(10000),{...f.io,fetch:async(input,init)=>String(input).includes("alt=media")?huge.io.fetch(input,init):f.io.fetch(input,init)});await assert.rejects(r2.arrayBuffer());
  });
  it("names Google's own refusals instead of blaming sharing",async()=>{
    // Emin, 2026-10-15: a shared price sheet Google would not export read "change sharing".
    for(const [reason,copy] of [["exportSizeLimitExceeded",LINK_COPY.exportLarge],["cannotDownloadFile",LINK_COPY.noDownload],["notFound",LINK_COPY.private]] as const){
      const f=fixture({root:meta({id:sheetId,name:"Prices",mimeType:"application/vnd.google-apps.spreadsheet",size:undefined})}),{selection}=await selected(f,"https://docs.google.com/spreadsheets/d/"+sheetId+"/edit");
      const io:GoogleIO={...f.io,fetch:async(input,init)=>String(input).includes("/export")?Response.json({error:{errors:[{reason}],code:403}},{status:reason==="notFound"?404:403}):f.io.fetch(input,init)};
      await assert.rejects(downloadGoogleFile(selection.ticket,sheetId,uid,key,AbortSignal.timeout(10000),io),{message:copy});
    }
  });
  it("exports Sheets as bounded xlsx and assembles a stable browser File",async()=>{
    const bytes=new Uint8Array([80,75,3,4,1,2,3,4]),f=fixture({root:meta({id:sheetId,name:"Prices",mimeType:"application/vnd.google-apps.spreadsheet",size:undefined}),body:bytes,type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),{listing,selection}=await selected(f,"https://docs.google.com/spreadsheets/d/"+sheetId+"/edit");
    const r=await downloadGoogleFile(selection.ticket,sheetId,uid,key,AbortSignal.timeout(10000),f.io);const original=await downloadLinkFile(r,listing.files[0],AbortSignal.timeout(10000),()=>{});assert.equal(original.name,"Prices.xlsx");assert.equal(original.lastModified,Date.parse(stamp));assert.deepEqual(new Uint8Array(await original.arrayBuffer()),bytes);assert.ok(f.requests.some(r=>r.url.includes("/export?mimeType=")));assert.ok(WORKBOOK_BYTES<ORIGINAL_BYTES);
  });
  it("refuses a Sheet version change even with unchanged modifiedTime",async()=>{
    // The real public quickstart Sheet advanced version without changing its
    // old modifiedTime. Preserve this refusal rather than exporting stale picks.
    const sheet=meta({id:sheetId,name:"Prices",mimeType:"application/vnd.google-apps.spreadsheet",size:undefined});
    const f=fixture({root:sheet}),{selection}=await selected(f,"https://docs.google.com/spreadsheets/d/"+sheetId+"/edit");
    const changed=fixture({root:{...sheet,version:"2"}});
    await assert.rejects(downloadGoogleFile(selection.ticket,sheetId,uid,key,AbortSignal.timeout(10000),changed.io),{message:LINK_COPY.changed});
    assert.equal(changed.requests.length,1);
  });
  it("cancels upstream and refuses partial browser originals",async()=>{
    const f=fixture(),{selection}=await selected(f),controller=new AbortController();const r=await downloadGoogleFile(selection.ticket,fileId,uid,key,controller.signal,f.io);const reader=r.body!.getReader();await reader.read();await reader.cancel();assert.ok(f.cancelled>0);
    const cancelled=new AbortController();cancelled.abort();await assert.rejects(downloadLinkFile(new Response(pdf),{name:"x.pdf",mime:"application/pdf",size:pdf.length,modified:0},cancelled.signal,()=>{}));
  });
  it("private/missing links return only the plain sharing line",async()=>{
    const io={...fixture().io,fetch:async()=>new Response("secret upstream detail",{status:404})};const r=await handleGoogleLink(request({action:"list",url:"https://drive.google.com/file/d/"+fileId}),{verify:async()=>({ok:true,uid}),key,io});assert.equal((await r.json()).error,LINK_COPY.private);
  });
});
