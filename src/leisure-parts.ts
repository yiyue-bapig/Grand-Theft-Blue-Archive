import * as T from 'three'
import type {City} from './city'
import type {Kisaki} from './kisaki'
import {Build,K} from './geometry'
import {PI,TAU,cos,sin,smooth,mix,type Pt} from './math'
import type {LeisureSite} from './leisure-sites'
import type {LeisureRound} from './leisure-rounds'

export type Animate=(r:LeisureRound|null,t:number)=>void
export const ink=0x233d47,jade=0x237873,cream=0xffeccb,red=0xb53634,
  gold=0xe9b963,bronze=0xb68242,cedar=0x844331,walnut=0x492e2b,pair=[-1,1]
export class Place {
  readonly frame:Build
  readonly root=new T.Group()
  constructor(readonly city:City,readonly actor:Kisaki,readonly site:LeisureSite){
    this.frame=city.g.at(...site.pos,site.yaw)
    this.root.name='休闲 · '+site.title
    this.root.position.set(...site.pos)
    this.root.rotation.y=site.yaw
    city.interactives.add(this.root)
  }
  part(fn:(g:Build)=>void,x=0,y=0,z=0,cast=false){
    const q=this.city.moving(this.city.g,fn,cast)
    this.root.add(q)
    q.position.set(x,y,z)
    return q
  }
  solid(x:number,z:number,width:number,height:number,depth:number,y=0){
    const body=this.frame.collider(x,y,z,width,height,depth,'prop','metal')
    body.name=this.site.title
    body.noClimb=true
    body.camera=height>1.48&&depth>.48
  }
}
export function colorize(target:T.Group){
  const mesh=target.children[0] as T.Mesh<T.BufferGeometry>
  const a=mesh.geometry.getAttribute('paint')
  let last=-1
  return (col:number)=>{
    if(col===last)return
    last=col
    for(let i=0;i<a.count;i++)a.setXYZ(i,(col>>16)/255,((col>>8)&255)/255,(col&255)/255)
    a.needsUpdate=true
  }
}
// A horizontal ring, with optional gaps. Its plane is local XZ.
export function circle(g:Build,r:number,w:number,c:number,k:number=K.lamp,n=32,gap=0){
  const p=(i:number,s:number):Pt=>[s*cos(i*TAU/n),0,s*sin(i*TAU/n)]
  for(let j=0;j<n;j++){
    if(gap&&j%gap===0)continue
    g.quad(p(j,r),p(j,r-w),p(j+1,r-w),p(j+1,r),c,k)
  }
}
export function plaque(g:Build,x:number,y:number,z:number,w:number,h:number,text:string,c=jade){
  const f=g.at(x,y,z,PI)
  f.bevel(0,0,0,w,h,.052,bronze,K.bronze,.012)
  f.sign(0,.014,.027,w-.027,h-.028,text,cream,c)
}
export function sash(g:Build,x:number,y:number,z:number,w:number,h:number){
  const d=g.at(x,y,z,PI)
  for(const s of pair){
    d.bevel(0,s*h/2,0,w,.018,.022,gold,K.bronze,.004)
    d.bevel(s*w/2,-h/2,0,.016,h,.021,gold,K.bronze,.004)
    for(const a of pair){
      const u=s*(w/2-.009),v=a*(h/2-.008)
      d.rod([u-.063*s,v,.009],[u,v-.063*a,.009],.01,gold,K.bronze)
    }
  }
}
// The two grips share the wrist positions of the actor's turn animation.
export function handwheel(site:Place,height:number){
  site.part(g=>{
    g.bevel(0,height,.543,.065,1.037-height,.065,jade,K.enamel,.013)
    g.tube([0,1.041,.47],[0,1.041,.581],.046,.039,bronze,10,K.bronze)
  })
  const wheel=site.part(g=>{
    const p=(a:number):Pt=>[.153*cos(a),.153*sin(a),.031]
    for(let j=0;j<28;j++){
      const a=j*TAU/28,b=(j+1)*TAU/28
      g.rod(p(a),p(b),.012,gold,K.bronze,7)
      if(j%7===0)g.rod([0,0,.03],p(a),.009,jade,K.enamel,7)
    }
    for(const s of pair)g.tube([s*.153,0,-.021],[s*.153,0,.041],.018,.014,walnut,10,K.lacquer)
    g.tube([0,0,.01],[0,0,.053],.031,.037,gold,12,K.bronze)
    g.oval(0,0,.01,.014,.014,.011,red,K.enamel)
  },0,1.041,.44)
  return (r:LeisureRound|null)=>{
    const age=r?.pose==='turn'?r.poseTime:0
    const u=smooth(.46,1.32,age)
    wheel.rotation.z=mix(-.644,.927,u)+.033*sin(smooth(1.27,1.5,age)*PI)-PI*.5*smooth(1.52,1.93,age)
  }
}
export function desk(g:Build,w:number,d:number,h=.83){
  g.bevel(0,h-.093,0,w,.094,d,cedar,K.lacquer,.021)
  g.bevel(0,h-.133,0,w-.045,.045,d-.047,bronze,K.bronze,.008)
  g.bevel(0,h-.188,0,w-.105,.06,d-.09,walnut,K.wood,.011)
  for(const s of pair){
    for(const k of pair){
      const x=s*(w/2-.112),z=k*(d/2-.087)
      g.bevel(x,.018,z,.081,h-.114,.081,cedar,K.wood,.012)
      g.bevel(x,0,z,.094,.083,.094,bronze,K.bronze,.009)
      g.beam([x,h-.327,z],[x-.22*s,h-.139,z],.038,.047,walnut,K.wood)
    }
    g.bevel(s*(w/2-.112),.145,0,.053,.073,d-.159,walnut,K.wood,.006)
  }
}
