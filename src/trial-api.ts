import type {Goal} from './campus-api'

export interface TrialRun {
  tick(dt:number,t:number):void
  cancel():void
}
export interface Trial {
  id:string
  title:string
  desc:string
  at:Goal
  radius?:number
  start():TrialRun
}
export interface TrialGroup {
  trials:Trial[]
  idle?(dt:number,t:number):void
  reset?():void
}
