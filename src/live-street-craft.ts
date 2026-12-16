import {Frustum,Group,InstancedMesh,Matrix4,Mesh,Sphere,type Vector3} from 'three'
import type {Campus,Module} from './campus-api'
import {compact,lite} from './build-mode'
import {abs,cos,max,min,sin,smooth,vec} from './math'
import {WATER} from './render'
import {Stamps} from './effects-batch'
import {through,type DoorView} from './venue-door'
import {craftSites,type CraftSites} from './street-craft-sites'
import {Fittings} from './street-craft-motion'
import {beacon,runoff,steam} from './street-craft-weather'
import {ShadeBatch} from './street-craft-shades'

const range=compact?.74:lite?.86:1

// Account for the rear-view mirror and both planar reflections. When a
// shop is open the street coordinates of a trailing eye may be virtual.
class View{
  readonly eye=vec()
  private all=false
  private frustum=new Frustum()
  private point=new Sphere()
  private projection=new Matrix4()
  private inverse=new Matrix4()
  private water=false
  private wet=false
  begin(h:Campus){
    const g=h.g,{studio:s}=g,c=s.camera
    this.eye.copy(c.position)
    const door=h.call<DoorView|undefined>('venue:portal')
    if(this.eye.y>85){
      if(!door?.inside)return false
      through(this.eye,door.room,door.outside)
    }
    this.all=!!door||!!g.active&&g.lens.firstPerson
    if(!this.all){
      this.water=s.quality>0&&this.eye.y>WATER-.1
      this.wet=this.water&&s.u.wetness.value>.1&&this.eye.y>.18&&this.eye.y<49
      this.inverse.compose(c.position,c.quaternion,c.scale).invert()
      const e=this.projection.copy(c.projectionMatrix).elements
      e[0]*=.92/(1+abs(e[8]));e[5]*=.92/(1+abs(e[9]))
      e[8]=e[9]=0
      this.frustum.setFromProjectionMatrix(this.projection.multiply(this.inverse))
    }
    return true
  }
  sees(p:Vector3,distance:number,radius:number){
    if(this.eye.distanceToSquared(p)>(distance*range)**2)return false
    if(this.all)return true
    const s=this.point
    s.center.copy(p);s.radius=radius
    if(this.frustum.intersectsSphere(s))return true
    if(!this.water)return false
    s.center.y=2*WATER-p.y
    if(this.frustum.intersectsSphere(s))return true
    if(!this.wet)return false
    s.center.y=.088-p.y
    return this.frustum.intersectsSphere(s)
  }
}

class Shapes{
  readonly root=new Group()
  readonly bound=new Sphere()
  readonly parts:Fittings
  readonly fx:Stamps
  readonly windows:ShadeBatch
  private ball=new Sphere()
  constructor(private h:Campus,sites:CraftSites){
    const {city}=h.g
    this.root.name='街巷 · 窗影与檐下'
    this.parts=new Fittings(city,this.root)
    this.windows=new ShadeBatch(city,this.root,sites.panes.length)
    this.fx=new Stamps(city,this.root,compact?230:lite?370:520,this.bound)
  }
  begin(){
    this.bound.makeEmpty()
    this.windows.begin()
    this.fx.begin(this.h.g.studio.camera)
  }
  enclose(p:Vector3,radius:number){
    this.ball.center.copy(p);this.ball.radius=radius
    this.bound.union(this.ball)
  }
  finish(){
    this.windows.finish();this.parts.finish();this.fx.finish()
    if(!this.root.parent)this.h.g.city.dynamic.add(this.root)
  }
  release(){
    this.root.removeFromParent()
    for(const m of this.root.children){
      if(!(m instanceof Mesh))continue
      if(m instanceof InstancedMesh)m.dispose()
      m.geometry.dispose()
      if(m.material!==this.h.g.studio.scenery)m.material.dispose()
    }
    this.root.clear()
  }
}

export default function install(h:Campus):Module{
  const {g}=h,{studio:s}=g
  const sites=craftSites(g.city),view=new View()
  let shapes:Shapes|undefined,active=false,last=-Infinity,spin=0
  function activate(t:number){
    if(!active){
      shapes??=new Shapes(h,sites)
      shapes.begin();active=true;last=t
    }
    return shapes!
  }
  function release(){
    shapes?.release()
    shapes=undefined
    active=false
  }
  function frame(_dt:number,t:number){
    active=false
    if(view.begin(h)){
      const {eye}=view,u=s.u
      const power=!u.blackout.value
      const night=min(1,u.night.value+.47*u.dusk.value)
      const flow=max(u.rain.value,.23*smooth(.62,.98,u.wetness.value))
      const wind=min(1.31,.16*g.climate.windStrength+g.climate.gust+.34*Number(u.stormWind.value.x>0))
      if(power){
        const day=s.hour>=6.1&&s.hour<22.55
        for(const b of sites.panes){
          if(!day&&(s.hour>=.5&&s.hour<5.5||b.key<.55))continue
          if((eye.x-b.p.x)*sin(b.yaw)+(eye.z-b.p.z)*cos(b.yaw)<.025||!view.sees(b.p,43,3.3))continue
          activate(t).windows.add(b)
        }
        for(const a of sites.vapour){
          const shop=a.tea||a.hood
          if(shop&&!day||!view.sees(a.p,a.tea?12:a.hood?19:36,shop?.92:3.6))continue
          const batch=activate(t)
          batch.enclose(a.p,shop?.92:3.8)
          steam(batch.fx,a,t,wind,max(flow,u.snow.value,u.mist.value))
        }
        for(const a of sites.beacons){
          if(!view.sees(a.p,86,1.2))continue
          const batch=activate(t)
          batch.enclose(a.p,1.2);beacon(batch.fx,a,t,night)
        }
      }
      for(const a of sites.fans){
        if(eye.y>a.p.y-.12&&view.sees(a.p,34,.41))activate(t).parts.blades(a,spin)
      }
      for(const a of sites.bells)if(view.sees(a.p,26,.71))activate(t).parts.bell(a,t,wind)
      for(const a of sites.drapes)if(view.sees(a.p,35,1.35))activate(t).parts.drape(a,t,wind)
      if(flow>.008)for(const a of sites.outlets){
        const radius=a.p.y-a.land.y+.55
        if(!view.sees(a.p,a.pipe?18:26,radius))continue
        const batch=activate(t)
        batch.enclose(a.p,radius)
        runoff(batch.fx,a,t,flow,wind)
      }
    }
    if(active)shapes!.finish()
    else if(shapes){
      // Reuse meshes during short turns, then retire their GPU buffers.
      if(shapes.root.parent)shapes.root.removeFromParent()
      if(t-last>22||t<last)release()
    }
  }
  return {
    tick(dt){if(!s.u.blackout.value)spin+=dt*12.87},
    frame,
    leave(){shapes?.root.removeFromParent()},
    reset(){release();spin=0;last=-Infinity}
  }
}
