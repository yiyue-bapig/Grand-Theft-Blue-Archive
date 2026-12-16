import type {Vector3} from 'three'
import type {DriverView} from './contracts'
import type {LooseItem} from './streetlife-items'
import type {Space} from './space'
import {Body} from './space'
import {StreetCells, type TrafficContacts} from './streetlife-traffic'
import {abs,clamp,cos,hypot,max,min,sin,vec,type XZ} from './math'

// Traces are actual supported points on a floor, not just projected lines.
// A bypass always ends on one of these points, in a known travel direction.
export type Trail={nodes:Vector3[],closed:boolean}
type Cursor={trail:Trail;goal:number;dir:number}
type Courtesy={peer:Vector3;dx:number;dz:number;remaining:number}
type Route={points:Vector3[];resume?:Cursor;target?:Vector3;courtesy?:Courtesy}
type Crossing={trail:Trail;goal:number;index:number;lane:Crossing[];at:Vector3}
type Hop={crossing:Crossing;cost:number;via?:Hop}
type Walker={pos:Vector3;vel:Vector3;serial:number;mobile:boolean;resting:boolean;company?:{following:boolean}}
const invalid=-1e4
const minFloor=-3.03
const radius=.247
const stride=.355,half=32,span=half*2+1,total=span*span,middle=half*span+half
const directions=[1,span,-1,-span,1+span,span-1,-span-1,1-span]
const dist2=(a:Vector3,b:Vector3)=>(a.x-b.x)**2+(a.z-b.z)**2

function along(trail:Trail,goal:number,step:number){
  const i=goal+step,n=trail.nodes.length
  return i>=0&&i<n?i:trail.closed?((i%n)+n)%n:-1
}

// One scratch grid for the street. Most people follow their authored trace
// and need only a few look-ahead samples. Run a bounded search only after a
// positive obstruction test and spread simultaneous requests across ticks.
export class Pavement {
  private readonly mapped=new Set<Body>()
  private readonly obstacles=new StreetCells<Body>(4)
  private readonly props=new StreetCells<Body>(4)
  private readonly walkerAt=new WeakMap<Vector3,Walker>()
  private readonly profiles=new WeakMap<DriverView,Body>()
  private readonly crossings=new StreetCells<Crossing>(4)
  private linked=false
  private budget=0
  private player?:Vector3
  private owner!:Vector3
  private people=false
  private readonly scratch:XZ=[0,0]
  private readonly overlap:XZ=[0,0]
  private lastRoad=false
  private readonly samples=new Float64Array(total)
  private readonly costs=new Float32Array(total)
  private readonly scores=new Float32Array(total)
  private readonly back=new Uint16Array(total)
  private readonly heap=new Uint16Array(total)
  private readonly slots=new Int16Array(total)
  private readonly edge=vec()
  private readonly start=vec()
  private count=0
  constructor(private space:Space,private trails:Trail[],private neighbours:StreetCells<Vector3>,private loose:StreetCells<LooseItem>){}
  begin(traffic:TrafficContacts,cars:DriverView[],fallen:readonly Body[],player?:Vector3){
    this.player=player
    this.budget=2
    this.obstacles.clear()
    this.props.clear()
    this.mapped.clear()
    for(const car of cars){
      if(car.body?.active===false||car.body?.solid===false)continue
      if(car.body)this.mapped.add(car.body)
      if(traffic.rolling(car))continue
      let b=car.body
      // Support the same lightweight DriverView used for visitors and the
      // contact fixtures, even if it has no independent Space body.
      if(!b){
        b=this.profiles.get(car)
        if(!b){
          b=new Body(0,0,car.kind==='cycle'?.22:.84,car.kind==='cycle'?.78:1.88,0,1.46,0,'metal','vehicle')
          this.profiles.set(car,b)
        }
        b.x=car.pos.x;b.z=car.pos.z;b.bottom=car.pos.y;b.top=b.bottom+1.46
        b.yaw=car.yaw;b.c=cos(b.yaw);b.s=sin(b.yaw)
        b.ex=abs(b.c)*b.hw+abs(b.s)*b.hd;b.ez=abs(b.s)*b.hw+abs(b.c)*b.hd
      }
      this.obstacles.add(b,b.x,b.z,max(b.ex,b.ez)+.62)
    }
    // Doors, editor objects and stalled vehicles can be registered without
    // a DriverView. Index their live physics transforms, not draw meshes.
    for(const b of this.space.dynamic){
      if(!b.active||!b.solid||this.mapped.has(b))continue
      this.obstacles.add(b,b.x,b.z,max(b.ex,b.ez)+.62)
    }
    for(const b of fallen){
      if(b.active&&b.solid)this.props.add(b,b.x,b.z,max(b.ex,b.ez)+.62)
    }
  }
  add(w:Walker,padding:number){
    this.neighbours.add(w.pos,w.pos.x,w.pos.z,padding)
    this.walkerAt.set(w.pos,w)
  }
  walker(p:Vector3){return this.walkerAt.get(p)}
  private contact(list:Body[],x:number,y:number,z:number,r:number,step=.225){
    for(const b of list){
      if(!b.active||!b.solid||b.bottom>=y+1.53||b.top<=y+step||b.cap&&b.height(x,z)<=y+step)continue
      if(!b.separate(x,z,r,this.scratch))continue
      const p=this.owner
      // A new obstacle may already touch the actor. Permit a step out of
      // the overlap but never a deeper step through it.
      if(p&&b.separate(p.x,p.z,r,this.overlap)&&
          this.scratch[0]**2+this.scratch[1]**2<this.overlap[0]**2+this.overlap[1]**2-1e-7)continue
      return true
    }
    return false
  }
  // Fallen lamp posts can be below normal kerb height. Their Rapier shapes
  // must not be added to Space.dynamic where they'd also obstruct cars.
  propAt(p:Vector3,x:number,z:number){
    this.owner=p
    return this.contact(this.props.atXZ(x,z),x,p.y,z,.22,.032)
  }
  private blocked(x:number,y:number,z:number,r:number){
    if(this.contact(this.space.near(x,z),x,y,z,r)||
       this.contact(this.obstacles.atXZ(x,z),x,y,z,r,.082)||
       this.contact(this.props.atXZ(x,z),x,y,z,r,.032))return true
    const p=this.owner
    for(const o of this.loose.atXZ(x,z)){
      const q=o.pos
      if(o.wet||abs(q.y-y)>.64||o.vel.lengthSq()>1.2)continue
      const d=(q.x-x)**2+(q.z-z)**2
      if(d<(r+(o.toppled?.348:o.radius))**2&&d<=dist2(q,p)+.0001)return true
    }
    const a=this.player
    if(a&&abs(a.y-y)<.86){
      const d=(a.x-x)**2+(a.z-z)**2
      if(d<(r+.291)**2&&d<=dist2(a,p)+.0001)return true
    }
    for(const q of this.neighbours.atXZ(x,z)){
      if(q===p||abs(q.y-y)>.84||abs(q.x-x)>.76||abs(q.z-z)>.76)continue
      const other=this.walker(q)
      if(other?.mobile&&!other.resting&&(!this.people||other.vel.lengthSq()>.19))continue
      const d=(q.x-x)**2+(q.z-z)**2
      if(d<(r+.286)**2&&d<=dist2(q,p)+.0001)return true
    }
    return false
  }
  private step(x:number,z:number,y:number,r:number){
    const floor=this.space.ground(x,z,y+.225,undefined,false)
    const b=floor.body,h=floor.height
    if(!b||h<=minFloor||h<y-.305||b.feature==='vehicle'||b.feature==='roof'||
        b.feature==='rail'||b.feature==='tree'||b.feature==='wall'||b.feature==='prop'&&h>y+.09||
        this.blocked(x,h,z,r))return invalid
    this.lastRoad=b.surface==='road'
    return h
  }
  private clear(p:Vector3,q:Vector3,r=radius){
    const dx=q.x-p.x,dz=q.z-p.z,n=max(1,Math.ceil(hypot(dx,dz)/.203))
    let y=p.y
    for(let i=1;i<=n;i++){
      y=this.step(p.x+dx*i/n,p.z+dz*i/n,y,r)
      if(y===invalid)return false
    }
    return abs(y-q.y)<.255
  }
  sideOpen(p:Vector3,x:number,z:number){
    this.owner=p;this.people=false
    return this.clear(p,this.edge.set(x,p.y,z),.254)
  }
  layBy(p:Vector3,peer:Vector3,dx:number,dz:number){
    this.owner=p;this.people=false
    // Test the shoulders at the meeting point, not at the current feet,
    // which may still be outside the doorway on a much wider pavement.
    const x=(p.x+peer.x)*.5,z=(p.z+peer.z)*.5
    if(this.sideOpen(p,x+dz*.36,z-dx*.36)||this.sideOpen(p,x-dz*.36,z+dx*.36))return
    for(const back of [.29,.68,1.16,1.59,2.26,2.95,3.9,5.18,6.72]){
      const x=p.x-back*dx,z=p.z-back*dz
      const m=this.step(x,z,p.y,.254)
      if(m===invalid||!this.clear(p,this.start.set(x,m,z)))continue
      for(const side of [.88,-.88]){
        const a=x+dz*side,b=z-dx*side
        const y=this.step(a,b,m,.255)
        if(y===invalid||!this.clear(this.start,this.edge.set(a,y,b)))continue
        const points=this.clear(p,this.edge,.264)?[this.edge.clone()]:[this.start.clone(),this.edge.clone()]
        return {points,courtesy:{peer,dx,dz,remaining:4.82+back*1.15}}
      }
    }
  }
  // One binary heap. Slot zero is unvisited, -1 closed, positive slot open.
  private put(id:number,score:number){
    this.scores[id]=score
    let i=this.slots[id]||++this.count
    while(i>1){
      const j=i>>1,k=this.heap[j]
      if(this.scores[k]<=score)break
      this.heap[i]=k;this.slots[k]=i;i=j
    }
    this.heap[i]=id;this.slots[id]=i
  }
  private take(){
    const root=this.heap[1],id=this.heap[this.count--]
    this.slots[root]=-1
    if(!this.count)return root
    let i=1
    while(i*2<=this.count){
      let j=i*2
      if(j<this.count&&this.scores[this.heap[j+1]]<this.scores[this.heap[j]])j++
      const k=this.heap[j]
      if(this.scores[id]<=this.scores[k])break
      this.heap[i]=k;this.slots[k]=i;i=j
    }
    this.slots[id]=i;this.heap[i]=id
    return root
  }
  private point(i:number,out:Vector3){
    return out.set(this.start.x+(i%span-half)*stride,this.samples[i],
      this.start.z+(Math.floor(i/span)-half)*stride)
  }
  private smooth(end:number,to:Vector3){
    // Keep exact heights through a step or an arcade. Pulling the string
    // tight across a gap, a post or a rail would immediately re-block it.
    const line=[to,this.point(end,vec())]
    let previous=end
    while(previous!==middle){
      const i=this.back[previous]
      if(i!==middle&&previous-i!==i-this.back[i])line.push(this.point(i,vec()))
      previous=i
    }
    const points:Vector3[]=[]
    let from=this.start
    for(let i=line.length-1;i>=0;){
      let k=i
      while(k>0&&this.clear(from,line[k-1],.303))k--
      if(!this.clear(from,line[k]))return
      if(dist2(from,line[k])>.005||!k)points.push(line[k])
      from=line[k];i=k-1
    }
    return points
  }
  private grid(from:Vector3,to:Vector3,strong:boolean){
    const gx=(to.x-from.x)/stride,gz=(to.z-from.z)/stride
    if(max(abs(gx),abs(gz))>half)return
    if(this.clear(from,to))return [to]
    this.start.copy(from)
    this.slots.fill(0)
    this.count=0
    this.costs[middle]=0
    this.samples[middle]=from.y
    this.put(middle,0)
    const stay=!this.onRoad(from)&&!this.onRoad(to)
    const maxVisits=strong?470:242
    for(let i=0;this.count&&i<maxVisits;i++){
      const id=this.take(),a=id%span-half,b=Math.floor(id/span)-half
      const x=from.x+a*stride,y=this.samples[id],z=from.z+b*stride
      if(abs(a-gx)<1.52&&abs(b-gz)<1.52&&abs(y-to.y)<.295&&this.clear(this.edge.set(x,y,z),to)){
        return this.smooth(id,to)
      }
      if(abs(a)===half||abs(b)===half)continue
      for(let dir=0;dir<8;dir++){
        const other=id+directions[dir],slot=this.slots[other]
        if(slot<0)continue
        const cost=this.costs[id]+(dir>=4?Math.SQRT2:1)
        if(slot&&cost>=this.costs[other])continue
        const u=other%span-half,v=Math.floor(other/span)-half
        const xx=from.x+u*stride,zz=from.z+v*stride
        const m=this.step((x+xx)*.5,(z+zz)*.5,y,radius)
        if(m===invalid)continue
        const h=this.step(xx,zz,m,radius)
        if(h===invalid)continue
        const road=stay&&this.lastRoad?.53:0
        // A very small keep-right preference resolves equal paths. Give a
        // stronger preference to breathing space around corners and boots.
        const extra=road+(u*gz<v*gx?.025:0)+(this.blocked(xx,h,zz,.39)?.37:0)+abs(y-h)*1.28
        const g=cost+extra
        if(slot&&g>=this.costs[other])continue
        this.costs[other]=g;this.back[other]=id;this.samples[other]=h
        const dx=abs(u-gx),dz=abs(v-gz)
        this.put(other,g+1.08*(max(dx,dz)+min(dx,dz)*.4142))
      }
    }
  }
  private onRoad(p:Vector3){
    return this.space.ground(p.x,p.z,p.y+.149,undefined,false).body?.surface==='road'
  }
  private link(){
    if(this.linked)return
    this.linked=true
    for(const trail of this.trails){
      const lane:Crossing[]=[],n=trail.nodes.length
      for(let i=0;i<n;i=min(n-1,i+4)){
        const at=trail.nodes[i]
        const knot={at,trail,goal:i,index:lane.length,lane}
        lane.push(knot)
        this.crossings.add(knot,at.x,at.z,1.85)
        if(i===n-1)break
      }
    }
  }
  private branch(from:Vector3,trail:Trail,goal:number,dir:number){
    this.link()
    const queue:Hop[]=[],seen=new Set<Crossing>()
    const enqueue=(k:Crossing,via?:Hop)=>{
      if(seen.has(k))return
      const p=via?.crossing.at??from
      if(abs(k.at.y-p.y)>.46||dist2(k.at,p)>1.85**2||!this.clear(p,k.at,.249))return
      seen.add(k)
      queue.push({crossing:k,cost:(via?.cost??0)+k.at.distanceTo(p),via})
    }
    for(const k of this.crossings.at(from))enqueue(k)
    let chosen:Hop|undefined,score=0,heading=dir
    for(let i=0;i<min(queue.length,92);i++){
      const h=queue[i],k=h.crossing,n=trail.nodes.length
      const delta=(k.goal-goal)*dir,steps=delta<0&&trail.closed?delta+n:delta
      // First choice is to get back to the same route past the blockage.
      // A junction into another open street beats reversing in a doorway.
      const d=dist2(k.at,from)
      if(k.trail===trail&&steps>=5&&(!trail.closed||steps<n*.63)&&d>2.15**2){
        chosen=h;heading=dir;break
      }
      if(k.trail!==trail&&d>3.4**2&&h.via?.crossing.trail===k.trail){
        const merit=Math.sqrt(d)-h.cost*.48
        if(merit>score){
          chosen=h;score=merit
          heading=k.index-h.via.crossing.index===1||!k.index&&h.via.crossing.index>1?1:-1
        }
      }
      const a=k.lane,j=k.index,m=a.length
      if(j||k.trail.closed)enqueue(a[(j+m-1)%m],h)
      if(j+1<m||k.trail.closed)enqueue(a[(j+1)%m],h)
      for(const l of this.crossings.at(k.at))if(l.trail!==k.trail)enqueue(l,h)
    }
    if(!chosen)return
    const points:Vector3[]=[]
    for(let q:Hop|undefined=chosen;q;q=q.via)points.push(q.crossing.at)
    const end=chosen.crossing
    return {points:points.reverse(),resume:{trail:end.trail,goal:end.goal,dir:heading}}
  }
  check(from:Vector3,trail:Trail,goal:number,dir:number,to:Vector3|undefined,speed:number){
    this.owner=from;this.people=false
    const reach=clamp(1.02+speed*.74,1.5,3.24)
    if(to){
      const d=Math.sqrt(dist2(from,to))
      if(d<=reach)return !this.clear(from,to,.277)
      return !this.clear(from,this.edge.copy(from).lerp(to,reach/d),.277)
    }
    for(let j=0;j<min(11,trail.nodes.length);j++){
      const i=along(trail,goal,dir*j)
      if(i<0)break
      const q=trail.nodes[i],d=dist2(from,q)
      if(j===0&&d>.79**2&&!this.clear(from,d>reach*reach?this.edge.copy(from).lerp(q,reach/Math.sqrt(d)):q))return true
      if(d>reach*reach)break
      if(this.blocked(q.x,q.y,q.z,.29))return true
    }
    return false
  }
  valid(from:Vector3,target:Vector3){
    this.owner=from;this.people=false
    const d=dist2(from,target)
    return this.clear(from,d>1.63**2?this.edge.copy(from).lerp(target,1.63/Math.sqrt(d)):target)
  }
  private approach(from:Vector3,to:Vector3){
    // A driver may be well away from the nearest traced pavement. Use a
    // supported intermediate stop within this grid. Keep a blocked desk or
    // someone's occupied seat as their assignment, never as a through path.
    const d=Math.sqrt(dist2(from,to))
    if(d<=10.75&&!this.blocked(to.x,to.y,to.z,.239))return to
    const dx=(to.x-from.x)/d,dz=(to.z-from.z)/d
    for(let i=min(9,d-.57);i>.58;i-=.42){
      const x=from.x+i*dx,z=from.z+i*dz
      const y=this.step(x,z,from.y+(to.y-from.y)*i/d,.341)
      if(y!==invalid)return vec(x,y,z)
    }
  }
  request(from:Vector3,trail:Trail,goal:number,dir:number,to:Vector3|undefined,strong:boolean,far:boolean):Route|false|undefined{
    if(this.budget<(far?2:1))return false
    this.budget--
    this.owner=from;this.people=strong
    if(to||dist2(from,trail.nodes[goal])>10.8**2){
      const end=to?.clone()??trail.nodes[goal]
      const destination=this.approach(from,end)
      const points=destination&&this.grid(from,destination,strong)
      if(points?.length)return {points,target:to?end:undefined}
      if(to)return
    }
    let index=-1,clear=0
    for(let j=0;j<min(40,trail.nodes.length);j++){
      const i=along(trail,goal,dir*j)
      if(i<0)break
      const q=trail.nodes[i],d=dist2(from,q)
      if(d>10.8**2)break
      if(this.blocked(q.x,q.y,q.z,.267)){clear=0;index=-1;continue}
      if(++clear>=2||d>1.8**2)index=i
      if(clear>=5&&d>4.17**2)break
    }
    if(index>=0&&dist2(from,trail.nodes[index])>.64**2){
      const points=this.grid(from,trail.nodes[index],strong)
      if(points?.length)return {points,resume:{trail,goal:index,dir}}
    }
    if(!strong)return
    const alternate=this.branch(from,trail,goal,dir)
    if(alternate)return alternate
    // A true dead end. Retrace to a supported point behind us rather than
    // reversing a single node (which can still be under the same vehicle).
    for(let i=min(trail.nodes.length-1,16);i>0;i--){
      const j=along(trail,goal,-i*dir)
      if(j<0)continue
      const p=trail.nodes[j]
      if(dist2(p,from)>.47**2&&this.clear(from,p,.245))return {points:[p],resume:{trail,goal:j,dir:-dir}}
    }
  }
}

// Each walker keeps the chosen side until the last real corner. Progress
// is measured against a waypoint: being pushed sideways or oscillating in
// place cannot keep resetting the blockage timer.
export class FootRoute {
  private plan?:Route
  private index=0
  private scan=0
  private point?:Vector3
  private best=Infinity
  private stuck=0
  private failures=0
  private hold=false
  private readonly interval:number
  constructor(serial:number){
    this.interval=.235+.017*(serial%7)
    this.scan=(serial%13)*.014
  }
  get active(){return !!this.plan}
  get waiting(){return this.hold}
  get givingWay(){return !!this.plan?.courtesy}
  get movingAround(){return !!this.plan||this.hold}
  yielding(){this.stuck=0}
  makeWay(street:Pavement,p:Vector3,peer:Vector3,dx:number,dz:number){
    const bypass=street.layBy(p,peer,dx,dz)
    if(!bypass)return false
    this.clear()
    this.plan=bypass
    return true
  }
  clear(){
    this.plan=undefined;this.hold=false
    this.scan=this.index=this.failures=this.stuck=0
    this.point=undefined;this.best=Infinity
  }
  arrival(p:Vector3){
    const a=this.plan
    if(!a)return
    while(this.index<a.points.length&&abs(p.y-a.points[this.index].y)<.35&&dist2(p,a.points[this.index])<.166**2)this.index++
    if(this.index===a.points.length){
      if(a.courtesy){this.index--;this.hold=true;return}
      this.clear()
      return a.resume
    }
  }
  guide(street:Pavement,dt:number,p:Vector3,trail:Trail,goal:number,dir:number,to:Vector3|undefined,speed:number,far:boolean){
    const a=this.plan
    if(a?.courtesy){
      const c=a.courtesy
      c.remaining-=dt
      if(c.remaining<=0||this.hold&&((c.peer.x-p.x)*c.dx+(c.peer.z-p.z)*c.dz< -1.09)){
        this.clear()
        return
      }
      return this.hold?p:a.points[this.index]
    }
    if(a&&(to?!a.target||dist2(to,a.target)>1.7**2:!!a.target))this.clear()
    const point=this.plan?.points[this.index]??to??trail.nodes[goal]
    const d=Math.sqrt(dist2(point,p))
    if(this.point!==point||d<this.best-.073){
      this.point=point;this.best=d;this.stuck=0
    }else if(!this.hold)this.stuck+=dt
    const jam=this.stuck>.68
    this.scan-=dt
    if(this.scan<=0||jam&&!this.hold){
      this.scan=far?.74+this.interval:this.interval
      // Offscreen actors only need route repair once their next normal
      // walking step actually stalls. Near actors can steer in advance.
      if(jam||this.failures||(this.plan?!street.valid(p,point):
          !far&&street.check(p,trail,goal,dir,to,speed))){
        const next=street.request(p,trail,goal,dir,to,jam||this.failures>0,far)
        if(!next){
          this.hold=true
          this.scan=next===false?.026:this.failures?.89+this.interval:.29
          if(next!==false)this.failures++
          return p
        }
        this.plan=next;this.index=0;this.stuck=this.failures=0
      }
      // If the budget deferred a request, the original body may already
      // have moved out of the way by the time the probe runs again.
      this.hold=false
    }
    if(this.hold)return p
    return this.plan?.points[this.index]
  }
}
