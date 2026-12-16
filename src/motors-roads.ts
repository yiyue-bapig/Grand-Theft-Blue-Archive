import type {Street} from './city'
import {abs,angle,atan2,chaikin,cos,hypot,min,mix,sin,type XZ} from './math'

// Arc length parametrisation keeps a car's speed independent of the number of
// control points used to draw a bend. The network and traffic use the same roads.
type Point={x:number;z:number}
export type LanePoint=Point&{yaw:number;curve:number}
type Segment=LanePoint&{dx:number;dz:number;dyaw:number;dcurve:number}
export const lanePoint=():LanePoint=>({x:0,z:0,yaw:0,curve:0})
const dist=(a:Point,b:Point)=>hypot(a.x-b.x,a.z-b.z)
function resample(src:XZ[],closed:boolean,spacing:number){
  const p=src.map(([x,z])=>({x,z}))
  if(closed)p.push(p[0])
  const lengths=[0]
  for(let i=1;i<p.length;i++)lengths.push(lengths[i-1]+dist(p[i-1],p[i]))
  const length=lengths[lengths.length-1],steps=Math.ceil(length/spacing),points:Point[]=[]
  let j=1
  for(let i=0;i<steps+(closed?0:1);i++){
    const d=i*length/steps
    while(j<p.length-1&&lengths[j]<d)j++
    const a=p[j-1],b=p[j],t=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1)
    points.push({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)})
  }
  return {points,length}
}

export class Circuit{
  private samples:Segment[]
  readonly length:number
  constructor(control:XZ[]){
    const {points,length}=resample(chaikin(control,3,true),true,.85)
    const n=points.length
    this.length=length
    this.samples=points.map((p,i)=>{
      const a=points[(i+n-2)%n],b=points[(i+2)%n]
      const inYaw=atan2(p.x-a.x,p.z-a.z),outYaw=atan2(b.x-p.x,b.z-p.z)
      return {x:p.x,z:p.z,yaw:atan2(b.x-a.x,b.z-a.z),curve:angle(outYaw-inYaw)/(length/n*2),
        dx:0,dz:0,dyaw:0,dcurve:0}
    })
    // Each segment is shared by all drivers. In particular the wrapped
    // change in heading only needs to be computed once, even at the seam.
    for(let i=0;i<n;i++){
      const a=this.samples[i],b=this.samples[(i+1)%n]
      a.dx=b.x-a.x;a.dz=b.z-a.z
      a.dyaw=angle(b.yaw-a.yaw)
      a.dcurve=b.curve-a.curve
    }
  }
  nearest(p:Point){
    let best=Infinity,id=0
    for(let i=0;i<this.samples.length;i++){
      const a=this.samples[i],d=(a.x-p.x)**2+(a.z-p.z)**2
      if(d<best){best=d;id=i}
    }
    return id*this.length/this.samples.length
  }
  // The inter-district route visits each approach twice. Select the
  // matching heading, even when its centreline coincides with the return leg.
  approach(p:LanePoint,dir:number){
    let best=3.24,id=-1
    for(let i=0;i<this.samples.length;i++){
      const a=this.samples[i],d=(a.x-p.x)**2+(a.z-p.z)**2
      if(d<best&&dir*cos(a.yaw-p.yaw)>.975){best=d;id=i}
    }
    if(id<0)return
    const a=this.samples[id]
    return id*this.length/this.samples.length+(p.x-a.x)*sin(a.yaw)+(p.z-a.z)*cos(a.yaw)
  }
  private station(m:number){
    return ((m%this.length+this.length)%this.length)*this.samples.length/this.length
  }
  curveAt(m:number,dir:number){
    const s=this.station(m),i=Math.floor(s),a=this.samples[i]??this.samples[0]
    return (a.curve+a.dcurve*(s-i))*dir
  }
  at(m:number,dir:number,lane:number,out:LanePoint){
    const s=this.station(m),i=Math.floor(s),f=s-i,a=this.samples[i]??this.samples[0]
    const yaw=a.yaw+a.dyaw*f+(dir<0?Math.PI:0)
    out.x=a.x+a.dx*f
    out.z=a.z+a.dz*f
    if(lane!==0){out.x+=cos(yaw)*lane;out.z-=sin(yaw)*lane}
    out.yaw=yaw
    out.curve=(a.curve+a.dcurve*f)*dir
    return out
  }
}

// Patrols can leave the circuit at either intersection. A shared distance field
// is updated only when the chased car reaches a different piece of road.
export type RoadNode=Point&{id:number;yaw:number;links:RoadNode[]}
function link(a:RoadNode,b:RoadNode){
  a.links.push(b)
  b.links.push(a)
}
export class Roads {
  readonly nodes:RoadNode[]=[]
  readonly circuits:Circuit[]=[]
  private target?:RoadNode
  private next:RoadNode[]=[]
  private costs:Float64Array
  constructor(roads:Street[]){
    const loops=roads.filter(r=>r.loop&&r.points.length>=3)
    const main=roads.find(r=>!r.loop&&r.points.length>=2)
    for(const r of [...loops,...(main?[main]:[])]){
      const {points}=resample(r.points,r.loop,2.35)
      const n=points.length,chain=points.map((p,i)=>{
        const a=i===0&&!r.loop?p:points[(i+n-1)%n],b=i===n-1&&!r.loop?p:points[(i+1)%n]
        return {...p,id:this.nodes.length+i,yaw:atan2(b.x-a.x,b.z-a.z),links:[] as RoadNode[]}
      })
      for(let i=1;i<n;i++)link(chain[i-1],chain[i])
      if(r.loop){
        link(chain[0],chain[n-1])
        this.circuits.push(new Circuit(r.points))
      }else if(this.nodes.length)for(const end of [chain[0],chain[n-1]])link(end,this.nearest(end))
      this.nodes.push(...chain)
    }
    if(loops.length>=2&&main){
      // Round the two T junctions so through traffic never has to pivot at a
      // control point. Only the junction approaches depend on the campus plan.
      const west=loops[0].points.filter(([x,z])=>x< -95.5||z> -48)
      const east=loops[1].points.filter(([x,z])=>x>138||z< -74||z> -53)
      const avenue=main.points.filter(([x])=>x> -81&&x<125)
      this.circuits.unshift(new Circuit([
        ...west,[-90,-64],[-78,-64],...avenue,[133,-64],...east,[133,-64],
        ...avenue.slice().reverse(),[-91,-64]
      ]))
    }
    this.costs=new Float64Array(this.nodes.length)
  }
  nearest(p:Point){
    let best=Infinity,node=this.nodes[0]
    for(const a of this.nodes){
      const d=(p.x-a.x)**2+(p.z-a.z)**2
      if(d<best){best=d;node=a}
    }
    return node
  }
  // Follow the tangent to place a chasing car behind, or a patrol ahead.
  along(start:RoadNode,yaw:number,meters:number,fork=false){
    let u=start,from:RoadNode|undefined
    for(let i=0;i<80&&meters>0;i++){
      let best=-Infinity,to:RoadNode|undefined
      for(const v of u.links){
        if(v===from)continue
        const d=dist(u,v),score=((v.x-u.x)*sin(yaw)+(v.z-u.z)*cos(yaw))/(d||1)
        if(score>best){to=v;best=score}
      }
      if(!to)break
      if(fork&&from&&u.links.length>2){
        // The second arm of the junction can have a clear approach when
        // looking straight down the avenue. Never reverse back up this edge.
        to=u.links.find(v=>v!==from&&v!==to)??to
        fork=false
      }
      yaw=atan2(to.x-u.x,to.z-u.z)
      meters-=dist(u,to)
      from=u;u=to
    }
    return {node:u,yaw}
  }
  route(target:RoadNode){
    if(this.target===target)return
    this.target=target
    this.costs.fill(Infinity);this.costs[target.id]=0
    this.next[target.id]=target
    const queue=[target]
    for(let i=0;i<queue.length;i++){
      const a=queue[i]
      for(const b of a.links){
        const d=this.costs[a.id]+dist(a,b)
        if(this.costs[b.id]<=d)continue
        this.costs[b.id]=d;this.next[b.id]=a;queue.push(b)
      }
    }
  }
  aim(from:Point,meters:number,lane:number,out:LanePoint){
    let a=this.nearest(from),b=a,turn=0
    const d=dist(from,a)
    let left=meters-min(meters*.65,d)
    let yaw=a.yaw
    for(let i=0;i<15&&left>0&&b!==this.target;i++){
      const c=this.next[b.id]
      if(!c)break
      const q=atan2(c.x-b.x,c.z-b.z)
      if(i>0)turn+=abs(angle(q-yaw))
      yaw=q
      left-=dist(b,c)
      b=c
    }
    out.x=b.x+cos(yaw)*lane;out.z=b.z-sin(yaw)*lane
    out.yaw=yaw;out.curve=turn
    return out
  }
}
