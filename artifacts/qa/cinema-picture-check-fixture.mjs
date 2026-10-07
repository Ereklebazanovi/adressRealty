import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import sharp from "sharp";
import { cutGeometry } from "../../lib/assistant-cuts.ts";
import { createProjectDraft } from "../../lib/project-draft.ts";
import { pictureCheckRequest } from "../../lib/assistant/picture-check-request.ts";

// Free counting fixture: thirty distinct local price-list crops and the five
// existing clean type photos, never private chat/model reasoning. Boxes are
// representative displayed-page fractions, not a paid quality verdict. The
// production counter substitutes each Files API part and reserves 6,000
// tokens for it; fixture file IDs therefore require no upload or paid read.
const root = "C:/Users/admin/Desktop/Cinema City/";
const files = ["Cinema City Price List.pdf", "Cinema City - Presentation - ENG.pdf"];
const boxes = [
  [.371,.367,.190,.170], [.370,.210,.196,.235], [.555,.115,.063,.315], [.607,.115,.084,.315], [.678,.115,.083,.315],
  [.768,.115,.151,.330], [.797,.368,.173,.180], [.797,.529,.173,.171], [.794,.690,.126,.237], [.743,.640,.074,.282],
  [.670,.640,.075,.282], [.608,.640,.074,.282], [.537,.640,.080,.282], [.370,.621,.200,.231], [.370,.529,.186,.170],
].map(([x,y,width,height]) => ({x,y,width,height}));
const areas = [56.1,77.2,39.5,55.6,39.2,102.2,56.2,56.2,83.7,39.3,38.3,55.6,39.5,77.2,56.1];
const plans = ["Petite-Studio", "Maison-One", "Maison-Two", "Grand-Maison", "Terrace-Maison"];
const planBoxes = [[.032,.162,.171,.740],[.225,.162,.171,.740],[.420,.162,.171,.740],[.614,.162,.171,.740],[.807,.162,.171,.740]]
  .map(([x,y,width,height]) => ({x,y,width,height}));
export async function cinemaPictureCheckFixture() {
  const now = Date.now(), loading = getDocument({data:new Uint8Array(readFileSync(root+files[0])), isEvalSupported:false, useSystemFonts:true}), pdf = await loading.promise;
  const sources = [1,2,15].map((page,i) => ({id:String(i+1).repeat(64), partId:`fixture-page-${i}`, name:files[i<2?0:1], origin:"drop", kind:"pdf", mediaType:"application/pdf",
    page, rows:i<2?15:0, fileId:`file_fixture_page_${i}`, hash:String(i+4).repeat(64), createdAt:now, pdfPage:true}));
  const cuts = [], jpegs = new Map(), dimensions = [], lengths = [];
  const add = async (source,input,bytes) => {
    const id=(cuts.length+1).toString(16).padStart(64,"0");
    const jpeg = await sharp(bytes).resize({width:768,height:768,fit:"inside",withoutEnlargement:true}).jpeg().toBuffer();
    const meta = await sharp(jpeg).metadata(); dimensions.push([meta.width,meta.height]); lengths.push(jpeg.length);
    cuts.push({id,toolId:`fixture-cut-${cuts.length}`,sourceId:source.id,sourcePartId:source.partId,name:source.name,page:source.page,
      input:{source_id:source.id,...input},publicId:`fixture/${id}`,deliveryType:"upload",uploadRequested:true,url:`https://res.cloudinary.com/fixture/image/upload/${id}.jpg`,status:"applied"});
    jpegs.set(id,jpeg);
  };
  try {
    for (let p=1;p<=2;p++) {
      const page=await pdf.getPage(p), base=page.getViewport({scale:1});
      for (let i=0;i<15;i++) {
        const box=boxes[i], g=cutGeometry(base.width,base.height,box,"drawing"), canvas=createCanvas(g.width,g.height);
        const context=canvas.getContext("2d");context.fillStyle="white";context.fillRect(0,0,g.width,g.height);
        await page.render({canvasContext:context,viewport:page.getViewport({scale:g.scale}),transform:[1,0,0,1,-g.left,-g.top],background:"white"}).promise;
        const number=String((p===1?401:801)+i);
        await add(sources[p-1],{purpose:"drawing",number,printed_label:number,areaSqm:areas[i],block:"",box},canvas.toBuffer("image/jpeg"));
      }
      page.cleanup();
    }
  } finally { await loading.destroy(); }
  for (const [i,name] of plans.entries()) await add(sources[2],{purpose:"plan",boardPlan:name.replaceAll("-"," "),box:planBoxes[i]},readFileSync(root+`type-photos-clean/${name}.jpg`));
  const draft=createProjectDraft({id:"count-fixture",ownerUid:"qa",slug:"count-fixture",now:new Date(now).toISOString()});
  const request=await pictureCheckRequest(cuts,sources,draft,{reviewImage:async cut=>({type:"image",source:{type:"base64",media_type:"image/jpeg",data:jpegs.get(cut.id).toString("base64")}})},AbortSignal.timeout(60000),now);
  return {request,cuts,sources,dimensions,lengths,totalBytes:lengths.reduce((a,b)=>a+b,0)};
}
