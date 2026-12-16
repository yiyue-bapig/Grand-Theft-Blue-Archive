import * as T from 'three'
import type {Studio} from './render'
import type {ActivityFrame} from './kisaki-activity'
import {Build,GeometrySet,K} from './geometry'
import {Space} from './space'
import {PI,cos,sin,mix,smooth,vec,type Pt} from './math'

const up=vec(0,1,0),front=vec(0,0,1),tip=vec(),mouth=vec(),direction=vec()
const cream=0xf6e9cb,oldPaper=0xdac198,iron=0x4c474c,vermilion=0xbb472b

// Separate both halves of each leaf with a raised midrib. The tips
// taper while the outer edge curls away from the cup-shaped centre.
function sprig(g:Build){
  g.tube([0,-.017,0],[0,.088,0],.0031,.0012,0x82ad36,6)
  for(const [angle,base,len,w,rise,shade] of [
    [1.27,.026,.079,.018,.054,0x639533],
    [-1.94,.042,.06,.017,.061,0x9cc83c],
    [-.18,.06,.044,.014,.068,0xc0d54f],
    [2.23,.068,.027,.008,.051,0x82b93b]
  ]){
    const f=g.at(0,base,0,angle)
    const point=(u:number,s:number):Pt=>[
      s*w*(.041+.962*sin(u*PI)),rise*(.63*u+.37*u*u)+.011*sin(u*PI)*(.784-.52*s*s),len*u]
    for(let i=0;i<7;i++){
      const a=i/7,b=(i+1)/7
      f.rod(point(a,0),point(b,0),.00093,0xdfe871)
      for(const s of [-1,1]){
        const p=point(a,0),q=point(a,s),r=point(b,s),t=point(b,0)
        if(s>0)f.quad(t,r,q,p,shade)
        else f.quad(p,q,r,t,shade)
        if(i%2===1)f.rod(p,point(b,s*.78),.00043,0xbdd960)
      }
    }
  }
}

function pick(g:Build){
  g.tube([0,-.049,0],[0,.126,0],.0032,.0023,0xeac070,8,K.wood)
  g.post(0,-.047,0,.0048,.024,0xb83d27,8,K.lacquer)
  for(const y of [-.049,-.026])g.post(0,y,0,.0052,.0035,0xe2ae48,9,K.gold)
}

function morsel(g:Build){
  g.bevel(0,-.019,0,.049,.041,.043,0xeb993c,K.plain,.009)
  g.bevel(0,.012,0,.045,.011,.043,0xb5521f,K.lacquer,.0048)
  for(let i=0;i<9;i++){
    const a=i*2.38,r=.003+.005*(i%4)
    g.oval(r*sin(a),.023,r*cos(a),.0021,.0011,.00355,i%3?0xffde93:0x7ca735,0,6,3)
  }
}
function teaCup(g:Build){
  const glaze=0xc6e1d6,jade=0x126362
  g.post(0,-.043,0,.028,.007,jade,18,K.enamel)
  g.tube([0,-.04,0],[0,.035,0],.029,.047,glaze,22,K.enamel)
  g.post(0,.035,0,.047,.003,0xe2bb72,22,K.gold)
  g.post(0,.0366,0,.043,.001,0x926128,22,K.lacquer)
  for(const h of [-.032,.023,.028])g.post(0,h,0,.039+h*.24,.002,jade,22,K.enamel)
  for(let i=0;i<9;i++){
    const a=2*i*PI/9
    const p=g.at(0,0,0,a)
    p.oval(0,.003,.039,.007,.012,.002,jade,K.enamel,6,4)
    p.oval(0,.005,.041,.003,.006,.0016,0xf4ce80,K.gold,6,4)
  }
}
const canLabel=0x47acbf
function drinkCan(g:Build){
  const silver=0xd5dbdc
  g.post(0,-.058,0,.028,.004,silver,22,K.car)
  g.tube([0,-.056,0],[0,-.049,0],.028,.033,silver,22,K.car)
  g.post(0,0,0,.033,.099,canLabel,22,K.enamel)
  g.tube([0,.049,0],[0,.056,0],.033,.028,silver,22,K.car)
  g.post(0,.057,0,.028,.003,silver,22,K.car)
  g.oval(0,.0588,-.014,.011,.0013,.008,0x352d33,K.opaque,9,4)
  g.bevel(0,.06,.003,.009,.002,.016,0x999c9e,K.car,.001)
  for(const s of [-1,1]){
    g.post(0,.039*s,0,.0333,.0029,cream,22,K.enamel)
    for(let i=0;i<6;i++){
      const p=g.at(0,0,0,i*PI/3)
      p.oval(0,s*.011,.032,.008,.011,.0018,cream,K.enamel,6,4)
    }
  }
}
function brush(g:Build){
  g.tube([0,0,-.146],[0,0,.124],.006,.007,0x9a4526,9,K.lacquer)
  for(const z of [-.145,-.113,.096,.122])g.rod([0,0,z-.003],[0,0,z+.003],.0079,0xeac479,K.gold,10)
  g.tube([0,0,.125],[0,0,.155],.009,.012,0xd5c4a6,10,K.silk)
  g.tube([0,0,.155],[0,0,.178],.012,.002,0x26262c,10,K.silk)
}
function chimeMallet(g:Build){
  g.tube([0,0,-.074],[0,0,.206],.014,.012,0xa34f28,10,K.wood)
  for(const z of [-.071,-.048,.082,.157])g.rod([0,0,z-.005],[0,0,z+.005],.015,0xdfaa61,K.gold,10)
  g.rod([-.054,0,.198],[.054,0,.198],.047,0x84391e,K.wood,14)
  for(const x of [-1,1]){
    g.rod([x*.055,0,.198],[x*.038,0,.198],.049,0xf3dfb8,K.cloth,14)
    g.rod([x*.039,0,.198],[x*.031,0,.198],.0493,0xb82e22,K.silk,14)
  }
}
function throwingRing(g:Build){
  // The brass binding and lacquer form one continuous surface, including
  // the two small rounded returns on each side of the seams.
  const steps=[0,.011,.029,.04,.066,.077,.095,.106,.22,.33,.44,.55,.66,.747,PI/4]
  const profile=(a:number,j:number,index:number)=>{
    const b=j*PI/5,r=index===1||index===2||index===5||index===6?.0103:.009
    const n:Pt=[sin(a)*cos(b),sin(b),cos(a)*cos(b)]
    const p:Pt=[.15*sin(a)+n[0]*r,n[1]*r,.15*cos(a)+n[2]*r]
    return {p,n}
  }
  for(let sector=0;sector<8;sector++){
    let prev=Array.from({length:10},(_,j)=>profile(sector*PI/4,j,0))
    for(let i=1;i<steps.length;i++){
      const next=Array.from({length:10},(_,j)=>profile(sector*PI/4+steps[i],j,i))
      const brass=i<=7&&i!==4
      for(let j=0;j<10;j++){
        const k=(j+1)%10,a=prev[j],b=next[j],c=next[k],d=prev[k]
        g.quad(a.p,b.p,c.p,d.p,brass?0xf7be55:0xd84226,brass?K.gold:K.lacquer,undefined,[a.n,b.n,c.n,d.n])
      }
      prev=next
    }
  }
}

function ink(g:Build,side:number,y:number){
  const x=side*.067
  g.flat(x,y,.073,.098,.0025,vermilion)
  for(let j=0;j<8;j++){
    const a=.019+.014*j
    for(let i=0;i<12;i++){
      if((i+j*7)%14>10)continue
      g.flat(side*a,y,.058-i*.011,.0053,.007+(i*j%3)*.0008,j?iron:vermilion)
    }
  }
  g.flat(side*.11,y,-.073,.013,.013,vermilion)
  g.flat(side*.11,y+.00024,-.073,.007,.007,cream)
}
function volume(g:Build){
  g.bevel(0,-.022,0,.295,.008,.214,0x195259,K.cloth,.003)
  for(const s of [-1,1]){
    g.bevel(.071*s,-.015,0,.138,.015,.201,oldPaper,0,.003)
    g.bevel(.071*s,-.003,0,.138,.004,.201,cream,0,.0018)
    ink(g,s,.0014)
    for(let i=0;i<3;i++)g.box(.071*s,-.006-i*.003,-.1006,.132,.001,.0005,cream)
  }
  g.rod([0,-.014,-.107],[0,-.014,.107],.007,0xab3731,K.cloth)
  g.box(.031,-.01,-.111,.012,.002,.048,vermilion,K.silk)
  g.oval(.031,-.011,-.136,.005,.005,.005,0xe3b346,K.gold)
}
function leaf(g:Build){
  g.bevel(-.068,0,0,.135,.0017,.198,cream,0,.0007)
  ink(g,-1,.0021)
  // Rotate the lettering onto the back face so it reads right-side up
  // again once the paper has been laid down on the opposite side.
  for(let j=0;j<7;j++){
    for(let i=0;i<12;i++){
      if((i+j*5)%13>9)continue
      g.box(-.022-j*.015,-.0005,.061-i*.012,.0048,.00055,.0076,j?iron:vermilion)
    }
  }
}

export class ActivityObjects {
  readonly group=new T.Group()
  private readonly tea:T.Mesh
  private readonly stick:T.Mesh
  private readonly food:T.Mesh
  private readonly book:T.Mesh
  private readonly sheet:T.Mesh
  private readonly ring:T.Mesh
  private readonly cup:T.Mesh
  private readonly can:T.Mesh
  private canColor=canLabel
  private label:number[]=[]
  private readonly brush:T.Mesh
  private readonly mallet:T.Mesh
  constructor(studio:Studio){
    const space=new Space()
    const mesh=(name:string,fn:(g:Build)=>void,parent:T.Object3D=this.group)=>{
      const geo=new GeometrySet(space,studio.atlas,true)
      fn(new Build(geo))
      const object=new T.Mesh(geo.get(0,0,0).finish(),studio.scenery)
      object.name=name;object.receiveShadow=object.castShadow=true
      parent.add(object)
      return object
    }
    this.group.name='随身互动'
    this.tea=mesh('一芽两叶',sprig)
    this.stick=mesh('试味竹签',pick)
    this.food=mesh('香料点心',morsel,this.stick)
    this.food.position.y=.131
    this.book=mesh('线装册',volume)
    this.sheet=mesh('翻页',leaf,this.book)
    this.sheet.position.y=.0032
    this.ring=mesh('朱漆金线套圈',throwingRing)
    this.cup=mesh('青瓷描金盏',teaCup)
    this.can=mesh('清凉饮料',drinkCan)
    const paint=this.can.geometry.getAttribute('paint')
    for(let i=0;i<paint.count;i++){
      const data=paint.array,j=i*4
      if(((data[j]<<16)|(data[j+1]<<8)|data[j+2])===canLabel)this.label.push(i)
    }
    this.brush=mesh('兼毫笔',brush)
    this.mallet=mesh('缠绳木槌',chimeMallet)
  }
  update(a:ActivityFrame,root:T.Group,bones:T.Bone[],canColor=0){
    this.group.visible=true
    this.tea.visible=a.name==='pluck'
    this.stick.visible=a.name==='sample'
    this.book.visible=a.name==='study'
    this.ring.visible=a.name==='toss'
    this.cup.visible=a.name==='sip'&&!canColor
    this.can.visible=a.name==='sip'&&!!canColor
    this.brush.visible=a.name==='paint'
    this.mallet.visible=a.name==='ring'
    if(this.book.visible){
      this.book.position.set(0,a.bookY,a.bookZ)
      this.book.rotation.x=a.bookPitch
      this.book.scale.setScalar(a.prop)
      this.sheet.rotation.z=-PI*a.page
      return
    }
    // Pin the prop to the index and thumb of the actual animated hand,
    // never to a fixed world coordinate or the camera.
    root.worldToLocal(bones[60].getWorldPosition(tip))
    root.worldToLocal(bones[58].getWorldPosition(mouth))
    tip.lerp(mouth,.48)
    if(this.cup.visible||this.can.visible){
      const can=this.can.visible,drink=can?this.can:this.cup
      if(can&&canColor!==this.canColor){
        const paint=this.can.geometry.getAttribute('paint')
        for(const i of this.label)paint.setXYZ(i,((canColor>>16)&255)/255,((canColor>>8)&255)/255,(canColor&255)/255)
        paint.needsUpdate=true
        this.canColor=canColor
      }
      drink.rotation.x=-(can?.71:.49)*a.release
      mouth.set(0,.006,.117)
      root.worldToLocal(bones[9].localToWorld(mouth))
      direction.set(0,can?.058:.035,can?-.014:-.044).applyQuaternion(drink.quaternion)
      mouth.sub(direction)
      tip.x+=.034
      drink.position.copy(tip).lerp(mouth,a.taste)
      drink.scale.setScalar(a.prop)
    }else if(this.mallet.visible||this.brush.visible){
      const mesh=this.brush.visible?this.brush:this.mallet
      mesh.position.copy(tip)
      mesh.scale.setScalar(a.prop)
      if(this.brush.visible){
        direction.set(a.tipX,a.tipY,a.tipZ).sub(tip)
        mesh.scale.z*=Math.max(.77,Math.min(1.25,direction.length()/.178))
        mesh.quaternion.setFromUnitVectors(front,direction.normalize())
      }else mesh.rotation.set(a.anchorPitch,a.anchorYaw,0,'YXZ')
    }else if(this.ring.visible){
      const angle=mix(.229,1.036,a.release)
      this.ring.position.copy(tip)
      this.ring.position.x+=.15*sin(angle)
      this.ring.position.z+=.15*cos(angle)
      this.ring.rotation.x=.28*(1-a.release)
      this.ring.scale.setScalar(a.prop)
    }else if(this.tea.visible){
      this.tea.position.copy(tip)
      this.tea.rotation.set(-.354+.077*sin(a.prop),.758,-.441)
      this.tea.scale.setScalar(a.prop)
    }else if(this.stick.visible){
      this.stick.position.copy(tip)
      mouth.set(0,.006,.112)
      root.worldToLocal(bones[9].localToWorld(mouth))
      mouth.sub(tip)
      const len=mouth.length()
      direction.set(.123,.934,.255).lerp(mouth.normalize(),smooth(0,.966,a.taste)).normalize()
      this.stick.quaternion.setFromUnitVectors(up,direction)
      this.stick.scale.set(a.prop,a.prop*mix(1,Math.min(1.22,Math.max(.73,(len-.013)/.131)),a.taste),a.prop)
      this.food.visible=a.crumb>.003
      this.food.scale.setScalar(a.crumb)
    }
  }
}
