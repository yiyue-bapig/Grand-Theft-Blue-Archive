import {Group,Mesh,type Vector3,type Object3D,type BufferGeometry} from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {launch} from './rides-models'
import {cos,PI,sin,TAU,type Pt} from './math'
const ink=0x283754,sky=0x169ed2,bright=0x97ebff,white=0xfff5d3,gold=0xffbb37,red=0xe44831,mint=0x52ffb5
const sides=[-1,1]
function buoy(g:Build,bonus:boolean){
  for(const s of sides){
    const x=4.27*s
    g.post(x,-.09,0,.434,.405,bonus?gold:0xff623c,12,K.enamel,.337)
    g.post(x,.315,0,.34,.15,white,12,K.lamp,.194)
    g.post(x,.42,0,.107,.75,bonus?gold:sky,8,K.car)
    if(!bonus){g.oval(x,1.21,0,.153,.168,.153,bright,K.lamp);continue}
    const ray=(i:number):Pt=>{
      const a=i*PI*.2,r=i%2?.204:.507
      return [x+sin(a)*r,1.46+cos(a)*r,0]
    }
    for(let i=0;i<10;i++){
      const a=ray(i),b=ray(i+1)
      g.tri(a,b,[x,1.46,-.137],gold,K.spark)
      g.tri(b,a,[x,1.46,.137],gold,K.spark)
    }
  }
}
const models:Record<string,(g:Build)=>void>={
  beacon(g){
    for(const s of sides){
      g.beam([s*.37,.4,0],[0,.025,0],.116,.125,bright,K.spark)
      g.beam([s*.37,.72,0],[0,.345,0],.112,.115,gold,K.lamp)
    }
  },
  crown(g){
    g.post(0,0,0,.36,.137,gold,10,K.gold)
    for(let i=0;i<6;i++){
      const p=g.at(0,0,0,i*TAU/6)
      p.tube([0,.09,.28],[0,.425,.373],.147,.02,gold,6,K.gold)
      p.oval(0,.425,.373,.063,.063,.063,red,K.lamp)
      p.oval(0,.081,.365,.052,.055,.04,bright,K.spark)
    }
  },
  arch(g){
    for(const s of sides){
      g.post(s*3.84,0,0,.118,2.54,ink)
      g.post(s*3.84,1.25,0,.148,1.36,bright,8,K.lamp)
      for(let i=0;i<4;i++)g.beam([3.82*s,.66+i*.39,0],[3.42*s,.46+i*.39,0],.13,.092,gold,K.spark)
    }
    g.rod([-3.7,.107,0],[3.7,.107,0],.037,bright,K.lamp)
  },
  buoy(g){buoy(g,false)},
  prize(g){buoy(g,true)},
  case(g){
    g.bevel(0,.058,0,.83,.49,.63,ink,K.panel,.078)
    g.bevel(0,.34,0,.835,.235,.638,gold,K.gold,.05)
    for(const s of sides)g.bevel(.26*s,.036,0,.073,.57,.68,0xe6912b,K.gold,.021)
    g.bevel(0,.23,0,.153,.21,.682,white,K.lamp,.02)
    g.box(0,.59,0,.218,.085,.071,ink)
  },
  chute(g){
    const b=(a:number):Pt=>[1.48*cos(a),2.32,1.48*sin(a)]
    for(let i=0;i<12;i++){
      const a=i*PI/6,c=i%2?sky:white
      const p=b(a),q=b(a+PI/6)
      const rear:Pt=[0,3.37,0]
      g.tri(q,p,rear,c,K.silk);g.tri(p,q,rear,c,K.silk)
      if(i%2===0)g.rod([.29*cos(a),.53,.29*sin(a)],p,.012,white,K.cloth)
    }
  },
  console(g){
    g.bevel(0,0,0,.644,1.17,.42,ink,K.panel,.076)
    g.bevel(0,.91,0,.585,.17,.47,0xf1ac4e,K.enamel,.043)
    for(const i of [-.17,0,.17])g.bevel(i,.31,0,.104,.4,.441,0x416793,K.car,.021)
    g.post(0,1.17,0,.05,.68,0xbcced8,8,K.car)
  },
  amber(g){g.oval(0,0,0,.235,.22,.235,0xff6339,K.lamp)},
  green(g){g.oval(0,0,0,.235,.22,.235,mint,K.spark)},
  refuge(g){
    for(const s of sides)g.post(1.55*s,0,0,.048,2.28,ink,8,K.car)
    for(let i=0;i<7;i++)g.bevel((i-3)*.51,2.25,0,.52,.15,2.6,i%2?sky:white,K.silk)
    g.box(0,1.94,1.21,1.66,.31,.086,sky)
    g.box(0,2.036,1.26,1.24,.124,.036,mint,K.lamp)
  },
  barrier(g){
    for(const s of sides)g.bevel(s*.56,.02,0,.094,.72,.14,ink,K.car)
    g.bevel(0,.37,0,1.68,.31,.108,gold,K.enamel)
    for(let i=-2;i<=2;i++)g.beam([i*.31-.095,.389,0],[i*.31+.095,.654,0],.128,.144,white,K.lamp)
  },
  hull(g){
    g.bevel(0,-.232,0,.88,.628,1.53,ink,K.car,.136)
    for(let j=-2;j<=2;j++){
      const z=j*.291
      g.bevel(0,.21-.024*j*j,z,.995,.24,.315,j%2?red:0xf47838,K.enamel,.094)
      g.bevel(0,.413-.024*j*j,z,.46,.078,.22,gold,K.gold)
    }
    for(const s of sides){
      for(const z of [-.534,.534]){
        g.tube([.35*s,.01,z],[.56*s,.01,z],.283,.231,gold,10,K.gold)
        g.tube([.55*s,.01,z],[.579*s,.01,z],.18,.17,ink,10,K.car)
        g.tube([.57*s,.01,z],[.59*s,.01,z],.104,.104,bright,8,K.lamp)
      }
    }
  },
  mane(g){
    g.bevel(0,0,.069,.951,.708,.758,red,K.enamel,.179)
    for(let j=0;j<12;j++){
      const a=TAU*j/12
      g.oval(.524*cos(a),.311+.448*sin(a),.036,.212,.212,.21,j%2?0xf36f30:gold,K.gold)
    }
    for(const s of sides){
      g.oval(.259*s,.391,.436,.219,.222,.14,white,K.enamel,10)
      g.oval(.262*s,.398,.548,.122,.131,.06,ink,K.car)
      g.oval(.246*s,.417,.59,.063,.08,.046,bright,K.spark)
      g.beam([.079*s,.55,.526],[.5*s,.712,.46],.134,.117,gold,K.gold)
      g.tube([.38*s,.75,0],[.564*s,.96,-.05],.151,.024,ink,7,K.panel)
      g.oval(.125*s,.173,.517,.162,.101,.129,white,K.enamel)
    }
    g.bevel(0,.211,.56,.246,.134,.174,ink,K.car)
    g.bevel(0,.009,.434,.693,.135,.28,gold,K.gold)
    g.post(0,.842,.18,.079,.124,gold,8,K.gold)
    g.oval(0,1.026,.18,.103,.103,.103,bright,K.spark)
  },
  limb(g){
    g.bevel(0,-.445,0,.182,.429,.205,ink,K.panel,.041)
    g.bevel(0,-.355,.056,.231,.244,.197,red,K.enamel,.048)
    g.tube([-.139,-.48,0],[.139,-.48,0],.125,.125,gold,8,K.gold)
  },
  paw(g){
    g.bevel(0,-.103,.036,.326,.159,.413,ink,K.rubber,.05)
    for(let j=-1;j<=1;j++)g.oval(j*.099,-.013,.164,.059,.071,.112,white,K.enamel)
  },
  tail(g){
    g.tube([0,0,0],[0,.05,-.315],.11,.062,red,8,K.enamel)
    g.oval(0,.05,-.3,.088,.088,.088,gold,K.gold)
  }
}

type Store={geo:Map<string,BufferGeometry>;boats:ReturnType<typeof launch>[]}
const stores=new WeakMap<City,Store>()
export class SetPieces{
  readonly root=new Group()
  private store:Store
  constructor(private city:City){
    let s=stores.get(city)
    if(!s){s={geo:new Map(),boats:[]};stores.set(city,s)}
    this.store=s
    this.root.name='全城大事件'
    city.dynamic.add(this.root)
  }
  part(key:string,parent:Object3D=this.root){
    let geo=this.store.geo.get(key)
    if(!geo){
      const pool=new GeometrySet(this.city.space,this.city.studio.atlas,true)
      models[key](new Build(pool));geo=pool.get(0,0,0).finish()
      this.store.geo.set(key,geo)
    }
    const mesh=new Mesh(geo,this.city.studio.scenery)
    mesh.name='现场 · '+key
    mesh.receiveShadow=true;parent.add(mesh)
    return mesh
  }
  at(key:string,p:Vector3,y=0,yaw=0){
    const m=this.part(key)
    m.position.copy(p);m.position.y+=y;m.rotation.y=yaw
    return m
  }
  boat(i:number){
    const b=this.store.boats[i]??=launch(this.city,i?0x0094b4:0xee684c)
    this.root.add(b.root)
    return b
  }
  clear(){
    this.root.removeFromParent()
    this.root.clear()
  }
}
