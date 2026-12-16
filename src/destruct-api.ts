import type {Raycaster,Vector3} from 'three'
import type R from '@dimforge/rapier3d-compat'
import type {Build} from './geometry'
import type {Pt} from './math'
import type {Body} from './space'

export type DestructKind='stand'|'dining'|'glass'|'hanging'|'fence'|'trash'|'hydrant'|'timber'|'tile'
export type DestructMaterial='wood'|'glass'|'metal'|'tile'|'fruit'|'reed'|'cloth'
// Placement and intact meshes use the bottom centre as the local origin.
export type DestructSite={
  id:string
  kind:DestructKind
  x:number
  y:number
  z:number
  yaw:number
  zone:number
}
// Debris is drawn around its own centre of mass. Dimensions are full extents.
export type DestructPart={
  at:Pt
  size:Pt
  material:DestructMaterial
  draw:(g:Build)=>void
  yaw?:number
}
export type DestructModel={
  w:number
  h:number
  d:number
  parts:DestructPart[]
  base?:(g:Build)=>void
  jet?:Pt
}
export type Smash={
  id:string
  kind:string
  pos:Vector3
  score:number
  power:number
  player:boolean
  chain:number
}

// The street and its debris share a solver. No second set of vehicle proxies
// or simplified ground plane is needed for parts released by an impact.
export type DebrisStage={
  world:R.World
  cover:(p:Vector3)=>void
  dirty:(supportChanged?:boolean)=>void
}
export type DestructionLink={
  moving:boolean
  force:(a:number,b:number,impulse:number,mass:number,player:boolean,point?:Vector3,velocity?:Vector3)=>void
  step:()=>void
  sample:(alpha:number)=>void
  pulse:(origin:Vector3,radius:number,power:number,player:boolean)=>number
  pick:(ray:Raycaster)=>string
  legacy:(id:string,kind:string,p:Vector3,power:number,player?:boolean|Body)=>void
}
