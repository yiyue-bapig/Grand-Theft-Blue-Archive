import {Group} from 'three'
import type {City} from './city'
import type {CarRig} from './contracts'
import {vehicle} from './rides-vehicles'
import {part} from './rides-models'
import {RideAction} from './rides-motion'
import {doorMechanism} from './automobile-door'
import {dimensions,ink,ivory,navy,sides} from './automobile-parts'
import {K} from './geometry'
import {VehicleWear} from './vehicle-wear'
import {damp,min,abs} from './math'

// The same steering, tyre and fork animation as the rideable city bike.
// The school rider shares cabin handoff and damage handling with the cars.
export function patrolBike(city:City):CarRig&{wear:VehicleWear}{
  const action=new RideAction('moto'),bike=vehicle(city,action)
  const root=new Group(),body=bike.root,d=root.userData,c=dimensions('patrol',ivory)
  root.name='追风轻骑'
  root.add(body)
  c.W=.367;c.L=.948;c.R=action.spec.radius;c.A=.631;c.seat.copy(bike.seat)
  d.patrolBike=d.doorless=true
  d.wheelDims={radius:c.R,track:.102,tread:.156}
  d.modelSpec={base:1.262,top:22,power:9.8,brake:16,lock:.41,turn:8.8,grip:14.8,mass:326,crush:1.19,rebound:.115}
  const wear=new VehicleWear(c.W*2,c.L*2)
  const seat=doorMechanism(city,c,root,body,[],wear)
  part(city,body,'勤务箱',[0,0,-.596],g=>{
    for(const side of sides){
      const x=side*.245
      g.bevel(x,.445,0,.188,.277,.37,navy,K.car,.031)
      g.bevel(x,.706,0,.196,.057,.378,ivory,K.car,.024)
      g.box(x,.536,0,.194,.035,.374,0xffb13e,K.car)
      g.box(x,.613,-.19,.092,.032,.013,ink,K.rubber)
    }
  })
  const lamps=sides.map(side=>part(city,body,'巡游灯',[side*.245,.771,-.596],g=>{
    g.bevel(0,0,0,.114,.066,.156,side>0?0xff3636:0x47aeff,K.lamp,.016)
  }))
  let turn=0
  return {root,seat:c.seat,width:c.W*2,length:c.L*2,height:1.76,wear,
    update(dt,speed,steer,brake,_lights,t,occupied){
      wear.advance(dt)
      turn+=speed*dt/c.R
      body.rotation.z=damp(body.rotation.z,-steer*min(.38,abs(speed)*.031),8,dt)
      bike.pose(steer,turn,0,occupied,t,speed)
      seat(t,occupied,dt,steer*.11,speed)
      lamps[0].visible=occupied&&!d.offDuty&&t%.68<.34
      lamps[1].visible=occupied&&!d.offDuty&&!lamps[0].visible
    }}
}
