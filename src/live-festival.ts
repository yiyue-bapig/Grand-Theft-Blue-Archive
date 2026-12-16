import type {Vector3} from 'three'
import type {Campus,Module,Page} from './campus-api'
import {abs,clamp,cos,hypot,max,min,PI,sat,sin,smooth,vec} from './math'
import {weatherNames} from './climate-presets'
import {catchment,exposed,waterDepth} from './climate-surfaces'
import {weatherAt} from './climate'
import {FestivalScene,stalls,pads,banks,audience,stage,stageBeat,camp,watch,paletteNames,
  type SceneState,type Display} from './festival-scenery'

const views={
  morning:[7.25,0],night:[20.35,0],stage:[19.6,0],fireworks:[20.75,0],
  meteor:[23.45,0],fog:[6.2,6],rain:[16.75,2],wind:[10.45,8],snow:[9.7,7]
} as const
type View=keyof typeof views
const rounds={
  morning:['早市集章','在西市三家摊位各盖一枚章。越快集齐，星级越高。'],
  stage:['踏灯合舞','站上亮起的舞步板，停留一瞬。跟着三位同学走完八拍。'],
  snow:['公园打雪仗','移出落点，转向雪堆旁的同学，按互动键回抛。六轮各计两分。'],
  fog:['雾灯摄影','转动镜头，把三盏指定宫灯依次放在画面中央。互动键只记录构图。'],
  rain:['踏水寻涟漪','跟着金圈依次踩过六处积水。跑跳、步行均可。']
} as const
type Mode=keyof typeof rounds
type Run={mode:Mode,age:number,turn:number,count:number,points:number,held:number,step:number,
  last:number,pick:number,returned:boolean,incoming:boolean,resolved:boolean}
type Diary={active:boolean,timed:boolean,stamps:number,shade:number,sale:number,events:number,solved:number}
const riddles:[string,string,string,string][]=[
  ['千条线，万条线，落到水里看不见。','雨','柳条','灯穗'],
  ['小小白花天上栽，一夜开满屋顶来。','雪','棉花','梨花'],
  ['一把绿伞池中站，水珠跳舞滚成团。','荷叶','竹笠','折扇'],
  ['走路没有脚，吹树弯了腰。','风','影子','流水'],
  ['明明一颗天上星，拖着银线一闪过。','流星','萤火虫','月亮'],
  ['红纸肚，金丝帽，门前一挂满街俏。','灯笼','花伞','柿子']
]
const lanterns=[vec(-8.65,3.51,-8.65),vec(8.65,3.51,-8.65),vec(8.65,3.51,8.65)]
const lampNames=['西北宫灯','东北宫灯','东南宫灯']
const bridge=vec(0,.11,-2.2)
const course=vec(-57,0,-106.62)
const goods=['orange','bun','haw']
const skyName=(g:Campus['g'])=>weatherNames[g.climate.mode]+(g.climate.byHour?' · 随时段':g.climate.auto?' · 自动':'')
const near=(a:Vector3,b:Vector3,r:number)=>a.distanceToSquared(b)<r*r
const integer=(n:unknown,hi:number)=>typeof n==='number'&&Number.isSafeInteger(n)?clamp(n,0,hi):0
const countBits=(n:number)=>{let c=0;while(n){c+=n&1;n>>>=1}return c}
export default function(h:Campus):Module{
  const {g}=h,{studio,climate,walker,city}=g
  const saved=h.read<Partial<Diary>>('festival',{})
  const diary:Diary={active:saved?.active!==false,timed:saved?.timed===true&&g.opt.autoWeather,
    stamps:integer(saved?.stamps,7),shade:integer(saved?.shade,3),sale:integer(saved?.sale,3),
    events:integer(saved?.events,15),solved:integer(saved?.solved,63)}
  if(diary.shade&&!(diary.stamps&(1<<(diary.shade-1))))diary.shade=0
  const scene=new FestivalScene(h)
  const state:SceneState={market:'closed',stage:false,fireworks:false,meteor:false,pos:stage}
  const display:Display={lights:diary.stamps,shade:diary.shade,launch:0,pad:-1,
    snow:[0,0,0],rival:-1,fromBank:-1,turn:0,duck:0,puddles:[],current:0,shots:[]}
  const cameraRay=vec(),subject=vec()
  let tab=0,shop=-1,quiz=-1,offset=0,wrong=0,iceDelay=0,run:Run|undefined
  climate.byHour=diary.timed
  const key=(code:string)=>g.input.label('Key'+code)
  const save=()=>h.save('festival',diary)
  const onFoot=()=>!g.active&&!g.transferring&&walker.grounded&&!walker.swimming&&walker.canBoard
  function schedule(){
    const hour=studio.hour
    const day=hour>=5.5&&hour<10,night=hour>=17.5&&hour<23.5
    const clear=climate.rain<.32&&climate.snow<.35&&climate.mist<.76
    state.market=diary.active?(night?'night':day?'morning':'closed'):'closed'
    const power=!studio.u.blackout?.value
    state.stage=power&&state.market==='night'&&hour>=18.5&&hour<23&&climate.rain<.82
    state.fireworks=power&&state.market==='night'&&hour>=20&&hour<22.5&&clear
    state.meteor=diary.active&&clear&&(hour>=23||hour<4)
    return state
  }
  function weather(mode:number){
    if(!Number.isInteger(mode)||mode<0||mode>=weatherNames.length)return false
    g.opt.autoWeather=diary.timed=climate.byHour=false
    g.opt.weather=mode
    g.hud.change()
    if(climate.mode!==mode)climate.set(mode,true)
    save();schedule()
    return true
  }
  function automatic(timed:boolean){
    const next=timed?weatherAt(studio.hour):climate.mode
    g.opt.weather=next
    g.opt.autoWeather=true
    diary.timed=climate.byHour=timed
    g.hud.change()
    if(climate.mode!==next)climate.set(next,true)
    save()
  }
  function land(which:View){
    if(which==='morning'||which==='night')return h.go(stalls[0].at,stalls[0].yaw)
    if(which==='stage')return h.go(audience,0)
    if(which==='snow')return h.go(camp,0)
    if(which==='wind')return h.go([-26,.041,-32.8],PI)
    if(which==='rain')return h.go(course,-PI*.5)
    const fog=which==='fog',meteor=which==='meteor'
    const yaw=fog?-2.21:meteor?PI-.26:PI-.32
    if(!h.go(fog?bridge:watch,yaw))return false
    g.lens.reset(yaw,fog?-.17:meteor?-.411:-.509)
    return true
  }
  function show(which:View,travel=false){
    if(!Object.hasOwn(views,which)||travel&&!land(which))return false
    const [hour,mode]=views[which]
    diary.active=true
    h.hour(hour)
    weather(mode)
    display.launch=h.time
    if(travel)h.resume()
    return true
  }
  function pool(at:Vector3){
    if(climate.wetness<.12||at.y<-.5||at.y>85)return 0
    const {body,height}=city.space.ground(at.x,at.z,at.y+.25,undefined,false)
    if(!body||abs(height-at.y)>.56||!exposed(city,at.x,at.z,height))return 0
    return waterDepth(climate.wetness,catchment(city,body,at.x,at.z))
  }
  function puddles(){
    // Probe the same stationary basins as the rain shader. Keep one
    // accessible landing per section of the broad market paving.
    display.puddles.length=0
    const test=vec()
    for(let i=0;i<6;i++){
      let best=.18,point:Vector3|undefined
      for(let j=0;j<49;j++){
        const x=course.x-4.2*(i+1)+(j%7-3)*.32,z=course.z+(Math.floor(j/7)-3)*.68
        test.set(x,0,z)
        const wet=pool(test)
        if(wet>best&&!city.space.obstacle(x,.03,z,.4,1.8)){
          best=wet;point=test.clone()
          if(best>.94)break
        }
      }
      if(point)display.puddles.push(point)
    }
    return display.puddles.length===6
  }
  function stamp(i:number){
    if(diary.stamps&(1<<i))return ''
    diary.stamps|=1<<i
    display.lights=diary.stamps
    save()
    return ' · 解锁「'+paletteNames[i+1]+'」烟花'
  }
  const price=()=>diary.sale>0?0:state.market==='morning'?1:2
  function buy(i:number){
    if(!h.free||!onFoot()||!near(h.pos,stalls[i].at,2.1)||schedule().market==='closed'){
      h.say('请在营业时走到摊位前');return
    }
    if(h.call('object:held')){h.say('先放下手中的物品');return}
    const cost=price()
    if(!h.unlimited&&cost>h.tickets){h.say('校园券不足，猜灯谜可领试吃券');return}
    const item=h.call('object:add',goods[i],h.pos.toArray(),0,true)
    if(!item){h.say('物品栏已满，请先收回部分物品');return}
    if(!h.call('object:take',item)){
      h.call('object:remove',item);h.say('双手正忙，稍后再试');return
    }
    if(cost>0&&!h.pay(cost)){h.call('object:remove',item);return}
    if(!cost)diary.sale--
    const bonus=stamp(i)
    save();shop=quiz=-1
    h.resume()
    h.say('拿到了'+stalls[i].goods+bonus)
    h.call('festival:purchase',goods[i],cost)
  }
  function cleanup(){
    run=undefined
    display.pad=display.rival=-1
    display.shots.length=display.puddles.length=display.current=0
    display.duck=0
  }
  function finish(stars:number,text:string,score=0){
    if(!run)return
    const id=run.mode
    h.finish(stars,stars?2+stars*2:0,text,score)
    h.call('festival:done',id,stars,score,h.pos.clone())
  }
  function start(mode:Mode){
    if(run||!h.free){h.say('请先完成当前活动');return}
    const at={morning:stalls[0].at,stage:audience,snow:camp,rain:course,fog:bridge}[mode]
    if(h.book?.('festival:'+mode,rounds[mode][0],at,()=>start(mode)))return
    if(!h.begin({id:'festival:'+mode,title:rounds[mode][0],cancel:cleanup,
      retry:()=>{if(run)h.cancel();start(mode)}}))return
    if(!show(mode,!h.book||h.pos.distanceToSquared(at)>3**2)){h.cancel();h.say('暂时无法前往场地');return}
    if(mode==='rain'&&!puddles()){h.cancel();h.say('长街暂时无法通行，请稍后再试');return}
    run={mode,age:0,turn:0,count:0,points:0,held:0,step:0,last:-1,pick:-1,returned:false,incoming:false,resolved:false}
    h.say(rounds[mode][1],3400)
    h.cue('play:start')
  }
  function glance(p:Vector3){
    const c=studio.camera
    c.getWorldDirection(cameraRay)
    subject.copy(p).sub(c.position).normalize()
    return subject.dot(cameraRay)
  }
  function compose(){
    const r=run
    if(!r||r.mode!=='fog')return
    const p=lanterns[r.step],c=studio.camera,d=c.position.distanceTo(p)
    const dot=glance(p)
    if(climate.mist<.67){h.say('切回薄雾再取景');return}
    if(d<2||d>29||dot<cos(min(.215,c.fov*PI/180*.21))){h.say('让'+lampNames[r.step]+'靠近画面中央');return}
    if(city.space.cameraDistance(c.position,subject,max(.1,d-.92))<d-1.01){
      h.say('灯前有遮挡，往旁边移一点');return
    }
    r.points+=clamp(Math.round(100-(1-dot)*1920),45,100)
    h.cue('shutter')
    r.step++
    if(r.step===3)finish(r.points>=275?3:r.points>=231?2:1,'雾灯三景 · 构图 '+r.points+' / 300',r.points)
    else h.say('收录一景 · 转向'+lampNames[r.step],1400)
  }
  function dance(r:Run,dt:number){
    if(!state.stage){finish(0,'演出已经散场，重试可回到开演时刻');return}
    const span=stageBeat*(r.step<4?5:4)
    if(r.pick<0){
      r.pick=r.last<0?2:(r.last+1+Number(Math.random()>.5))%3
      display.pad=r.pick
      h.cue('play:count')
    }
    const p=pads[r.pick]
    if(!r.resolved){
      const label=['左 · 一道灯','中 · 两道灯','右 · 三道灯'][r.pick]
      h.target(p,label)
      if(near(h.pos,p,.807)&&onFoot())r.held+=dt
      else r.held=0
      if(r.held>=.23){
        r.resolved=true
        r.count++
        r.points+=Math.round(70+30*sat(1-r.turn/span))
        walker.greet('dance')
        h.cue('play:hit')
      }
    }
    h.status('踏灯合舞 · '+(1+r.step)+' / 8',r.resolved?'踏准了 · 下一拍 '+(span-r.turn).toFixed(1)+' 秒':
      '站上亮板 · 剩余 '+max(0,span-r.turn).toFixed(1)+' 秒 · 已中 '+r.count,1-r.turn/span,85)
    if(r.turn>=span){
      if(!r.resolved)h.cue('play:miss')
      r.last=r.pick;r.pick=-1;r.turn=r.held=0;r.resolved=false
      if(++r.step===8)finish(r.count>=7?3:r.count>=5?2:r.count>=3?1:0,'踩准 '+r.count+' / 8 拍',r.points)
    }
  }
  function winter(r:Run,t:number){
    if(climate.cover<.1){finish(0,'雪化了，重试可回到下雪时');return}
    if(r.pick<0){
      r.pick=r.last<0?Math.floor(Math.random()*3):(r.last+1+Number(Math.random()>.5))%3
      display.rival=r.pick
      display.fromBank=r.last
    }
    display.turn=r.turn
    const a=banks[r.pick],p=h.pos
    const inCourt=near(p,camp,6.8)&&p.z< -32.35&&!g.active
    const v=subject.copy(a);v.y+=.83;v.z+=.8
    if(!r.incoming&&r.turn>=.74){
      r.incoming=true
      display.shots.push({from:v.clone(),to:vec(p.x,camp.y+.07,p.z),start:t,duration:.92})
      h.cue('play:tick')
    }
    if(r.incoming&&!r.resolved&&r.turn>=1.67){
      r.resolved=true
      const landing=display.shots[display.shots.length-1]?.to
      if(inCourt&&landing&&hypot(landing.x-p.x,landing.z-p.z)>.79){r.points++;h.cue('play:hit')}
      else h.cue('play:miss')
    }
    if(!inCourt){
      h.target(camp,'回到蓝方半场')
    }else if(!r.returned){
      h.target(a,r.resolved?'回抛雪球':'留意脚下')
      if(r.resolved&&onFoot()){
        const aligned=glance(a)>.922
        h.offer(aligned?'回抛雪球':'让对面雪堆靠近画面中央',()=>{
          if(r!==run||r.returned||!aligned)return
          r.returned=true;r.points++
          const from=vec(p.x-.214*cos(walker.yaw)+.19*sin(walker.yaw),p.y+1.08,
            p.z+.214*sin(walker.yaw)+.19*cos(walker.yaw))
          display.shots.push({from,to:vec(a.x,a.y+.72,a.z+.53),start:t+.125,duration:.546})
          walker.greet('throw',a)
          h.cue('play:hit')
        },86)
      }
    }
    const tossed=display.shots[display.shots.length-1]
    const age=tossed?t-tossed.start:0
    display.duck=r.returned?smooth(.32,.548,age)*(1-smooth(.56,1.03,age)):0
    const hint=!inCourt?'先回到场内':!r.incoming?'看准对面同学':!r.resolved?'快移出橙圈':!r.returned?'对准雪堆 · '+key('E')+' 回抛':'回抛成功'
    h.status('公园打雪仗 · '+(r.step+1)+' / 6',hint+' · '+r.points+' 分',1-r.turn/3.56,85)
    if(r.turn>=3.56){
      r.last=r.pick;r.pick=-1;r.turn=r.held=0
      r.returned=r.resolved=r.incoming=false
      if(++r.step===6)finish(r.points>=10?3:r.points>=7?2:r.points>=4?1:0,'躲闪与回抛 · '+r.points+' / 12 分',r.points)
    }
  }
  function activity(r:Run,dt:number,t:number){
    r.age+=dt;r.turn+=dt
    if(r.mode==='stage'){dance(r,dt);return}
    if(r.mode==='snow'){winter(r,t);return}
    if(r.mode==='fog'){
      const p=lanterns[r.step],ok=glance(p)>=cos(min(.215,studio.camera.fov*PI/180*.21))
      h.target(p,lampNames[r.step])
      h.offer('按下快门 · 记录构图',compose,87)
      h.status('雾灯摄影 · '+(r.step+1)+' / 3',climate.mist<.67?'请切回薄雾':ok?'已对准 · 按 '+key('E')+' 记录':
        '转动镜头，对准'+lampNames[r.step]+' · '+key('E')+' 记录',r.step/3,85)
      return
    }
    const market=r.mode==='morning',limit=market?52:36
    if(market&&state.market!=='morning'){finish(0,'早市已收摊，重试可回到清晨');return}
    if(!market&&climate.wetness<.18){finish(0,'积水已干，重试可回到雨中');return}
    if(r.age>limit){finish(0,'时间到 · 已完成 '+r.step+' 处');return}
    const p=market?stalls[r.step].at:display.puddles[r.step],n=market?3:6
    const label=market?stalls[r.step].name:'第 '+(r.step+1)+' 处积水'
    h.target(p,label)
    h.status(rounds[r.mode][0]+' · '+Math.ceil(limit-r.age)+' 秒',
      label+' · '+(r.step+1)+' / '+n+(g.active?' · 请下车':market?' · 到摊前按 '+key('E'):' · 踩进金圈'),r.step/n,85)
    if(!onFoot()||!near(h.pos,p,market?1.76:.92))return
    const next=()=>{
      if(run!==r)return
      h.cue(market?'play:flip':'step:water',p,3.7)
      if(market)h.say('盖章成功'+stamp(r.step),1250)
      display.current=++r.step
      if(r.step===n)finish(r.age<=limit*.47?3:r.age<=limit*.73?2:1,
        (market?'三摊集齐':'踏水完成')+' · '+r.age.toFixed(1)+' 秒',Math.round((limit-r.age)*10)+1)
    }
    if(market)h.offer('盖上'+stalls[r.step].name+'的章',next,86)
    else next()
  }
  function enterShop(i:number){
    shop=i;quiz=-1;wrong=0
    h.open('festival')
  }
  function stallPage(p:Page,i:number){
    p.title(stalls[i].name,state.market==='morning'?'西市早集 · 清晨特价':'西市夜集 · 灯谜会')
    if(quiz>=0){
      const id=quiz,q=riddles[id]
      p.section('猜灯谜 · '+(id+1)+' / '+riddles.length)
      p.text(q[0])
      if(wrong)p.text('再想想，这一题还可以继续猜。')
      for(let k=0;k<3;k++){
        const n=(k+offset)%3
        p.button(q[n+1],()=>{
          if(quiz!==id)return
          if(n!==0){wrong|=1<<n;h.cue('play:miss')}
          else{
            const first=!(diary.solved&(1<<id))
            diary.solved|=1<<id
            const free=first&&diary.sale<3
            if(free)diary.sale++
            const bonus=stamp(i)
            save();quiz=-1;wrong=0
            h.cue('play:chime')
            h.say('猜对了'+(free?' · 获得一份免费小吃':'')+bonus)
          }
          p.refresh()
        },false,!!(wrong&(1<<n)))
      }
      p.button('返回摊位',()=>{quiz=-1;p.refresh()})
      return
    }
    p.text('校园券 '+(h.unlimited?'不限':h.tickets)+'　·　免费小吃 '+diary.sale+' 份')
    p.item('买一份'+stalls[i].goods,'可以带走，受伤时也能在百味铺吃掉恢复 15 点生命。首次购买解锁烟花配色。',()=>buy(i),
      price()?price()+' 券':'免费')
    if(state.market==='night'){
      p.item('猜灯谜','每道谜题首次答对可得一份小吃，最多暂存三份。',()=>{
        const pool=riddles.map((_,j)=>j).filter(j=>!(diary.solved&(1<<j)))
        quiz=pool.length?pool[Math.floor(Math.random()*pool.length)]:Math.floor(Math.random()*riddles.length)
        wrong=0;offset=Math.floor(Math.random()*3);p.refresh()
      },countBits(diary.solved)+' / 6')
    }
    p.button('去看灯会安排',()=>{shop=-1;tab=0;p.refresh()})
    p.button('继续逛摊',()=>h.resume())
  }
  function visit(which:View){
    if(!h.free){h.say('请先结束当前活动');return}
    if(!show(which,true)){h.say('暂时无法前往，请稍后再试');return}
    if(which==='snow')h.say('走到雪堆前按 '+key('E')+' 堆雪兔 · 三步堆好一只')
    else if(which==='morning'||which==='night')h.say('在摊前按 '+key('E')+' · 夜市可猜灯谜')
    else if(which==='stage')h.say('在舞步板上按 '+key('E')+' 加入合舞')
    else if(which==='meteor'||which==='fireworks')h.say(which==='meteor'?'留意夜空划过的星光':'莲池烟花 · '+paletteNames[diary.shade])
  }
  function daily(p:Page){
    const hot=state.market==='night',day=state.market==='morning'
    p.section('西市长街 · '+(hot?'夜市营业中':day?'早市营业中':'摊位休息中'))
    p.item('清晨赶集','05:30 至 10:00　小吃每份一券，三摊可集章。',()=>visit('morning'),day?'营业中':'前往早市',!h.free)
    p.item('夜市灯会','17:30 至 23:30　灯下猜谜，换一份热腾腾的小吃。',()=>visit('night'),hot?'营业中':'前往夜市',!h.free)
    p.item('节日舞台','18:30 至 23:00　西市北街表演，大雨时暂停。',()=>visit('stage'),state.stage?'演出中':'去看演出',!h.free)
    p.section('莲池 · 夜空')
    p.item('莲池烟花','20:00 至 22:30　南桥看烟花，可在集章页换颜色。',()=>visit('fireworks'),paletteNames[diary.shade],!h.free)
    p.item('流星雨','23:00 至次日 04:00　转动视角，寻找散落的星迹。',()=>visit('meteor'),'去观星',!h.free)
    p.item('白虎公园堆雪兔','大雪时到广场南侧按 '+key('E')+'，三步堆好一只。',()=>visit('snow'),'去玩雪',!h.free)
    p.text('选择地点会切换至对应时段和天气，并关闭自动天气。原地切换请打开天气页。')
  }
  function climatePage(p:Page){
    const event=h.call<{mode:string,left:number}|null|undefined>('action:storm')
    if(event!==undefined)p.item('风暴与停电',event?'临时天气结束后，下方天气生效。':'临时改变天气或灯光，不改写常规天气设置。',
      ()=>h.open('disaster'),event?Math.ceil(event.left)+' 秒':'查看')
    p.section('原地切换 · '+skyName(g))
    for(let i=0;i<9;i+=3){
      const choice=(j:number):[string,()=>void,boolean,boolean]=>[weatherNames[j],()=>{
        weather(j);p.refresh()
      },!climate.auto&&climate.mode===j,!!run&&run.mode!=='fog']
      p.row(choice(i),choice(i+1),choice(i+2))
    }
    p.row(['自动轮换',()=>{automatic(false);p.refresh()},climate.auto&&!climate.byHour,!!run],
      ['随时段',()=>{automatic(true);p.refresh()},climate.byHour,!!run])
    p.text('随时段会在凌晨落雪，拂晓起雾，上午起风。午后云层渐厚，傍晚下雨，入夜转晴。')
    p.button('时间流动 · '+(g.opt.autoCycle?'开':'关'),()=>{
      g.opt.autoCycle=!g.opt.autoCycle;g.hud.change();p.refresh()
    },g.opt.autoCycle)
    p.section('天气与出行')
    p.text('积雪 '+Math.round(climate.cover*100)+'%　路面湿度 '+Math.round(climate.wetness*100)+'%')
    p.text('雨雪里撑伞可挡住落下的雨滴和雪花。车辆压过积水会打滑，强风会卷起树叶和轻物。')
    p.button('灯会与夜空 · '+(diary.active?'开':'关'),()=>{
      diary.active=!diary.active;save();schedule();p.refresh()
    },diary.active,!!run)
  }
  function book(p:Page){
    p.section('西市集章 · '+countBits(diary.stamps)+' / 3')
    p.text('买小吃、猜对灯谜或参加早市集章，都能点亮对应摊位的灯。')
    for(let i=0;i<3;i++){
      const s=stalls[i]
      p.item(s.name+' · '+s.goods,'解锁「'+paletteNames[i+1]+'」烟花 · 到摊前按 '+key('E'),()=>{
        if(!h.free||!h.go(s.at,s.yaw))return
        if(state.market==='closed'){diary.active=true;h.hour(20.3);save();schedule()}
        h.resume()
      },diary.stamps&(1<<i)?'已集章':'去集章',!h.free)
    }
    p.section('莲池烟花 · '+paletteNames[diary.shade])
    for(let i=0;i<4;i++){
      const unlocked=!i||!!(diary.stamps&(1<<(i-1)))
      p.button(paletteNames[i]+(unlocked?'':' · 未解锁'),()=>{
        display.shade=diary.shade=i;save();p.refresh()
      },diary.shade===i,!unlocked)
    }
    p.button('带着这款烟花去南桥',()=>visit('fireworks'),false,!h.free)
    p.text('灯谜 '+countBits(diary.solved)+' / 6　·　免费小吃 '+diary.sale+' 份　·　街头活动 '+countBits(diary.events)+' / 4')
    p.text('首次完成夜市灯会、流星雨、街头演出或商会促销，各得一份免费小吃，最多暂存三份。')
  }
  h.app('festival','四时灯会','西市早晚集、舞台、夜空和天气',p=>{
    schedule()
    if(shop>=0&&state.market!=='closed'&&near(h.pos,stalls[shop].at,2.1)&&h.free){
      stallPage(p,shop);return
    }
    shop=quiz=-1
    p.title('四时灯会',skyName(g)+' · '+(state.market==='morning'?'早市':state.market==='night'?'夜市':'西市休息中'))
    const select=(name:string,n:number):[string,()=>void,boolean]=>[name,()=>{tab=n;p.refresh()},tab===n]
    p.row(select('日程',0),select('活动',1),select('天气',2),select('集章',3))
    if(tab===0)daily(p)
    if(tab===1){
      p.text('自行前往光圈，入圈后切换到适合的时段和天气。结束后保留这片景色。')
      if(run){
        p.section('进行中 · '+rounds[run.mode][0])
        p.row(['继续',()=>h.resume()],['重试',()=>{const m=run!.mode;h.cancel();start(m)}],['结束',()=>{h.cancel();p.refresh()}])
      }
      for(const mode of Object.keys(rounds) as Mode[]){
        const [title,desc]=rounds[mode]
        const score=h.call<{stars:number}|undefined>('record','festival:'+mode)
        p.item(title,desc,()=>start(mode),score?'★'.repeat(score.stars):'接取',!h.free||!!h.pending)
      }
    }
    if(tab===2)climatePage(p)
    if(tab===3)book(p)
  })
  h.on('festival:state',schedule)
  h.on('festival:weather',weather)
  h.on('festival:show',show)
  h.on('festival:pool',pool)
  h.on('photo',compose)
  h.on('event:done',(id:string,stars:number)=>{
    const i=['light','star','music','sale'].indexOf(id)
    if(i<0||!(stars>0)||diary.events&(1<<i))return
    diary.events|=1<<i
    diary.sale=min(3,diary.sale+1)
    save()
  })
  function pile(i:number){
    if(iceDelay>0)return
    iceDelay=.55
    const step=display.snow[i]=(display.snow[i]+1)%4
    walker.greet(step===3?'photo':'pick',banks[i])
    h.cue(step===3?'play:chime':'step:sand',banks[i],2.2)
    h.say(['雪又堆回了一起','堆好身体 · 1 / 3','团好脑袋 · 2 / 3','雪兔完成 · 换个角度合影吧'][step],1200)
  }
  function freePlay(marketNearby:boolean){
    if(!h.free||!onFoot())return
    const p=h.pos
    if(marketNearby){
      for(let i=0;i<stalls.length;i++)if(near(p,stalls[i].at,1.91)){
        h.offer('逛'+stalls[i].name,()=>enterShop(i));return
      }
      if(state.stage&&near(p,audience,2.85))h.offer('加入踏灯合舞',()=>start('stage'))
    }
    if(climate.cover>.1&&!marketNearby){
      for(let i=0;i<3;i++)if(near(p,banks[i],1.51)){
        h.offer(['堆一只雪兔','给雪兔团脑袋','添耳朵和围巾','重新堆雪兔'][display.snow[i]],()=>pile(i));return
      }
      if(near(p,camp,1.85))h.offer('和同学打雪仗',()=>start('snow'))
    }
  }
  return {
    tick(dt,t){
      schedule()
      const marketGap=state.market==='closed'?Infinity:h.pos.distanceToSquared(stage)
      scene.support(state.stage&&marketGap<29**2)
      if(diary.timed!==climate.byHour){diary.timed=climate.byHour;save()}
      if(climate.cover<.01&&(display.snow[0]||display.snow[1]||display.snow[2]))display.snow.fill(0)
      iceDelay=max(0,iceDelay-dt)
      while(display.shots.length&&t-display.shots[0].start>display.shots[0].duration*1.5)display.shots.shift()
      if(!run&&shop<0&&marketGap>=18**2&&(climate.cover<=.1||!near(h.pos,camp,7)))return
      if(!h.playable)return
      if(shop>=0)shop=quiz=-1
      if(run)activity(run,dt,t)
      else freePlay(marketGap<18**2)
    },
    frame(_dt,t){scene.frame(t,schedule(),display)},
    leave(){scene.support(false);scene.sleep();shop=quiz=-1},
    reset(){cleanup();display.snow.fill(0);scene.support(false);scene.sleep()}
  }
}
