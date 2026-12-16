import {abs,clamp,max,min} from './math'

export const palettes=[
  {name:'晴海蓝',wood:0x895434,trim:0xffedcc,cloth:0x449cca,accent:0x235084},
  {name:'青瓷绿',wood:0x70432f,trim:0xfaf3df,cloth:0x79bca5,accent:0x235f5a},
  {name:'胭脂红',wood:0x693637,trim:0xffdfc8,cloth:0xd96f79,accent:0x8b2c49},
  {name:'金桂黄',wood:0x654129,trim:0xfff5df,cloth:0xe5ae4e,accent:0xba532e}
]
export type Kind='chair'|'sofa'|'arm'|'table'|'desk'|'shelf'|'divider'|'plant'|'lamp'|'tea'|'rug'|'easel'
type Info={name:string;w:number;d:number;h:number;price:number;use:string;x:number;z:number;turn:number;seat?:boolean}
export const furniture:Record<Kind,Info>={
  chair:{name:'榫木靠背椅',w:.62,d:.61,h:.93,price:3,use:'坐下歇脚',x:3,z:-2.25,turn:2,seat:true},
  sofa:{name:'云纹双人沙发',w:2.16,d:.86,h:1,price:10,use:'左右两席都能坐',x:-3,z:-4,turn:0,seat:true},
  arm:{name:'围合单人沙发',w:1.04,d:.86,h:1,price:6,use:'坐下休息',x:-5,z:-2,turn:1,seat:true},
  table:{name:'漆木矮茶几',w:1.32,d:.7,h:.51,price:4,use:'品尝盘中点心',x:-2.75,z:-1.75,turn:0},
  desk:{name:'临窗书桌',w:1.81,d:.78,h:.83,price:6,use:'翻阅书本',x:3,z:-4.25,turn:0},
  shelf:{name:'藏书格架',w:1.48,d:.45,h:1.91,price:8,use:'取书阅读',x:5.25,z:-3.25,turn:3},
  divider:{name:'山水屏风',w:1.93,d:.41,h:1.75,price:7,use:'更换屏风绢色',x:-1,z:-3.5,turn:3},
  plant:{name:'青釉花树',w:.83,d:.83,h:1.41,price:4,use:'照料花树，切换花期',x:1.5,z:-4.25,turn:0},
  lamp:{name:'六角纱灯',w:.53,d:.53,h:1.68,price:4,use:'点灯或熄灯',x:-5,z:-4.25,turn:0},
  tea:{name:'煮茶小柜',w:1.25,d:.69,h:.91,price:7,use:'冲一杯热茶',x:3.75,z:.25,turn:2},
  rug:{name:'海棠纹地毯',w:3.34,d:2.42,h:.014,price:3,use:'可铺在家具下方',x:-3.25,z:-2.5,turn:0},
  easel:{name:'写生画架',w:.94,d:.75,h:1.63,price:6,use:'作画并更换画面',x:1.5,z:-1.25,turn:0}
}
export const kinds=Object.keys(furniture) as Kind[]
export type Piece={kind:Kind;x:number;z:number;turn:number;style:number;placed:boolean;on:boolean}
export type Point={x:number;z:number}
export const capacity=24
export const snap=(v:number)=>Math.round(v*4)/4
export const halfW=(p:Piece)=>(p.turn%2?furniture[p.kind].d:furniture[p.kind].w)*.5
export const halfD=(p:Piece)=>(p.turn%2?furniture[p.kind].w:furniture[p.kind].d)*.5
export const dirs=[{x:0,z:1},{x:1,z:0},{x:0,z:-1},{x:-1,z:0}]
export const offsets=(p:Piece)=>p.kind==='sofa'?pair:single
const pair=[-.495,.495],single=[0]
export function anchor(p:Piece,offset:number,distance:number){
  const d=dirs[p.turn]
  return {x:p.x+d.z*offset+d.x*distance,z:p.z-d.x*offset+d.z*distance}
}
export const stand=(p:Piece,offset:number)=>anchor(p,offset,furniture[p.kind].d*.5+.476)
const solid=(p:Piece)=>p.placed&&p.kind!=='rug'
export function gap(p:Piece,q:Point){
  const dx=max(0,abs(p.x-q.x)-halfW(p)),dz=max(0,abs(p.z-q.z)-halfD(p))
  return dx*dx+dz*dz
}
export function item(kind:Kind,style=0):Piece{
  const {x,z,turn}=furniture[kind]
  return {kind,x,z,turn,style,placed:true,on:kind==='lamp'}
}
export const starter=()=>[item('chair'),item('desk'),item('plant',1),item('rug')]

// Flood the usable floor from the entry aisle at 25 cm intervals. Reserve
// the walker's full capsule and a route back from every seat, not merely a
// free point directly in front of a closed ring of chairs.
function reachable(pieces:Piece[],person?:Point){
  const grid=new Uint8Array(51*30),queue=new Uint16Array(grid.length)
  for(const p of pieces)if(solid(p)){
    const x0=Math.ceil(25+4*(p.x-halfW(p)-.25)),x1=Math.floor(25+4*(p.x+halfW(p)+.25))
    const z0=Math.ceil(22+4*(p.z-halfD(p)-.25)),z1=Math.floor(22+4*(p.z+halfD(p)+.25))
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)grid[51*z+x]=1
  }
  let n=0,end=1
  queue[0]=51*29+25
  grid[queue[0]]=2
  const visit=(i:number)=>{if(grid[i]===0){queue[end++]=i;grid[i]=2}}
  while(n<end){
    const i=queue[n++]
    if(i%51)visit(i-1)
    if(i%51<50)visit(i+1)
    visit(i-51);visit(i+51)
  }
  const open=(q:Point)=>{
    if(q.z>1.7||abs(q.x)>6.25||q.z< -5.5)return true
    const i=(Math.round(q.z*4)+22)*51+25+Math.round(q.x*4)
    return grid[i]===2||grid[i+1]===2||grid[i-1]===2||grid[i+51]===2||grid[i-51]===2
  }
  if(person&&!open(person))return false
  for(const p of pieces)if(p.placed&&furniture[p.kind].seat){
    for(const dx of offsets(p)){
      const q=stand(p,dx)
      if(abs(q.x)>6.49||q.z< -5.48||!open(q))return false
      if(pieces.some(b=>solid(b)&&gap(b,q)<.299**2))return false
    }
  }
  return true
}
export function issue(all:Piece[],person?:Point){
  for(let i=0;i<all.length;i++){
    const p=all[i]
    if(!p.placed)continue
    const w=halfW(p),d=halfD(p)
    if(abs(p.x)+w>5.7||p.z-d< -4.9||p.z+d>.9)return '超出布置区，请往里移一点'
    if(solid(p)&&abs(p.x)-w<.72)return '请给中央过道留出空间'
    if(solid(p)&&person&&gap(p,person)<.245**2)return '这里站着人，请先移到过道'
    for(let j=0;j<i;j++){
      const q=all[j]
      if(q.placed&&solid(q)===solid(p)&&abs(q.x-p.x)<w+halfW(q)+.038&&abs(q.z-p.z)<d+halfD(q)+.038)
        return '和'+furniture[q.kind].name+'重叠了，请调整位置'
    }
  }
  return reachable(all,person)?'':'会挡住座位或回程，请留出空隙'
}

// Keep a hand-arranged item close to its last location. A larger purchase
// can stay in storage until the user has made room for it.
export function place(all:Piece[],p:Piece,person?:Point){
  const start={...p}
  p.placed=true
  const x0=snap(clamp(start.x,-5.25,5.25)),z0=snap(clamp(start.z,-4.5,.5))
  for(let r=0;r<=44;r++){
    for(let z=max(-r,-20);z<=min(r,20);z++){
      const step=abs(z)===r?1:max(1,2*r)
      for(let x=-r;x<=r;x+=step){
        p.x=x0+x*.25;p.z=z0+z*.25
        if(abs(p.x)>5.5||p.z< -4.75||p.z>.75)continue
        if(!issue(all,person))return true
      }
    }
  }
  Object.assign(p,start,{placed:false})
  return false
}
export function arrange(items:Piece[],mirror:boolean){
  const all=items.map(p=>({...item(p.kind,p.style),on:p.on,placed:false}))
  for(const p of all){
    if(mirror){p.x=-p.x;p.turn=(4-p.turn)%4}
    place(all,p)
  }
  return all
}
export function unpack(raw:unknown):Piece[]{
  if(!Array.isArray(raw))return starter()
  const all:Piece[]=[]
  for(const entry of raw.slice(0,capacity)){
    if(!entry||typeof entry.kind!=='string'||!Object.hasOwn(furniture,entry.kind))continue
    const p=item(entry.kind)
    p.placed=entry.placed===true
    if(Number.isFinite(entry.x)&&Number.isFinite(entry.z)){p.x=snap(entry.x);p.z=snap(entry.z)}
    if(Number.isInteger(entry.turn)&&entry.turn>=0&&entry.turn<4)p.turn=entry.turn
    if(Number.isInteger(entry.style)&&palettes[entry.style])p.style=entry.style
    if(typeof entry.on==='boolean')p.on=entry.on
    all.push(p)
    if(issue(all)){p.placed=false;p.x=furniture[p.kind].x;p.z=furniture[p.kind].z}
  }
  return all.length?all:starter()
}
