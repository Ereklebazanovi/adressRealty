import { LINK_BYTES, LINK_COPY, fileCap, type LinkFile } from "./assistant-links";

/** Downloads complete before becoming Files. A broken stream cannot leave a
 * truncated original available to PDF cuts; no model request is made here. */
export async function downloadLinkFile(response: Response, file: Pick<LinkFile,"name"|"mime"|"modified"|"size">, signal: AbortSignal, progress: (bytes: number) => void, remaining = LINK_BYTES) {
  if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error??LINK_COPY.changed);}
  if(!response.body)throw new Error(LINK_COPY.changed);
  const cap=Math.min(fileCap(file),remaining),reader=response.body.getReader(),chunks:BlobPart[]=[];let received=0;
  try{
    while(true){if(signal.aborted)throw new DOMException("Cancelled","AbortError");const {value,done}=await reader.read();if(done)break;received+=value.length;if(received>cap)throw new Error(LINK_COPY.total);chunks.push(new Uint8Array(value));progress(received);}
    if(!received||file.size!==null&&received!==file.size)throw new Error(LINK_COPY.changed);
    return new File(chunks,file.name,{type:file.mime==="application/vnd.google-apps.spreadsheet"?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":file.mime,lastModified:file.modified});
  }finally{await reader.cancel().catch(()=>{});}
}
