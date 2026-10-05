import { validateProposedBoard } from "./availability-import";
import type { AvailabilityUnit } from "./availability";
import type { ProjectDoc } from "./projects";

/**
 * Browser SDK saves and server REST confirmations must write the same shape.
 * Timestamp sentinels belong to their transports; neither transport is allowed
 * to store a second slug or skip the office board's canonical validation.
 */
export function projectSaveFields(project: ProjectDoc, uid: string) {
  const { slug, ...fields } = project;
  void slug;
  return { ...fields, updatedBy: uid };
}
export function boardSaveFields(units: AvailabilityUnit[], fileName: string, uid: string) {
  if (!validateProposedBoard(units)) throw new Error("Invalid availability board.");
  return { units, fileName: fileName.slice(0, 200), updatedBy: uid };
}
