import {Group} from 'three'
import type {City,Interaction} from './city'
import {Build,GeometrySet} from './geometry'
import {Body} from './space'
import {half,vec,type Pt} from './math'
import {anchor,furniture,offsets,stand,type Piece} from './home-plan'
import {decorate} from './home-art'
import {homeFloor} from './audio-floor'

// The open doorway and the walkable lounge share one world-space mesh.
// Only the walkable side registers collision bodies and seat actions.
export class HomeRoom{
  private mesh=new Group()
  private batch?:GeometrySet
  private layout?:readonly Piece[]
  private bodies:Body[]=[]
  readonly seats:Interaction[]=[]
  constructor(private city:City,readonly center:Pt){
    this.mesh.name='妃咲休息室 · 自选陈设'
  }
  private detach(){
    homeFloor(this.city)
    this.city.studio.rooms?.furnish()
    this.mesh.removeFromParent()
    const {dynamic}=this.city.space,actions=this.city.actions
    for(const b of this.bodies){
      b.active=false
      const at=dynamic.indexOf(b)
      if(at>=0)dynamic.splice(at,1)
    }
    for(const seat of this.seats){
      const at=actions.indexOf(seat)
      if(at>=0)actions.splice(at,1)
    }
    this.bodies.length=this.seats.length=0
  }
  private dispose(){
    this.mesh.clear()
    for(const c of this.batch?.clusters??[])c.mesh.geometry.dispose()
    this.batch=undefined
    this.layout=undefined
  }
  clear(){
    this.detach()
    this.dispose()
  }
  hide(){
    this.detach()
    // A crossing sends hide → enter or leave → view synchronously.
    // Detach now but let the destination adopt the GPU buffers first.
    queueMicrotask(()=>{if(!this.mesh.parent)this.dispose()})
  }
  draw(all:readonly Piece[],doorway?:Group){
    const [x,y,z]=this.center,{city}=this
    if(this.layout!==all){
      this.clear()
      const set=this.batch=new GeometrySet(city.space,city.studio.atlas,true)
      const frame=new Build(set,x,y,z)
      for(const p of all)if(p.placed)decorate(frame.at(p.x,0,p.z,p.turn*half),p)
      set.finish(city.studio.scenery,this.mesh,false)
      this.layout=all
    }
    const parent=doorway??city.interactives
    if(this.mesh.parent===parent)return
    this.detach()
    parent.add(this.mesh)
    city.studio.rooms?.furnish(all,this.mesh)
    if(doorway)return
    homeFloor(city,all)
    for(const p of all){
      if(!p.placed||p.kind==='rug')continue
      const info=furniture[p.kind],heading=p.turn*half
      const body=new Body(x+p.x,z+p.z,info.w*.5,info.d*.5,y,y+(info.seat?.483:info.h),heading,'wood','prop')
      body.name='home:'+p.kind
      body.camera=info.h>1.2
      body.noClimb=true
      this.bodies.push(body)
      if(!info.seat)continue
      const back=anchor(p,0,-info.d*.5+.066)
      const rail=new Body(x+back.x,z+back.z,info.w*.5,.063,y+.483,y+info.h,heading,'wood','rail')
      rail.name='home:back'
      rail.camera=false
      rail.noClimb=true
      this.bodies.push(rail)
      for(const dx of offsets(p)){
        const q=anchor(p,dx,.084),end=stand(p,dx)
        this.seats.push({kind:'sit',name:'坐下休息',pos:vec(x+q.x,y+.483,z+q.z),yaw:heading,
          to:vec(x+end.x,y,z+end.z),range:1.22,body})
      }
    }
    city.space.dynamic.push(...this.bodies)
    city.actions.push(...this.seats)
  }
}
