import type {City} from './city'
import type {Body,Substance} from './space'
import {Vector4} from 'three'
import {abs,max,min,smooth} from './math'
import {roomEdge} from './room-boundary'

export const maxUmbrellas=8
const covers=new WeakMap<City,{umbrellas:{value:Vector4[]},umbrellaCount:{value:number},playerUmbrella:{value:Vector4}}>()
export function umbrellaUniforms(city:City){
  let group=covers.get(city)
  if(!group){
    group={umbrellas:{value:Array.from({length:maxUmbrellas},()=>new Vector4())},umbrellaCount:{value:0},
      playerUmbrella:{value:new Vector4(0,0,0,0)}}
    covers.set(city,group)
  }
  return group
}
// Kept separate from the crowd snapshot. Neither call order nor a full row
// of sheltered pedestrians should remove the canopy closest to the lens.
export function setPlayerUmbrella(city:City,top?:Vector4){
  const v=umbrellaUniforms(city).playerUmbrella.value
  if(top)v.copy(top)
  else v.w=0
}
// Snapshot the current world-space umbrella tops. The actors may re-use
// their pose buffers immediately without changing the pending draw.
export function setUmbrellas(city:City,points:readonly Vector4[]){
  const {umbrellaCount,umbrellas}=umbrellaUniforms(city)
  umbrellaCount.value=Math.min(points.length,maxUmbrellas)
  for(let i=0;i<umbrellaCount.value;i++)umbrellas.value[i].copy(points[i])
}

// The walking plane is a smooth ramp, while the visible stonework is stepped.
export function deck(body:Body,height:number){
  return body.tread?body.top-Math.floor((body.top-height+1e-6)/body.tread)*body.tread:height
}

export function shelter(city:City,x:number,z:number,height:number,wind?:{margin:number}){
  let top=height,margin=8
  for(const room of city.interiors){
    const g=room.g
    if(height<85&&g.y>85)continue
    if(g.y+room.h<=height)continue
    const edge=roomEdge(room,x,z)
    if(edge<.552)top=max(top,g.y+room.h)
    else if(wind)margin=min(margin,edge)
  }
  if(wind)wind.margin=margin
  return top
}

// A passing vehicle must not act as a roof for its own tyres. Rain striking
// the upper deck cannot wet a footpath underneath it.
export function exposed(city:City,x:number,z:number,height:number){
  if(height>87.5&&height<117)return false
  if(shelter(city,x,z,height)>height+.16)return false
  for(const b of city.space.near(x,z)){
    if(!b.active||b.top<=height+.16||b.feature==='tree'||height<85&&b.bottom>85)continue
    if(b.contains(x,z)&&b.height(x,z)>height+.16)return false
  }
  return true
}

// Grass, sand and timber take up more water than the dressed paving.
const retention:Record<Substance,number>={
  paving:1,stone:.93,tile:.98,road:1,metal:.68,wood:.37,grass:.16,sand:.08,carpet:0
}
export function catchment(city:City,body:Body,x:number,z:number){
  if(body.tread)return 0
  let k=retention[body.surface]
  if(!k)return 0
  if(body.cap){
    const dx=body.height(x+.1,z)-body.height(x-.1,z)
    const dz=body.height(x,z+.1)-body.height(x,z-.1)
    k*=1-smooth(.014,.068,max(abs(dx),abs(dz)))
  }
  return k*city.studio.puddleAt(x,z)
}
export function waterDepth(wetness:number,basin:number){
  return smooth(.12,.57,wetness)*smooth(.18,.78,basin-(1-wetness)*.25)
}
