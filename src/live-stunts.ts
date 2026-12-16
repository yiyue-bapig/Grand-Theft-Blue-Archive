import type {Campus,Module,Page} from './campus-api'
import type {Trick} from './kisaki-motion'
import {clamp,max,min} from './math'

const catalog:Record<Trick,[string,number]>={
  roll:['落地翻滚',140],skid:['冲刺滑铲',85],slope:['顺坡滑行',115],
  wall:['扶墙疾行',95],balance:['窄墙平衡',130],corner:['悬挂转角',180],
  mount:['撑墙攀上',95],vault:['连续翻越',75],rail:['翻过栏杆',105],lower:['扶边翻下',85],
  bump:['跑得太急，撞到了',0],cycle:['自行车失衡',0],height:['落地没站稳',0],wet:['路滑，慢点转身',0]
}
const windowTime=3.2

export default function(h:Campus):Module{
  const g=h.g,w=g.walker
  const saved=h.read('stunts',{best:0,chain:0})
  let best=Number.isSafeInteger(saved?.best)?max(0,saved.best):0
  let record=Number.isSafeInteger(saved?.chain)?max(0,saved.chain):0
  let age=0,score=0,count=0,label='',last:Trick|undefined
  let notice='',noticeTime=0
  const key=(k:string)=>g.input.label(k)
  function bank(quiet=false){
    if(!count)return
    if(!quiet&&count>1){
      notice=(score>best?'新纪录　':'')+count+' 连招 · '+score+' 分'
      noticeTime=1.53
    }
    if(score>best||count>record){
      best=max(best,score);record=max(record,count)
      h.save('stunts',{best,chain:record})
    }
    last=undefined
    score=count=age=0
  }
  function boost(speed=1,jump=1,gravity=1,size=1){
    const value=(n:number,lo:number,hi:number)=>Number.isFinite(n)?clamp(n,lo,hi):1
    Object.assign(w.boost,{speed:value(speed,.6,2),jump:value(jump,.6,2.5),
      gravity:value(gravity,.3,1.6),size:value(size,.6,1.6)})
  }
  h.on('stunt:boost',boost)
  h.on('stunt:score',()=>({count,score,best,record}))
  w.onTrick=(name,value)=>{
    const [title,points]=catalog[name]
    if(!points){
      bank(true)
      notice=title;noticeTime=1.47
      h.call('stumble',name,value)
      return
    }
    if(!w.freestyle)return
    const extra=(name==='slope'||name==='skid'||name==='balance')?min(70,Math.round(value*7)):0
    const add=Math.round((points+extra)*(1+min(8,count)*.19)*(last===name?.6:1))
    last=name
    label=title+'　+'+add
    age=windowTime
    score+=add;count++
    noticeTime=0
    h.call('stunt',name,add,count,score)
    h.call('action:score',name==='roll'?'roll':'stunt',points+extra,title,w.pos,value)
  }
  function panel(p:Page){
    const z=key('KeyZ'),jump=key('Space'),run=key('ShiftLeft')
    p.title('校园跑酷','最高 '+max(best,score)+' 分　最长 '+max(count,record)+' 连招')
    p.text('每次成功后，'+windowTime+' 秒内接下一个动作。交替动作加分更多，摔倒会结算这一组。')
    p.section('平地和斜坡')
    p.text('按 '+run+' 跑起来，轻按 '+z+' 滑铲。下坡时按住 '+z+' 延长滑行，左右控制方向，按 '+jump+' 跳起。')
    p.text('落地前按 '+z+' 做翻滚。冲刺到湿滑路面时，松开加速再转身。摔倒后会自动起身，按 '+z+' 可提早撑起。')
    p.text('自由活动时按 '+key('Digit3')+' 可以搞怪倒地。驾车时，车速足够且车侧有空位就能跳车翻滚。')
    p.section('矮墙、栏杆和转角')
    p.text('朝矮墙移动并按住 '+z+'，连续跨过障碍。慢走时按 '+z+' 可上窄墙，沿墙走保持平衡。朝边缘按 '+z+' 翻下，或冲刺时按 '+z+' 翻过栏杆。')
    p.text('按 '+jump+' 抓住高墙，左右移动到边缘时按住 '+z+' 绕过外角，再按 '+jump+' 爬上去。沿墙跑时按住 '+z+' 可以扶墙疾行。')
    p.section('站定后试试')
    p.row(['整理衣领',()=>pose('collar')],['舞步',()=>pose('dance')],['拍照手势',()=>pose('photo')])
  }
  function pose(name:'collar'|'dance'|'photo'){
    if(g.active||g.transferring||!h.free||h.call('object:held')||!w.greet(name)){
      h.say('先在平地站好，腾出双手')
    }else h.resume()
  }
  h.app('stunts','校园跑酷','自由动作、连招与纪录',panel)
  function tick(dt:number){
    w.freestyle=h.playable&&!g.active&&!g.transferring&&!h.task?.id.startsWith('sports:')&&
      !g.actor.activity&&!h.call('object:held')&&!h.call('wardrobe:fitting')
    w.wet=max(g.climate.wetness,(g.climate as {cover?:number}).cover??0)
    if(noticeTime>0)noticeTime-=dt
    if(count&&(g.active||g.transferring||(age-=dt)<=0))bank()
  }
  function after(){
    const m=w.motion
    const scaled=w.freestyle&&!g.active&&!g.transferring&&!w.fallen&&!w.swimming&&!m.carry&&!m.grips&&!m.floor&&
      !m.gesture&&!m.fight&&!m.balance&&m.rod===undefined&&!m.plunge&&!g.actor.activity&&
      (m.state==='idle'||m.state==='move'||m.state==='jump'||m.state==='fall')
    g.actor.root.scale.setScalar(scaled?w.stature:1)
    if(w.fallen&&count)bank(true)
    if(!h.playable||w.fallen||h.free&&h.call('action:enabled')!==undefined)return
    if(count)h.status(label,count+' 连招 · '+score+' 分',min(1,age/windowTime),28)
    else if(noticeTime>0)h.status(notice,m.floor?.spill?key('KeyZ')+' 提早起身':'',undefined,27)
    else if(m.balance)h.status('保持平衡',key('KeyZ')+' 朝边缘翻下',undefined,17)
  }
  function leave(){
    bank(true)
    noticeTime=0
    w.freestyle=false
    g.actor.root.scale.setScalar(1)
  }
  return {tick,after,leave,reset(){leave();boost()}}
}
