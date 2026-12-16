import {K,type Build} from './geometry'
import {compact} from './build-mode'
import {blend,cos,PI,sin,tint} from './math'
import {brass,cedar,face,glow,ink,ivory,rim,sides,walnut} from './venue-trim'
import type {Venue} from './venue-plans'

// Wall paint, floor, ceiling, joinery. Keep light and dark neutrals
// independent of the sign accent so every room has a legible silhouette.
const finishes:Record<string,[number,number,number,number]>={
  clinic:[0xfff6da,0xc6dad2,0xfff9ec,0x44877d],
  station:[0xf7dfb7,0xb17e53,0xecd7b8,0x61382a],
  impound:[0xdce5e5,0x929c9f,0xc0c9c8,0x253e50],
  clothes:[0xffeedc,0xf0bf96,0xfff4e7,0x734545],
  mart:[0xdfeff4,0xdae4e1,0xf8f8f2,0x285675],
  workshop:[0x9eacb2,0x849096,0x697c86,0x273b50],
  dealer:[0xe5edf3,0xb4cfde,0xdbe3e4,0x1e415f],
  garage:[0xd7e2dd,0x909ea0,0xb9c4c1,0x204953],
  furniture:[0xffefd2,0xdca77a,0xf8dfb9,0x795040],
  tea:[0xf6dbac,0xc08458,0xf0d1a3,0x59332b],
  kitchen:[0xffecd8,0xd1a689,0xffe2bb,0x834838],
  alchemy:[0xe2be8d,0xac7256,0xdbc598,0x52362e],
  arcade:[0x363155,0x302f51,0x25213b,0x201e38],
  gym:[0xc9dce4,0xe5b582,0xadbfc9,0x315471],
  photo:[0xe5e2ee,0xdacdd1,0xfff5f2,0x574963],
  home:[0xffead6,0xe1b08a,0xffe6c9,0x67373c]
}
export const finish=(v:Venue)=>finishes[v.id]

export function floorboards(g:Build,v:Venue,timber:boolean){
  const {w,d,id}=v,c=finish(v)[1],hw=w/2,hd=d/2
  const shop=id==='workshop'||id==='garage'||id==='impound',gym=id==='gym'
  // One support plane under the entire room. The dark backing is recessed
  // under the joints so every plank meets the feet precisely at zero.
  g.collider(0,-.24,0,w+.22,.24,d+.22,'ground',timber?'wood':'tile')
  g.box(0,-.24,0,w+.22,.231,d+.22,tint(c,.687),K.plaster)
  const size=shop?2.48:id==='kitchen'?.596:id==='dealer'?1.44:1.03
  const n=Math.round(d/(timber?(compact?.381:gym?.268:.297):size))
  const width=w/Math.max(2,Math.round(w/(timber?(gym?3.497:2.667):size)))
  const gap=timber?.005:shop?.014:.009
  for(let j=0;j<n;j++){
    const a=-hd+j*d/n+gap*.5,b=a+d/n-gap
    const offset=timber?width*(j%3)/3:0
    for(let i=0;i*width-offset<w-.01;i++){
      const x=Math.max(-hw,-hw+i*width-offset)+gap*.5
      const z=Math.min(hw,-hw+(i+1)*width-offset)-gap*.5
      const tile=tint(c,1+sin(i*52.19+j*17.157)*(timber?.045:.019))
      const k=timber?K.wood:id==='arcade'?K.rubber:shop?K.plaster:K.tile
      g.quad([x,0,b],[z,0,b],[z,0,a],[x,0,a],tile,k,
        timber?[[0,0],[0,z-x],[b-a,z-x],[b-a,0]]:[[0,0],[z-x,0],[z-x,b-a],[0,b-a]])
    }
  }
  if(shop||gym)return
  for(const s of sides){
    for(const [offset,thickness] of [[.388,.016],[.477,.052]]){
      const tone=offset<.4?brass:v.accent
      g.flat((hw-offset)*s,.0015,0,thickness,d-2*offset,tone,K.enamel)
      g.flat(0,.0018,(hd-offset)*s,w-2*offset+thickness,thickness,tone,K.enamel)
    }
    for(const t of sides){
      const f=g.at(s*(hw-.481),.002,t*(hd-.481),PI*.25)
      f.flat(0,0,0,.271,.271,v.accent,K.lacquer)
      f.flat(0,.0006,0,.162,.162,brass,K.bronze)
      f.flat(0,.0011,0,.096,.096,v.accent,K.lacquer)
    }
  }
}

export function paneling(a:Build,w:number,h:number,wood:boolean,trim:number,c:number){
  const base=wood?blend(cedar,trim,.36):blend(c,ink,.37),front=wood?K.wood:K.panel
  const n=Math.max(2,Math.ceil(w/1.48)),step=w/n
  a.box(0,.21,.042,w-.14,.497,.062,base,front)
  a.bevel(0,.686,.066,w-.121,.093,.121,trim,front,.018)
  a.box(0,.775,.083,w-.12,.019,.056,wood?brass:ivory,K.bronze)
  for(let j=0;j<n;j++){
    const x=(j+.5)*step-w*.5,k=j===0||j===n-1?.128:.093
    face(a,x,.251,.074,step-.158,.399,tint(base,.789),front)
    face(a,x,.277,.075,step-.237,.347,tint(base,1.123),front)
    if(!compact&&wood){
      for(const s of sides){
        face(a,x+s*(step*.5-k-.008),.263,.076,.012,.374,brass,K.bronze)
        face(a,x,.445+s*.171,.077,step-.291,.011,brass,K.bronze)
      }
    }
  }
  if(wood){
    const y=h-.6
    a.box(0,y,.061,w-.134,.074,.117,trim,K.wood)
    for(const s of sides){
      const x=(w*.5-.134)*s
      a.beam([x,y-.249,.078],[x-s*.305,y+.022,.078],.083,.064,trim,K.wood)
      a.box(x,y-.261,.078,.127,.347,.133,trim,K.wood)
    }
  }
}

export function cornerColumn(g:Build,v:Venue,wood:boolean){
  const {h,accent}=v,trim=finish(v)[3]
  if(wood){
    g.post(0,0,0,.202,h,blend(trim,accent,.32),12,K.lacquer)
    g.post(0,.097,0,.248,.228,trim,12,K.wood,.214)
    for(const y of [.111,.297,h-.598,h-.356])g.post(0,y,0,y<.25?.249:.221,.039,brass,12,K.bronze)
    g.post(0,h-.507,0,.208,.319,trim,12,K.wood,.271)
  }else{
    g.box(0,0,0,.381,h,.381,trim,K.panel)
    g.box(0,.174,0,.393,.583,.393,accent,K.enamel)
    for(const y of [.733,h-.58])g.box(0,y,0,.404,.034,.404,ivory,K.enamel)
  }
  g.disc(0,0,0,.213,h,'wall').noClimb=true
}

// Dropped acoustic tiles, squared timber coffers, a service deck or gym
// trusses. Cable trunks and hanging rods meet the underside of the roof.
export function ceiling(g:Build,v:Venue,warm:boolean){
  const {id,w,d,h}=v,hw=w/2,hd=d/2,trim=finish(v)[3]
  const gym=id==='gym',industrial=id==='workshop'||id==='garage'||id==='impound',dark=id==='arcade'
  const beam=warm?K.wood:K.panel
  const span=hw*.552
  for(const s of sides){
    const x=s*span
    g.box(x,h-.148,0,.307,.154,d,trim,beam)
    for(let j=0;j<(gym?4:2);j++){
      const z=(j+.5)/(gym?4:2)*d-hd
      const a=g.at(x,h-.236,z)
      a.bevel(0,0,0,1.669,.1,.396,trim,K.panel,.021)
      a.box(0,-.032,0,1.532,.041,.287,warm?glow:dark?0x86dcff:0xe3fbff,K.lamp)
      if(!compact)for(const t of sides)a.box(.654*t,-.035,0,.031,.107,.342,warm?brass:rim,K.bronze)
    }
    const z=s*hd*.667
    g.box(0,h-.142,z,w,.141,.177,trim,beam)
    if(gym||industrial)for(const t of sides){
      g.box(t*w*.316,h-.22,z,w*.389,.092,.194,trim,K.panel)
      g.box(t*w*.316,h-.25,z,w*.365,.036,.149,0xd4f0ff,K.lamp)
    }
  }
  if(gym){
    for(let j=-2;j<=2;j++){
      const f=g.at(0,h-1.44,j*4.981)
      f.box(0,0,0,w,.23,.241,trim,K.panel)
      f.box(0,1.257,0,w,.178,.196,trim,K.panel)
      for(let i=0;i<24;i++){
        const x=i*w/24-hw
        f.beam([x,i%2?1.32:.146,0],[x+w/24,i%2?.146:1.32,0],.126,.134,ivory,K.panel)
      }
      for(const s of sides){
        f.beam([s*(hw-.093),-1.971,0],[s*(hw-2.875),.167,0],.237,.227,trim,K.panel)
        f.box(6.3*s,-.221,0,3.31,.226,.367,ink,K.panel)
        f.box(6.3*s,-.273,0,3.24,.059,.313,0xe7faff,K.lamp)
      }
    }
  }else if(industrial){
    for(const s of sides){
      const a=g.at(s*(hw-1.35),h-.425,0)
      a.box(0,0,0,.719,.327,d,rim,K.panel)
      a.rod([s*.526,.118,-hd],[s*.526,.118,hd],.065,0xb13f32,K.enamel)
      a.rod([-s*.513,.051,-hd],[-s*.513,.051,hd],.096,0x43617b,K.panel)
      for(let j=0;j<d/3;j++){
        const q=a.at(0,0,(j+.5)*3-hd)
        q.box(0,-.057,0,1.34,.067,.069,trim,K.panel)
        for(const t of sides)q.post(t*.629,-.037,0,.018,.45,ink,5,K.bronze)
        if(!compact&&j%2){
          q.box(0,-.021,0,.595,.043,.911,ink,K.panel)
          for(let i=-3;i<=3;i++)q.box(0,-.028,.117*i,.57,.031,.039,ivory,K.enamel)
        }
      }
    }
  }else if(warm){
    g.box(0,h-.132,0,.143,.14,d,trim,K.wood)
    for(const t of [-1,0,1])g.box(0,h-.155,hd*t/3,w,.147,.131,trim,K.wood)
    for(const s of sides)for(const t of [-1,1]){
      const x=s*.5*span,z=t*hd*.5
      g.box(x,h-.058,z,span-.33,.051,d/6-.181,blend(finish(v)[2],cedar,.14),K.wood)
      for(const k of sides){
        g.box(x+k*(span*.5-.249),h-.089,z,.046,.05,d/6-.36,cedar,K.wood)
        g.box(x,h-.093,z+k*(d/12-.187),span-.489,.043,.046,cedar,K.wood)
      }
    }
  }else{
    const step=compact?2.25:1.58
    const col=dark?0x544778:0xa7b6c5
    for(let i=1;i<w/step;i++)g.box(i*step-hw,h-.021,0,.028,.032,d,col,K.panel)
    for(let i=1;i<d/step;i++)g.box(0,h-.023,i*step-hd,w,.028,.029,col,K.panel)
    if(dark){
      for(let i=0;i<28;i++){
        const a=g.at(w*.367*cos(i*2.398),h-.105,d*.359*sin(i*2.32))
        a.post(0,.031,0,.067,.084,i%3?0x6dd7ef:0xffabd1,5,K.lamp)
      }
    }
  }
  if(!industrial&&!gym){
    for(const s of sides){
      g.box(s*(hw-.366),h-.137,0,.406,.131,d,trim,beam)
      g.box(0,h-.138,s*(hd-.366),w-1.143,.13,.405,trim,beam)
      g.box(s*(hw-.57),h-.113,0,.035,.061,d-1.15,warm?glow:0xbeeeff,K.lamp)
    }
  }
}
