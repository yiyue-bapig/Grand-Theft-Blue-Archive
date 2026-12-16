import {type Bone,Quaternion,type Vector3} from 'three'
import type {Build} from './geometry'
import {cos,sin,vec,type Pt} from './math'
import {fitJoint} from './streetlife-size'
import {carryJoint,palmOffset} from './student-rig'

// The grip of the same skinned accessory can rest on a small belt hook.
// Author the hook in garment space and fit its contact like the garment.
const axis=vec(1,0,0)
function hook(x:number,y:number,z:number,pitch:number){
  const grip=vec(...fitJoint(x,y,z,false)).sub(vec(...fitJoint(0,.778,0,false)))
  return {x,y,z,pitch,grip,rotation:new Quaternion().setFromAxisAngle(axis,pitch)}
}
const bag=hook(-.206,.816,-.048,0),spoon=hook(-.219,.823,-.043,-1.16)
export function carryRest(id:number,point:Vector3,q:Quaternion){
  const rest=id===20?spoon:bag
  point.copy(rest.grip)
  q.copy(rest.rotation)
}

export function carryLoop(g:Build,id:number){
  const {x,y,z,pitch}=id===20?spoon:bag
  const trim=id===20?0xd8a865:0xb9bfd3
  const at=(u:number,v:number):Pt=>[x+u,y+v*cos(pitch),z+v*sin(pitch)]
  const tab:Pt=[-.147,.849,-.034]
  g.tube(tab,at(.019,0),.013,.011,0x363343,8,19)
  g.rod(at(.019,0),at(.014,-.016),.0043,trim,3)
  g.rod(at(.014,-.016),at(-.013,-.016),.0043,trim,3)
  g.rod(at(-.013,-.016),at(-.017,.002),.0043,trim,3)
  g.oval(...at(.018,0),.006,.008,.008,trim,3,7,4)
}

const wrist=vec(),contact=vec(),offset=vec(),pivot=vec()
const inverse=new Quaternion(),rotation=new Quaternion()
const arm=[1,10,11,12]

// The extra joint is a child of the wrist at rest, with an identical bind
// matrix. Offset the grip itself, never the item's centre, when changing
// parents. This also works before the scene has propagated world matrices.
export function settleCarry(bones:Bone[],role:number,id:number,weight:number){
  if(id!==12&&id!==13&&id!==20)return
  const prop=bones[carryJoint]
  prop.position.set(0,0,0)
  prop.quaternion.identity()
  if(weight<=0)return
  wrist.set(0,0,0)
  inverse.identity()
  for(const i of arm){
    wrist.add(pivot.copy(bones[i].position).applyQuaternion(inverse))
    inverse.multiply(bones[i].quaternion)
  }
  inverse.invert()
  carryRest(id,contact,rotation)
  contact.sub(wrist).applyQuaternion(inverse)
  prop.quaternion.slerp(rotation.premultiply(inverse),weight)
  palmOffset(role,-1,offset)
  prop.position.copy(offset).lerp(contact,weight).sub(offset.applyQuaternion(prop.quaternion))
}
