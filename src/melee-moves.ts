import type {FightPose,Strike} from './contracts'

// Contact is a clip fraction. Gameplay, the actor and the impact effect
// use it together so even a short clip has exactly one contact frame.
// Spacing is the preferred distance between actor roots at full extension.
export const attacks={
  jab:       {duration:.355,contact:.38,power:24,side: 1,reach:1.09,travel:.42,spacing:.77,height:1.21,cone:.86},
  cross:     {duration:.395,contact:.40,power:27,side:-1,reach:1.13,travel:.47,spacing:.79,height:1.17,cone:.89},
  hook:      {duration:.534,contact:.46,power:36,side: 1,reach:1.12,travel:.51,spacing:.77,height:1.22,cone:1.15},
  heavy:     {duration:.696,contact:.56,power:51,side:-1,reach:1.19,travel:.69,spacing:.82,height:1.20,cone:.92},
  palm:      {duration:.414,contact:.41,power:21,side:-1,reach:1.05,travel:.44,spacing:.69,height:1.24,cone:1.12},
  backhand:  {duration:.468,contact:.44,power:26,side:-1,reach:1.07,travel:.45,spacing:.66,height:1.24,cone:1.15},
  frontKick: {duration:.562,contact:.46,power:34,side: 1,reach:1.27,travel:.52,spacing:.98,height:.93,cone:.74},
  sideKick:  {duration:.636,contact:.51,power:39,side:-1,reach:1.31,travel:.55,spacing:.98,height:.91,cone:.82},
  push:      {duration:.495,contact:.44,power:18,side: 1,reach:1.03,travel:.47,spacing:.74,height:1.12,cone:.83},
  rush:      {duration:.608,contact:.42,power:42,side: 1,reach:.96,travel:1.06,spacing:.61,height:1.07,cone:.78}
} as const

export const attack=(move:FightPose['move']):move is Strike=>Object.hasOwn(attacks,move)

// Draw without replacement to make variety visible even in short encounters.
// A running approach gets its own move without requiring another attack key.
const standing=(Object.keys(attacks) as Strike[]).filter(k=>k!=='rush')
export class StrikeBag {
  private bag:Strike[]=[]
  private previous?:Strike
  draw(running:boolean):Strike{
    if(running&&this.previous!=='rush')return this.previous='rush'
    if(!this.bag.length)this.bag=standing.slice()
    const prev=this.previous?this.bag.indexOf(this.previous):-1
    let index=Math.floor(Math.random()*(this.bag.length-(prev>=0?1:0)))
    if(prev>=0&&index>=prev)index++
    return this.previous=this.bag.splice(index,1)[0]
  }
}

export function family(k:Strike){
  if(k==='palm'||k==='backhand')return 'palm'
  if(k==='frontKick'||k==='sideKick')return 'kick'
  if(k==='push'||k==='rush')return 'push'
  return 'punch'
}
