import {Group,ShaderMaterial} from 'three'
import type {City} from '../city'
import {Build,K,GeometrySet} from '../geometry'
import {compact} from '../build-mode'
import {sides} from '../craft'
import {PI,half,cos,sin,type Pt} from '../math'
import {spin} from './harborForms'
import {swag,tassel} from './roomCraft'

const claret=0x86212c,ink=0x2d2324,bronze=0xad6936,light=0xf7c576,jade=0x1f5d5a

// Thin edge-lit hoods sit *around* the existing lacquer exhibit plinths.
// Labels remain on the visitor's side of the glass. All tenanted frames
// share the regular city material and retain their own culling bands.
function hood(g:Build,h:number){
  const d=g.detail(2),a=g.detail(3)
  for(const sign of sides){
    d.box(0,.008,.233*sign,.942,.031,.027,bronze,K.bronze)
    d.box(.462*sign,.008,0,.026,.031,.446,bronze,K.bronze)
    d.box(0,h,.233*sign,.949,.024,.026,ink,K.lacquer)
    d.box(.462*sign,h,0,.027,.024,.455,ink,K.lacquer)
    d.box(0,h+.017,.233*sign,.951,.009,.028,light,K.bronze)
    d.box(0,h-.009,.217*sign,.835,.011,.01,0xffe7ba,K.lamp)
    for(const k of sides){
      const corner=d.at(.461*sign,0,.232*k)
      corner.box(0,.021,0,.022,h,.022,bronze,K.bronze)
      corner.box(0,.03,0,.04,.039,.04,ink,K.lacquer)
      if(!compact){
        a.at(.461*sign,0,.232*k).post(0,h-.027,0,.024,.068,light,7,K.bronze)
        a.oval(.461*sign,h+.041,.232*k,.021,.016,.021,jade,K.enamel,7,3)
      }
    }
  }
  for(const x of [-.274,.274])d.bevel(x,h-.036,-.246,.081,.057,.039,bronze,K.bronze,.006)
}

// One transparent batch for the side galleries. At grazing angles the
// reflection picks up the actual canopy strips and three rows of lamps.
// No external sky lookup, replacement texture or additional scene pass.
function panes(city:City,g:Build){
  const set=new GeometrySet(g.space,g.geo.atlas,true)
  const glass=new Build(set)
  const add=(x:number,z:number,yaw:number,height:number)=>{
    const y=.873
    hood(g.at(x,y,z,yaw),height)
    const f=glass.at(x,y,z,yaw)
    for(let j=0;j<4;j++){
      const w=j%2?.232:.462,h=j%2?.462:.232
      const a=f.at(0,0,0,half*j)
      a.quad([-w,.022,h],[w,.022,h],[w,height,h],[-w,height,h],0xe9ffea,K.glass,[[0,0],[1,0],[1,1],[0,1]])
    }
    f.flat(0,height+.009,0,.924,.464,0xdedfa8,K.glass)
  }
  for(const s of sides){
    for(const z of [-.66,5.44])add(s*12.38-1.285,z,.08,.71)
    add(s*12.38+1.25,5.44,-.049,.63)
  }
  const u=city.studio.u
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{night:u?.night??{value:0},blackout:u?.blackout??{value:0},artMix:u?.artMix??{value:0},artStyle:u?.artStyle??{value:0}},
    vertexShader:`
      varying vec3 chamberPoint,chamberEye,chamberNormal;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        chamberPoint=position;
        chamberNormal=normal;
        chamberEye=(cameraPosition-w.xyz)*mat3(modelMatrix);
        gl_Position=projectionMatrix*viewMatrix*w;
      }
    `,
    fragmentShader:`
      uniform float night,blackout,artMix,artStyle;
      varying vec3 chamberPoint,chamberEye,chamberNormal;
      void main(){
        vec3 v=normalize(chamberEye);
        vec3 r=reflect(-v,chamberNormal);
        float grazing=1.-clamp(dot(v,chamberNormal),0.,1.);
        float f=grazing*grazing;
        vec2 point=chamberPoint.xz;
        vec2 lamp=point+r.xz*(5.75-chamberPoint.y)/max(.033,r.y);
        float dist=length(vec2(abs(lamp.x)-6.91,lamp.y-6.*clamp(floor(lamp.y/6.+.5),-1.,1.)));
        float lantern=1.-smoothstep(.29,.76,dist);
        vec2 roof=point+r.xz*(7.81-chamberPoint.y)/max(.033,r.y);
        float rail=abs(mod(roof.y+1.48,2.96)-1.48);
        float coverage=1.-smoothstep(.08,.21,rail);
        float lit=(1.-blackout)*smoothstep(.08,.36,r.y)*(1.-smoothstep(18.,20.,abs(roof.x)))*
          (1.-smoothstep(9.,10.,abs(roof.y)));
        float glint=lit*(lantern*.58+coverage*.14);
        float cut=1.-.48*artMix*step(6.5,artStyle);
        vec3 base=vec3(.34,.58,.64)*(.79-.16*night-.48*blackout);
        vec3 pigment=mix(base,vec3(1.,.748,.41),min(glint*2.4,1.));
        float alpha=(.048+.257*f*f+glint)*cut*(1.-smoothstep(30.,58.,length(chamberEye)));
        gl_FragColor=vec4(pigment,alpha);
      }
    `
  })
  const group=new Group()
  group.name='玄武珍藏馆 · 玻璃展罩'
  group.position.set(g.x,g.y,g.z)
  group.rotation.y=g.yaw
  set.finish(mat,group,false)
  city.dynamic.add(group)
}

// Four deep textile arches separate the side galleries without putting
// a new object in the walkable lanes or across the seated sightlines.
function bay(g:Build,shade:number){
  const f=g.detail(1),d=g.detail(2)
  f.bevel(0,0,0,5.892,.239,.294,ink,K.lacquer,.029)
  f.bevel(0,.042,0,5.89,.029,.311,light,K.bronze,.007)
  f.box(0,.236,0,5.894,.069,.33,jade,K.enamel)
  for(const s of sides){
    const m=f.at(s*1.365,0,0)
    swag(m,2.729,1.161,shade,light,0x421e2a)
    f.rod([s*1.981,.19,0],[s*1.981,1.32,0],.032,bronze,K.bronze,7)
    d.post(s*1.981,.242,0,.073,.135,light,9,K.bronze,.053)
    const cord=d.at(s*2.629,0,0)
    tassel(cord.at(0,-.284,0),.781,claret,light)
    for(const k of sides){
      const a=cord.at(0,-.286,.086*k,k<0?PI:0)
      a.quad([-.097,0,0],[0,-.161,.006],[.097,0,0],[0,.18,.007],light,K.bronze)
      a.oval(0,0,.012,.061,.102,.032,jade,K.enamel)
    }
  }
  spin(d,[[.061,-.674],[.14,-.595],[.141,-.524],[.079,-.453],[.138,-.354],
    [.128,-.299],[.049,-.271],[.042,.025]],bronze,K.bronze,10)
  tassel(d.at(0,-.649,0),.73,claret,light)
  for(const k of sides){
    const q=d.at(0,-.513,.073*k,k<0?PI:0)
    q.oval(0,0,0,.138,.138,.054,jade,K.enamel)
    for(let i=0;i<6;i++){
      const a=PI*i/3
      const p=(b:number,r:number):Pt=>[r*sin(b),r*cos(b),.06]
      q.quad(p(a,.011),p(a-.279,.069),p(a,.127),p(a+.279,.069),light,K.bronze)
    }
  }
}

// Pair each table with a matching brass and mother-of-pearl floor border.
function mosaic(g:Build,color:number){
  const f=g.detail(2)
  for(let i=0;i<4;i++){
    const d=f.at(0,.008,0,i*half)
    d.flat(0,0,2.681,5.352,.105,color,K.lacquer)
    d.flat(0,.002,2.735,5.518,.027,bronze,K.bronze)
    d.flat(0,.002,2.612,5.236,.019,light,K.bronze)
    for(let k=-6;k<=6;k++){
      const x=k*.394
      d.quad([x-.089,.004,2.681],[x,.004,2.641],[x+.089,.004,2.681],[x,.004,2.721],0xe2bc80,K.enamel)
    }
    const corner=d.at(-2.681,.008,2.681,PI/4)
    corner.flat(0,0,0,.196,.196,bronze,K.bronze)
    corner.flat(0,.003,0,.142,.142,jade,K.enamel)
    corner.flat(0,.006,0,.079,.079,light,K.enamel)
  }
}

export function galleryDetails(city:City,g:Build){
  g=g.finishing()
  panes(city,g)
  for(const side of sides){
    for(const z of [-3,3])bay(g.at(7.47*side,6.497,z,-half*side),side<0?jade:claret)
    for(const z of [-.66,5.44])mosaic(g.at(side*12.38,0,z),side<0?jade:claret)
  }
}
