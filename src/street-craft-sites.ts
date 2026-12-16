import type {Vector3} from 'three'
import type {City} from './city'
import {deck} from './climate-surfaces'
import {half,PI,sin,cos,vec,random,type Pt} from './math'

// Coordinates are in the authored frames of the buildings. In particular
// a bay's origin is the exact painted glass, not the facade collider.
export type Anchor={p:Vector3,yaw:number,key:number}
export type Bay=Anchor&{width:number,height:number,office:boolean}
export type Outlet=Anchor&{land:Vector3,duration:number,pipe:boolean}
export type Vent=Anchor&{tea:boolean,hood?:boolean}
type Plan=[number,number,number]
const offset=(g:Plan,x:number,y:number,z:number)=>vec(g[0]+x*cos(g[2])+z*sin(g[2]),y,g[1]+z*cos(g[2])-x*sin(g[2]))

export function craftSites(city:City){
  const rnd=random(371892)
  const anchor=(p:Vector3,yaw=0)=>({p,yaw,key:rnd()})
  const panes:Bay[]=[],bells:Anchor[]=[],drapes:Anchor[]=[],fans:Anchor[]=[]
  const outlets:Outlet[]=[],vapour:Vent[]=[],beacons:Anchor[]=[]
  const window=(x:number,y:number,z:number,yaw:number,width:number,height:number,office=false)=>
    panes.push({...anchor(vec(x,y,z),yaw),width,height,office})
  // The market's recessed rooms are .764 m deep. The rear lamp plane
  // is at -.747, behind the bookcase and the two tied curtains.
  window(-73.35875,6.57948,-115.357,0,3.4795,2.4235)
  window(-91.63,5.67848,-136.016,0,2.986,2.4235)
  window(-69.3445,6.61953,-141.205,half,3.1216,2.5764)
  window(-60.32,6.00543,-135.3525,0,3.44,2.2705)
  window(-108.227,5.56748,-120.83212,-half,3.2977,2.4235)
  window(-91.208,6.04248,-116.023,0,3.1776,2.4235)
  window(-70.44,6.21543,-75.98,half,3.667,2.2705)
  window(-78.05033,6.17943,-98.8675,PI,3.0703,2.2705)
  window(-56.14063,6.05248,-98.989,PI,3.0327,2.4235)

  // Occupied, outward-facing office bays selected from eastFacades.room.
  // Keep away from the doors, pivots, roller blinds and projecting bays.
  window(168.5035,4.032,33.044,0,2.5663,1.943,true)
  window(163.956,7.087,28.2972,-half,2.6992,1.943,true)
  window(147.926,4.032,-69.5311,-half,2.5857,2.341,true)
  window(146.4832,4.032,-89.201,0,1.4452,2.342,true)
  window(169.71,7.592,-90.452,0,2.3007,2.275,true)
  window(187.2722,4.032,-90.119,0,2.7035,2.001,true)
  window(201.239,4.032,-88.388,half,2.354,2.036,true)
  window(213.128,4.032,-58.9,-half,2.444,2.313,true)
  window(213.128,4.032,-4.19,-half,2.61,2.393,true)
  window(213.128,4.032,10.5872,-half,1.4077,2.424,true)
  window(213.128,4.032,27.841,-half,2.616,2.322,true)
  window(189.4542,4.032,50.7435,PI,2.3736,2.209,true)
  window(156.777,4.032,62.24,0,2.589,2.078,true)
  window(138.9784,4.032,51.2359,-.76655,1.578,2.59,true)
  window(101.556,7.4243,82.5723,half,2.2843,2.119,true)
  window(97.8,4.102,96.701,-half,2.282,1.875,true)
  // South bank casements. Keep the upper transom clear when it is open.
  window(-141.22967,4.12,22.6895,PI,1.802,1.37,true)
  window(-145.49433,4.12,32.0865,0,1.802,1.37,true)
  window(-146.9875,4.12,28.45588,-half,1.802,1.37,true)
  window(-93.734,4.12,22.5015,PI,2.18,1.37,true)
  window(-96.242,4.12,32.0565,0,2.18,1.37,true)
  // Side shop lattice, behind the five upright rails.
  window(27.391,1.55,-87.4,-half,1.98,1.05)
  window(54.44+7.61/4,1.55,-124.866,0,1.94,1.05)
  window(50.946,1.55,-115.5+7.71/4,-half,1.96,1.05)
  window(77.471,1.55,-90-9.11/4,-half,1.99,1.05)

  // Roof fans occupy existing openings under the three plant grilles.
  const roofs:Pt[]=[[-143.462,14.233,29.376],[-96.342,17.285,29.267],[-104.051,11.181,45.925]]
  for(const [x,y,z] of roofs)for(const dx of [-1.386,0,1.386])fans.push(anchor(vec(x+dx,y,z)))
  for(const p of [[-166.937,7.964,20.737],[-166.386,14.038,19.417],[-181.868,12.735,25.404]] as Pt[])
    beacons.push(anchor(vec(...p)))

  // Clip onto the existing internal timber rod, between the tied curtains.
  // Leave the two central paper-crane mobiles their full swing.
  for(const x of [-123.868,-109.57,-104.838])drapes.push(anchor(vec(x,3.266,-26.305)))
  for(const x of [-104.675,-118.665,-123.325])drapes.push(anchor(vec(x,3.266,-40.095),PI))

  // Tube outlets land on the authored grates. For a free drop, sample the
  // actual support below that location, including stepped stone approaches.
  function drain(p:Vector3,yaw:number,travel=0,grate?:number){
    const x=p.x+sin(yaw)*travel,z=p.z+cos(yaw)*travel
    const {body,height}=city.space.ground(x,z,p.y-.016,undefined,false)
    const y=grate??(body?deck(body,height):height)
    const drop=p.y-y
    if(!(drop>.015&&drop<15)||y< -3.1)return
    outlets.push({...anchor(p,yaw),land:vec(x,y+.006,z),duration:Math.sqrt((drop-.006)/4.905),pipe:travel>0})
  }

  // White Tiger's slatted trellis drains at the brass-capped ends.
  const gallery:Plan=[-33.015,-44.51,half]
  for(const i of [-13,-6,3,11])drain(offset(gallery,i*.264,3.069,1.498),half)
  bells.push(anchor(offset(gallery,2.576,2.849,1.046),half))
  // Shop canvas scallops reach their low point in the middle of each
  // fold. Suspend enamel bells from the solid rail behind the cloth.
  const awnings:[number,number,number,number][]=[
    [-91.208,-114.913,0,3.897],[-53.51,-111.611,0,4.354],[-31.999,-111.816,0,4.011],
    [-74.742,-99.8675,PI,4.071],[-57.776,-100.099,PI,3.907],[-36.3995,-96.017,-half,4.283]
  ]
  for(const [x,z,yaw,y] of awnings){
    const f:Plan=[x,z,yaw]
    for(const j of [0,2,5,7])drain(offset(f,6.85*((j+.5)/8-.5),y-.745-.282,2.106),yaw)
    if(y>4.04)bells.push(anchor(offset(f,2.013,y-.745-.093,2.013),yaw))
  }
  // Rear delivery alleys and the side of each bakery have cast elbows.
  const backs:Plan[]=[[-83.315,-135.613,half],[-50.87,-134.9495,half],[-108.74,-115.1635,0],
    [-85.7195,-115.51,half],[-47.168,-112.208,half],[-27.675,-112.413,half],
    [-79.9595,-99.2705,-half],[-64.6825,-99.502,-half],[-35.8025,-88.2435,0],[-88.85162,-78.48493,1.7098]]
  for(const p of backs)drain(offset(p,0,.071,.48),p[2],.127)
  const court:[number,number,number,number,number,number][]=[
    [31.8,-87.4,0,8.31,11.29,4.095],[54.44,-130.4,half,10.56,7.61,4.58],
    [56.1,-115.5,0,9.8,7.71,4.58],[69.3,-115.5,0,8.54,7.11,4.21],
    [82.73,-114.9,-half,14.71,6.67,4.58],[81.8,-90,0,8.15,9.11,4.015]]
  for(const [x,z,yaw,w,d,canvas] of court){
    const f:Plan=[x,z,yaw]
    drain(offset(f,-w/2+.404,.172,-d/2-.511),yaw+PI,.113,.141)
    for(const s of [-1,1])drain(offset(f,s*canvas*.327,2.44,d/2+1.152),yaw)
    if(x===56.1||x===81.8)bells.push(anchor(offset(f,w*.376,3.99,d/2+.524),yaw))
  }
  const school:Plan[]=[[-125.672,-40.582,PI],[-102.328,-25.818,0],[-138.101,-42.636,PI],
    [-126.627,-20.368,0],[-138.672,-41.789,-half],[-138.047,-10.129,0],[-128.159,-10.129,0]]
  for(const p of school)drain(offset(p,0,.119,.391),p[2],.193)
  const south:Plan[]=[[-146.1085,22.3125,PI],[-139.3595,23.5685,half],[-147.3645,31.2075,-half],
    [-99.552,22.1245,PI],[-91.676,23.3805,half],[-100.808,31.1775,-half],
    [-101.951,53.0265,0],[-109.357,50.0205,-half],[-98.945,45.8055,half],
    [-135.769,22.701,PI],[-111.8485,22.9755,PI],[-140.8285,49.054,0],[-128.2475,51.1925,0],[-89.6745,51.147,0]]
  for(const p of south)drain(offset(p,0,.132,.237),p[2],.134,.075)
  // Paired bells hang from the underside of the Institute's existing
  // front rafters, clear of the lamps and sliding waterside door.
  const quay:Plan=[-111,107,-Math.atan2(2,3)]
  for(const x of [-4.714,4.986])bells.push(anchor(offset(quay,x,4.4225,10.395),quay[2]))
  // Two rain spouts and the raised hydrology station's condenser ports.
  const s:Plan=[153.09979,-117.48003,-.075]
  drain(offset(s,2.46,18.531,1.851),s[2],.086,15.527)
  drain(offset(s,-2.34,18.531,-1.851),PI+s[2],.086,15.527)
  for(const x of [-1.86,1.69])vapour.push({...anchor(offset(s,x,19.226,-.16)),tea:false})
  // The listening hall and the lotus gazebo have octagonal roof lips.
  // The outermost metal drip rail is a quarter metre below the tile line.
  for(const [x,y,z,r] of [[49,9.67,132,10.16],[63.4,6.5536,0,9.04]]){
    for(const yaw of [0,half,PI,-half])for(const j of [-1,1]){
      const f:Plan=[x,z,yaw]
      drain(offset(f,j*r*sin(PI/8)*.25,y-.252*r/10.16,r*cos(PI/8)+.095),yaw)
    }
  }
  const shed:Plan=[-154.74,-128.09,-.316]
  vapour.push({...anchor(offset(shed,-.796,9.64,.331)),tea:true})
  for(const j of [3,9,21,39,51]){
    const x=-2.143+4.286*j/54
    drain(offset(shed,x,8.71+2.473+.077*(x/2.143)**4-.044-.164,1.483),shed[2])
  }
  // These spouts and teacups have no existing city.effect steam emitter.
  const tea:Pt[]=[[-32.9254,1.2178,-110.7453],[-56.8473,1.2178,-101.1847],[-65.4675,1.2178,-113.1346],
    [-77.7805,1.993,-113.974],[-68.6625,1.993,-113.974],[-74.9689,1.141,-122.4509],
    [-74.9689,1.141,-118.1439],[-67.8082,1.3157,-119.4039],[-67.8022,1.3008,-117.4268]]
  for(const p of tea)vapour.push({...anchor(vec(...p)),tea:true})
  // Low horizontal exhaust at the bakery and wonton kitchen.
  vapour.push({...anchor(vec(-71.426,2.322,-88.636)),tea:false,hood:true},
    {...anchor(vec(-57.377,2.322,-120.164),PI),tea:false,hood:true})
  return {panes,bells,drapes,fans,outlets,vapour,beacons}
}
export type CraftSites=ReturnType<typeof craftSites>
