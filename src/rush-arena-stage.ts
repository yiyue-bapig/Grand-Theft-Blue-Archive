import {Mesh} from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {Body} from './space'
import {movingDeck} from './motors-ground'
import {PI,TAU,half,cos,sin,type Pt} from './math'

export const blue=0x279ee4,red=0xf86a47,plum=0x9759e6,cream=0xfff8e3,navy=0x203954,
  gold=0xffc34c,ice=0x8deaff,jade=0x3ae0b6
export const palette=[blue,red,plum]
export const goal=7.7,bar=5.9
export type ArenaId='last'|'last-tower'|'last-tea'|'cargo'|'soccer'
export type Court={id:ArenaId;at:Pt; x:number;y:number;z:number;w:number;d:number}
// The bridge deck clears the four lamp crowns. The floating courts sit
// outside the quays, while the tea trestle spans the northern saddle.
export const courts:Record<ArenaId,Court>={
  last:{id:'last',at:[0,0,-34],x:0,y:8.4,z:0,w:24,d:24},
  'last-tower':{id:'last-tower',at:[206,.093,-12],x:242,y:1.45,z:-19,w:18.6,d:18.6},
  'last-tea':{id:'last-tea',at:[-149,.069,-165],x:-149,y:15.9,z:-166,w:23.5,d:23.5},
  cargo:{id:'cargo',at:[-135,0,35],x:-196,y:1.35,z:64,w:34,d:37},
  soccer:{id:'soccer',at:[-119,0,89],x:-96,y:1.1,z:178,w:20.8,d:32}
}
const sides=[-1,1]
export function stripe(g:Build,r:number,y:number,tone:number,width=.16,n=48,gap=0){
  const at=(a:number,d:number):Pt=>[sin(a)*d,y,cos(a)*d]
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1-gap)*TAU/n
    g.quad(at(a,r),at(b,r),at(b,r-width),at(a,r-width),tone,K.lamp)
  }
}
function face(g:Build,x:number,z:number,angle:number,tone:number){
  const f=g.at(x,.025,z,angle)
  for(const s of sides)for(const d of [-.6,.6]){
    f.quad([0,0,d+.46],[1.08*s,0,d-.19],[1.08*s,0,d-.62],[0,0,d+.03],tone,K.lamp)
    f.quad([0,0,d+.03],[1.08*s,0,d-.62],[1.08*s,0,d-.19],[0,0,d+.46],tone,K.lamp)
  }
}
function goalFrame(g:Build,shade:number){
  // Open mouth with two uprights, a raised bar and a recessed cord net.
  for(const s of sides){
    g.post(s*goal,0,0,.16,bar,cream,10,K.lamp)
    g.post(s*goal,0,3.3,.086,bar-1,shade,8,K.enamel)
    g.rod([s*goal,bar,0],[s*goal,bar-1,3.3],.092,shade,K.enamel)
    for(let i=1;i<9;i++)
      g.rod([s*goal,i*.63,0],[s*goal,i*.555,3.3],.023,cream,K.cloth,4)
  }
  g.rod([-goal,bar,0],[goal,bar,0],.17,cream,K.lamp)
  for(let i=-10;i<=10;i++){
    const x=goal*i/10
    g.rod([x,bar,0],[x,bar-1,3.3],.023,cream,K.cloth,4)
    g.rod([x,bar-1,3.3],[x,0,3.3],.023,cream,K.cloth,4)
  }
  for(let i=1;i<=8;i++)g.rod([-goal,i*.595,3.3],[goal,i*.595,3.3],.021,cream,K.cloth,4)
  g.box(0,bar+.25,0,goal*2+.6,.34,.23,shade,K.lamp)
  g.flat(0,.024,0,goal*2,.24,shade,K.lamp)
}
function fence(g:Build,length:number){
  const n=Math.ceil(length/5.8)
  for(let i=0;i<=n;i++)g.post((i/n-.5)*length,1,0,.044,6.4,navy,6,K.enamel)
  for(let j=1;j<=5;j++){
    const h=1.18+j*1.23
    g.rod([-length/2,h,0],[length/2,h,0],.023,j===5?ice:cream,K.cloth,4)
  }
}

export class ArenaStage {
  private meshes:Mesh[]=[]
  private solids:Body[]=[]
  constructor(readonly city:City,readonly site:Court){}
  mesh(draw:(g:Build)=>void,shadow=false){
    const {space,studio,dynamic}=this.city
    const geo=new GeometrySet(space,studio.atlas,true)
    draw(new Build(geo))
    const m=new Mesh(geo.get(0,0,0).finish(),studio.scenery)
    m.castShadow=shadow;m.receiveShadow=true
    m.position.set(this.site.x,this.site.y,this.site.z)
    this.meshes.push(m);dynamic.add(m)
    return m
  }
  private add(b:Body){
    this.solids.push(b)
    this.city.space.dynamic.push(b)
    if(b.feature==='platform')movingDeck(this.city.space,b,true)
    return b
  }
  private wall(g:Build,x:number,z:number,length:number,yaw:number,color:number,height=1.18){
    const {x:cx,y,z:cz}=this.site,f=g.at(x,0,z,yaw)
    const b=this.add(new Body(cx+x,cz+z,length/2,.29,y-.08,y+height,yaw,'metal','rail'))
    b.camera=false;b.noClimb=true
    f.box(0,0,0,length,height,.58,navy,K.rubber)
    f.box(0,height-.08,0,length,.115,.62,color,K.lamp)
    const n=Math.ceil(length/2.4)
    for(let i=0;i<n;i++)f.box((i+.5)*length/n-length/2,.17,0,length/n*.88,height*.57,.597,
      i%2?color:cream,K.enamel)
  }
  build(){
    const {site:{id,x,y,z,w,d}}=this
    const cargo=id==='cargo',soccer=id==='soccer',tea=id==='last-tea',tower=id==='last-tower'
    const round=!cargo&&!soccer
    const deck=this.add(new Body(x,z,w,d+(soccer?3.56:0),y-.69,y,0,tea?'wood':'road','platform'))
    deck.name='movingDeck'
    if(round)deck.radius=w
    const tone=tea?0xb6784b:tower?0x395874:0x4e93bc
    this.mesh(b=>{
      if(round){
        b.post(0,-.7,0,w,.7,tone,64,tea?K.wood:K.panel)
        b.post(0,-1.07,0,w-.2,.42,navy,48,K.enamel)
        b.post(0,-.32,0,w+.04,.14,tea?gold:ice,64,K.lamp)
        for(const r of [3.75,w*.52,w-.58])stripe(b,r,.012,cream,.12)
        stripe(b,w-.16,.014,gold,.25,60,.21)
        for(let i=0;i<12;i++){
          const a=i*TAU/12,f=b.at(0,0,0,a),r=w*.77
          f.flat(0,.016,r,2.62,4.85,navy,K.panel)
          f.flat(0,.021,r-2.3,2.58,.15,i===0?gold:cream,K.lamp)
          f.flat(0,.015,w*.36,.084,w*.25,cream,K.line)
          const pier=f.at(0,0,0,PI/12)
          pier.post(0,-y-4.3,r,.52,y+3.4,tea?0x714638:navy,10,tea?K.wood:K.enamel)
          pier.beam([0,-3.35,r],[0,-.8,w-.67],.33,.33,tone,K.enamel)
          for(const side of sides)pier.beam([0,-3.1,r],[side*3.92,-.9,r-.71],.24,.31,tone,K.enamel)
          if(tea){
            pier.beam([0,-4,r],[r*.5,-9.5,r*.866],.34,.36,0x784638,K.wood)
            pier.beam([0,-9.5,r],[r*.5,-4,r*.866],.34,.36,0x784638,K.wood)
            for(const level of [-4,-9.5])pier.post(0,level,r,.578,.36,gold,10,K.bronze)
          }else if(tower)pier.post(0,-y-4.1,r,1.07,2.7,blue,10,K.enamel)
          if(tower)this.wall(b,sin(a)*(w-.93),cos(a)*(w-.93),2*(w-.93)*Math.tan(PI/12)+.06,a,i%2?ice:gold)
          if(!tower){
            const t=f.at(0,0,w+.23)
            t.post(0,-.56,0,.069,3.12,navy,7,K.enamel)
            t.box(-.43,1.61,0,.85,.87,.061,tea?jade:blue,K.enamel)
            t.box(-.43,2.33,0,.85,.16,.066,cream,K.lamp)
            t.post(0,2.56,0,.12,.19,gold,7,K.gold)
          }
          if(tea&&i%3===0){
            const pad=f.at(0,.015,11.8)
            pad.post(0,0,0,2.5,.012,navy,24,K.rubber)
            stripe(pad,2.53,.021,jade,.19,24)
            face(pad,0,0,PI,gold)
          }
          // Petals at the bridge hub, a compass rose at the two other bases.
          const petal=f.at(0,.017,0)
          petal.plate([[0,.45],[.53,1.85],[0,3.42],[-.53,1.85]],0,
            i%2?cream:tea?jade:gold,K.enamel)
        }
      }else{
        const extra=soccer?3.56:0
        b.box(0,-.75,0,2*w+.78,.75,2*(d+extra)+.78,navy,K.enamel)
        b.box(0,-y-4.22,0,2*w-2.14,y+3.52,2*(d+extra)-2.14,0x314e6a,K.panel)
        b.box(0,-.5,0,2*w+.84,.15,2*(d+extra)+.86,ice,K.lamp)
        const pitch=soccer?0x4b9c89:0x47789b
        b.flat(0,.004,0,w*2,d*2,pitch,K.panel)
        for(let i=0;i<10;i++)b.flat(0,.008,(i*2-9.5)*d/10,w*2,d/10,
          soccer?0x4d907f:0x4b81a6,K.panel)
        for(const s of sides){
          this.wall(b,w*s,0,d*2,half,blue)
          if(soccer){
            fence(b.at(w*s,0,0,half),d*2)
            for(const j of sides){
              const cross=j*(w+goal)*.5
              this.wall(b,cross,d*s,w-goal+.1,0,s>0?red:blue)
              fence(b.at(cross,0,d*s),w-goal)
              this.wall(b,j*goal,(d+1.66)*s,3.43,half,cream,.78)
            }
            this.wall(b,0,(d+3.43)*s,goal*2,0,s>0?red:blue,.81)
            const f=b.at(0,0,d*s,s<0?PI:0)
            goalFrame(f,s>0?red:blue)
            f.flat(0,.018,-7.25,goal*2+7.8,.14,cream,K.line)
            for(const j of sides)f.flat(j*(goal+3.85),.018,-3.62,.14,7.23,cream,K.line)
            b.flat((w-1.4)*s,.018,0,.12,2*d,cream,K.line)
            face(b,0,12*s,s<0?PI:0,s<0?blue:red)
          }else{
            this.wall(b,0,d*s,w*2,0,gold)
            for(const j of sides){
              // Diagonal bollards break up the pursuit through the depot.
              const a=j*14,c=s*12
              const block=this.add(new Body(x+a,z+c,1.24,1.24,y,y+1.8,0,'metal','prop'))
              block.radius=1.24;block.camera=false
              b.post(a,0,c,1.24,1.8,navy,12,K.rubber)
              b.post(a,.6,c,1.26,.6,gold,12,K.enamel)
              b.post(a,1.8,c,1.14,.08,cream,12,K.lamp)
              stripe(b.at(a,0,c),2.34,.019,ice,.15,20,.27)
            }
          }
          for(let i=-3;i<=3;i++){
            b.post((w-.75)*s,-y-4.15,i*d/3,.66,y+3.6,navy,9,K.enamel)
            b.box((w+.27)*s,-y-3.85,i*d/3,1.55,y+2.96,2.87,i%2?gold:blue,K.enamel)
          }
        }
        b.flat(0,.017,0,w*2,.15,cream,K.line)
        stripe(b,6.82,.023,cream,.16)
        b.post(0,.021,0,.55,.019,cream,20,K.lamp)
      }
    })
  }
  dispose(){
    const space=this.city.space
    for(const b of this.solids){
      b.active=false
      if(b.feature==='platform')movingDeck(space,b,false)
      const index=space.dynamic.indexOf(b)
      if(index>=0)space.dynamic.splice(index,1)
    }
    for(const m of this.meshes){m.removeFromParent();m.geometry.dispose()}
    this.meshes.length=this.solids.length=0
  }
}
