import type {City} from './city'
import type {PropKind,StandKind} from './prop-models'
import {specification} from './prop-models'
import {finishHeight} from './prop-terrain'
import {allStations,permitDesk} from './districts'
import {WATER} from './render'
import {abs,clamp,cos,half,hypot,max,PI,sin,TAU,type XZ,vec} from './math'

// Stable names keep a moved delivery box associated with its own stand in
// saves, even if another district or an optional street is absent.
type Place=[id:string,kind:StandKind,x:number,z:number,yaw?:number,y?:number]
const districts:Place[][]=[
  [
    ['lotus-table','table',-17.71,-29.26,.12],
    ['lotus-west','chair',-18.69,-29.14,half],
    ['lotus-east','chair',-16.74,-29.39,-half],
    ['lotus-bloom','blossom',-18.51,-30.04,.21],
    ['lotus-bin','bin',-22,-29.34,.29],
    ['park-chair','chair',4.18,7.12,-1.69],
    ['park-flowers','blossom',4.19,6.33],
    ['park-bin','bin',-4.02,9.75],
    ['park-board','board',3.62,-8.8,-1.83],
    ['park-box','empty',2.31,79.16,.13,.13],
    ['lotus-buoy','float',-6.8,85.1],
    ['lotus-east-buoy','float',7.3,85.3],
    ['park-carton','carton',-25.03,-35.27,.21],
    ['park-case','luggage',-25.86,-35.48,-.14],
    ['park-stool','stool',-17.44,-30.36,.08]
  ],[
    ['hall-urn','urn',5.89,-88.47,.02],
    ['hall-pot','blossom',6.67,-88.6,-.12],
    ['hall-sign','board',-6.88,-91.11,.45],
    ['hall-crate','crate',-6.61,-92.09,.12],
    ['hall-bin','bin',-8.16,-83.43,.22],
    ['hall-table','table',13.86,-86.91,-.63],
    ['hall-chair','chair',14.89,-86.36,-2.17],
    ['hall-barrier','barrier',-21.97,-69.88,.01],
    ['hall-road-bin','bin',-20.72,-69.73],
    ['boulevard-fruit','cart',23.66,-69.95,.02],
    ['boulevard-basket','basket',25.41,-70.17],
    ['boulevard-crate','crate',26.42,-70.36,.15],
    ['boulevard-urn','urn',22.06,-69.86,.15],
    ['hall-carton','carton',-6.54,-93.18,.19],
    ['hall-direction','sign',-23.17,-69.88,PI]
  ],[
    // Walk west from the arrival point along the south shopfront. A second
    // produce cart faces the western loop beside the parked yellow mini.
    ['market-fruit','cart',-65.43,-103.36,PI+.074],
    ['market-basket','basket',-67.01,-103.42,-.37],
    ['market-crate','crate',-67.92,-103.25,.14],
    ['market-urn','urn',-68.78,-103.46,-.08],
    ['market-board','board',-64,-103.51,-2.76],
    ['market-bloom','blossom',-63.23,-103.12,-.09],
    ['market-bin','bin',-60.73,-102.95],
    ['market-hamper','empty',-69.69,-103.15,-.28],
    // Leave the two shorter shopping trails clear by the dumpling shop.
    ['market-table','table',-71.72,-102.46,-.11],
    ['market-chair-w','chair',-72.85,-102.53,1.11],
    ['market-chair-e','chair',-70.62,-102.39,-1.65],
    ['market-pot','urn',-75.55,-104.31,.18],
    ['west-fruit','cart',-114.126,-102.02,-1.552],
    ['west-bin','bin',-114.43,-103.891],
    ['west-board','board',-114.216,-100.35,-1.948],
    ['west-crate','crate',-114.598,-99.317,.21],
    ['west-urn','urn',-114.605,-98.382],
    ['west-basket','basket',-114.67,-97.511],
    ['west-barrier','barrier',-114.91,-109.25,half],
    ['west-hamper','empty',-113.93,-108.88,.46],
    ['west-flower','blossom',-114.3,-105.1],
    ['west-table','table',-101.12,-109.95,-.013],
    ['west-chair','chair',-102.3,-110,half],
    ['market-carton','carton',-70.48,-103.6,.16],
    ['market-stool','stool',-71.68,-103.36,-.17]
  ],[
    ['falls-pots','urn',104.51,-89.23,-half],
    ['falls-bin','bin',104.73,-85.32],
    ['falls-clay','blossom',104.64,-84.46,.29],
    ['falls-box','empty',104.82,-97.27,.17],
    ['falls-basket','basket',104.94,-98.14,.12],
    ['falls-crate','crate',104.9,-100.46,-.13],
    ['falls-buoy','float',112.76,-99.3],
    ['falls-table','table',99.59,-111.46,1.49],
    ['falls-chair','chair',99.61,-112.61,-.05],
    ['falls-board','board',103.91,-76.32,-1.31],
    ['falls-road','barrier',81.3,-69.76],
    ['falls-case','luggage',104.78,-96.35,-half],
    ['falls-stool','stool',99.86,-110.55,.48]
  ],[
    ['east-road','barrier',138.81,-4,half+.024],
    ['east-bin','bin',138.7,-6.11,-half],
    ['east-urn','urn',139.23,-16.98,-.44],
    ['east-pot','blossom',139.29,-17.84],
    ['east-crate','crate',138.85,-22.37,.14],
    ['east-box','empty',138.9,-23.31,.32],
    ['east-board','board',138.8,-24.436,-1.11],
    ['eastern-table','table',201.23,12.52,1.61],
    ['eastern-chair','chair',201.26,11.35],
    ['eastern-flower','blossom',201.32,13.67],
    ['eastern-rail','barrier',201.41,16,half],
    ['east-dock','basket',122.64,-40.25,.11],
    ['east-float','float',114.73,-42.23],
    ['east-carton','carton',139.24,-21.35,.12],
    ['east-direction','sign',138.96,-2.81,-half]
  ],[
    ['plum-pots','blossom',-112.4,-3.82,.14,.08],
    ['plum-bin','bin',-112.41,-2.86,.05,.08],
    ['plum-board','board',-122.35,-2.86,1.969,.08],
    ['plum-chair','chair',-122.71,-11.18,1.622,.08],
    ['plum-table','table',-121.5,-11.15,-.01,.08],
    ['plum-road','barrier',-104.21,6.09],
    ['plum-crate','crate',-103,6.14,.232],
    ['plum-box','empty',-101.84,6.21,-.143],
    ['plum-curb','bin',-91.89,-24.82],
    ['plum-stool','stool',-120.48,-11.24,.14,.08],
    ['plum-carton','carton',-101.09,6.22,.09]
  ],[
    ['lab-urn','urn',-124.03,122.56,.18],
    ['lab-crate','crate',-124.8,121.91,.58],
    ['lab-pot','blossom',-119.91,125.13,.11],
    ['lab-bin','bin',-124.36,128.37],
    ['lab-quay','empty',-127.84,128.48,.018],
    ['lab-load','basket',-127.33,129.15,-.06],
    ['lab-buoy','float',-118.64,137.51],
    ['lab-float','float',-133.32,138.18],
    ['lab-road','barrier',-122.57,95.31,half],
    ['harbor-crate','crate',-115.41,59.86,.212],
    ['harbor-urn','urn',-115.44,58.97],
    ['harbor-board','board',-115.33,57.82,-1.68],
    ['harbor-fruit','cart',-138.64,42.92,PI],
    ['harbor-basket','basket',-137.14,43.08],
    ['harbor-bin','bin',-140.31,42.92],
    ['harbor-case','luggage',-115.43,60.82,.28],
    ['lab-carton','carton',-125.99,121.97,.02]
  ],[
    ['grove-board','board',14.11,126.39,-.739,.12],
    ['grove-basket','basket',14.93,126.62,-.12,.12],
    ['grove-urn','urn',15.82,126.69,.18,.12],
    ['grove-table','table',18.62,130.81,.119,.12],
    ['grove-chair','chair',17.52,130.9,1.66,.12],
    ['grove-bin','bin',20.96,131,.08,.12],
    ['grove-pot','blossom',16.58,126.53,-.11,.12],
    ['grove-float','float',-43.12,99.14],
    ['grove-quay','empty',-39.99,111.72,.43,.12],
    ['grove-crate','crate',-39.16,111.14,.39,.12],
    ['grove-case','luggage',16.48,130.73,-.11,.12],
    ['grove-stool','stool',19.81,130.7,.24,.12]
  ],[
    ['tea-urn','urn',-167.21,-113.73,.17,10.18],
    ['tea-basket','basket',-168.42,-113.51,.12,10.18],
    ['tea-box','crate',-167.73,-114.81,.24,10.18],
    ['tea-board','board',-164.31,-110.61,-1.73,10.18],
    ['tea-bin','bin',-164.95,-113.69,.041,10.18],
    ['tea-pot','blossom',-163.66,-115.96,.07,10.18],
    ['tea-road','barrier',-201.49,-91.53,1.46],
    ['tea-rack','empty',-201.77,-92.96,-.17],
    ['tea-load','basket',-201.9,-93.95,-.45],
    ['tea-carton','carton',-166.66,-114.77,.13,10.18],
    ['tea-direction','sign',-165.87,-110.41,.4,10.18]
  ]
]

export type Assembly={id:string,zone:number,kind:StandKind,x:number,y:number,z:number,yaw:number}
const segment=(x:number,z:number,[u,v]:XZ,[p,q]:XZ)=>{
  const dx=p-u,dz=q-v
  const t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1),0,1)
  return hypot(x-u-t*dx,z-v-t*dz)
}
export function propSites(city:City){
  const sites:Assembly[]=[]
  const space=city.space
  for(const [zone,places] of districts.entries()){
    for(const [id,kind,u,v,yaw=0,level=0] of places){
      const {w,h,d}=specification(kind),r=hypot(w,d)*.5
      if(kind==='float'){
        if(space.ground(u,v,WATER+1,undefined,false).height<WATER-.48)
          sites.push({zone:zone+1,id,kind,x:u,z:v,y:WATER-h*.31,yaw})
        continue
      }
      // Check the full support patch against ledges and steps. The search is
      // deterministic and ignores transient traffic so saves do not shuffle.
      function fit(x:number,z:number){
        const hit=space.ground(x,z,level+.16,undefined,false)
        if(!hit.body||abs(hit.height-level)>.19||!['ground','platform'].includes(hit.body.feature))return
        if(hit.body.surface==='road')return
        let y=hit.height+finishHeight(hit.body)
        for(const i of [-1,1])for(const j of [-1,1]){
          const a=x+(w*i*cos(yaw)+d*j*sin(yaw))*.461,b=z+(d*j*cos(yaw)-w*i*sin(yaw))*.461
          const support=space.ground(a,b,level+.16,undefined,false)
          if(!support.body||abs(support.height-hit.height)>.039||support.body.surface==='road')return
          y=max(y,support.height+finishHeight(support.body))
        }
        const offset:XZ=[0,0]
        for(const b of space.near(x,z)){
          if(!b.solid||!b.active||b.top<=y+.016||b.bottom>=y+h+.11||b.cap&&b.height(x,z)<=y+.014)continue
          if(b.separate(x,z,r+.052,offset))return
        }
        for(const spot of sites){
          const size=specification(spot.kind)
          if(hypot(x-spot.x,z-spot.z)<r+hypot(size.w,size.d)*.5+.042)return
        }
        for(const item of city.items)if(hypot(x-item.pos[0],z-item.pos[2])<r+.513)return
        for(const item of city.parking)if(hypot(x-item.pos.x,z-item.pos.z)<r+2.39)return
        for(const a of city.actions)if(abs(a.pos.y-y)<2&&hypot(x-a.pos.x,z-a.pos.z)<r+.87)return
        for(const a of allStations)if(abs(a.pos[1]-y)<2&&hypot(x-a.pos[0],z-a.pos[2])<r+a.radius+.34)return
        for(const p of permitDesk)if(hypot(x-p[0],z-p[2])<r+2)return
        for(const p of city.spots)if(hypot(x-p.pos[0],z-p.pos[2])<r+1.42)return
        for(const walk of city.walks){
          if(abs(walk.y-y)>1.4)continue
          for(let i=1;i<walk.points.length;i++)if(segment(x,z,walk.points[i-1],walk.points[i])<r+.51)return
        }
        for(const road of city.roads){
          const n=road.points.length
          for(let i=0;i<n-(road.loop?0:1);i++)if(segment(x,z,road.points[i],road.points[(i+1)%n])<road.width*.5+.875+r)return
        }
        return {zone:zone+1,id,kind,x,y:y+.001,z,yaw}
      }
      search:for(let ring=0;ring<=9;ring++){
        const n=ring*7||1
        for(let i=0;i<n;i++){
          const p=fit(u+ring*.236*sin(TAU*i/n),v+ring*.236*cos(TAU*i/n))
          if(p){sites.push(p);break search}
        }
      }
    }
  }
  return sites
}

export function contents(site:Assembly){
  const result:{kind:PropKind,pos:ReturnType<typeof vec>,yaw:number}[]=[]
  const add=(kind:PropKind,x=0,y=0,z=0,turn=0)=>{
    result.push({kind,yaw:site.yaw+turn,pos:vec(site.x+cos(site.yaw)*x+sin(site.yaw)*z,
      site.y+y+specification(kind).h*.5,site.z+cos(site.yaw)*z-sin(site.yaw)*x)})
  }
  add(site.kind)
  if(site.kind==='bin')add('lid',0,.878)
  if(site.kind==='cart')for(const s of [-1,1]){
    const x=s*.407,y=.819
    add('basket',x,y)
    const kind=s===1?'orange':'pear'
    // add() takes the base of a fruit. The lower layer rests on 29 mm of
    // woven cane and the upper fruit nests in a three-point hollow below.
    add(kind,x,y+.03,0)
    for(let i=0;i<6;i++){
      const a=TAU*i/6
      add(kind,x+.167*sin(a),y+.03,.167*cos(a),a)
    }
    for(let i=0;i<3;i++){
      const a=i*TAU/3+PI/6
      add(kind,x+.097*sin(a),y+.166,.097*cos(a),a)
    }
  }
  return result
}
