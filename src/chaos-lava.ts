import {BoxGeometry,Color,DoubleSide,InstancedMesh,Matrix4,Mesh,PlaneGeometry,ShaderMaterial} from 'three'
import type {Campus} from './campus-api'
import {abs,half,hypot,max,min,vec,type Pt} from './math'
import {Body} from './space'

export const lavaId='chaos:lava',lavaTitle='地板是岩浆 · 莲桥生存'
export const lavaStart:Pt=[0,0,-24]
const duration=36,grace=5,step=3.36,width=2.62,limit=4.5
const oceanVertex=`
varying vec2 p,q;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  p=w.xz;q=position.xz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const oceanFragment=`
uniform float clock;
varying vec2 p,q;
void main(){
  vec2 cell=p*.56+vec2(.11,-.07)*clock;
  cell+=.145*sin(2.9*cell.yx+vec2(.83,-.58)*clock);
  vec2 edge=abs(fract(cell)-.5);
  float heat=smoothstep(.325,.5,max(edge.x,edge.y));
  float wave=.5+.5*sin(cell.x*5.-cell.y*7.+clock*1.3);
  vec3 red=mix(vec3(.45,.036,.072),vec3(.87,.125,.035),wave);
  vec3 c=mix(red,vec3(1.,.58,.092),heat);
  gl_FragColor=vec4(c,.94*(1.-smoothstep(61.,79.,length(q))));
}`
const padVertex=`
varying vec3 at,energy;
void main(){
  at=position;energy=instanceColor;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`
const padFragment=`
uniform float clock;
varying vec3 at,energy;
void main(){
  vec3 sea=mix(vec3(.025,.29,.64),vec3(.025,.52,.46),energy.g);
  float warn=smoothstep(.48,1.,energy.r);
  vec3 c=mix(sea,vec3(.94,.15,.09),warn);
  vec3 rim=mix(vec3(.82,.97,1.),vec3(1.,.54,.07),warn);
  if(at.y>.498){
    vec2 edge=abs(at.xz);
    float line=max(edge.x,edge.y);
    float r=abs(edge.x+edge.y-.17);
    float stamp=1.-smoothstep(.016,.025,r);
    c=mix(c,rim,max(stamp,smoothstep(.432,.444,line)));
    c+=energy.b*.13*(.5+.5*sin(clock*4.));
  }else{
    c*=.54+.25*at.y;
    if(abs(at.y-.29)<.055)c=rim;
  }
  gl_FragColor=vec4(c,1.);
}`

type Island={body:Body,heat:number,down:number,visited:boolean}
// The floor follows a single world height, including outside the islands.
// Existing rooftops, vehicle roofs and ledges can be alternate safe places.
export class Lava{
  private islands:Island[]=[]
  private clock={value:0}
  private plane=new Mesh(new PlaneGeometry(160,160).rotateX(-half),new ShaderMaterial({
    uniforms:{clock:this.clock},transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:oceanVertex,fragmentShader:oceanFragment
  }))
  private pads=new InstancedMesh(new BoxGeometry(1,1,1),new ShaderMaterial({
    uniforms:{clock:this.clock},vertexShader:padVertex,fragmentShader:padFragment
  }),32)
  private matrix=new Matrix4()
  private color=new Color()
  private goal=vec()
  private time=-grace
  private burned=0
  private damage=0
  private count=0
  private closed=false
  private broken=false
  private last=vec()
  constructor(private h:Campus){
    const {space,dynamic}=h.g.city
    for(let row=-5;row<=5;row++)for(let lane=-1;lane<=1;lane++){
      if(!row&&!lane)continue
      const x=lane*step,z=lavaStart[2]+row*step
      const top=.59+.32*max(0,abs(row)-1)+abs(lane)*.095
      const b=new Body(x,z,width*.5,width*.5,-.025,top,0,'metal','platform')
      b.name='chaos:lava';b.camera=false
      // The room is temporary. Keep these out of persistent ground caches.
      space.dynamic.push(b)
      const i=this.islands.push({body:b,heat:0,down:0,visited:false})-1
      this.paint(i)
    }
    this.pads.name='莲心桥 · 避热浮台'
    this.pads.frustumCulled=false
    this.plane.name='莲心桥 · 岩浆'
    this.plane.renderOrder=8
    this.plane.position.set(h.pos.x,-.06,h.pos.z)
    this.last.copy(h.pos)
    dynamic.add(this.plane,this.pads)
    h.call('heat:floor',0)
    h.say('5 秒后岩浆上涨 · 跳上蓝台，变红就换地方',2700)
  }
  private paint(i:number){
    const {body:b,down,visited,heat}=this.islands[i],up=down>0?0:1
    this.matrix.makeScale(width*up,(b.top-b.bottom)*up,width*up)
      .setPosition(b.x,up?(b.top+b.bottom)*.5:-6,b.z)
    this.pads.setMatrixAt(i,this.matrix)
    this.pads.setColorAt(i,this.color.setRGB(heat/limit,+visited,1))
    this.pads.instanceMatrix.needsUpdate=true
    this.pads.instanceColor!.needsUpdate=true
  }
  tick(){this.h.use('KeyF')}
  leave(){this.broken=true}
  after(dt:number){
    if(this.closed)return
    const h=this.h,g=h.g,p=h.pos,w=g.walker
    if(this.broken||g.active||g.transferring||p.distanceToSquared(this.last)>4||h.call('venue:inside')){
      h.finish(0,0,'请徒步留在室外，不能换乘或传送')
      return
    }
    this.last.copy(p)
    this.time+=dt
    const current=max(0,this.time),level=this.time<0?-.06:.21+1.16*current/duration
    this.clock.value=current+grace+min(0,this.time)
    this.plane.position.set(p.x,level,p.z)
    let standing:Island|undefined,nearest=Infinity
    for(let i=0;i<this.islands.length;i++){
      const a=this.islands[i],b=a.body
      if(a.down>0){
        a.down-=dt
        if(a.down<=0){
          if(b.contains(p.x,p.z,.38)&&p.y<b.top)a.down=.35
          else{a.down=0;b.active=true;this.paint(i)}
        }
        continue
      }
      if(w.grounded&&b.contains(p.x,p.z)&&abs(p.y-b.top)<.082){
        standing=a
        if(!a.visited){
          a.visited=true;this.count++
          h.cue('play:hit',p,.72)
        }
        const before=a.heat
        a.heat+=dt
        if(before<3.2&&a.heat>=3.2)h.cue('play:count',p)
        if(a.heat>=limit){
          b.active=false;a.down=5.3;a.heat=0
          h.cue('splash',p,.5)
        }
        this.paint(i)
        continue
      }
      if(a.heat>0){a.heat=max(0,a.heat-dt*.54);this.paint(i)}
      if(b.top<level+.105||a.heat>3.1||b.top>p.y+1.02)continue
      const d=hypot(b.x-p.x,b.z-p.z)
      const cost=d+(a.visited?1.8:0)+(b.top<p.y-.15?.65:0)
      if(cost<nearest&&d<7.7){
        nearest=cost
        this.goal.set(b.x,b.top,b.z)
      }
    }
    const hot=this.time>=0&&p.y<level+.008
    if(hot){this.burned+=dt;this.damage+=dt}
    else this.burned=max(0,this.burned-dt*.38)
    if(this.burned>=1||w.swimming){
      h.finish(0,0,'碰到岩浆 · 坚持 '+current.toFixed(1)+' 秒，踏过 '+this.count+' 座浮台',Math.floor(current))
      return
    }
    if(current+1e-6>=duration){
      const stars=this.count>=9?3:this.count>=5?2:1
      const score=360+this.count*80+Math.round(140*max(0,1-this.damage))
      h.finish(stars,stars*2,'坚持 36 秒 · '+this.count+' 座浮台 · '+score+' 分',score)
      return
    }
    const danger=standing&&standing.heat>2.6
    if(nearest<Infinity)h.target(this.goal,danger?'换台':'安全高处')
    const title=this.time<0?'快登高 · '+Math.ceil(-this.time)+' 秒':
      hot?'快离开岩浆！':danger?'浮台过热 · 快跳开':'坚持 '+Math.ceil(duration-current)+' 秒'
    const detail=hot?'耐热余量 '+Math.ceil((1-this.burned)*100)+'%':
      '浮台 '+this.count+(this.count<9?' / 9':' 座 ★★★')+' · '+(standing?'沉没前 '+max(0,limit-standing.heat).toFixed(1)+' 秒':'跳上蓝台或寻找高处')
    h.status(title,detail,hot?1-this.burned:current/duration,91)
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    const a=this.h.g.city.space.dynamic
    for(const {body} of this.islands){
      body.active=false
      const i=a.indexOf(body)
      if(i>=0)a.splice(i,1)
    }
    this.islands.length=0
    for(const m of [this.plane,this.pads]){
      m.removeFromParent()
      m.geometry.dispose();m.material.dispose()
    }
    this.pads.dispose()
    this.h.call('heat:floor',-1)
  }
}
