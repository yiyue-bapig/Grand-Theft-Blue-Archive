import {IcosahedronGeometry,Vector3,type Mesh} from 'three'
import {K,type Build} from './geometry'
import {abs,atan2,clamp,hypot,max,min,smooth,vec,type Pt} from './math'
import type {Racer} from './rush-arena-drive'
import {bar,cream,goal,navy,type ArenaStage} from './rush-arena-stage'

export const radius=1.43
const mass=81
// Truncate the twenty faces into six-sided panels. The five neighbours
// around each old corner make the darker panels, with a raised seam.
function cover(b:Build){
  const geo=new IcosahedronGeometry(1),v=geo.getAttribute('position')
  const corners=new Map<string,{p:Vector3;points:Vector3[]}>()
  function panel(center:Vector3,points:Vector3[],tone:number){
    center.normalize()
    const u=points[0].clone().addScaledVector(center,-points[0].dot(center)).normalize()
    const w=vec().crossVectors(center,u)
    const phase=(n:Vector3)=>atan2(n.dot(w),n.dot(u))
    points.sort((a,c)=>phase(a)-phase(c))
    const p=(n:Vector3,r:number)=>n.clone().multiplyScalar(r*radius).toArray() as Pt
    for(let i=0;i<points.length;i++){
      const a=points[i],c=points[(i+1)%points.length]
      const left=a.clone().lerp(center,.036).normalize(),right=c.clone().lerp(center,.036).normalize()
      b.tri(p(center,1.018),p(left,.982),p(right,.982),tone,K.enamel)
      b.quad(p(left,.982),p(a,.965),p(c,.965),p(right,.982),0x627d94,K.rubber)
    }
  }
  for(let i=0;i<v.count;i+=3){
    const tri=[0,1,2].map(n=>vec().fromBufferAttribute(v,i+n))
    const center=vec(),hex:Vector3[]=[]
    for(const p of tri){
      center.add(p)
      const key=p.toArray().join('/')
      let slot=corners.get(key)
      if(!slot)corners.set(key,slot={p,points:[]})
      for(const n of tri)if(p!==n){
        const q=p.clone().lerp(n,1/3).normalize()
        hex.push(q)
        if(!slot.points.some(o=>o.distanceToSquared(q)<1e-6))slot.points.push(q)
      }
    }
    panel(center,hex,cream)
  }
  for(const c of corners.values())panel(c.p,c.points,navy)
  geo.dispose()
}

export class MatchBall{
  readonly node:Mesh
  readonly pos:Vector3
  readonly vel=vec()
  readonly spin=vec()
  private axis=vec()
  private local=vec()
  private inverse=new Vector3()
  private normal=vec()
  private readonly shade:Mesh
  last?:Racer
  saves=0
  private still=0
  constructor(private stage:ArenaStage,private touch:(d:Racer,strength:number)=>void){
    this.node=stage.mesh(cover,true)
    this.pos=this.node.position
    this.shade=stage.mesh(b=>b.post(0,.012,0,.93,.014,0x39796c,24,K.line))
    this.reset(0,0)
  }
  reset(x:number,z:number,height=radius){
    const q=this.stage.site
    this.pos.set(q.x+x,q.y+height,q.z+z)
    this.shade.position.set(this.pos.x,q.y,this.pos.z)
    this.vel.setScalar(0);this.spin.setScalar(0)
    this.still=0;this.last=undefined
  }
  private bounce(nx:number,ny:number,nz:number,penetration:number,e:number){
    const p=this.pos,v=this.vel
    p.x+=nx*penetration;p.y+=ny*penetration;p.z+=nz*penetration
    const into=v.x*nx+v.y*ny+v.z*nz
    if(into>=0)return
    const a=(1+e)*into
    v.x-=nx*a;v.y-=ny*a;v.z-=nz*a
  }
  // A swept, oriented bonnet/roof profile produces lift from a low
  // strike and a downward deflection from a jumping car. Recoil acts
  // on the chassis as well as the ball, including off-centre glances.
  private contact(d:Racer,ratio:number){
    const a=d.car,b=a.body,p=this.pos,v=this.vel
    const cx=d.previousX+(a.pos.x-d.previousX)*ratio,cz=d.previousZ+(a.pos.z-d.previousZ)*ratio
    if(abs(p.x-cx)>4.3||abs(p.z-cz)>4.3||p.y-a.pos.y>radius+a.rig.height+.4)return
    const q=a.rig.root.quaternion
    const local=this.local.set(p.x-cx,p.y-a.pos.y,p.z-cz)
    // Apply the conjugate without modifying the render quaternion.
    const axis=this.inverse.set(-q.x,-q.y,-q.z)
    const n=this.normal.crossVectors(axis,local).multiplyScalar(2)
    local.addScaledVector(n,q.w)
    local.add(axis.cross(n))
    const ceiling=a.rig.height*(.88-.365*smooth(b.hd*.24,b.hd*.86,abs(local.z)))
    n.set(local.x-clamp(local.x,-b.hw,b.hw),local.y-clamp(local.y,.09,ceiling),local.z-clamp(local.z,-b.hd,b.hd))
    const length=n.length()
    if(length>=radius)return
    if(length<.0001)n.set(0,1,0)
    else n.multiplyScalar(1/length)
    n.applyQuaternion(q)
    p.addScaledVector(n,radius-length+.0001)
    const speed=(a.vel.x-v.x)*n.x+(a.vel.y-v.y)*n.y+(a.vel.z-v.z)*n.z
    if(speed<=0)return
    const hit=min(48,speed*1.69/(1+mass/a.spec.mass))
    const saving=d.team===0&&p.z<this.stage.site.z-21&&v.z< -4
    v.addScaledVector(n,hit)
    const rebound=hit*mass/a.spec.mass
    a.vel.x-=n.x*rebound;a.vel.z-=n.z*rebound
    a.speed=a.vel.x*b.s+a.vel.z*b.c
    if(saving&&v.z>=0)this.saves++
    this.spin.y+=clamp((n.x*v.z-n.z*v.x)*.13,-3,3)
    if(speed>1.1){
      this.last=d
      this.touch(d,speed)
    }
  }
  private boundary(){
    const p=this.pos,v=this.vel,q=this.stage.site
    const x=p.x-q.x,z=p.z-q.z,y=p.y-q.y
    const sx=x<0?-1:1,sz=z<0?-1:1
    if(y<radius){
      const rolling=v.y>-.96
      this.bounce(0,1,0,radius-y,rolling?0:.64)
      if(rolling)v.y=max(0,v.y)
    }
    if(abs(x)>q.w-radius-.29)this.bounce(-sx,0,0,abs(x)+radius+.29-q.w,.78)
    if(abs(z)<q.d-radius-.34)return -1
    // Test the actual cylindrical posts and crossbar before the goal
    // line. A ball above the net or touching a post is still in play.
    const dz=z-sz*q.d,dx=x-sx*goal,dy=y-bar
    const post=hypot(dx,dz)
    if(post<radius+.16&&post>.00001&&y<bar)
      this.bounce(dx/post,0,dz/post,radius+.16-post,.73)
    const pipe=hypot(dy,dz)
    if(pipe<radius+.17&&pipe>.00001&&abs(x)<=goal+.08)
      this.bounce(0,dy/pipe,dz/pipe,radius+.17-pipe,.7)
    const line=abs(p.z-q.z)-q.d
    if(abs(x)>goal+.16||y>bar+.17){
      if(line> -radius-.29)this.bounce(0,0,-sz,line+radius+.29,.75)
    }else if(line>.06){
      const side=abs(p.x-q.x)+radius+.15-goal
      if(side>0)this.bounce(-sx,0,0,side,.48)
      const cap=p.y-q.y+radius+.16-bar
      if(cap>0)this.bounce(0,-1,0,cap,.48)
      if(line>=radius)return sz>0?0:1
    }
    return -1
  }
  step(dt:number,drivers:Racer[]){
    const p=this.pos,v=this.vel,q=this.stage.site
    const count=4,h=dt/count
    for(let i=1;i<=count;i++){
      v.y-=17.2*h
      v.multiplyScalar(1-.084*h)
      p.addScaledVector(v,h)
      for(const d of drivers)if(d.alive&&!d.delay)this.contact(d,i/count)
      v.clampLength(0,43);v.y=min(16.6,v.y)
      const goal=this.boundary()
      if(goal>=0)return goal
      if(p.y-q.y<radius+.014&&v.y<.65){
        const drag=max(0,1-h*(.2+.54/max(.04,hypot(v.x,v.z))))
        v.x*=drag;v.z*=drag
        this.spin.x=v.z/radius;this.spin.z=-v.x/radius
      }
    }
    this.spin.multiplyScalar(1-dt*.77)
    const turn=this.spin.length()
    if(turn>.02)this.node.rotateOnWorldAxis(this.axis.copy(this.spin).multiplyScalar(1/turn),turn*dt)
    this.shade.position.set(p.x,q.y,p.z)
    this.shade.scale.setScalar(1/(1+.087*(p.y-q.y-radius)))
    this.still=v.lengthSq()<.18?this.still+dt:0
    if(this.still>4.8||this.still>3.1&&max(abs(p.x-q.x)/q.w,abs(p.z-q.z)/q.d)>.7){
      this.reset((p.x-q.x)*.61,(p.z-q.z)*.67,3.6)
      return -2
    }
    return -1
  }
}
