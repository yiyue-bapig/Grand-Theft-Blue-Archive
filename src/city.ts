import * as T from 'three'
import {LampBank} from './street-lamps'
import {roomEdge} from './room-boundary'
import { Build, GeometrySet, K } from './geometry'
import { Space, Body, zones } from './space'
import { type Studio } from './render'
import { type Pt, type XZ, random, vec, cos, sin, mix, chaikin } from './math'
export type ActionType='sit'|'swing'|'slide'|'ride'|'bell'|'door'|'lift'|'ladder'|'look'|'spring'
export interface Interaction {
  kind:ActionType; name:string; pos:T.Vector3; yaw:number; to:T.Vector3; range:number
  object?:T.Object3D; base?:T.Vector3; body?:Body; open?:boolean; value?:number; time?:number
  pair?:{object:T.Object3D;body:Body;base:T.Vector3;to:T.Vector3}
  hinge?:1|-1
}
export type CarKind='mini'|'sedan'|'patrol'|'cycle'|'boat'
export interface Parking { pos:T.Vector3;yaw:number;kind:CarKind;tone:number }
export interface Scenic { name:string; eye:Pt; target:Pt; fov:number }
export interface Street { points:XZ[];width:number;loop:boolean;type:'stone'|'asphalt'|'wood';name:string }
export interface Walk { points:XZ[];y:number;closed:boolean;count:number }
export type ThingKind='cone'|'box'|'basket'|'ball'
export type ParticleKind='mist'|'leaves'|'steam'|'firefly'|'petals'|'birds'|'fish'|'fountain'|'spray'

export class City {
  space=new Space()
  geo:GeometrySet
  g:Build
  random=random(109923)
  actions:Interaction[]=[]
  parking:Parking[]=[]
  walks:Walk[]=[]
  roads:Street[]=[]
  scenes:Scenic[]=[]
  anchors:{name:string;pos:Pt}[]=[]
  markers:{name:string;pos:Pt;type:string}[]=[]
  interiors:{tag:string;g:Build;w:number;d:number;h:number}[]=[]
  spots=zones
  zones=zones
  piers:{x:number;z:number;yaw:number;h:number}[]=[]
  dynamic=new T.Group()
  interactives=new T.Group()
  readonly lampBank=new LampBank()
  items:{type:ThingKind;pos:Pt}[]=[]
  particles:{kind:ParticleKind;pos:Pt;size:number;count:number}[]=[]
  // Small indoor heat sources belong to the room soundscape. They must
  // not trigger the street vendors' hiss or shift the outdoor scatter.
  indoorVapour:{pos:Pt;size:number;count:number}[]=[]
  constructor(public studio:Studio){
    this.geo=new GeometrySet(this.space,studio.atlas)
    this.g=new Build(this.geo)
    studio.scene.add(this.dynamic,this.interactives)
  }
  spot(index:number,pos:Pt,yaw:number){
    const s=this.spots[index-1];s.pos=pos;s.heading=yaw
  }
  mark(name:string,pos:Pt,type='地点'){this.markers.push({name,pos,type})}
  action(g:Build,kind:ActionType,name:string,p:Pt,yaw=0,end?:Pt,range=1.95):Interaction{
    const item:Interaction={kind,name,pos:g.v(...p),yaw:g.yaw+yaw,to:g.v(...(end??p)),range}
    this.actions.push(item);return item
  }
  // Moving props have local vertices, a single mesh and an independent transform.
  moving(frame:Build,fn:(local:Build)=>void,cast=true){
    const set=new GeometrySet(this.space,this.studio.atlas,true)
    fn(new Build(set))
    const obj=new T.Group()
    obj.position.set(frame.x,frame.y,frame.z);obj.rotation.y=frame.yaw
    set.finish(this.studio.scenery,obj,cast)
    this.interactives.add(obj)
    return obj
  }
  road(name:string,points:XZ[],width:number,loop:boolean,type:Street['type']='asphalt',rounds=2){
    const info={name,points:chaikin(points,rounds,loop),width,loop,type}
    this.roads.push(info);return info
  }
  walk(points:XZ[],count=2,closed=false,y=0){this.walks.push({points,count,closed,y})}
  effect(kind:ParticleKind,pos:Pt,size=1,count=14){this.particles.push({kind,pos,size,count})}
  park(kind:CarKind,x:number,z:number,yaw:number,tone:number,y=0){
    this.parking.push({kind,yaw,tone,pos:vec(x,y,z)})
  }
  item(type:ThingKind,pos:Pt){this.items.push({type,pos})}
  frame(name:string,eye:Pt,target:Pt,fov=49){this.scenes.push({name,eye,target,fov})}
  lamp(g:Build,x:number,y:number,z:number,power=1){this.studio.lamp(g.p(x,y,z),power)}
  room(g:Build,w:number,d:number,h:number,tag:string){
    this.interiors.push({tag,g,w,d,h});this.mark(tag,g.p(0,0,0),'室内')
  }
  inside(p:T.Vector3){
    for(const room of this.interiors){
      if(p.y>=room.g.y-.15&&p.y<room.g.y+room.h&&roomEdge(room,p.x,p.z)<0)return room
    }
    return undefined
  }
  commit(){
    this.lampBank.commit(this)
    const scene=this.studio.scene
    const env=new T.Group()
    env.name='山海经学院'
    this.geo.finish(this.studio.scenery,env,true,true)
    scene.add(env)
    // Only the committed world uses immutable world-space vertices. Moving
    // objects and interactive descendants live in separate scene branches.
    env.updateWorldMatrix(true,true)
    env.traverse(node=>{node.matrixAutoUpdate=node.matrixWorldAutoUpdate=false})
    this.studio.useWorld(this.geo)
    if(this.studio.rooms&&this.studio.u.lampGrid.value)
      this.studio.rooms.attach(this.interiors,this.space,this.studio.u.lampGrid.value)
  }
}
