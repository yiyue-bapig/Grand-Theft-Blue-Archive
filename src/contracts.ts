import type * as T from 'three'
import type {Motion} from './kisaki'
import type {Body} from './space'
import type {CarKind} from './city'
export type GameCue=(name:string,p?:T.Vector3,value?:number,driverLook?:number)=>void
export type TransferPose={
  kind:CarKind
  mode:'enter'|'exit'|'take'
  phase:number;side:number;seat:number;reach:number;step:number;pull:number;hand?:T.Vector3;yanked?:number;stumble?:number;heldWrist?:T.Vector3
}
export type Strike='jab'|'cross'|'hook'|'heavy'|'palm'|'backhand'|'frontKick'|'sideKick'|'push'|'rush'
export type FightPose={
  move:'ready'|Strike|'guard'|'dodge'|'hit'|'down'|'rise'
  phase:number;side:number;weight:number
}
// Shared by all confirmed NPC contacts in one player-caused event.
export type BlastReport={counted:boolean}
export interface Combatant {
  pos:T.Vector3;yaw:number;hp:number;down:boolean;angry:boolean;style:number;windup?:number
  readonly isPatrolMember?:boolean
  readonly seatedWeight?:number
  readonly cabin?:Body
  readonly live?:boolean
  readonly pose?:{center:T.Vector3;head:T.Vector3;hip:T.Vector3}
}
// One stable identity per visible passenger. A parked vehicle has no target.
// Old references become inert as soon as their occupant leaves.
export interface CabinTarget extends Combatant {
  readonly cabin:Body
  readonly seatedWeight:number
  readonly live:boolean
  readonly frame?:T.Object3D
  receive:(from:T.Vector3,power:number,side:number,move?:Strike)=>boolean
}
export interface FrameInput {
  down:(code:string)=>boolean
  tap:(code:string)=>boolean
  x:number // right D is +1 (world +X for yaw PI)
  y:number // forward W is +1
  run:boolean
  slow:boolean
}
export interface Person {
  pos:T.Vector3
  vel:T.Vector3
  yaw:number
  motion:Motion
  prompt:string
  promptKey:string
  teleport:(x:number,y:number,z:number,yaw:number)=>void
}
export type CarRig={
  root:T.Group
  seat:T.Vector3 // world transform applied to this local foot origin sets the avatar in seated pose (hips ~.33m above it)
  length:number;width:number;height:number
  update:(dt:number,speed:number,steer:number,brake:boolean,lights:boolean,clock:number,occupied:boolean)=>void
}
export interface DriverView {
  pos:T.Vector3; yaw:number; speed:number; body?:Body;kind:CarKind
  pitch?:number; roll?:number
}
export interface AudioState{
  boost?:number
  rain?:number;wetness?:number;windStrength?:number
  speed:number;car:CarKind|'';night:number;indoors:boolean;swimming:boolean;stars:number;volume:number;music:number
}
