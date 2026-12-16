import type {Vector3} from 'three'
import type {City} from './city'
import {halfW,halfD,type Piece} from './home-plan'
import {abs} from './math'

// Non-colliding dressings must not turn into invisible steps. Dimensions
// are in the registered room's frame, not the enclosing district's frame.
type Mat=[x:number,z:number,w:number,d:number]
const mats:Record<string,Mat[]>={
  六和阁大厅:[[0,3.527,5.177,24.37]],
  梅花园教室:[[-4,4.36,1.54,5.36],[4.22,1.2,15.19,1.54]],
  玄龙门执勤所:[[4.937,2.682,3.665,5.589]],
  玄武珍藏馆:[[0,4.24,7.352,12.003]],
  炼丹术研究所:[[0,0,2.381,13.768]],
  丹鼎观测室:[[-1.934,.213,11.68,10.286]],
  锦云服装店:[[0,.75,2.7,6.36]],
  青瓷家具店:[[-4.344,3.068,4.14,3.58],[4.611,2.51,3.84,3.46]],
  春山茶楼:[[-3.593,-1.694,4.62,3.5],[3.593,-1.694,4.62,3.5],
    [-3.593,3.705,4.12,3.27],[3.593,3.705,4.12,3.27]],
  妃咲休息室:[[4.05,2.42,3.56,1.11]],
  星光游戏厅:[[-3.228,-2.27,4.646,2.861],[3.228,-2.27,4.646,2.861]],
  星海照相馆:[[0,-3.305,5.761,3.203]]
}
const rugs=new WeakMap<City,Mat[]>()
// Cache only the footprints of rugs currently present on the walkable
// floor. A portal preview or an edit cannot leak a rug to the street.
export function homeFloor(city:City,items?:readonly Piece[]){
  if(!items){rugs.delete(city);return}
  const laid:Mat[]=[]
  for(const p of items)if(p.kind==='rug'&&p.placed)
    laid.push([p.x,p.z,2*halfW(p),2*halfD(p)])
  rugs.set(city,laid)
}
function covered(m:Mat[],x:number,z:number){
  for(const [u,v,w,d] of m)if(abs(x-u)<w/2&&abs(z-v)<d/2)return true
  return false
}
export function footMaterial(city:City,at:Vector3,material:string){
  if(material==='water'||material==='carpet'||material==='metal')return material
  const room=city.inside?.(at)
  if(!room?.g||abs(at.y-room.g.y)>.107)return material
  const sheets=mats[room.tag]
  if(sheets){
    const [x,z]=room.g.local(at.x,at.z)
    if(covered(sheets,x,z))return 'carpet'
    const layout=room.tag==='妃咲休息室'?rugs.get(city):undefined
    if(layout&&covered(layout,x,z))return 'carpet'
  }
  // Ground colliders can be shared with the timber deck below the tiles.
  if(room.tag==='鱼跃面馆'||room.tag==='六和阁大厅'||room.tag==='西市点心房')return 'tile'
  if(room.tag==='南埠转运仓'||room.tag==='南埠改装店'||room.tag==='南埠车辆保管场')return 'stone'
  return material
}
