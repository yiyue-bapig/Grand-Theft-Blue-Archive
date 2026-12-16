import type {Campus,Goal} from './campus-api'
import type {Pt} from './math'

/** A round is created only on reaching the booked circle. All resources
 * belong to that round, including temporary stages, traffic and timers. */
export interface RushRound{
  tick?(dt:number,t:number):void
  after?(dt:number,t:number):void
  pose?(dt:number,t:number):void
  frame?(dt:number,t:number):void
  dispose():void
}
export interface RushSession{
  h:Campus
  id:string // full task id, e.g. rush:escape
  // Completes at the end of the current simulation step. Higher is better.
  finish(stars:number,points:number,summary:string):void
  // Automatic failure, zero stars. Short text shown on the result card.
  fail(reason:string,points?:number):void
  status(detail:string,fraction?:number,title?:string):void
  target(pos:Goal,label:string):void
  // An unconditional cleanup callback even if start throws.
  cleanup(f:()=>void):void
  on(name:string,fn:(...args:any[])=>any):void
}
export interface RushSpec{
  id:string // short stable key, no prefix
  title:string
  description:string
  area:string // location to approach
  at:Pt
  radius?:number // default 2.8
  foot?:boolean // must exit vehicle to start
  // 'arena' for optional entertainment variants, e.g. football
  group?:'arena'|'challenge'
  start(s:RushSession):RushRound
}
// src/rush-survival.ts default export array, ids escape, wanted, speed, smash
// src/rush-arena.ts default export array, ids last, last-tower, last-tea, cargo, soccer
// src/rush-courses.ts default export array, ids rooftop, stunt
// All use RushSpec[] (or readonly RushSpec[]). No browser imports at top level.
