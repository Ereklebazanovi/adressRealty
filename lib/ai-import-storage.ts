import type {PackageFileIdentities,PreparedPackage} from "./ai-import-prepare";
import type {AiExtraction} from "./ai-import";
import type {PartOutcome} from "./ai-import-flow";
import type {AvailabilityUnit} from "./availability";

/** Paid evidence and original Files survive reloads on this broker's device.
 * IndexedDB handles PDFs without localStorage's small text quota. Originals
 * are written only on selection changes; each paid receipt is a small write.
 * No cloud collection, SDK secret, source upload or automatic resume exists.
 */
export type SavedImportWork={version:1;reads:Record<string,PartOutcome>;paid:number;unknown:number;approved:number;final:AiExtraction|null;files?:PackageFileIdentities};
export type SavedImportPackage={version:1;pkg:PreparedPackage;basis:AvailabilityUnit[]};
export type ImportHistory={key:string;name:string;paid:number;time:number};
let opening:Promise<IDBDatabase>|undefined;
const queues=new Map<string,Promise<void>>();
function database() {
  return opening??=new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open("adress-package-reads",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("sessions");
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>{opening=undefined;reject(new Error("ამ ბრაუზერში წაკითხულის შენარჩუნება ვერ მოხერხდა. შედეგები ღია გვერდზე რჩება; გვერდი არ დახუროთ."));};
  });
}
async function write(key:string,records:Record<string,unknown>) {
  const previous=queues.get(key)??Promise.resolve();
  const next=previous.catch(()=>{}).then(async()=>{
    const db=await database();
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("sessions","readwrite");
      for(const [suffix,value] of Object.entries(records))tx.objectStore("sessions").put(value,`${key}:${suffix}`);
      tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(new Error("წაკითხულის შენარჩუნება ვერ მოხერხდა. შედეგები ღია გვერდზე რჩება; გვერდი არ დახუროთ."));
    });
  });
  queues.set(key,next);try{await next;}finally{if(queues.get(key)===next)queues.delete(key);}
}
export const saveImportWork=(key:string,work:SavedImportWork)=>write(key,{work});
export const saveImportPackage=(key:string,pack:SavedImportPackage,work:SavedImportWork)=>write(key,{pack,work});
export async function readImportSession(key:string) {
  const db=await database();
  return await new Promise<{pack?:SavedImportPackage;work?:SavedImportWork}>((resolve,reject)=>{
    const tx=db.transaction("sessions","readonly"),store=tx.objectStore("sessions");
    const pack=store.get(`${key}:pack`),work=store.get(`${key}:work`);
    tx.oncomplete=()=>resolve({pack:pack.result?.version===1 ? pack.result : undefined,work:work.result?.version===1 ? work.result : undefined});
    tx.onerror=()=>reject(new Error("წინა წაკითხულის გახსნა ვერ მოხერხდა. ამ გვერდს ნუ დახურავთ."));
  });
}
export async function listImportHistory(key:string):Promise<ImportHistory[]> {
  const db=await database();
  return await new Promise((resolve,reject)=>{
    const tx=db.transaction("sessions","readonly"),request=tx.objectStore("sessions").get(`${key}:history`);
    tx.oncomplete=()=>resolve(request.result??[]);tx.onerror=()=>reject(new Error("წინა ფაილების სია ვერ გაიხსნა."));
  });
}
/** Starting another package is explicit; its paid evidence remains reopenable. */
export async function archiveImportSession(key:string,pack:SavedImportPackage,work:SavedImportWork) {
  const history=await listImportHistory(key),time=Date.now(),savedKey=`${key}:saved:${time}:${crypto.randomUUID()}`;
  await saveImportPackage(savedKey,pack,work);
  const next=[{key:savedKey,name:pack.pkg.files.map(f=>f.name).join(", "),paid:work.paid,time},...history];
  await write(key,{history:next});return next;
}
