import './base.css'
import RAPIER from '@dimforge/rapier3d-compat'
import {Studio} from './render'
import {coachProgram} from './vehicle-wear-paint'
import {ShaderMaterial} from 'three'
import {buildDuringLoad} from './world'
import {vec} from './math'
import {Kisaki,type PoseState} from './kisaki'
import {Game} from './game'
import {prepareRelics} from './relic'
import {loadOptions} from './options'

const label=document.querySelector<HTMLSpanElement>('#progress')!
const loading=document.getElementById('loading')!
const percent=document.getElementById('loadPercent')!
function advance(value:number){
  const text=Math.round(value)+'%'
  if(percent.textContent===text)return
  loading.style.setProperty('--progress',text)
  percent.textContent=text
}
async function main(){
  loading.dataset.stage='1'
  advance(13)
  await new Promise(requestAnimationFrame)
  const studio=new Studio(document.querySelector<HTMLCanvasElement>('#scene')!,true)
  label.textContent='载入妃咲、地表材质与环境光'
  loading.dataset.stage='2'
  advance(33)
  const query=new URLSearchParams(location.search)
  const options=loadOptions()
  if(!query.has('qa'))studio.setArt(options.style,options.styles[options.style])
  const coach=query.has('qa')?undefined:new ShaderMaterial({
    ...coachProgram(studio.scenery),uniforms:{...studio.scenery.uniforms}
  })
  studio.prepare(coach)
  const nextModel=coach?prepareRelics(studio):undefined
  const world=Kisaki.load(studio).then(async actor=>{
    studio.prepareActor(actor.root)
    nextModel?.()
    loading.dataset.stage='3'
    label.textContent='铺设九区地形与建筑'
    const city=await buildDuringLoad(studio,fraction=>{
      nextModel?.()
      advance(33+fraction*40)
      if(fraction===1)label.textContent='整理街景与光照'
    })
    return {city,actor}
  })
  const [{city,actor}]=await Promise.all([world,RAPIER.init(),studio.textures()])
  loading.dataset.stage='4'
  advance(84)
  if(!query.has('qa')){
    label.textContent='准备交通与漫游'
    await new Promise(requestAnimationFrame)
    const game=new Game(studio,city,actor,options)
    label.textContent='准备场景光影'
    await studio.awaitScene((done,total)=>{
      if(total>0)advance(84+13*done/total)
      label.textContent='准备场景光影　'+done+' / '+total
    })
    label.textContent='绘制街景'
    game.start()
    coach?.dispose()
    loading.dataset.stage='5'
    advance(100)
    label.textContent='抵达山海经'
    if(query.has('live')||import.meta.env.DEV)Object.assign(window,{lab:{studio,city,game,actor,p:game.walker.pos}})
    loading.classList.add('done')
    const step=(t:number)=>{game.frame(t);requestAnimationFrame(step)}
    requestAnimationFrame(step)
    return
  }
  studio.camera.position.set(0,1.74,8)
  await studio.awaitScene()
  studio.camera.lookAt(0,3,-48)
  studio.resize()
  const p=actor.root.position.set(0,.134,1)
  let yaw=Math.PI,pose:PoseState='idle',speed=0
  let last=0
  let isPlan=location.search.includes('plan')
  const frame=(time:number)=>{
    const dt=Math.min((time-last)*.001,.04)
    last=time
    actor.pose({state:pose,speed,dt,yaw,vy:0,time:time*.001})
    studio.draw(time*.001,p,isPlan)
    requestAnimationFrame(frame)
  }
  window.addEventListener('resize',()=>studio.resize())
  Object.assign(window,{lab:{studio,city,p,actor,act:(a:PoseState,v:number,q:number)=>{pose=a;speed=v;yaw=q},plan:(mode:boolean)=>isPlan=mode,aim:(a:number[],b:number[],f=50)=>{
    isPlan=false
    studio.camera.fov=f;studio.camera.updateProjectionMatrix()
    studio.camera.position.fromArray(a)
    studio.camera.lookAt(vec().fromArray(b))
  }}})
  studio.draw(0,p,isPlan)
  loading.classList.add('done')
  requestAnimationFrame(frame)
}
main().catch(e=>{
  console.error(e);loading.dataset.stage='error'
  label.textContent='加载遇到问题　'+e.message+(String(e).includes('WebGL')?'　请在 Chrome 或 Edge 中启用图形加速。':'')
})
