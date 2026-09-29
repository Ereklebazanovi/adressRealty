import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { getDb } from "./app";
import { COLLECTIONS } from "./collections";
import type { AvailabilityUnit } from "../availability";
import { newProjectProblems } from "../project-onboarding";
import { parseProjectDoc, type ProjectDoc } from "../projects";
import { projectWithBoard } from "../project-board";

/**
 * A new page and its board become visible together. A two-step create would
 * expose a half-published project if the second request failed. The web SDK
 * keeps the broker's rules in force; the read-only service account is not used.
 */
export async function publishProject(project:ProjectDoc,units:AvailabilityUnit[],fileName:string,uid:string) {
  const prepared=parseProjectDoc(project.slug,projectWithBoard(project,units.length ? {units,updatedAt:null} : null));
  if(newProjectProblems(prepared,units,!units.length,String(prepared.handover?.year??"")).length) throw new Error("პროექტს შესავსები მონაცემები დარჩა.");
  const projectRef=doc(getDb(),COLLECTIONS.projects,prepared.slug);
  const boardRef=doc(getDb(),COLLECTIONS.availability,prepared.slug);
  await runTransaction(getDb(),async transaction=> {
    const existing=await transaction.get(projectRef);
    const oldBoard=await transaction.get(boardRef);
    if(existing.exists() || oldBoard.exists()) throw new Error("ამ ბმულზე პროექტი უკვე არსებობს. შეცვალეთ ბმულის ბოლო ნაწილი.");
    const {slug,...fields}=prepared;
    void slug;
    transaction.set(projectRef,{...fields,updatedAt:serverTimestamp(),updatedBy:uid});
    if(units.length) transaction.set(boardRef,{units,fileName:fileName.slice(0,200),updatedAt:serverTimestamp(),updatedBy:uid});
  });
}
