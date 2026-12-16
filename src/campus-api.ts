import type {Game} from './game'
import type {GameCue} from './contracts'
import type {Pt} from './math'
import type {Vector3} from 'three'

// Each app draws into the same keyboard-accessible campus notebook.
export interface Page{
  title(text:string,description?:string):void
  section(text:string):void
  text(text:string):void
  item(title:string,description:string,action:()=>void,badge?:string,disabled?:boolean):void
  button(label:string,action:()=>void,active?:boolean,disabled?:boolean):void
  row(...buttons:[string,()=>void,boolean?,boolean?][]):void
  range(name:string,value:number,min:number,max:number,step:number,apply:(n:number)=>void):void
  node(el:HTMLElement):void
  refresh(top?:boolean):void
}
export type Goal=Pt|Vector3
export interface Task{
  id:string
  title:string
  cancel:()=>void
  retry?:()=>void
  travel?:boolean
}
export interface Campus{
  // True if the start was deferred or another booking blocks it.
  // False when a player crossing the circle is dispatching this callback.
  book?(id:string,title:string,at:Goal,start:()=>void,radius?:number):boolean
  pending?:{id:string,title:string,at:Pt,radius:number}
  g:Game
  cue:GameCue
  pos:Vector3
  // Free of legacy courses, board games, transfers, editor or a task.
  free:boolean
  // A new action can accept input. Also true during a new task.
  playable:boolean
  task:Task|null
  time:number
  zone:string
  tickets:number
  unlimited:boolean
  app(id:string,title:string,desc:string,draw:(p:Page)=>void):void
  open(id?:string):void
  back():void
  resume():void
  refresh():void
  say(text:string,ms?:number):void
  pay(n:number):boolean
  earn(n:number):number
  begin(task:Task):boolean
  finish(stars:number,tickets:number,summary:string,score?:number):void
  cancel():void
  // Each tick the highest priority interaction wins. Default 45.
  offer(text:string,action:()=>void,priority?:number):void
  status(title:string,detail?:string,fraction?:number,priority?:number):void
  target(pos:Goal,label:string):void
  go(pos:Goal,yaw?:number):boolean
  summon(kind:'mini'|'sedan'|'boat'|'cycle',animate?:boolean,model?:string):boolean
  hour(hour:number):void
  hit(key:string):boolean
  down(key:string):boolean
  use(...keys:string[]):void
  // Block combat and normal walking/vehicle controls for this tick.
  block():void
  on(name:string,fn:(...args:any[])=>any):void
  off?(name:string,fn:(...args:any[])=>any):void
  call<T=any>(name:string,...args:any[]):T
  read<T>(key:string,fallback:T):T
  save(key:string,data:unknown):boolean
}
export interface Module{
  tick?(dt:number,t:number):void
  after?(dt:number,t:number):void
  pose?(dt:number,t:number):void
  frame?(dt:number,t:number):void
  leave?():void
  reset?():void
}
export type Install=(hub:Campus)=>Module
