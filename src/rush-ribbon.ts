import {Group,Mesh,type BufferGeometry} from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {compact,lite} from './build-mode'
import {cos,PI,sin,TAU,type Pt} from './math'
import {Skyway,SkyDrive,TrackFrame,deckSide,deckWidth,spinnerAngle,spinnerRadius,spinnerY,width,type Feature,type Strip} from './rush-skyway'

export const ink=0x102844,blue=0x1969b3,teal=0x2adacf,cloud=0xbceaff,white=0xf1faff,
  gold=0xffc138,red=0xf25338
const sides=[-1,1]

// Temporary geometry is not merged into the persistent campus or its light maps.
export class CourseObjects {
  root=new Group()
  private geometry=new Set<BufferGeometry>()
  constructor(readonly city:City,name:string){
    this.root.name=name
    city.dynamic.add(this.root)
  }
  mesh(name:string,draw:((g:Build)=>void)|BufferGeometry){
    let geo:BufferGeometry
    if(typeof draw==='function'){
      const local=new GeometrySet(this.city.space,this.city.studio.atlas,true)
      draw(new Build(local))
      geo=local.get(0,0,0).finish()
    }else geo=draw
    this.geometry.add(geo)
    const mesh=new Mesh(geo,this.city.studio.scenery)
    mesh.name=name
    this.root.add(mesh)
    return mesh
  }
  clear(){
    this.root.removeFromParent()
    this.root.clear()
    for(const geo of this.geometry)geo.dispose()
    this.geometry.clear()
  }
}

// Cloud medallion. Its hole is open to the road behind.
export function medal(g:Build){
  for(let j=0;j<18;j++){
    const p=(i:number,r:number,z:number):Pt=>[sin(i*TAU/18)*r,cos(i*TAU/18)*r,z]
    const a=j,b=j+1,col=j%3===0?white:gold
    g.quad(p(a,.64,-.093),p(b,.64,-.093),p(b,.44,-.093),p(a,.44,-.093),col,K.lamp)
    g.quad(p(a,.44,.093),p(b,.44,.093),p(b,.64,.093),p(a,.64,.093),col,K.lamp)
    g.quad(p(a,.64,-.093),p(a,.64,.093),p(b,.64,.093),p(b,.64,-.093),0xd27b20,K.gold)
    g.quad(p(a,.44,.093),p(a,.44,-.093),p(b,.44,-.093),p(b,.44,.093),0xfde9a4,K.gold)
  }
  for(let j=0;j<4;j++){
    const p=(i:number,r:number):Pt=>[r*sin(i*PI/4),r*cos(i*PI/4),0]
    g.quad(p(2*j-1,.139),p(2*j,.337),p(2*j+1,.139),[0,0,0],gold,K.lamp)
  }
}
function rotor(g:Build){
  for(let i=0;i<3;i++){
    const a=TAU*i/3
    const p=(x:number,y:number,z=0):Pt=>[x*cos(a)-y*sin(a),y*cos(a)+x*sin(a),z]
    g.beam(p(0,.18),p(0,spinnerRadius),.48,.43,red,K.enamel)
    for(let j=0;j<6;j++){
      const y=.86+j*.524
      g.beam(p(0,y),p(0,y+.22),.493,.454,white,K.lamp)
    }
    g.rod(p(0,spinnerRadius,-.28),p(0,spinnerRadius,.28),.317,gold,K.lamp,9)
  }
  for(const [r,z,c] of [[.602,.271,ink],[.513,.318,white],[.437,.36,red],[.183,.399,gold]])
    g.tube([0,0,-z],[0,0,z],r,r,c,12,K.enamel)
}

function arch(g:Build,finish:boolean){
  const w=width-.18
  for(const s of sides){
    const x=s*w
    g.bevel(x,0,0,.44,4.11,.55,ink,K.enamel,.069)
    for(const u of sides)g.box(x,.16,.29*u,.17,3.81,.054,finish?gold:cloud,K.lamp)
    g.beam([x,3.88,0],[x-s*1.27,5.32,0],.49,.5,blue,K.enamel)
    g.beam([x,3.88,-.277],[x-s*1.27,5.32,-.277],.12,.11,white,K.lamp)
    for(let j=0;j<4;j++){
      g.box(x,.38+j*.352,0,.46,.16,.61,j%2?gold:blue,K.lamp)
      const z=finish?-.57:.2
      g.beam([x-s*.18,4.1+j*.23,z],[x+s*(.98-j*.23),4.51+j*.23,z],.185,.12,j%2?teal:gold,K.enamel)
    }
  }
  g.bevel(0,5.04,0,8.26,.769,.573,ink,K.enamel,.082)
  if(finish){
    for(let i=0;i<24;i++)for(let j=0;j<2;j++){
      const col=(i+j)%2?ink:white
      g.box((i-11.5)*.33,5.09+j*.33,0,.332,.33,.59,col,K.enamel)
      for(let k=0;k<3;k++)g.flat((i-11.5)*.435,.03,(k-1)*.41,.435,.41,(i+k)%2?ink:white,K.enamel)
    }
  }else{
    for(let i=-5;i<=5;i++)for(const s of sides)
      g.beam([i*.63,5.674,-.3],[i*.63+s*.262,5.28,-.3],.112,.115,i===0?gold:white,K.lamp)
  }
  g.bevel(0,5.805,0,8.62,.092,.663,gold,K.lamp,.039)
}

function ribbon(g:Build,part:Strip,lo=0,hi=1){
  const {start,end}=part
  const special=part.part==='ring'||part.part==='helix'||part.part==='wall'
  const deck=part.part==='deck'
  const w=deck?deckWidth:width
  const samples=Math.ceil((end-start)*(hi-lo)/(special?compact?2.3:1.48:compact?5:3.46))
  const a=new TrackFrame(),b=new TrackFrame()
  const accent=deck?gold:part.part==='ring'?gold:part.part==='helix'?0x7ff0e5:cloud
  const line=(l:number,r:number,y:number,c:number,k:number=K.lamp)=>
    g.quad(a.at(l,y),a.at(r,y),b.at(r,y),b.at(l,y),c,k)
  for(let i=0;i<samples;i++){
    part.read(lo+(hi-lo)*i/samples,a);part.read(lo+(hi-lo)*(i+1)/samples,b)
    const color=deck?0x32638c:i%4?0x2e415b:0x344863
    line(-w,w,0,color,K.panel)
    line(w,-w,-.42,ink,K.enamel)
    if(i%2===0)line(-.067,.067,.027,0x90a9c6,K.panel)
    for(const s of sides){
      const x=w*s,u=s*(w-.31)
      const ya=s>0?0:-.42,yb=s>0?-.42:0
      g.quad(a.at(x,ya),a.at(x,yb),b.at(x,yb),b.at(x,ya),i%2?ink:blue,K.enamel)
      line(u-.215,u+.215,.032,i%5?accent:white)
      line(u-.42*s-.063,u-.42*s+.063,.036,i%4?blue:white)
      if(special||deck||i%3===0){
        g.beam(a.at(x,.02),a.at(x,.61),.132,.178,blue,K.enamel)
        if(i%3===0)g.rod(a.at(x,-.41),a.at(x,-1.17),.103,ink,K.enamel,5)
      }
      g.beam(a.at(x,.63),b.at(x,.63),.163,.139,i%3?blue:accent,i%3?K.enamel:K.lamp)
      if(!compact||special)g.rod(a.at(x,-.87),b.at(x,-.87),.158,blue,K.enamel,6)
      if(i%2===0&&special){
        g.rod(a.at(x,-.26),b.at(s*(w-.96),-1.02),.091,cloud,K.enamel,5)
        if(part.part==='ring'&&i%4===0){
          g.beam(a.at(x,-.28),a.at(x+s*1.33,-1.7),.26,.19,gold,K.lamp)
          g.beam(a.at(x+s*1.33,-1.7),b.at(x,-.39),.18,.16,blue,K.enamel)
        }
      }
    }
    if(i%5===0){
      g.beam(a.at(-w,-.68),a.at(w,-.68),.19,.35,ink,K.enamel)
      if(!lite)g.beam(a.at(-w+.3,-.82),a.at(w-.3,-.82),.108,.084,accent,K.lamp)
    }
  }
}

function arrows(g:Build,course:Skyway,m:Feature){
  const a=new TrackFrame(),b=new TrackFrame()
  const strip=(x:number,l:number,y:number,w:number,c:number)=>{
    course.sample(m.at+x,a);course.sample(m.at+x+l,b)
    g.quad(a.at(m.side-w,y),a.at(m.side+w,y),b.at(m.side+w,y),b.at(m.side-w,y),c,K.lamp)
  }
  for(let i=-3;i<4;i++){
    strip(i*2-1,2,.037,2.24,0x176897)
    for(const side of sides){
      const x=i*2-.77
      course.sample(m.at+x,a);course.sample(m.at+x+1.1,b)
      const p=(q:TrackFrame,u:number):Pt=>q.at(m.side+u*side,.07)
      const col=i%2?white:gold
      if(side===1)g.quad(p(a,1.12),p(a,1.98),p(b,.63),p(b,-.02),col,K.lamp)
      else g.quad(p(a,1.98),p(a,1.12),p(b,-.02),p(b,.63),col,K.lamp)
    }
  }
}

export class SkyObjects extends CourseObjects{
  private tokens=new Map<Feature,Mesh>()
  private fans=new Map<Feature,Mesh>()
  private platform!:Mesh
  private entrance!:Mesh
  private exit!:Mesh
  private shift=new TrackFrame()
  constructor(city:City,readonly course:Skyway){
    super(city,'云上环游 · 临时高架')
  }
  install(){
    const course=this.course
    for(const s of course.strips){
      if(s.part==='gap')continue
      if(s.part==='ring'){
        // The ends meet at the same tangent. Remove only the opposing
        // switch tongue in the short interval that the car passes under it.
        this.entrance=this.mesh('巨环入口',g=>ribbon(g,s,0,.125))
        this.mesh(s.name,g=>ribbon(g,s,.125,.875))
        this.exit=this.mesh('巨环出口',g=>ribbon(g,s,.875,1))
        continue
      }
      const mesh=this.mesh(s.name,g=>ribbon(g,s))
      if(s.part==='deck'){
        this.platform=mesh
        s.read(.5,this.shift)
      }
    }
    const place=(mesh:Mesh,d:number,side=0,y=0)=>{
      const f=course.sample(d)
      mesh.rotation.set(f.pitch,f.yaw,f.roll,'YXZ')
      mesh.position.fromArray(f.at(side,y))
      return mesh
    }
    const entry=this.mesh('起点拱门',g=>arch(g,false))
    place(entry,5)
    for(const strip of course.strips)if(strip.part==='launch'||strip.part==='wall'||strip.part==='helix')
      place(this.mesh('分段门',entry.geometry),strip.start+2.5)
    this.mesh('加速带与风轮支架',g=>{
      for(const m of course.features){
        if(m.kind==='pad')arrows(g,course,m)
        if(m.kind==='mill'){
          const k=course.sample(m.at)
          const side=Math.sign(m.side)
          const hub=k.at(m.side,spinnerY,.48)
          g.beam(k.at(side*width,.05,.48),k.at(side*width,spinnerY,.48),.247,.239,ink,K.enamel)
          g.beam(k.at(side*width,spinnerY,.48),hub,.256,.245,red,K.enamel)
          g.beam(k.at(side*width,1.88,.48),hub,.127,.139,ink,K.enamel)
          g.rod(hub,k.at(m.side,spinnerY),.119,gold,K.gold,7)
        }
      }
    })
    let coin:BufferGeometry|undefined,fan:BufferGeometry|undefined
    for(const m of course.features){
      if(m.kind==='coin'){
        const shape=this.mesh('云纹徽章',coin??medal)
        coin=shape.geometry
        this.tokens.set(m,place(shape,m.at,m.side,1.39))
      }else if(m.kind==='mill'){
        const shape=this.mesh('三叶风轮',fan??rotor)
        fan=shape.geometry
        this.fans.set(m,place(shape,m.at,m.side,spinnerY))
      }else if(m.kind==='finish')place(this.mesh('冲线拱门',g=>arch(g,true)),m.at)
    }
    this.mesh('安全落区与横梁',g=>{
      const a=new TrackFrame(),b=new TrackFrame()
      for(const s of course.strips)if(s.part==='gap'){
        for(let i=0;i<6;i++){
          course.sample(s.end+1.3*i,a)
          course.sample(s.end+1.3*i+.62,b)
          for(const side of sides){
            const x=side*(width-1.16)
            g.quad(a.at(x-.41,.035),a.at(x+.41,.035),b.at(x+.41,.035),b.at(x-.41,.035),teal,K.lamp)
          }
        }
      }
    })
  }
  update(drive:SkyDrive){
    const t=drive.time
    const {start,end}=this.course.loop
    this.exit.visible=drive.distance<start-28||drive.distance>start+26
    this.entrance.visible=drive.distance<end-26||drive.distance>end+28
    for(const [m,mesh] of this.tokens){
      mesh.visible=!drive.has(m)&&m.at>drive.distance-3
      mesh.rotation.z=.2*sin(t*3.6+m.at)
      mesh.rotation.y=this.course.sample(m.at,tokenFrame).yaw+.44*sin(t*2.7+m.at)
    }
    for(const [m,mesh] of this.fans)mesh.rotation.z=spinnerAngle(m.at,t)
    const f=this.shift,dx=deckSide(t)
    this.platform.position.set(-cos(f.yaw)*dx,0,sin(f.yaw)*dx)
  }
}
const tokenFrame=new TrackFrame()
