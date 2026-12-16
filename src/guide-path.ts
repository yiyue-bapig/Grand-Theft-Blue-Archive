import {RouteSearch,legs,type RouteTree} from './route-tree'
import type {Vector3} from 'three'
import type {City} from './city'
import {WATER} from './render'
import {abs,cos,hypot,mix,sin,type Pt,type XZ} from './math'

type Mode='foot'|'car'|'boat'
export type GuideLeg=Mode|'swim'|'lift'
type Anchor=[x:number,z:number,level?:number]
type Edge={from:number,leg:GuideLeg,cost:number}
type Node={p:Pt,mode:Mode,links:Edge[]}
type Link={id:number,cost:number,via?:Pt}
const distance=(a:Pt,b:Pt)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const point=(a:Pt,b:Pt,t:number):Pt=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const rate={foot:1,car:.28,boat:.38,swim:2.5,lift:.7}

// Sparse, directed network. Arriving by vehicle allows one change to foot.
// The reverse is deliberately absent: an unoccupied road cannot supply a car.
// Identical XZ positions on different floors remain distinct graph vertices.
class CampusNetwork{
  nodes:Node[]=[]
  private keys=new Map<string,number>()
  private roads:number[]=[]
  constructor(private city:City){
    this.avenues()
    this.land()
    this.water()
    this.keys.clear()
    this.roads=[]
  }
  private node(p:Pt,mode:Mode='foot'){
    const key=mode+' '+p.map(n=>Math.round(n*100)).join(' ')
    const found=this.keys.get(key)
    if(found!==undefined)return found
    const id=this.nodes.length
    this.keys.set(key,id)
    this.nodes.push({p,mode,links:[]})
    return id
  }
  private link(a:number,b:number,leg:GuideLeg,extra=0,oneWay=false){
    if(a===b)return
    const u=this.nodes[a],v=this.nodes[b]
    const cost=distance(u.p,v.p)*rate[leg]+extra
    // Do not send pedestrians swimming merely to shorten a route that has
    // a bridge. The penalty applies on entry, never to a swimmer coming out.
    const wet=leg==='swim'
    v.links.push({from:a,leg,cost:cost+(wet&&u.p[1]>=-.2&&v.p[1]<-.2?900:0)})
    if(!oneWay)u.links.push({from:b,leg,cost:cost+(wet&&v.p[1]>=-.2&&u.p[1]<-.2?900:0)})
  }
  private ground([x,z,h=0]:Anchor):Pt{
    const y=this.city.space.ground(x,z,h+.28,undefined,false).height
    return [x,abs(y-h)<.72?y:h,z]
  }
  private street(p:Pt){
    const car=this.node(p,'car'),foot=this.node(p)
    if(!this.nodes[foot].links.some(e=>e.from===car)){
      this.link(car,foot,'foot',3,true)
      this.roads.push(car)
    }
    return car
  }
  private roadEdge(a:number,b:number){
    this.link(a,b,'car')
    this.link(this.node(this.nodes[a].p),this.node(this.nodes[b].p),'foot')
  }
  private nearestRoad(x:number,z:number,count=this.roads.length){
    let id=-1,best=Infinity
    for(let i=0;i<count;i++){
      const j=this.roads[i],p=this.nodes[j].p
      const d=(p[0]-x)**2+(p[2]-z)**2
      if(d<best){id=j;best=d}
    }
    return id
  }
  private drive(points:XZ[],loop:boolean,join:boolean){
    const count=this.roads.length
    let first=-1,last=-1
    for(let i=0;i<points.length-(loop?0:1);i++){
      const [x,z]=points[i],[u,v]=points[(i+1)%points.length]
      const n=Math.max(1,Math.ceil(hypot(u-x,v-z)/4.5))
      for(let j=i?1:0;j<=n;j++){
        const id=this.street(this.ground([mix(x,u,j/n),mix(z,v,j/n)]))
        if(last>=0)this.roadEdge(last,id)
        if(first<0)first=id
        last=id
      }
    }
    if(join&&count&&first>=0)for(const id of [first,last]){
      const p=this.nodes[id].p,k=this.nearestRoad(p[0],p[2],count)
      if(distance(p,this.nodes[k].p)<10)this.roadEdge(id,k)
    }
  }
  private avenues(){
    // Preserve the exact smoothed roads and the two T-junctions used by traffic.
    for(const loop of [true,false])for(const r of this.city.roads)
      if(r.loop===loop)this.drive(r.points,r.loop,!loop)
    // The neighbourhood streets in the southern port have their own paving.
    if(this.roads.length){
      this.drive([[-118.79,12],[-118.79,38.49],[-118.79,56.89],[-118.79,63]],false,true)
      this.drive([[-152.53,38.49],[-118.79,38.49],[-84.15,38.49]],false,false)
      this.drive([[-84.15,12],[-84.15,38.49],[-84.15,50.8],[-87.39,56.89],[-118.79,56.89],
        [-127,56.89],[-143.93,52.23],[-152.53,48.3],[-152.53,38.49],[-152.53,17.1]],false,true)
    }
  }
  private path(points:Pt[],leg:GuideLeg='foot'){
    const mode=leg==='boat'?'boat':'foot'
    let last=this.node(points[0],mode)
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      const n=leg==='lift'?1:Math.max(1,Math.ceil(distance(a,b)/(leg==='boat'?10:4.5)))
      for(let j=1;j<=n;j++){
        const p=j===n?b:point(a,b,j/n)
        const id=this.node(p,mode)
        this.link(last,id,leg)
        last=id
      }
    }
  }
  private land(){
    const walk=(...line:Anchor[])=>this.path(line.map(p=>this.ground(p)))
    const cross=(x:number,z:number,...path:Anchor[])=>{
      const road=this.nearestRoad(x,z)
      if(road>=0)this.path([this.nodes[road].p,...path.map(p=>this.ground(p))])
    }
    // Lotus bridges and the paved island circuit. Each road connection is
    // explicit so that no bridge is joined to a channel beneath it.
    cross(0,-64,[0,-64],[0,-54],[0,-34],[0,0],[0,34],[0,65],[0,80.08])
    walk([-79,0],[-54,0],[-34,0],[0,0],[34,0],[58,0],[63,0])
    for(const i of [-1,1])for(const j of [-1,1])
      walk([0,34*j],[23*i,34*j],[29*i,31*j],[34*i,24*j],[34*i,0])
    walk([0,-34],[-15,-34],[-21,-37.52],[-21,-40],[-29.76,-40.08])
    walk([-15,-34],[-23.4,-31.43],[-29,-31],[-39.87,-26.9],[-51,-25],[-67,-25],[-79,-25])
    cross(-86,-25,[-79,-25])
    cross(-86,0,[-79,0])
    cross(-27,-64,[-27.2,-53],[-27.2,-43],[-21,-40])
    walk([0,65],[-21,65],[-31,58],[-31,48],[-34,24])
    walk([-34,24],[-44,34],[-51,36],[-57,39])
    walk([0,65],[0,62],[18,62],[26,60],[28.1,50],[32,41],[34,24])
    // Chamber and museum. Retain all slope endpoints and both entrances.
    walk([0,-64],[0,-72.2],[0,-76.3,1.26],[0,-83.8,1.26],[0,-87.9],[0,-89],[0,-92],[0,-107])
    walk([0,-107],[0,-118.43],[0,-126.5,2.43],[0,-134.8,2.52],[0,-145,2.52])
    for(const s of [-1,1]){
      walk([0,-92],[11*s,-92],[17.2*s,-91.15])
      walk([0,-107],[11*s,-107],[18*s,-107],[27*s,-107])
      walk([11*s,-92],[11*s,-107])
    }
    // West market, covered gallery, inn and the foot of the western trail.
    cross(-41,-64,[-41.62,-71.31],[-41.3,-85.64],[-42,-102],[-40.22,-107])
    cross(-83,-64,[-82.78,-71.26],[-82.27,-92.62],[-83.73,-107],[-82.73,-130.97],[-71.5,-130.97])
    walk([-27,-107],[-40.22,-107],[-46.2,-107],[-59.78,-105.4],[-62.57,-107.66],[-71.5,-107],[-83.73,-107],[-108,-107])
    walk([-46.2,-107],[-48.28,-109.93])
    walk([-71.5,-107],[-71.5,-114.393],[-71.5,-120.15],[-71.5,-125.907],[-71.5,-130.97])
    walk([-46.2,-107],[-46.2,-91.51],[-46.2,-81.8,5.4],[-46.2,-80,5.4],[-23,-80,5.4],[-13.035,-80,5.4],[-7.465,-80,7.68],[0,-80,7.68])
    cross(-121,-107,[-108,-107])
    // Sloped tea fields use the actual triangular height function.
    const hike=(...line:XZ[])=>{
      const points:Pt[]=[]
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[u,v]=line[i]
        const n=Math.ceil(hypot(u-x,v-z)/1.32)
        for(let j=i===1?0:1;j<=n;j++){
          const a=mix(x,u,j/n),b=mix(z,v,j/n)
          points.push([a,this.city.space.ground(a,b,11.9,undefined,false).height,b])
        }
      }
      this.path(points)
    }
    cross(-195,-110,[-187.41,-109.56])
    hike([-187.41,-109.56],[-185,-108],[-182,-106],[-176,-107],[-171,-112],[-166,-112])
    hike([-166,-112],[-163.53,-112.73],[-160.4,-114.8])
    hike([-166,-112],[-166.49,-109.26])
    hike([-166,-112],[-159,-121],[-158,-133],[-148,-143],[-133,-151],[-120,-155],[-111.3,-165])
    cross(-106,-165,[-111.3,-165])
    // The eastern shopping lane crosses the reading passage at street level.
    walk([27,-107],[37.56,-107],[45,-107],[56.1,-107],[76.56,-107],[86.19,-101.41],[89.69,-98],[101.45,-96.5])
    walk([56.1,-107],[56.1,-111.04])
    walk([37.56,-107],[37.23,-99.39],[39.32,-89.64],[40,-81.15],[37,-78],[31.8,-78],[31.8,-81.15])
    cross(32,-64,[31.8,-71],[31.8,-81.15])
    cross(76,-64,[76.56,-72],[76.56,-107],[76.19,-122.32],[72.28,-125.19],[63.11,-125.15],[63.11,-107],[56.1,-107])
    cross(101,-64,[101.42,-73.4],[101.45,-79.8],[102.6,-87.25],[103.54,-90.98],[101.45,-96.5],[101.5,-106.8],[101.74,-116.16])
    walk([101.5,-106.8],[105.24,-106.8])
    walk([102.6,-87.25],[105.24,-85.35])
    // The falls have two stacked paths on the same cliff. Follow the flights
    // in their rotated local frame so a projected crossing cannot skip a stair.
    const falls=this.city.g.at(132,0,-110,-.075)
    const f=(x:number,z:number,h=.1):Anchor=>[...falls.xz(x,z),h]
    walk([101.74,-116.16],[101,-118.8],f(-29,-6.5),f(-24,-6.5),f(0,-6.5),f(22,-6.5))
    walk(f(-24,-6.5),f(-24,-8),f(-24,-19.6,5.9),f(-24,-23,5.9),f(-24,-34,11.4),
      f(-24,-35.7,11.4),f(-22.4,-35.7,11.4),f(-14.4,-35.7,15.5),f(-12.55,-35.7,15.5),
      f(-12.55,-21.5,15.5),f(-12.55,-8.1,15.5))
    walk(f(22,-6.5),f(22,-8),f(22,-19.6,6.25),f(22,-23,6.25),f(22,-34,12.4),
      f(22,-35.7,12.4),f(20.4,-35.7,12.4),f(15,-35.7,15.5),f(13.2,-35.7,15.5),
      f(13.2,-21.5,15.5),f(13.2,-8,15.5),f(19.54,-6.64,15.5))
    walk(f(-12.55,-21.5,15.5),f(13.2,-21.5,15.5))
    // Kindergarten's east and courtyard doors lead to the same clear aisle.
    cross(-86,-32,[-93.27,-32],[-101.79,-32],[-108,-32],[-114,-32],[-118,-32],[-122.75,-33.435])
    walk([-114,-32],[-114,-33.2])
    cross(-118,12,[-118,6.35],[-118,-4.392],[-118,-22.898],[-118,-25.791],[-118,-32])
    walk([-118,-4.392],[-110.1,-4.17])
    this.east(walk,cross)
    this.harbor(walk,cross)
    // The bamboo coast is an island. A traversable sloping beach connects
    // the bay to the real planting gaps and both of the quiet listening sites.
    walk([-40.5,110],[-34,116],[-27,116],[-22,122],[-15,130],[-10,131],[3.7,131],[10.85,128.23],[14.4,130.38])
    walk([10.85,128.23],[19,127.6],[27.82,125.95],[35,132])
    walk([27.82,125.95],[27.82,134.41])
    walk([35,132],[41.33,132,3.08],[49,132,3.08],[56.67,132,3.08],[63,132],[66,132],[73,136],[78,145],[88,154])
    walk([3.7,131],[1,139],[2,153],[-3.5,164],[-5,169],[-5.1,172.1])
    walk([19,127.6],[16,126.12],[16,116.48,4.63],[16,113.52,4.63],[22.9,113.1,4.63],
      [24.9,115.43,4.63],[28,114.69,4.63],[28,108.48,8.82],[28,104.7,8.82],
      [43,102,8.82],[58,102,8.82],[68,107,8.82],[77,117,8.82])
  }
  private east(walk:(...p:Anchor[])=>void,cross:(x:number,z:number,...p:Anchor[])=>void){
    cross(133,-10,[139.64,-10],[144.05,-11.58],[144.2,-15.42])
    walk([139.64,-10],[145.8,-10],[147.6,-10],[156,-10,3.6],[163.6,-10,3.6])
    // The armillary sphere fills the centre of the hall. Walk around it.
    for(const s of [-1,1])walk([163.6,-10,3.6],[167,-10+4.2*s,3.6],[175,-10+4.2*s,3.6],[179.69,-10,3.6])
    walk([179.69,-10,3.6],[188,-10,3.675])
    this.path([[188,3.675,-10],[188,21.675,-10]],'lift')
    walk([188,-10,21.675],[182,-10,21.6],[174,-10,21.6],[167.91,-7.52,21.6])
    walk([174,-10,21.6],[169.65,-14.38,21.6])
    cross(133,-33,[141.74,-33],[141.68,-17.54],[139.64,-10])
    cross(133,-39,[127,-39],[121,-39])
    walk([127,-39],[127,-33],[141.74,-33])
    cross(133,11,[142.48,11.62],[142.03,-5.48],[139.64,-10])
    cross(150,44,[150,55],[142.03,58.43],[134.2,62.65],[129.26,69.33],[126.63,70.54],[121.11,70.57],[119.02,72.85],[119.36,82.4],[119.52,96.8])
    cross(170,44,[170,62],[173,64],[184.511,64],[184.511,64.71])
  }
  private harbor(walk:(...p:Anchor[])=>void,cross:(x:number,z:number,...p:Anchor[])=>void){
    // The southern institute uses its original rotated construction frame.
    const r=this.city.interiors.find(room=>room.tag==='炼丹术研究所')?.g
    if(!r)return
    const p=(x:number,z:number,h=0):Anchor=>[...r.xz(x,z),r.y+h]
    cross(-118.79,63,[-119,66],[-119,90.32],p(-8.1,-10.919),p(0,-11),p(0,-7),p(0,0))
    walk(p(0,0),p(-3.77,0))
    walk(p(0,0),p(0,7),p(0,12.83),p(0,19.58))
    walk(p(0,0),p(0,4.95),p(7.855,5.36),p(7.855,4.525),p(7.855,-4.525,4.92),p(7.855,-5.42,4.92),
      p(-.91,-5.42,4.92),p(-.91,-1.47,4.92),p(0,.543,4.92),p(0,3.28,4.92),p(-1.92,3.28,4.92))
    walk(p(0,19.58),[-126,130])
    walk(p(0,-11),[-108,93],[-108,87])
    cross(-84.15,38.49,[-80.63,38.49],[-80.65,31],[-77,31])
    cross(-147,12,[-147,12],[-152,16],[-160,15],[-174.775,15.239],[-181,15])
  }
  private water(){
    const sea=([x,z]:XZ):Pt=>[x,WATER,z]
    const lane=(...p:XZ[])=>{
      const channel=p.map(sea)
      this.path(channel,'boat')
      this.path(channel,'swim')
    }
    const dock=(water:XZ,shore:Anchor)=>{
      const p=sea(water),q=this.ground(shore)
      const approach:Pt[]=[p]
      for(let i=1;i<8;i++){
        const t=i/8,[x,,z]=point(p,q,t)
        const y=this.city.space.ground(x,z,.31,undefined,false).height
        approach.push([x,Math.max(WATER,y),z])
      }
      this.path([...approach,q],'swim')
      this.link(this.node(p,'boat'),this.node(p),'swim',5,true)
    }
    dock([0,89.5],[0,80.08])
    dock([-126,139],[-126,130])
    dock([-49.4,101.6],[-40.5,110])
    dock([97,162.1],[88,154])
    dock([-68,31],[-77,31])
    dock([-65,39],[-57,39])
    dock([-190,15],[-181,15])
    dock([-108,78.4],[-108,87])
    dock([112,-39],[121,-39])
    dock([115,-99],[106,-99])
    this.path([this.ground([106,-99]),this.ground([101.45,-96.5])])
    lane([-126,139],[-108,141],[-81,143],[-76,125],[-67,108],[-56,92],[-42,84],[-28,84],[-11,91],[0,89.5])
    lane([-67,108],[-49.4,101.6],[-42,84])
    lane([-42,84],[-62,74],[-68,59],[-68,31],[-68,13],[-65,0])
    lane([-68,31],[-66,35],[-65,39],[-68,59])
    lane([-68,59],[-93,80],[-108,78.4],[-89,80],[-72,84],[-56,92])
    // Under the central deck the axes between the pier rows stay clear.
    lane([-65,0],[-56,0],[-30,0],[0,0],[26,0],[49,0],[58,-10],[72,-24],[95,-17])
    lane([26,0],[12,0],[12,12],[10,26],[0,26],[-10,26],[-12,12],[-12,0],
      [-12,-12],[-10,-26],[0,-26],[10,-26],[12,-12],[12,0])
    lane([0,-45],[0,-26],[0,0],[0,26],[0,44],[0,50])
    lane([0,89.5],[9,91],[22,84],[35,79],[61,66],[78,42],[87,15],[95,-17],[112,-39],[115,-77],[115,-99])
    lane([-81,143],[-77,158],[-62,172],[-40,182],[-20,188],[6,189],[54,182],[76,176],[96,166],[114,155],
      [142,137],[159,119],[174,101],[184,79],[208,70],[231,40],[231,-38],[227,-92],[202,-110],[165,-111])
    lane([96,166],[97,162.1])
    lane([-126,139],[-155,117],[-165,75],[-166,37],[-190,31],[-190,15],[-193,2],[-205,-29],[-236,-55],[-222,-107])
    lane([115,-99],[132,-104.4],[153,-104.4],[160,-105.1],[165,-111],[173,-118],[171,-155],
      [141,-182],[111,-188],[72,-183],[0,-184],[-39,-193],[-59,-210],[-74,-213],[-103,-207],
      [-144,-191],[-183,-172],[-211,-149],[-222,-107])
  }
}

// Reverse shortest-path tree. The destination, network costs and next hop
// stay valid as the player moves. Only the few local links need resampling.
export class GuidePath{
  note=''
  legs:GuideLeg[]=[]
  complete=false
  private graph:Node[]
  private readonly search:RouteSearch
  private readonly cells=new Map<number,number[]>()
  private tree!:RouteTree
  private last=''
  private partial=false
  private terminal=new Map<number,Link>()
  private scratch:XZ=[0,0]
  constructor(private city:City){
    this.graph=new CampusNetwork(city).nodes
    this.search=new RouteSearch(this.graph)
    for(let i=0;i<this.graph.length;i++){
      const {p}=this.graph[i],key=Math.floor(p[0]/24)*65536+Math.floor(p[2]/24)
      let row=this.cells.get(key)
      if(!row)this.cells.set(key,row=[])
      row.push(i)
    }
  }
  prepare(goal:Pt){
    const mode=goal[1]<=WATER+.24?'boat':'foot'
    if(this.last!==mode+goal.join('/'))this.search.prepare(this.connect(goal,mode,true))
  }
  close(){this.search.close()}
  private clear(a:Pt,b:Pt,mode:Mode){
    const water=mode==='boat',car=mode==='car',space=this.city.space
    const swim=mode==='foot'&&(a[1]<-.2||b[1]<-.2)
    const r=water?.82:car?.91:.25,step=car?.24:.29
    const n=Math.max(1,Math.ceil(distance(a,b)/(water?.54:car?.39:.22)))
    let y=swim?Math.max(a[1],WATER):a[1]
    for(let i=1;i<=n;i++){
      const x=mix(a[0],b[0],i/n),z=mix(a[2],b[2],i/n)
      if(!water){
        const floor=space.ground(x,z,y+step,undefined,false).height
        const h=swim?Math.max(WATER,floor):floor
        if(h<y-step-.002||!swim&&h< -.25)return false
        // A chord over the top of a flight may be walkable in projection
        // while putting the next guide marker under the actual landing.
        if(!swim&&abs(h-mix(a[1],b[1],i/n))>.227)return false
        y=h
      }
      const lower=water?WATER-.19:y+step,upper=water?WATER+1.58:y+(car?1.65:1.575)
      for(const body of space.near(x,z)){
        if(!body.active||!body.solid||body.feature==='gate'&&!car||body.bottom>=upper||body.top<=lower+.001)continue
        if(body.cap&&body.height(x,z)<=lower+.001)continue
        if(body.separate(x,z,r,this.scratch))return false
      }
    }
    return water||abs(y-Math.max(WATER,b[1]))<.39
  }
  private nearby(p:Pt,mode:Mode,goal=false){
    const radius=mode==='boat'?115:mode==='car'?24:p[1]<-1?94:23
    const found:Link[]=[]
    const x1=Math.floor((p[0]+radius)/24),z1=Math.floor((p[2]+radius)/24)
    for(let x=Math.floor((p[0]-radius)/24);x<=x1;x++)for(let z=Math.floor((p[2]-radius)/24);z<=z1;z++){
      const row=this.cells.get(x*65536+z)
      if(!row)continue
      for(const id of row){
        const n=this.graph[id],q=n.p
        if(n.mode!==mode||(!goal&&!Number.isFinite(this.tree.costs[id])))continue
        if(mode==='foot'&&p[1]>=-.2&&q[1]<-.2)continue
        const dx=p[0]-q[0],dz=p[2]-q[2],dy=p[1]-q[1]
        if(abs(dx)>radius||abs(dz)>radius||abs(dy)>radius*.68)continue
        const d=hypot(dx,dy,dz)
        if(d>radius)continue
        found.push({id,cost:d*rate[mode==='foot'&&p[1]<-.2?'swim':mode]})
      }
    }
    found.sort((a,b)=>a.cost-b.cost||a.id-b.id)
    return found
  }
  private connect(p:Pt,mode:Mode,goal=false):Link[]{
    const near=this.nearby(p,mode,goal),links:Link[]=[]
    const shortest=near[0]?.cost??Infinity
    for(const link of near.slice(0,24)){
      if(links.length>=5||links.length&&link.cost>shortest+6*rate[mode])break
      const q=this.graph[link.id].p
      if(link.cost<.02||(goal?this.clear(q,p,mode):this.clear(p,q,mode)))links.push(link)
    }
    if(links.length||!near.length||mode!=='foot'||p[1]<-.2)return links
    // Walk around an occasional tree or corner, without running a world grid
    // search on a frame where the player has just left the marked path.
    for(const r of [2.6,5.4,8.1]){
      for(let i=0;i<12;i++){
        const x=p[0]+r*cos(i*Math.PI/6),z=p[2]+r*sin(i*Math.PI/6)
        const y=this.city.space.ground(x,z,p[1]+.37,undefined,false).height
        const via:Pt=[x,y,z]
        if(y< -1.32||!this.clear(p,via,mode))continue
        for(const {id}of near.slice(0,6)){
          const q=this.graph[id].p
          if(this.clear(via,q,mode)){
            links.push({id,via,cost:distance(p,via)+distance(via,q)})
            break
          }
        }
      }
      if(links.length)break
    }
    return links
  }
  private plan(goal:Pt,mode:Mode){
    const key=mode+goal.join('/')
    if(this.last===key)return
    this.last=key
    this.terminal.clear()
    const entries=this.connect(goal,mode,true)
    this.partial=!entries.length
    if(this.partial){
      // A free map pin may fall on a roof, deep inside a wall, or outside
      // the available routes. End at the closest known point, never draw
      // a last straight line to it through the obstruction.
      let best=Infinity,id=-1
      for(let j=0;j<this.graph.length;j++){
        const node=this.graph[j]
        if(node.mode!==mode||(node.p[1]<-.2)!==(goal[1]<-.2))continue
        const d=distance(goal,node.p)
        if(d<best){best=d;id=j}
      }
      if(id>=0)entries.push({id,cost:0})
    }
    for(const e of entries)this.terminal.set(e.id,e)
    this.tree=this.search.run(entries,this.tree)
  }
  solve(start:Vector3,goal:Pt,mode:Mode):Pt[]{
    const here:Pt=[start.x,start.y,start.z]
    const out:Pt[]=[here]
    this.legs=[];this.note='';this.complete=false
    const add=(p:Pt,leg:GuideLeg)=>{
      if(distance(out[out.length-1],p)<.0001)return
      out.push([...p]);this.legs.push(leg)
    }
    // A refresh can occur while the cabin is in the shaft, or during the
    // airborne part of a running jump. Resolve from the next supported
    // landing but keep the exact rider position as the first displayed point.
    let origin=here
    if(mode==='foot'&&start.y>-.2){
      const lift=this.city.actions.find(a=>a.kind==='lift'&&abs(a.pos.x-start.x)<2.34&&abs(a.pos.z-start.z)<2.34&&
        start.y>Math.min(a.pos.y,a.to.y)+.3&&start.y<Math.max(a.pos.y,a.to.y)-.3)
      if(lift){
        const p=abs(lift.pos.y-goal[1])<abs(lift.to.y-goal[1])?lift.pos:lift.to
        origin=[p.x,p.y,p.z]
        add(origin,'lift')
      }else{
        const y=this.city.space.ground(start.x,start.z,start.y+.08,undefined,false).height
        if(y>=-.2&&start.y-y>.21&&start.y-y<1.6)origin=[start.x,y,start.z]
      }
    }
    const target=goal[1]<=WATER+.24&&mode==='boat'?'boat':'foot'
    const entry:GuideLeg=mode==='foot'&&here[1]<-.2?'swim':mode
    const exit:GuideLeg=target==='foot'&&goal[1]<-.2?'swim':target
    if(mode===target&&distance(origin,goal)<(mode==='boat'?45:14)&&this.clear(origin,goal,mode)){
      add(goal,entry==='swim'?entry:exit)
      this.complete=true
      if(this.legs[0]==='lift')this.note='到站后沿指引步行'
      return out
    }
    this.plan(goal,target)
    let total=Infinity,first:Link|undefined
    for(const link of this.connect(origin,mode)){
      const d=this.tree.costs[link.id]+link.cost
      if(d<total){total=d;first=link}
    }
    if(!first&&mode==='car'){
      const path=this.solve(start,goal,'foot')
      if(this.complete)this.note='前方无车道，请下车步行'
      return path
    }
    if(!first){
      this.note=mode==='boat'?'请先驶入开阔水面':mode==='car'?'请先驶回车道':'请先回到道路或入口'
      return out
    }
    let id=first.id
    if(first.via)add(first.via,entry)
    add(this.graph[id].p,entry)
    while(this.tree.next[id]>=0){
      const leg=legs[this.tree.way[id]]
      id=this.tree.next[id]
      add(this.graph[id].p,leg)
    }
    const end=this.terminal.get(id)
    if(end?.via)add(end.via,exit)
    if(end&&!this.partial)add(goal,exit)
    this.complete=!!end&&!this.partial
    if(!this.complete)this.note='路线止于附近，请自行接近标记'
    else if(mode==='car'&&this.legs.includes('foot'))this.note='停车后步行'
    else if(mode==='boat'&&target==='foot')this.note='靠岸后步行'
    else if(this.legs.includes('swim'))this.note=entry==='swim'?(exit==='swim'?'沿水道前往标记':'沿水道前往岸边'):'经浅滩渡水，可乘船或游泳'
    else if(this.legs.includes('lift'))this.note=goal[1]>start.y?'乘电梯上观景层':'乘电梯下楼'
    else if(goal[0]<-92&&goal[2]>87&&goal[1]>4&&start.y<4)this.note='进馆后走东侧木梯上楼'
    else if(goal[1]>6&&goal[0]<-144&&start.y<5)this.note='沿茶园石径上山'
    return out
  }
}
