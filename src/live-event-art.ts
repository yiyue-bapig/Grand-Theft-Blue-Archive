import {Group,LOD,Mesh,SkinnedMesh,type BufferGeometry,type Object3D,type ShaderMaterial,type Vector3} from 'three'
import type {Campus} from './campus-api'
import {Build,GeometrySet,K} from './geometry'
import {BenchCat} from './streetlife-cats'
import {ContactShadows} from './streetlife-items'
import {PI,TAU,cos,sin,vec,type Pt} from './math'

const blue=0x228dd4,pale=0xe4faff,ink=0x344865,gold=0xffbf48,red=0xe85443,wood=0x9c5638
export const shades=['朱红','湖蓝','金黄']
const colors=[red,blue,gold]

function sculpt(g:Build,key:string){
  const main=colors[Number(key.slice(-1))]??blue
  const stem=(h:number)=>{g.post(0,0,0,.135,.046,ink);g.post(0,.04,0,.026,h,ink,8,K.car)}
  if(key==='halo'||key==='rope'){
    if(key==='rope'){g.rod([0,0,0],[0,0,1],.022,gold,K.cloth,5);return}
    for(let i=0;i<16;i++){
      const a=i*TAU/16,b=a+TAU*.049
      g.rod([cos(a),0,sin(a)],[cos(b),0,sin(b)],.032,i%2?pale:gold,K.lamp)
    }
  }else if(key==='cart'){
    g.bevel(0,.23,0,1.29,.085,.81,wood,K.wood)
    for(const s of [-1,1]){
      g.box(0,.31,s*.38,1.31,.29,.052,0xc38452,K.wood)
      g.box(s*.62,.31,0,.053,.29,.71,wood,K.wood)
      g.box(.34,.245,s*.24,2.2,.062,.06,wood,K.wood)
      g.tube([-.28,.29,s*.42],[-.28,.29,s*.51],.285,.285,ink,14,K.rubber)
      g.tube([-.28,.29,s*.51],[-.28,.29,s*.535],.19,.19,gold,12,K.gold)
    }
    for(let i=0;i<6;i++)g.oval((i%3-1)*.32,.52,i<3?-.17:.17,.14,.127,.14,i&1?0xff922b:0xb7cf56)
  }else if(key==='basket'){
    g.post(0,0,0,.43,.07,wood,16,K.wood)
    for(let i=0;i<14;i++)g.at(0,0,0,i*TAU/14).bevel(0,.03,.4,.14,.36,.03,0xd6964b,K.wood,.01)
    g.post(0,.38,0,.47,.036,red,16,K.cloth)
    g.post(0,.414,0,.41,.01,0x673c2a,16)
  }else if(key==='kit'||key==='meal'||key.startsWith('bag')){
    const bag=key.startsWith('bag'),w=bag?.34:.44,h=bag?.42:.27,c=key==='kit'?red:main
    g.bevel(0,0,0,w,h,.235,c,K.cloth,.055)
    g.bevel(0,.045,.119,w*.78,h*.45,.064,pale,K.cloth)
    g.box(0,.045+h*.34,.153,w*.73,.016,.01,gold,K.gold)
    for(const s of [-1,1]){
      g.rod([s*.085,h-.025,0],[s*.065,h+.067,0],.014,ink)
      if(bag)g.rod([s*.088,.05,-.1],[s*.158,h*.8,-.197],.019,ink,K.cloth)
    }
    g.rod([-.068,h+.067,0],[.068,h+.067,0],.014,ink)
    if(!bag)g.box(0,h-.053,0,w+.013,.048,.246,gold)
  }else if(key.startsWith('sign')||key==='flag'||key==='red'||key==='go'){
    stem(1.44)
    const c=key==='red'?red:key==='go'?0x35de88:main
    g.bevel(.187,.88,0,.49,.49,.048,c,K.lamp)
    for(let i=0;i<3;i++)g.bevel(.187,1.01+i*.085,0,.31-i*.06,.036,.061,pale)
    g.post(0,1.467,0,.051,.078,gold,10,K.gold)
  }else if(key.startsWith('lamp')||key.startsWith('lit')){
    stem(1.88)
    g.beam([0,1.89,0],[.6,1.89,0],.05,.06,wood,K.wood)
    g.rod([.406,1.88,0],[.406,1.65,0],.018,gold)
    g.oval(.406,1.38,0,.253,.305,.253,main,key.startsWith('lit')?K.lamp:K.cloth,12,7)
    for(const y of [1.065,1.633])g.post(.406,y,0,.154,.065,gold,12,K.gold)
    for(let i=-2;i<=2;i++)g.post(.406+.027*i,.861,0,.01,.205,red,6,K.silk)
    if(key.startsWith('lit'))g.oval(.406,1.38,0,.261,.077,.261,0xfff1a9,K.spark,12,4)
  }else if(key==='tea'){
    for(let i=0;i<6;i++){
      const f=g.at(0,0,0,i*TAU/6)
      f.rod([0,0,0],[.28,.55,0],.025,0x598738)
      f.oval(.22,.47,0,.19,.054,.094,i%2?0xcfe647:0x85b741,K.leaf,7,4)
    }
    g.oval(0,.61,0,.061,.18,.061,0xe0ef6b,K.leaf)
  }else if(key==='drum'){
    g.post(0,0,0,.318,.59,wood,10,K.wood)
    g.post(0,.52,0,.439,.37,red,16,K.enamel)
    for(const y of [.5,.855])g.post(0,y,0,.456,.065,gold,16,K.gold)
    g.post(0,.92,0,.431,.012,0xffeed0,16,K.cloth)
    for(let i=0;i<12;i++)g.oval(.445*cos(i*PI/6),.79,.445*sin(i*PI/6),.025,.025,.025,gold,K.gold)
  }else if(key==='paper'){
    g.bevel(0,0,0,.263,.012,.34,pale,K.cloth,.004)
    for(let i=0;i<5;i++)g.flat(-.018,.0125,-.12+.038*i,.156-(i%2)*.035,.011,ink)
    g.flat(.049,.0125,.1,.052,.056,red)
  }else if(key==='hurdle'){
    for(const x of [-1,1]){
      g.box(x,0,0,.1,.07,.58,ink)
      g.box(x,.06,0,.077,.35,.077,blue)
    }
    g.box(0,.336,0,2.2,.085,.061,pale)
    for(let i=-3;i<=3;i++)g.box(i*.316,.34,0,.155,.082,.067,red)
  }else if(key==='fish'){
    for(let i=-1;i<=1;i++){
      const f=g.at(.65*i,.08*i,.47*i*i,i*.58)
      f.oval(0,0,0,.115,.12,.26,0xffaf3b,K.lamp)
      f.tube([0,0,-.39],[0,0,-.2],.127,.042,red,5,K.lamp)
      for(const x of [-.088,.088])f.oval(x,.022,.123,.02,.02,.02,ink)
    }
  }else if(key==='star'){
    g.oval(0,0,0,.82,.82,.82,0xffed9b,K.spark)
    g.tube([0,0,0],[8,3,0],.53,.02,pale,7,K.spark)
    g.tube([0,0,0],[5,2.5,0],.18,.01,0x7bfbff,5,K.lamp)
  }else if(key==='scope'){
    for(let i=0;i<3;i++)g.at(0,0,0,i*TAU/3).rod([0,0,.41],[0,1.22,0],.028,ink)
    g.tube([0,1.01,-.4],[0,1.53,.459],.066,.145,blue,12,K.car)
    g.tube([0,1.5,.415],[0,1.546,.488],.157,.157,gold,12,K.gold)
  }else if(key==='umbrella'){
    g.post(0,0,0,.019,1.69,ink)
    for(let i=0;i<10;i++){
      const a=i*TAU/10,b=a+TAU/10
      g.tri([0,1.76,0],[.654*sin(a),1.49,.654*cos(a)],[.654*sin(b),1.49,.654*cos(b)],i%2?pale:blue,K.silk)
    }
  }
}

// A scene owns only object transforms and the optional extra cat skeleton.
// Reuse existing vehicle meshes, fur, and the campus shader. Every other
// geometry is generated once per kind and shared across repeat encounters.
export function artLibrary(h:Campus){
  const {city}=h.g,cache=new Map<string,BufferGeometry>()
  const cats=new WeakMap<Object3D,BenchCat>()
  function model(key:string):Object3D {
    if(key==='bike'||key==='boat'){
      const ride=h.g.rides.all.find(r=>r.kind===(key==='bike'?'cycle':'boat'))
      const lod=ride?.rig.root.children.find(c=>c instanceof LOD)
      if(lod){
        const obj=lod.levels[0].object.clone()
        obj.visible=true
        return obj
      }
      key='flag'
    }
    if(key==='cat'){
      const m=h.g.life.cats[0]?.mesh
      if(m instanceof SkinnedMesh){
        const cat=new BenchCat(city,m.material as ShaderMaterial,vec(),PI*.5,0,[m.geometry,m.geometry])
        cat.mesh.visible=true
        cats.set(cat.mesh,cat)
        return cat.mesh
      }
      key='basket'
    }
    let geo=cache.get(key)
    if(!geo){
      const set=new GeometrySet(city.space,city.studio.atlas,true)
      sculpt(new Build(set),key)
      geo=set.get(0,0,0).finish()
      cache.set(key,geo)
    }
    const obj=new Mesh(geo,city.studio.scenery)
    obj.receiveShadow=true
    return obj
  }
  return ()=>{
    const root=new Group()
    let contact:ContactShadows|undefined
    root.name='街头活动'
    city.dynamic.add(root)
    const add=(key:string,at:Vector3,offset?:Pt)=>{
      const o=model(key)
      o.name='街头活动 · '+key
      root.add(o)
      o.position.copy(at)
      if(offset){o.position.x+=offset[0];o.position.y+=offset[1];o.position.z+=offset[2]}
      return o
    }
    const destroy=()=>{
      for(const obj of root.children)if(obj instanceof SkinnedMesh)obj.skeleton.dispose()
      contact?.dispose()
      root.removeFromParent()
    }
    const catPose=(obj:Object3D,dt:number,t:number,held:boolean)=>{
      const cat=cats.get(obj)
      if(!cat)return
      if(!held){
        contact??=new ContactShadows(city,1)
        cat.update(dt,t,h.pos,city.studio.camera.position,1,contact)
      }
      contact?.finish()
    }
    return {root,add,destroy,catPose}
  }
}
export type Art=ReturnType<ReturnType<typeof artLibrary>>
