import "server-only";
import { LINK_COPY } from "../assistant-links";
import { LinkError, listAttachmentLinks, selectGoogleFiles, downloadGoogleFile, type GoogleIO } from "./google-links";

/** Authentication and same-origin checks precede original access. Dependency
 * injection lets mocks exercise this exact HTTP boundary, without bypass auth
 * in the deployed route or adding any Firestore write. */
export type LinkRouteDependencies = { verify: (request: Request) => Promise<{ ok: true; uid: string } | { ok: false; status: number }>; key: string; io?: GoogleIO };
export async function handleGoogleLink(request: Request, deps: LinkRouteDependencies) {
  const json = (body: unknown, status = 200) => Response.json(body,{status,headers:{"cache-control":"no-store"}});
  try {
    const admin = await deps.verify(request); if(!admin.ok)return json({error:LINK_COPY.auth},admin.status);
    if(request.headers.get("origin")!==new URL(request.url).origin)return json({error:LINK_COPY.auth},403);
    if(!deps.key.trim())return json({error:LINK_COPY.setup},503);
    if(!request.headers.get("content-type")?.startsWith("application/json"))return json({error:LINK_COPY.changed},400);
    if(Number(request.headers.get("content-length")??0)>100_000)return json({error:LINK_COPY.total},413);
    // Enforce even when content-length was omitted; the body is metadata only.
    const reader=request.body?.getReader();if(!reader)return json({error:LINK_COPY.changed},400);
    let bytes=0,text="";const decoder=new TextDecoder();
    try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>100_000)throw new LinkError(LINK_COPY.total,413);text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
    const body=JSON.parse(text),signal=AbortSignal.any([request.signal,AbortSignal.timeout(240_000)]);
    if(body.action==="list") {
      const urls = Array.isArray(body.urls) ? body.urls : typeof body.url === "string" ? [body.url] : [];
      return json(await listAttachmentLinks(urls,admin.uid,deps.key,signal,deps.io));
    }
    if(body.action==="select")return json(selectGoogleFiles(body.tickets,admin.uid,deps.key));
    if(body.action==="download")return await downloadGoogleFile(body.ticket,body.id,admin.uid,deps.key,signal,deps.io);
    return json({error:LINK_COPY.changed},400);
  }catch(error){return json({error:error instanceof LinkError?error.message:LINK_COPY.temporary},error instanceof LinkError?error.status:503);}
}
