import type {Pt} from './math'

// All markers use city world coordinates, Y is the floor (water level on boat routes).
export type RunKind='race'|'delivery'|'trail'
export type TravelKind='mini'|'sedan'|'cycle'|'boat'|'foot'
export type RouteRule='drift'|'slalom'|'parking'|'porcelain'|'meal'|'tea'|'ice'|'photo'|'parkour'
export type Checkpoint={
  pos:Pt;radius:number;label:string
  // Deliveries can have intermediate navigation gates without a handover.
  through?:boolean
  subject?:Pt
  parking?:{yaw:number;reverse:boolean}
  tip?:string
  airborne?:boolean
}
export interface Course{
  id:string
  name:string
  kind:RunKind
  description:string
  vehicle:TravelKind
  start:Pt
  yaw:number
  points:Checkpoint[]
  gold:number
  silver:number
  cargo?:string
  rule?:RouteRule
}
export const courseUnit=(course:Course)=>course.rule==='drift'||course.rule==='photo'||
  course.rule==='porcelain'||course.rule==='meal'||course.rule==='ice'?'score':'time'
export const hasReplay=(course:Course)=>course.kind==='race'&&courseUnit(course)==='time'
export const courseCategory=(course:Course)=>course.kind==='race'&&course.rule?'skill':course.kind
export type TaskMeter={label:string;detail:string;fraction:number;warning?:boolean}
export type ShotView={x:number;y:number;framed:boolean;quality:number;turn:string}
export type BayView={side:number;forward:number;turn:number;aligned:boolean}
export type MarkRecord={value:number;stars:number;count:number;splits?:number[]}
export type Records=Record<string,MarkRecord>
export interface RunView{
  course:Course
  phase:'board'|'ready'|'run'|'pickup'|'drop'|'failed'
  elapsed:number
  countdown:number
  index:number
  target:Checkpoint
  distance:number
  hint:string
  carrying:boolean
  best?:number
  delta?:number
  meter?:TaskMeter
  shot?:ShotView
  bay?:BayView
  sway?:number
  tilt?:number
}
export type LocalGame={
  id:string
  zone:number // as printed on the map, 1 to 9
  title:string
  description:string
  pos:Pt
  yaw:number
  radius:number
}
export type Bulletin={
  courses:Course[]
  games:LocalGame[]
  records:Records
  run:RunView|null
}
export function formatTime(seconds:number){
  const n=Math.floor(Math.max(0,seconds)*100+1e-7)
  return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
export interface Finish{
  title:string
  value:number
  stars:number
  newBest:boolean
  unit:'time'|'score'
  text:string
}
