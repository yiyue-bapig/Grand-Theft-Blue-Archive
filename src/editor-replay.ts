import type {Object3D,Vector3} from 'three'
import {abs,angle,clamp,hypot,mix} from './math'
import {course,maxTime,parseDesign,signature,type Design,type Piece,fileLimit} from './editor-course'

// One pose every six fixed ticks, plus an exact endpoint. Signed 16-bit
// centimetres and angles in 1/10000 radians cost 12 bytes per pose.
export type Tape={ms:number,frames?:string}
export type Chart={design:Design,friend?:Tape}
const bytes=12,period=100
const size=(ms:number)=>(1+Math.ceil(ms/period))*bytes
type Position={x:number,y:number,z:number}

// Swept test used for both live checkpoints and incoming replay validation.
// The discs have a little vertical slack for watercraft and cresting ramps.
export function passes(a:Position,b:Position,pt:Piece,r=2.85,head=3.7){
  const x=b.x-a.x,z=b.z-a.z
  const t=clamp(((pt.x-a.x)*x+(pt.z-a.z)*z)/(x*x+z*z||1),0,1)
  const dy=mix(a.y,b.y,t)-pt.y
  return dy>=-1.45&&dy<=head&&(a.x+x*t-pt.x)**2+(a.z+z*t-pt.z)**2<=r*r
}

export class Recording {
  private data=new DataView(new ArrayBuffer(size(maxTime)))
  private next=0
  private valid=true
  sample(ms:number,pos:Vector3,yaw:number,root?:Object3D,final=false){
    if(!this.valid||ms<this.next&&!final)return
    if(ms>maxTime||ms<0||!Number.isFinite(ms)){this.valid=false;return}
    const at=Math.ceil(ms/period)*bytes,p=root?.position??pos,rot=root?.rotation
    if(!Number.isFinite(p.x+p.y+p.z+yaw+(rot?.x??0)+(rot?.z??0))||
      abs(p.x)>268||abs(p.z)>241||p.y< -16||p.y>127){this.valid=false;return}
    const v=this.data
    v.setInt16(at,Math.round(p.x*100))
    v.setInt16(at+2,Math.round(p.y*100))
    v.setInt16(at+4,Math.round(p.z*100))
    v.setInt16(at+6,Math.round(angle(yaw)*1e4))
    v.setInt16(at+8,Math.round(angle(rot?.x??0)*1e4))
    v.setInt16(at+10,Math.round(angle(rot?.z??0)*1e4))
    this.next=(Math.ceil(ms/period)+1)*period
  }
  finish(ms:number):Tape{
    if(!this.valid||ms<1||ms>maxTime)return {ms}
    const u=new Uint8Array(this.data.buffer,0,size(ms))
    let text=''
    for(let i=0;i<u.length;i+=4096)text+=String.fromCharCode(...u.subarray(i,i+4096))
    return {ms,frames:btoa(text)}
  }
}

export function decode(tape:Tape){
  if(!tape.frames)return
  const data=atob(tape.frames)
  return new DataView(Uint8Array.from(data,c=>c.charCodeAt(0)).buffer)
}
export function samplePose(node:Object3D,v:DataView,ms:number,total:number){
  const i=Math.min(Math.floor(ms/period),Math.ceil(total/period)-1)
  const j=i*bytes,k=j+bytes,t=clamp((ms-i*period)/Math.min(period,total-i*period),0,1)
  const coord=(n:number)=>mix(v.getInt16(j+n),v.getInt16(k+n),t)/100
  const tilt=(n:number)=>{
    const a=v.getInt16(j+n)/1e4
    return a+angle(v.getInt16(k+n)/1e4-a)*t
  }
  node.position.set(coord(0),coord(2),coord(4))
  node.rotation.set(tilt(8),tilt(6),tilt(10),'YXZ')
}
export function parseTape(value:unknown,d:Design):Tape{
  const t=value as Tape
  if(!t||!Number.isSafeInteger(t.ms)||t.ms<1||t.ms>maxTime)throw Error('挑战时间无效')
  if(t.frames===undefined)return {ms:t.ms}
  const err=Error('挑战轨迹无效，请检查文件')
  if(typeof t.frames!=='string'||t.frames.length!==size(t.ms)*4/3||!/^[a-zA-Z0-9+/]+$/.test(t.frames))throw err
  const route=course(d),v=decode(t)!
  if(typeof route==='string'||v.byteLength!==size(t.ms))throw err
  let prev:Position=route.start,next=0
  for(let i=0;i<v.byteLength;i+=bytes){
    const x=v.getInt16(i)/100,y=v.getInt16(i+2)/100,z=v.getInt16(i+4)/100
    if(abs(x)>268||abs(z)>241||y< -16||y>127||abs(v.getInt16(i+6))>31416||
      abs(v.getInt16(i+8))>31416||abs(v.getInt16(i+10))>31416||
      hypot(x-prev.x,y-prev.y,z-prev.z)>(i===0?5:10))throw err
    const point={x,y,z}
    while(next<route.points.length&&passes(prev,point,route.points[next],3.8,4.4))next++
    prev=point
  }
  if(next!==route.points.length)throw err
  return {ms:t.ms,frames:t.frames}
}

export function pack(d:Design,tape?:Tape){
  return JSON.stringify({...d,challenge:tape&&{...tape,course:signature(d)}})
}
export function unpack(text:string):Chart{
  if(text.length>fileLimit||new TextEncoder().encode(text).length>fileLimit)throw Error('文件超过 96 KB')
  const json=JSON.parse(text)
  const design=parseDesign(json),t=json.challenge
  if(t==null)return {design}
  if(t.course!==undefined&&t.course!==signature(design))throw Error('轨迹与这条赛道不匹配')
  return {design,friend:parseTape(t,design)}
}
