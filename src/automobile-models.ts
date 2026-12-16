import {dimensions} from './automobile-parts'
import type {CarKind} from './city'
import type {Car} from './motors-chassis'
import {vec} from './math'

// Automotive variants share the steering column and driving pose.
// Distances are in metres, from the same origin as the collision body.
function coach(name:string,tone:number,trim:number,w:number,d:number,height:number,r:number,base:number,x:number,y:number,z:number,
  top:number,power:number,brake:number,lock:number,grip:number,turn:number,mass:number,rebound:number,crush:number){
  return {name,tone,trim,w,d,height,r,x,y,z,spec:{base,top,power,brake,lock,grip,turn,mass,rebound,crush}}
}
export const models={
  sports:coach('赤鸢跑车',0xe74849,0x283545,1.88,4.24,1.47,.313,2.58,.402,.218,-.114,32,10.7,17.8,.586,18.6,10.5,1240,.16,1.08),
  truck:coach('青瓷货车',0x3996a8,0xf2f3ec,2.04,5.48,2.27,.365,3.48,.443,.731,.93,19.7,6.0,10.5,.634,14.6,9.2,2540,.09,.78),
  suv:coach('山岚越野',0x627b58,0xdcc89b,1.98,4.72,1.96,.362,2.83,.429,.413,.065,23.3,8.25,13.9,.604,15.7,8.66,2020,.132,.77),
  taxi:coach('金桂出租车',0xffbe29,0x205468,1.8,4.34,1.69,.314,2.62,.39,.23,.02,24,7.88,14.8,.645,16.1,8.76,1500,.14,.99),
  bus:coach('云桥校巴',0x4aa0de,0xf2f6f9,2.18,6.72,2.49,.365,4.12,.484,.731,1.923,17.2,4.7,9.9,.656,15.3,9.31,3480,.072,.71),
  tow:coach('云梯救援车',0xff9845,0x354961,2.04,5.64,2.36,.365,3.5,.443,.731,.95,18.7,6.48,12.4,.661,15.7,8.51,2820,.084,.7),
  supercar:coach('极光超跑',0x10c9ba,0x222a3a,1.99,4.59,1.48,.333,2.71,.402,.188,-.122,40.2,13.4,19.3,.531,19.2,11.08,1270,.14,1.18),
  rally:coach('雾岭拉力',0x2963b9,0xf5ecdb,1.89,4.09,1.86,.329,2.5,.396,.306,.06,29.5,11.6,16.9,.702,16.8,10.51,1310,.151,.88),
  monster:coach('雷角怪兽卡车',0x86c745,0x273345,2.54,5.04,2.62,.611,3.24,.495,1.08,.08,23.9,10.7,13.7,.744,14.5,9.47,3150,.214,.63),
  kart:coach('海风卡丁车',0xf04546,0xffd974,1.39,2.23,1.29,.167,1.39,0,.126,-.125,22.8,10.83,15.1,.739,17.9,7.19,342,.27,1.32),
  dozer:coach('磐石推土机',0xffbf2a,0x3d4b55,2.4,4.72,2.49,.451,2.59,0,.825,-.18,12.4,6.7,10.1,.916,19.6,7.44,5160,.044,.42)
}
export type Model=keyof typeof models
export type GarageId=Model|'mini'|'sedan'
export type VehicleId=GarageId|'dirtbike'
export const doorless=(id?:VehicleId)=>id==='kart'||id==='dozer'
export const dirt={name:'山猫越野摩托',tone:0xed602c,trim:0xf2eada,top:26.7}
export const specials=['supercar','rally','monster','kart','dozer','dirtbike'] as const
export function isModel(id:unknown):id is Model{
  return typeof id==='string'&&Object.hasOwn(models,id)
}
export function modelOf(car:Car|null|undefined):Model|undefined{
  const id=car?.rig.root.userData.model
  return isModel(id)?id:undefined
}
export function coachSize(kind:CarKind,tone:number,id?:Model){
  const c=dimensions(kind,tone)
  if(id){
    const m=models[id]
    c.height=m.height
    if(id!=='taxi'){
      c.track=m.w*.5-(m.r>.34?.145:.131)
      c.W=m.w*.5;c.L=m.d*.5;c.A=m.spec.base*.5;c.R=m.r
      c.tread=m.r>.34?.248:.227;c.arch=c.R+(id==='suv'?.081:.054)
      if(id==='monster'){c.tread=.512;c.track=1.006;c.arch=.768}
      if(id==='rally'){c.tread=.249;c.track=.812;c.arch=.415}
      if(id==='supercar'){c.tread=.285;c.track=.844}
      if(id==='kart'){c.tread=.195;c.track=.584;c.arch=.232}
      if(id==='dozer'){c.tread=.456;c.track=.883;c.arch=.539}
      c.B=c.L-.082
      c.seat.set(m.x,m.y,m.z)
      c.front=m.z+.737
      c.rear=id==='sports'?-.631:id==='bus'?-3:id==='suv'?-1.897:id==='rally'?-1.693:
        id==='supercar'?-.807:id==='monster'?-.702:m.z-.549
      c.screenSlope=id==='sports'?.947:id==='supercar'?.878:id==='rally'?.591:id==='suv'?.434:.212
    }
  }
  return c
}
// Passenger anchors correspond to the actual cushions, with the origin at
// the seated avatar's feet. Row order fills the front of the vehicle first.
export function seatsOf(car:Car){
  const d=car.rig.root.userData
  if(!d.passengerSeats){
    const id=modelOf(car),{seat}=coachSize(car.kind,0,id)
    const seats=doorless(id)?[]:[vec(-seat.x,seat.y,seat.z)]
    if(car.kind!=='mini'&&(!id||id==='suv'||id==='taxi'||id==='bus'||id==='rally')){
      const rows=id==='bus'?4:1
      for(let i=0;i<rows;i++){
        const z=id==='bus'?seat.z-(i+1)*1.04:id==='suv'?-.944:-.837
        seats.push(vec(seat.x,seat.y,z),vec(-seat.x,seat.y,z))
      }
    }
    d.passengerSeats=seats
  }
  return d.passengerSeats as ReturnType<typeof vec>[]
}
export const truckBed={x:0,y:.897,z:-1.163,w:1.814,d:2.777}
