import type {Antialias} from './temporal-aa'
import type {Quality} from './render'
import type {CarKind} from './city'
import type {Pt} from './math'
import {clamp} from './math'
import {profileKey as namespace} from './build-mode'
import {resolutions,type Resolution} from './display'
import {readPalette,type ArtTune} from './art-direction'

export const worldModes=['daily','free','chaos','peace'] as const
export type WorldMode=typeof worldModes[number]

export interface Options {
  quality:Quality
  aa:[Antialias,Antialias,Antialias]
  resolution:Resolution
  renderScale:number
  adaptive:boolean
  weather:number
  autoWeather:boolean
  worldMode:WorldMode
  traffic:number
  invincible:boolean
  penalties:boolean
  timeScale:number
  grade:number
  style:number
  styles:ArtTune[]
  motionBlur:number
  bloom:number
  bloomLow:number
  volume:number
  music:number
  sensitivity:number
  density:number
  shake:number
  auto:boolean
  flow:boolean
  autoCycle:boolean
  edge:boolean
  ghost:boolean
  dynamic:boolean
  toggleRun:boolean
  stats:boolean
  remember:boolean
  keys:Record<string,string>
}
export type SaveSlot={pos:Pt;yaw:number;hour:number;date:string;area:string;kind:CarKind|'';v:2;permit?:boolean;rideModel?:string}
export function loadOptions():Options{
  const opt=load('options')
  const palette=readPalette(opt?.style,opt?.styles)
  // Only saved palettes need the historical slot-6 migration.
  if(!opt||typeof opt!=='object')palette.style=6
  const base:Options={
    ...palette,
    quality:1,aa:[1,2,2],resolution:1080,renderScale:1,adaptive:false,grade:0,motionBlur:.20,edge:true,stats:true,
    bloom:1,bloomLow:0,
    worldMode:'free',traffic:.50,density:.60,invincible:false,penalties:true,timeScale:1,
    weather:0,autoWeather:true,autoCycle:true,flow:true,
    volume:.76,music:.39,sensitivity:1,shake:.22,auto:true,ghost:true,
    dynamic:true,toggleRun:false,remember:false,keys:{}
  }
  if(opt&&typeof opt==='object'){
    for(const key of Object.keys(base) as (keyof Options)[]){
      const v=opt[key]
      if(typeof base[key]!==typeof v)continue
      if(typeof v==='number'&&Number.isFinite(v)){
        switch(key){
          case 'quality':base.quality=Math.round(clamp(v,0,2)) as Quality;break
          case 'bloom':case 'bloomLow':base[key]=Math.round(clamp(v,0,2)*100)/100;break
          case 'resolution':base.resolution=resolutions.find(h=>h===v)??1080;break
          case 'renderScale':base.renderScale=Math.round(clamp(v,.5,1)*100)/100;break
          case 'weather':base.weather=Math.round(clamp(v,0,8));break
          case 'grade':base.grade=Math.round(clamp(v,0,3));break
          case 'style':break // Migrated together with the matching parameter slot.
          case 'timeScale':base.timeScale=clamp(v,.25,2);break
          case 'sensitivity':base.sensitivity=clamp(v,.18,2.5);break
          default:Object.assign(base,{[key]:clamp(v,0,1)})
        }
      }else if(typeof v==='boolean')Object.assign(base,{[key]:v})
      else if(key==='aa'&&Array.isArray(v)){
        for(let i=0;i<3;i++)if(v[i]===0||v[i]===1||v[i]===2)base.aa[i]=v[i]
      }
      else if(key==='worldMode'&&worldModes.includes(v))base.worldMode=v
      else if(key==='keys'&&v)base.keys=Object.fromEntries(Object.entries(v).filter(([,v])=>typeof v==='string'&&/^[a-zA-Z0-9]+$/.test(v))) as Record<string,string>
    }
    // Old lite settings persisted adaptive=true even when never chosen.
    if(!resolutions.includes(opt.resolution))base.adaptive=false
    // Before the split, density controlled both pedestrians and traffic.
    if(!Number.isFinite(opt.traffic))base.traffic=base.density
  }
  return base
}
export function load(name:string){
  try{return JSON.parse(localStorage.getItem(namespace+name)??'null')}catch{return null}
}
export function store(name:string,value:unknown){
  try{localStorage.setItem(namespace+name,JSON.stringify(value));return true}catch{return false}
}
// A profile import must not leave half the campus on the old purse or
// delete other editions' slots. Shrink before growing to respect quotas.
export function swapProgress(next:Map<string,unknown>){
  const old=new Map<string,string|null>()
  try{
    for(const name of next.keys())old.set(name,localStorage.getItem(namespace+name))
    for(const name of old.keys())localStorage.removeItem(namespace+name)
    for(const [name,v] of next)if(v!=null)localStorage.setItem(namespace+name,JSON.stringify(v))
    return true
  }catch{
    try{
      for(const name of old.keys())localStorage.removeItem(namespace+name)
      for(const [name,v] of old)if(v!==null)localStorage.setItem(namespace+name,v)
    }catch{}
    return false
  }
}
export function readSlot(name='manual'):SaveSlot|null{
  const v=load(name)
  if(!v||v.v!==2||!Array.isArray(v.pos)||v.pos.length!==3||![...v.pos,v.yaw,v.hour].every(Number.isFinite)||v.hour<0||v.hour>24)return null
  return v
}
