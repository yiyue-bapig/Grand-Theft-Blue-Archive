import type {HeatState} from './live-pursuit'

// One transient view per game. The two bests remain in their original saves.
export type FiveClock={seconds:number;best:number;wanted:boolean}
export const fiveClocks=new WeakMap<HeatState,FiveClock>()
export const chaseTime=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
