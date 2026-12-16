import {type Build,K} from './geometry'
import {bulb,chrome,ink,ivory,navy,sides,type Car} from './automobile-parts'
import type {Model} from './automobile-models'
import {roofHeight} from './automobile-special'

// These are distinct, unpaintable school vehicles. Never change the shared
// civilian template, or a player's saved paint will leak into the fleet.
export const patrolFleet=[
  {name:'海棠巡逻车',model:undefined,tone:0xd3d9da},
  {name:'雾岭轻巡',model:'rally',tone:0xe4f3f4},
  {name:'极光高速巡逻车',model:'supercar',tone:0xaad1e8},
  {name:'山岚勤务越野车',model:'suv',tone:0x9aaec6},
  {name:'青瓷指挥车',model:'truck',tone:0x485e76}
] as const
export const beaconZ=(id:Model)=>id==='truck'?.82:id==='rally'?-.78:-.42
export function patrolRoof(g:Build,c:Car,id:Model,far:boolean){
  const h=roofHeight(c,id),z=beaconZ(id)
  // Geometry goes into the existing body and light streams at both LODs.
  g.bevel(0,h+.104,z,1.14,.037,.227,ink,K.rubber,.016)
  g.bevel(0,h+.14,z,.303,.085,.216,ivory,K.car,.024)
  for(const s of sides){
    g.box(s*.42,h+.049,z,.117,.058,.156,navy,K.car)
    const paint=s>0?bulb.red:bulb.blue
    g.bevel(s*.355,h+.14,z,.412,.082,.219,ivory,paint,.025)
    if(!far){
      for(const k of sides){
        g.box(s*.356,h+.14,z+k*.11,.018,.079,.004,chrome,K.car)
        for(let j=0;j<4;j++)g.box(s*(.205+j*.10),h+.163,z+k*.111,.064,.015,.003,ivory,paint)
      }
    }
  }
  if(id==='truck'){
    // The side rails carry the command livery and keep the cargo bed usable.
    for(const s of sides){
      const x=s*(c.W-.064)
      for(let k=-1;k<=1;k++)g.post(x,1.31,-1.163+k*1.24,.033,.485,navy,8,K.car)
      g.bevel(x,1.774,-1.163,.077,.076,2.574,ivory,K.car,.026)
      g.box(x,1.45,-1.163,.072,.22,2.47,navy,K.car)
      g.box(x,1.63,-1.163,.074,.04,2.472,0xffcc68,K.car)
      if(!far)g.at(x,1.473,-1.163,s*Math.PI*.5).sign(0,0,.037,.77,.146,'玄龙门',ivory,-1,'plate')
    }
  }
}
