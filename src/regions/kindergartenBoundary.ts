import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {sides} from '../craft'
import {cos,half,PI,sin,TAU,type Pt} from '../math'
import {P} from './kindergartenArt'

const jade=0x328788,ceramic=0xfff2d6,metal=0xb27344

// A fired ceramic seal occupies the face of every third stanchion.
// Recesses in the rim remain visible even in the distance tier without
// the little raised petals. The outer face looks away from the school.
function badge(g:Build,c:number){
  const plate=(i:number,z:number,r:number):Pt=>[cos(i*TAU/6)*r,sin(i*TAU/6)*r*1.166,z]
  for(let j=0;j<6;j++){
    const a=plate(j,.027,.157),b=plate(j+1,.027,.157)
    g.tri([0,0,.029],a,b,c,K.enamel)
    g.tri([0,0,-.019],plate(j+1,-.019,.173),plate(j,-.019,.173),metal,K.bronze)
    g.quad(plate(j,-.019,.173),plate(j+1,-.019,.173),b,a,metal,K.bronze)
  }
  const d=g.detail(2)
  for(let j=0;j<5;j++){
    const a=j*TAU/5
    const p=(x:number,y:number,z:number):Pt=>[cos(a)*x+sin(a)*y,cos(a)*y-sin(a)*x,z]
    d.quad(p(0,.008,.037),p(.049,.073,.047),p(0,.121,.055),p(-.049,.073,.047),ceramic,K.enamel)
  }
  if(!compact)d.tube([0,0,.029],[0,0,.061],.031,.029,P.lemon,6,K.gold)
}

export function picketTrim(g:Build,w:number,count:number){
  const f=g.detail(1),d=g.detail(2)
  f.box(0,.014,0,w,.071,.271,0xda9283,K.stone)
  f.box(0,.208,0,w,.04,.26,0xffd4b2,K.stone)
  for(let i=0;i<count;i++){
    const x=w*(i/count-.5)
    f.box(x,.29,0,.218,.148,.209,ceramic,K.stone)
    if(!compact){
      d.box(x,.415,0,.23,.056,.228,jade,K.enamel)
      d.box(x,.868,0,.215,.142,.228,0xffe4bf,K.enamel)
      if(!lite)for(const s of sides)d.detail(3).tube([x,.935,.11*s],[x,.935,.135*s],.029,.024,metal,5,K.bronze)
    }
    if(i%3===1||count===1)badge(f.at(x,.683,-.101,PI),i%2?jade:0xc85a65)
  }
}

// The side gussets are pierced, so the existing lamps still show through
// from inside the yard. The central part of each entrance remains open.
export function entryTrim(g:Build){
  const d=g.detail(1)
  for(const s of sides){
    const f=d.at(0,0,0,s>0?0:PI)
    const arc=(u:number,r:number,z:number):Pt=>[1.298+r*sin(half*u),2.164+r*cos(half*u),z]
    const n=compact?5:9
    for(let i=0;i<n;i++){
      const t=i/n,v=(i+1)/n
      f.quad(arc(t,.659,.122),arc(v,.659,.122),arc(v,.743,.122),arc(t,.743,.122),P.beech,K.wood)
      f.quad(arc(t,.659,.122),arc(v,.659,.122),arc(v,.659,-.122),arc(t,.659,-.122),0x935636,K.wood)
      f.quad(arc(t,.659,-.122),arc(t,.743,-.122),arc(v,.743,-.122),arc(v,.659,-.122),P.beech,K.wood)
      f.quad(arc(t,.743,.122),arc(t,.743,-.122),arc(v,.743,-.122),arc(v,.743,.122),0xba7b51,K.wood)
    }
    for(const t of [.221,.418,.621,.804]){
      const a=arc(t,.72,0)
      const end:Pt=t>.5?[2.208,a[1],0]:[a[0],2.942,0]
      f.beam(a,end,.094,.054,jade,K.lacquer)
    }
    for(const z of sides){
      const k=f.detail(2).at(1.982,2.809,.143*z,z>0?0:PI)
      k.tube([0,0,-.083],[0,0,.031],.109,.121,metal,8,K.bronze)
      k.tube([0,0,.03],[0,0,.062],.085,.074,P.butter,7,K.enamel)
      if(!compact)for(let j=0;j<5;j++){
        const a=j*TAU/5
        k.tube([.086*cos(a),.086*sin(a),.024],[.086*cos(a),.086*sin(a),.047],.011,.013,ceramic,5,K.enamel)
      }
    }
    f.box(2.092,2.107,0,.267,.136,.332,metal,K.bronze)
    f.box(1.263,2.838,0,.216,.104,.321,jade,K.lacquer)
  }
}

export function fountainBowl(g:Build){
  // An open throat concentric with the existing water source. The petals
  // follow a shallow dished section, well below the standing water jet.
  const f=g.detail(1),d=g.detail(2)
  f.post(0,.455,0,.113,.033,metal,12,K.bronze,.099)
  f.post(0,.487,0,.078,.005,0x245670,12,K.darkGlass)
  for(let i=0;i<5;i++){
    const a=f.at(0,0,0,TAU*i/5)
    const root:Pt=[0,.47,.096],point:Pt=[0,.509,.489],mid:Pt=[0,.513,.335]
    for(const s of sides){
      const edge:Pt=[s*.177,.483,.321],tip:Pt=[s*.127,.506,.45]
      a.tri(root,edge,mid,jade,K.enamel)
      a.quad(mid,edge,tip,point,0x82cbb7,K.enamel)
      a.tri([0,.432,.197],root,edge,0x286d77,K.enamel)
      a.quad([0,.432,.197],edge,tip,point,0x286d77,K.enamel)
      if(!compact){
        const trim=a.detail(2)
        trim.rod(edge,tip,.011,P.butter,K.bronze,4)
        trim.rod(tip,point,.011,P.butter,K.bronze,4)
      }
    }
    const rim=d.at(0,0,0,TAU*(i+.28)/5)
    for(let j=0;j<6;j++){
      const p=(k:number,r:number):Pt=>[r*cos(k*.153),.428,r*sin(k*.153)]
      rim.quad(p(j,.708),p(j,.727),p(j+1,.727),p(j+1,.708),0x9cdddd,K.enamel)
    }
  }
}
