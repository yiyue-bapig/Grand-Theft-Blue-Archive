import {Group,type Vector3} from 'three'
import type {Campus,Module} from './campus-api'
import {Colony} from './wildlife-birds'
import {EaveWalk} from './wildlife-cat'
import {Drift} from './wildlife-leaves'
import {contacts} from './wildlife-paint'

type Aircraft={mode:string,position?:Vector3,grounded:boolean,thrust:number}

// Decorative inhabitants own no gameplay bodies, waypoints or saves.
// Simulation has one clock. Repainting the scene or a mirror never moves
// a flock, resamples a gust, or restarts the cat's walk.
export class Wildlife {
  readonly group=new Group()
  readonly shadows=contacts(this.group)
  readonly colony:Colony
  readonly leaves:Drift
  readonly cats:EaveWalk
  private active=true
  constructor(private h:Campus){
    const city=h.g.city
    this.group.name='风过长街 · 落英与檐上生灵'
    this.colony=new Colony(city,this.group,h.g.jobs?.allCourses)
    this.leaves=new Drift(city,this.group,h.g.jobs?.allCourses)
    this.cats=new EaveWalk(city,this.group)
    city.dynamic.add(this.group)
    city.studio.prepareActor?.(this.group)
  }
  after(dt:number,t:number){
    const h=this.h,g=h.g
    this.active=!(h.task||g.jobs?.run||g.games?.site||g.leisure?.active||h.call('editor:active')||g.city.inside(h.pos))
    if(!this.active||!(dt>0))return
    const air=h.call<Aircraft|null>('flight:state')
    const rotor=air?.mode==='heli'&&(!air.grounded||air.thrust>.08)?air.position:undefined
    this.colony.step(dt,t,h.pos,g.vehicles,rotor)
    this.leaves.step(dt,t,g.vehicles,g.climate.gust,rotor)
  }
  frame(t:number){
    this.group.visible=this.active
    if(!this.active)return
    const g=this.h.g,eye=g.city.studio.camera.position
    this.leaves.draw(eye)
    this.colony.draw(t,eye,this.shadows)
    this.cats.draw(t,eye,g.climate.rain,this.shadows)
    this.shadows.end()
  }
  dispose(){
    this.group.removeFromParent()
    this.colony.dispose()
    this.cats.dispose()
    this.leaves.dispose()
    this.shadows.mesh.material.dispose()
    this.shadows.dispose()
  }
}

export default function wildlife(h:Campus):Module{
  let scene:Wildlife|undefined,ready=false
  h.on('ready',()=>{ready=true})
  h.on('action:horn',(p:Vector3)=>scene?.colony.startle(p,14))
  h.on('action:crash',(p:Vector3,power:number)=>scene?.colony.startle(p,5+9*power))
  h.on('world:shock',(p:Vector3,power:number)=>scene?.colony.startle(p,6+13*power))
  return {
    after(dt,t){
      if(!scene&&ready&&h.free&&h.g.city?.dynamic)scene=new Wildlife(h)
      scene?.after(dt,t)
    },
    frame(_dt,t){scene?.frame(t)},
    reset(){scene?.dispose();scene=undefined}
  }
}
