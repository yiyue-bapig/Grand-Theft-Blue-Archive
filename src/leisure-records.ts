import {load,store} from './options'
import {leisureSites,type LeisureId} from './leisure-sites'

type Entry={count:number;best:number;found:number}
type Album={tickets:number;records:Partial<Record<LeisureId,Entry>>;song:number[];painting:number[]}
const integer=(v:unknown,limit:number,fallback=0)=>
  typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?Math.min(v,limit):fallback
function read():Album{
  const raw=load('leisure')
  const records:Album['records']={}
  for(const {id} of leisureSites){
    const v=raw?.records?.[id]
    if(v?.count>0)records[id]={count:integer(v.count,999999),best:integer(v.best,100),found:integer(v.found,0xffff)}
  }
  const art=(v:unknown,n:number,max:number)=>Array.isArray(v)&&v.length===n?v.map(x=>integer(x,max)):[]
  return {tickets:integer(raw?.tickets,999,12),records,song:art(raw?.song,8,4),painting:art(raw?.painting,5,3)}
}
// One purse for the whole campus. Keep it usable when file: storage is disabled.
const album=read()
export function ticketBalance(){return album.tickets}
export function spendTickets(n:number){
  if(!Number.isSafeInteger(n)||n<0||n>album.tickets)return false
  if(n){album.tickets-=n;store('leisure',album)}
  return true
}
export function leisureRecord(id:LeisureId){return album.records[id]}
export function latestSong(){return album.song.slice()}
export function latestPainting(){return album.painting.slice()}
export function grantTickets(n:number){
  const delta=Math.min(integer(n,999),999-album.tickets)
  if(delta){album.tickets+=delta;store('leisure',album)}
  return delta
}
// Publish each finished round in one write. Leaving before the end never charges.
export function archive(id:LeisureId,score:number,tickets:number,find=-1,art?:number[]){
  const old=album.records[id]
  const record={count:Math.min((old?.count??0)+1,999999),best:Math.max(old?.best??0,integer(Math.round(score),100)),
    found:(old?.found??0)|(find>=0&&find<16?1<<find:0)}
  const delta=Math.max(-album.tickets,Math.min(999-album.tickets,Math.trunc(tickets)))
  album.records[id]=record
  album.tickets+=delta
  if(art&&id==='chime')album.song=art.slice()
  if(art&&id==='paint')album.painting=art.slice()
  const saved=store('leisure',album)
  return {record,delta,saved}
}
