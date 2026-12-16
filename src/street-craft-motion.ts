import {DynamicDrawUsage,InstancedBufferAttribute,InstancedMesh,Matrix4,Sphere,type Group} from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {compact,lite} from './build-mode'
import {TAU,sin,cos,vec,type Pt} from './math'
import type {Anchor} from './street-craft-sites'

const gold=0xf3bd59,bronze=0xb0793d,jade=0x1c8e87,ink=0x1c4255,white=0xfff4d2
const ringSegments=compact?8:lite?10:14

// A swept, pitched blade fits between the dark coil and the grille.
export function rotor(g:Build){
  const blades=7
  for(let j=0;j<blades;j++){
    const tip=(t:number,side:number):Pt=>{
      const r=.067+.296*t
      const a=TAU*j/blades+.421*t*t+(.277-.093*t)*side
      return [r*cos(a),side*(.011-.004*t),r*sin(a)]
    }
    for(let i=0;i<3;i++){
      const a=i/3,b=(i+1)/3
      const p=tip(a,-1),q=tip(b,-1)
      g.quad(p,tip(a,1),tip(b,1),q,i===2?0x8097a1:0x526875,K.car)
      g.quad(p,q,[q[0],q[1]-.006,q[2]],[p[0],p[1]-.006,p[2]],0x304156,K.panel)
    }
  }
  g.post(0,-.018,0,.084,.032,0x8296a4,ringSegments,K.car,.076)
  g.post(0,.014,0,.047,.005,ink,8,K.panel)
  g.post(0,.019,0,.021,.002,gold,6,K.bronze)
}

// An open enamel cup and an independently hinged clapper. The inside
// bead and outside paper swing together on the second cord.
function cup(g:Build){
  g.rod([0,.018,0],[0,-.122,0],.007,ink,K.cloth,5)
  g.oval(0,-.099,0,.022,.027,.022,gold,K.bronze,7,4)
  const n=ringSegments
  const band=(a:number,b:number,r:number,s:number,col:number,k:number)=>
    g.tube([0,a,0],[0,b,0],r,s,col,n,k,false)
  band(-.113,-.121,.019,.051,bronze,K.bronze)
  band(-.121,-.151,.051,.081,jade,K.enamel)
  band(-.151,-.214,.081,.095,jade,K.enamel)
  band(-.214,-.239,.095,.113,ink,K.enamel)
  band(-.239,-.254,.117,.118,gold,K.gold)
  band(-.254,-.2545,.118,.105,bronze,K.bronze)
  band(-.2545,-.222,.105,.086,bronze,K.bronze)
  for(let j=0;j<6;j++){
    const a=j*TAU/6
    const p=(y:number,r:number,angle=0):Pt=>[sin(a+angle)*r,y,cos(a+angle)*r]
    g.quad(p(-.148,.082),p(-.183,.095,.184),p(-.219,.1),p(-.183,.095,-.184),white,K.enamel)
  }
}
function clapper(g:Build){
  g.rod([0,0,0],[0,-.231,0],.005,bronze,K.bronze,5)
  g.oval(0,-.119,0,.029,.039,.029,bronze,K.bronze,7,4)
  g.oval(0,-.204,0,.018,.022,.018,0xce3e32,K.lacquer,6,4)
  const paper=(t:number,x:number,z=0):Pt=>[x*(.049-.005*t),-.222-.229*t+.009*x*x,.026*sin(t*4.72)+z]
  for(let i=0;i<5;i++){
    const a=i/5,b=(i+1)/5
    g.quad(paper(a,-1),paper(b,-1),paper(b,1),paper(a,1),i===4?jade:white,K.cloth)
    for(const s of [-1,1]){
      const p=(t:number,x:number)=>paper(t,x,.003*s)
      if(i>0&&i<4)g.quad(p(a,0),p((a+b)/2,-.51),p(b,0),p((a+b)/2,.51),i===2?0xdc5c37:jade,K.cloth)
    }
  }
}
function valance(g:Build){
  const panels=5,folds=compact?4:6
  const m=panels*folds
  const point=(i:number,v:number):Pt=>{
    const u=i/m,a=TAU*u*panels
    const lower=.375+.062*(1-cos(a))*.5
    return [(u-.5)*2.055,-lower*v,-.013+.041*cos(a*2)*(.22+.78*v)]
  }
  const strip=(i:number,lo:number,hi:number,c:number)=>
    g.quad(point(i,lo),point(i,hi),point(i+1,hi),point(i+1,lo),c,K.cloth)
  for(let i=0;i<m;i++){
    strip(i,0,.56,i%folds<2?0xf6e4c3:0xfff1cf)
    strip(i,.56,.91,white)
    strip(i,.91,.958,0xedab5f)
    strip(i,.958,1,0x48a29a)
  }
}

// Four small instance lists share the world's material and existing light
// probes, so the moving surfaces receive the same grade as their building.
class Instances{
  private mesh?:InstancedMesh
  private sample=new Sphere()
  private count=0
  constructor(private city:City,private root:Group,private model:(g:Build)=>void,
    private label:string,private limit:number){}
  private build(){
    const {space,studio}=this.city
    const geo=new GeometrySet(space,studio.atlas,true)
    this.model(new Build(geo))
    const part=geo.get(0,0,0).finish()
    part.setAttribute('boxSpan',new InstancedBufferAttribute(new Float32Array(this.limit*3).fill(1),3))
    const m=this.mesh=new InstancedMesh(part,studio.scenery,this.limit)
    m.name=this.label
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    m.boundingSphere=new Sphere()
    m.receiveShadow=true
    this.root.add(m)
    return m
  }
  add(matrix:Matrix4){
    const m=this.mesh??this.build()
    if(!this.count)m.boundingSphere!.makeEmpty()
    m.setMatrixAt(this.count++,matrix)
    m.boundingSphere!.union(this.sample.copy(m.geometry.boundingSphere!).applyMatrix4(matrix))
  }
  finish(){
    const m=this.mesh
    if(!m)return
    m.visible=this.count>0
    if(this.count){
      m.count=this.count
      m.instanceMatrix.needsUpdate=true
    }
    this.count=0
  }
}

export class Fittings{
  private fan:Instances
  private bells:Instances
  private papers:Instances
  private drapes:Instances
  private transform=new Matrix4()
  private rotation=new Matrix4()
  private pivot=vec()
  constructor(city:City,root:Group){
    this.fan=new Instances(city,root,rotor,'南埠 · 冷凝风扇',9)
    this.bells=new Instances(city,root,cup,'檐下 · 珐琅风铃',8)
    this.papers=new Instances(city,root,clapper,'风铃 · 纸笺',8)
    this.drapes=new Instances(city,root,valance,'梅花园 · 纱帘',6)
  }
  blades(a:Anchor,angle:number){
    this.fan.add(this.transform.makeRotationY(angle*(1+.119*a.key)+TAU*a.key).setPosition(a.p))
  }
  bell(a:Anchor,time:number,wind:number){
    const t=time*(2.32+.47*a.key)+a.key*38
    const sway=(.044+.168*wind)*(.48+.52*sin(t)+.31*sin(1.38*t))
    const side=.025*sin(t*1.61)+sway*.34
    const m=this.transform.makeRotationZ(sway)
    m.multiply(this.rotation.makeRotationX(-side)).setPosition(a.p)
    this.bells.add(m)
    this.pivot.set(0,-.126,0).applyMatrix4(m)
    const extra=(.12+.28*wind)*sin(t*1.84+.31*sin(t))
    m.multiply(this.rotation.makeRotationZ(extra))
    m.multiply(this.rotation.makeRotationX(.47*extra))
    m.multiply(this.rotation.makeRotationY(a.yaw+.48*sin(t*.656))).setPosition(this.pivot)
    this.papers.add(m)
  }
  drape(a:Anchor,time:number,wind:number){
    const wave=(.052+.332*wind)*(.4+.41*sin(time*1.92+a.key*12)+.19*sin(time*3.73+a.p.x))
    const m=this.transform.makeRotationY(a.yaw)
    m.multiply(this.rotation.makeRotationX(wave)).setPosition(a.p)
    this.drapes.add(m)
  }
  finish(){this.fan.finish();this.bells.finish();this.papers.finish();this.drapes.finish()}
}
