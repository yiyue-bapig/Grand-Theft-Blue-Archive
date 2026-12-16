// One HTML. The geometry budgets are fixed at boot because geometry,
// shader variants and the texture worker must all agree on this tier.
declare global {
  interface Window {__shScene?:{key:string;detail:0|1|2}}
}
const scene=typeof window==='undefined'?undefined:window.__shScene
export const sceneDetail=scene?.detail??1
export const profileKey=scene?.key??'shanhai:roam:lite:2:'
// The smaller budget includes the shared reductions from balanced mode.
export const compact=sceneDetail===0
export const lite=sceneDetail!==2
