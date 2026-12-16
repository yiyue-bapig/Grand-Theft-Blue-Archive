import {BufferAttribute,BufferGeometry,DoubleSide,Mesh,ShaderMaterial} from 'three'
import type {Pt} from './math'
import type {Goal} from './campus-api'
import type {CampusCore} from './campus-core'
import {venueAt,type Venue} from './venue-plans'
import {WATER} from './render'

export type Booking={id:string,title:string,at:Pt,radius:number,run:()=>void,room?:Venue}
const sectors=64
function circle(){
  // Four rings give the ground a feathered rim and a low, translucent light curtain.
  const g=new BufferGeometry(),uv:number[]=[],indices:number[]=[]
  for(let i=0;i<=sectors;i++){
    const a=i*4
    for(let k=0;k<4;k++){
      uv.push(i/sectors,k)
      if(i<sectors&&k<3)indices.push(a+k,a+k+4,a+k+1,a+k+4,a+k+5,a+k+1)
    }
  }
  g.setIndex(indices)
  g.setAttribute('position',new BufferAttribute(new Float32Array((sectors+1)*12),3))
  g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  const m=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,uniforms:{clock:{value:0}},
    vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float clock;
    void main(){
      float pulse=.5+.5*cos(6.283185*v.x*3.-clock*3.);
      vec3 c=mix(vec3(1.,.56,.065),vec3(1.,.94,.38),pulse);
      float a=v.y<1.?.42*v.y*v.y:v.y<2.?.98:(3.-v.y)*(.27+.21*pulse);
      gl_FragColor=vec4(c,a);
    }`
  })
  m.forceSinglePass=true
  const o=new Mesh(g,m)
  o.name='任务起点光圈';o.renderOrder=4
  return o
}

export class MissionStart{
  pending?:Booking
  dispatching=''
  private ring?:ReturnType<typeof circle>
  private navName=''
  private stage=''
  private dest?:Pt
  private sameFloor=false
  constructor(private h:CampusCore){}
  book(id:string,title:string,goal:Goal,run:()=>void,radius=2.3){
    if(this.dispatching===id)return false
    const h=this.h
    if(this.pending){h.say('先在任务栏取消「'+this.pending.title+'」');return true}
    if(!h.free){h.say('请先结束当前活动或换乘');return true}
    const at:Pt=Array.isArray(goal)?[...goal]:[goal.x,goal.y,goal.z]
    if(!at.every(Number.isFinite)||!Number.isFinite(radius)||radius<=0){h.say('起点暂不可用');return true}
    this.pending={id,title,at,radius,run,room:venueAt(...at)}
    h.resume()
    this.navigate()
    h.say('已接取 · '+title+'　进入金色光圈开始')
    return true
  }
  private position(at:Pt,r:number){
    const o=this.ring??=circle(),space=this.h.g.city.space
    const [x,y,z]=at,verts=o.geometry.getAttribute('position')
    const wet=y<=WATER+.35
    const centre=wet?WATER:y
    o.position.set(x,centre,z)
    for(let i=0;i<=sectors;i++){
      const a=i*Math.PI*2/sectors,u=Math.cos(a),v=Math.sin(a)
      for(let k=0;k<4;k++){
        const d=r*(k===0?.65:k===1?.945:1)
        const floor=wet?centre:space.ground(x+u*d,z+v*d,centre+.58,undefined,false).height
        const base=Math.abs(floor-centre)<.64?floor-centre:0
        verts.setXYZ(i*4+k,u*d,base+(k===3?.47:.065),v*d)
      }
    }
    verts.needsUpdate=true
    o.geometry.computeBoundingSphere()
    if(!o.parent)this.h.g.city.dynamic.add(o)
  }
  navigate(){
    const q=this.pending
    if(!q)return
    const h=this.h,indoor=h.call<string>('venue:inside')||''
    this.stage=indoor
    this.sameFloor=(q.room?.id??'')===indoor
    this.dest=this.sameFloor?q.at:indoor?undefined:q.room?.door
    if(!this.dest&&indoor){
      const v=venueAt(h.pos.x,h.pos.y,h.pos.z)
      if(v)this.dest=[v.center[0],v.center[1],v.center[2]+v.d*.5-.86]
    }
    this.dest??=q.at
    this.position(this.dest,this.sameFloor?q.radius:.8)
    this.navName='起点 · '+(q.room?.tag??q.title).slice(0,22)
    if(!indoor)h.call('guide',this.dest,this.navName)
    else h.call('guide:clear',this.navName)
  }
  cancel(){
    if(!this.pending)return false
    this.pending=undefined
    this.dest=undefined
    this.ring?.removeFromParent()
    this.h.call('guide:clear',this.navName)
    this.h.display.reset()
    return true
  }
  update(t:number){
    const q=this.pending
    if(!q)return
    const h=this.h,g=h.g
    if(this.stage!==(h.call('venue:inside')||''))this.navigate()
    const [x,y,z]=q.at,p=h.pos,dx=p.x-x,dz=p.z-z
    const water=y<=WATER+.35
    const inRange=this.sameFloor&&dx*dx+dz*dz<=q.radius*q.radius&&Math.abs(y-p.y)<(water?1.85:1.34)
    const seated=/^(races|careers|events|course|incidents|trial):/.test(q.id)||
      q.id.startsWith('rush:')&&h.call<boolean>('rush:seat',q.id)
    const onFoot=!!g.active&&!seated
    const flying=!!h.call('action:fly')
    if(inRange&&!onFoot&&!flying&&h.free&&h.playable&&!g.combat.busy&&
      (g.active||g.walker.grounded||water&&g.walker.swimming)&&!h.call('wardrobe:fitting')){
      this.cancel()
      this.dispatching=q.id
      try{q.run()}finally{this.dispatching=''}
      return
    }
    if(!this.pending||!this.dest||!h.playable)return
    const text=flying?'先降落，再进入光圈':!this.sameFloor?this.stage?'从门口走出，继续前往起点':'先进入'+q.room?.tag:
      inRange&&onFoot?'下车步行进入光圈':'进入金色光圈开始'
    h.status(q.title,text+'　·　任务栏可取消',undefined,63)
    h.target(this.dest,this.stage?this.sameFloor?'任务起点':'出口':this.navName)
    if(this.ring)this.ring.material.uniforms.clock.value=t
  }
  frame(){
    if(this.ring?.parent){
      const g=this.h.g
      this.ring.visible=g.input.panel==='play'&&!g.hud.isHidden&&!g.input.wheeling&&!this.h.editing&&
        !g.games.site&&!g.leisure.active&&this.ring.position.distanceToSquared(this.h.pos)<115*115
    }
  }
}
