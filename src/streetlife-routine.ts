// All performers, including the player, follow the same simulation clock.
// Each figure lasts eight beats. The shared rest between figures makes it
// possible to step into a free mark in the middle of a set.
type Key=[number,number,number,number,number,number]
const rest:Key=[0,0,0,0,0,0],wide:Key=[1,0,0,0,0,0],reach:Key=[1,1,0,0,0,0]
const squat:Key=[.52,0,0,0,1,0]
const forms:Key[][]=[
  [rest,wide,reach,wide,rest,wide,reach,wide,rest],
  [rest,wide,[1,.86,1,0,0,0],[1,.88,.76,0,0,0],reach,
    [1,.86,-1,0,0,0],[1,.89,-.77,0,0,0],wide,rest],
  [rest,wide,[1,0,0,1,0,0],[1,0,0,.78,0,0],wide,
    [1,0,0,-1,0,0],[1,0,0,-.78,0,0],wide,rest],
  [rest,squat,wide,[.66,0,0,0,0,1],wide,squat,wide,[.66,0,0,0,0,-1],rest]
]
export function routine(t:number){
  const time=(t*2%32+32)%32,section=Math.floor(time/8),beat=time%8
  const keys=forms[section],k=Math.floor(beat),a=keys[k],b=keys[k+1]
  const u=beat-k,s=u*u*(3-2*u)
  const at=(j:number)=>a[j]+(b[j]-a[j])*s
  return {beat,section,open:at(0),lift:at(1),bend:at(2),twist:at(3),squat:at(4),knee:at(5)}
}
export type Routine=ReturnType<typeof routine>
export const morningDrill=(h:number)=>h>=6&&h<9
