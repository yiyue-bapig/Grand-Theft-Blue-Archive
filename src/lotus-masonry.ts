import { Build,K } from './geometry'
import { compact,lite } from './build-mode'
import { half,PI,tint,type Pt } from './math'
import { turn,petal } from './ornament'

// Ledger, springers and the underside of the lotus crossing. All lengths
// follow a bridge's own span and pier stations. The boat channel stays open.
const jade=0x356768,verdigris=0x69938c,pearl=0xe8e5db,grout=0x606e74,
  bronze=0xaa8054,bright=0xe7bf79,ash=0xa2afb1,stone=0xc6cdc9
const pair=[-1,1]

// Cut a weathered edge profile in the vertical plane of a fascia. x runs
// along its course, z is measured out from the original face, toward water.
function mould(f:Build,w:number,rows:[number,number,number,number][]){
  for(let j=1;j<rows.length;j++){
    const [y,z,c,k]=rows[j-1],[h,r]=rows[j]
    f.quad([-w,y,z],[w,y,z],[w,h,r],[-w,h,r],c,k,[[0,y],[2*w,y],[2*w,h],[0,h]])
  }
}

// The longitudinal arch of each small garden branch is a genuine recessed
// opening with a tapered lower reveal, visible at water level on both sides.
export function gardenArch(g:Build,length:number,width:number,wood:boolean){
  const h=length*.5-.024,n=compact?8:lite?12:18
  if(wood){
    for(const s of pair){
      const f=g.at(0,0,s*width*.5,s>0?0:PI)
      f.box(0,-.483,.012,length,.107,.245,0x764331,K.wood)
      for(const j of pair){
        f.beam([j*(h-.08),-.806,-.186],[j*(h-1.531),-.452,-.186],.21,.158,0x55332c,K.wood)
        f.detail(1).box(j*(h-1.52),-.547,0,.259,.198,.286,grout,K.panel)
      }
    }
    return
  }
  for(const s of pair){
    const f=g.at(0,0,s*(width*.5+.1065),s>0?0:PI)
    const d=f.detail(1),a=f.detail(2)
    const y=(u:number)=>-.556-.112*u*u-.197*u**6
    const p=(u:number,r:number,t:number):Pt=>[h*u,y(u)+r,t]
    // The slab continues into the landings. The shadow of the bottom
    // return must close against it rather than ending as a paper ribbon.
    for(let i=0;i<n;i++){
      const u=2*i/n-1,v=2*(i+1)/n-1,t0=.027
      const q=(r:number,t:number,b:number,z:number,c:number,k:number)=>{
        f.quad(p(u,r,t),p(v,r,t),p(v,b,z),p(u,b,z),c,k)
      }
      f.quad([h*u,-.359,t0],[h*v,-.359,t0],p(v,.058,t0),p(u,.058,t0),
        tint(stone,i%3===0?.976:1),K.ashlar)
      q(.058,t0,0,-.021,pearl,K.carving)
      q(0,-.021,.004,-.293,ash,K.ashlar)
      f.quad(p(u,.004,-.293),p(v,.004,-.293),[h*v,-.396,-.293],[h*u,-.396,-.293],grout,K.ashlar)
      if(!compact)d.quad(p(u,.089,.03),p(v,.089,.03),p(v,.116,.03),p(u,.116,.03),jade,K.enamel)
      if(!lite&&i>0){
        const seam=(du:number,y:number):Pt=>[h*u+du,y,.031]
        a.quad(seam(-.005,-.36),seam(.005,-.36),seam(.006,y(u)+.127),seam(-.006,y(u)+.127),0x798782,K.carving)
      }
    }
    for(const t of [-1,1]){
      const u=t*h
      f.quad([u,-.359,.027],[u,y(1)+.058,.027],[u,y(1),-.021],[u,y(1),-.295],ash,K.ashlar)
      f.tri([u,-.359,.027],[u,y(1),-.295],[u,-.393,-.295],ash,K.ashlar)
    }
    mould(d,h,[[.026,-.125,pearl,K.carving],[.026,.039,stone,K.carving],
      [-.037,.052,ash,K.ashlar],[-.093,-.015,0,0]])
    // Trapezoid key with a dark polished lozenge set into both faces.
    const left:Pt=[-.247,-.068,.08],right:Pt=[.247,-.068,.08]
    const l:Pt=[-.135,-.588,.085],r:Pt=[.135,-.588,.085]
    d.quad(left,right,r,l,pearl,K.carving)
    for(const k of pair)d.quad([k*.247,-.068,.08],[k*.247,-.068,-.117],
      [k*.135,-.588,-.103],[k*.135,-.588,.085],ash,K.carving)
    d.quad(l,r,[.135,-.588,-.103],[-.135,-.588,-.103],ash,K.carving)
    d.quad(left,right,[.247,-.068,-.117],[-.247,-.068,-.117],stone,K.carving)
    d.quad([0,-.134,.087],[.127,-.312,.087],[0,-.493,.087],[-.127,-.312,.087],jade,K.enamel)
    if(!lite)petal(a,0,-.431,.086,0,.237,.056,.027,bright,K.bronze)
  }
  const t=g.detail(1)
  for(const s of pair)t.beam([s*(h-.413),-.557,-width*.483],[s*(h-.413),-.557,width*.483],.266,.324,stone,K.ashlar)
}

// Cupped corbel from the face of a main pier to the edge beam. Its two
// cheeks step apart under the ledge and carry the flared bronze shoe.
export function pierShoulder(g:Build){
  const d=g.detail(1),near=d.detail(2)
  // Elevation, front projection, half-width. +Z faces out over the lake.
  const contour=[
    [-1.617,.514,.178],[-1.461,.697,.204],[-1.253,.827,.245],
    [-1.138,1.031,.289],[-1.043,1.297,.321],[-.948,1.442,.403],
    [-.853,1.474,.409],[-.804,1.423,.378],[-.532,1.423,.378]
  ]
  const face=(i:number,s:number,depth=0):Pt=>{
    const [y,z,w]=contour[i]
    return [s*w,y,z+depth]
  }
  const corner=(i:number,s:number):Pt=>[s*contour[i][2],contour[i][0],.38]
  for(let i=1;i<contour.length;i++){
    const a=i-1
    const c=i===6?jade:i===7?bronze:i===8?ash:stone
    d.quad(face(a,-1),face(a,1),face(i,1),face(i,-1),c,i===6?K.enamel:i===7?K.bronze:K.ashlar)
    for(const s of pair)d.quad(corner(a,s),face(a,s),face(i,s),corner(i,s),tint(c,.84),K.ashlar)
    if(!lite&&i<6)for(const s of pair){
      near.quad(face(a,.61*s,.006),face(a,.73*s,.006),face(i,.73*s,.006),face(i,.61*s,.006),bronze,K.bronze)
    }
  }
  d.box(0,-.594,1.156,.958,.137,.663,0xa5b3b5,K.carving)
  d.box(0,-.581,1.494,.991,.078,.076,jade,K.enamel)
  if(!compact){
    near.tube([0,-.672,1.407],[0,-.672,1.467],.113,.092,bronze,8,K.bronze)
    near.tube([0,-.672,1.46],[0,-.672,1.495],.074,.045,bright,8,K.gold)
  }
}

// Window-sized ceramic relief inside the four central underside coffers.
// Maximum projection is below the soffit but above its existing cross-ties.
export function crossingCoffers(g:Build){
  for(const i of pair)for(const j of pair){
    const f=g.at(i*1.065,-1.246,j*1.065,PI/8,1),d=f.detail(2)
    f.post(0,-.037,0,.892,.053,jade,8,K.enamel,.931)
    turn(f,[[-.046,.797],[-.067,.849],[-.041,.888],[-.016,.888]],bronze,K.bronze,8)
    f.post(0,-.097,0,.102,.077,bright,8,K.bronze,.176)
    for(let k=0;k<8;k++){
      const a=d.at(0,0,0,k*PI/4)
      const nose:Pt=[0,-.041,.739],heel:Pt=[0,-.048,.138],rib:Pt=[0,-.122,.421]
      for(const s of pair){
        const p:Pt=[s*.131,-.042,.412],q:Pt=[s*.092,-.043,.581]
        a.tri(heel,p,rib,k%2?verdigris:bright,K.enamel)
        a.quad(p,q,nose,rib,k%2?0x97c5b7:0xf6ddad,K.enamel)
        if(!compact){
          a.tri(p,nose,[.137*s,-.043,.609],bronze,K.bronze)
          a.tri(heel,p,[0,-.029,.443],jade,K.carving)
        }
      }
      if(!lite)a.tube([0,-.104,.411],[0,-.126,.411],.042,.019,0xe9cb89,7,K.bronze)
    }
  }
}

// Clipped platform lip and a channeled drain at each of the four corner
// lanterns. Their centres and the walking plane are unchanged.
export function lampPlinth(g:Build){
  const d=g.detail(1),f=g.detail(2)
  for(let j=0;j<4;j++){
    const frame=d.at(0,0,0,j*half).at(0,0,1.3)
    mould(frame,1.301,[
      [-.041,-.011,grout,K.carving],[.061,.026,ash,K.ashlar],
      [.081,.026,bronze,K.bronze],[.107,.044,stone,K.carving],
      [.161,.044,pearl,K.carving],[.193,-.051,0,0]
    ])
    const a=frame.at(.788,.193,-.512)
    a.flat(0,0,0,.355,.358,0xa1bbb2,K.tessera)
    a.at(0,.003,0,PI/4).flat(0,0,0,.219,.219,jade,K.enamel)
    frame.flat(0,.194,-.218,1.168,.163,grout,K.panel)
    for(let k=-4;k<=4;k++){
      const x=.118*k
      frame.flat(x,.197,-.218,.038,.142,bronze,K.bronze)
    }
  }
  turn(f,[[.182,.484],[.201,.441],[.223,.423],[.251,.351],[.262,.325]],verdigris,K.enamel,compact?12:24)
  if(!lite)for(let j=0;j<8;j++){
    const a=f.at(0,0,0,PI*j/4)
    a.tube([0,.205,.409],[0,.232,.419],.028,.023,bright,7,K.bronze)
  }
}
