export type Milestone = "m1" | "m2" | "m3" | "m4";

export const CURRENT_MILESTONE: Milestone = "m4";

const ORDER: Milestone[] = ["m1", "m2", "m3", "m4"];

export function milestoneAtLeast(needed: Milestone): boolean {
  return ORDER.indexOf(CURRENT_MILESTONE) >= ORDER.indexOf(needed);
}

export const features = {
  catalog: () => milestoneAtLeast("m2"),
  barcode: () => milestoneAtLeast("m2"),
  review: () => milestoneAtLeast("m3"),
  capture: () => milestoneAtLeast("m3"),
  handsFree: () => milestoneAtLeast("m4"),
  favorites: () => milestoneAtLeast("m4"),
  randomPick: () => milestoneAtLeast("m4"),
  exportCsv: () => milestoneAtLeast("m4"),
  darkMode: () => milestoneAtLeast("m4"),
};
