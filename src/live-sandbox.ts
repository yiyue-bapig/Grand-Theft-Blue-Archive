import type {Campus,Module} from './campus-api'
import type {ActionFlags} from './action-time'
import {clamp} from './math'

const defaults=()=>({speed:1,jump:1,gravity:1,size:1,bounce:0,grip:1,boost:false,stunt:false,party:false,height:2.6})
export default function(h:Campus):Module{
  let rules=defaults(),last=true,partyTime=0
  let meal:{speed:number,jump:number,left:number,label:string}|null=null
  const g=h.g
  const ranked=()=>!!g.jobs.run||!!g.games.site||g.leisure.active||!!h.task&&!h.task.travel
  function apply(){
    const paused=ranked()
    last=paused
    const r=paused?defaults():rules
    const buff=paused?null:meal
    const modes=paused?undefined:h.call<ActionFlags|undefined>('action:flags')
    const speed=r.speed*(buff?.speed??1),jump=r.jump*(buff?.jump??1)
    // World rules are a temporary layer. All saved slider values survive
    // a timed draw, a competition and a return to free roam.
    const light=modes?.gravity!==undefined&&modes.gravity<1
    h.call('stunt:boost',modes?.hero?Math.max(1.65,speed*1.8):speed,
      modes?.hero?Math.max(1.85,jump*1.98):jump,light?Math.min(.35,r.gravity):r.gravity,modes?.giant?1.6:r.size)
    h.call('car:bounce',modes?.elastic?1:r.bounce)
    h.call('car:grip',r.grip)
    g.nitro.unlimited=r.boost
  }
  function reset(){
    if(rules.party)h.call('friend:dance',false)
    meal=null;rules=defaults();h.unlimited=false
    h.call('chaos:stop')
    apply()
  }
  h.on('buff',(speed?:number,jump?:number,seconds?:number,label?:string)=>{
    if(speed!==undefined&&jump!==undefined&&seconds!==undefined&&label){
      if(!Number.isFinite(speed+jump+seconds)||!h.free)return null
      meal={speed:clamp(speed,.6,2),jump:clamp(jump,.6,2.5),left:clamp(seconds,1,600),label}
      apply()
    }
    return meal
  })
  h.on('begin',apply);h.on('end',apply);h.on('chaos:sync',apply);h.on('ready',apply)
  h.on('sandbox:assisted',()=>!ranked()&&(rules.boost||rules.stunt||rules.speed!==1||rules.jump!==1||
    rules.size!==1||rules.bounce!==0||rules.gravity!==1||rules.grip!==1))
  h.app('sandbox','自由实验室','重力、体型、特技车和全员舞会',p=>{
    p.title('自由实验室','效果只在本次游玩生效。正式比赛与场地挑战会暂停运动和车辆加成，结束后恢复。')
    const key=(a:string)=>g.input.label(a)
    const toggle=(name:string,value:boolean,on:()=>void)=>p.button(name+'　'+(value?'开启':'关闭'),()=>{on();apply();p.refresh()},value)
    const modes=h.call<ActionFlags|undefined>('action:flags')
    p.item('世界玩法','每 30 秒切换规则，或自由组合低重力、时间凝滞和车辆雨等玩法。',()=>h.open('chaos'),'12 种')
    if(modes?.active)p.text('当前叠加　'+modes.active+'。巨人模式固定体型，低重力限制重力上限，超级弹性固定车身弹性。关闭对应规则会恢复滑杆设置。')
    p.row(['场景编辑器',()=>h.open('editor'),true],['时段与天气',()=>h.open('festival')],['世界规则',()=>g.mode('menu','sandbox')])
    p.section('身体与重力')
    p.row(['月球漫步',()=>{Object.assign(rules,{gravity:.35,jump:1.3,speed:1.1});apply();p.refresh()}],
      ['迷你跑酷',()=>{Object.assign(rules,{size:.65,speed:1.55,gravity:.8,jump:1.4});apply();p.refresh()}],
      ['恢复常规',()=>{Object.assign(rules,{gravity:1,jump:1,size:1,speed:1});apply();p.refresh()}])
    p.range('移动倍率',rules.speed,.6,2,.05,n=>{rules.speed=n;apply()})
    p.range('起跳倍率',rules.jump,.6,2.5,.05,n=>{rules.jump=n;apply()})
    p.range('重力倍率',rules.gravity,.3,1.6,.05,n=>{rules.gravity=n;apply()})
    p.range('步行体型',rules.size,.6,1.6,.05,n=>{rules.size=n;apply()})
    if(meal)p.text('补给效果　'+meal.label+'　剩余 '+Math.ceil(meal.left)+' 秒')
    p.section('特技车')
    toggle('无限氮气',rules.boost,()=>rules.boost=!rules.boost)
    toggle('跳跃与翻转',rules.stunt,()=>rules.stunt=!rules.stunt)
    p.text('开车时按 '+key('Digit1')+' 跳起，按 '+key('Digit2')+' 翻转。按住方向键选择翻转方向，翻倒停稳后可扶正。')
    p.range('起跳高度',rules.height,.8,6,.2,n=>rules.height=n)
    p.range('车身弹性',rules.bounce,0,1,.05,n=>{rules.bounce=n;apply()})
    p.range('轮胎抓地',rules.grip,.35,1.25,.05,n=>{rules.grip=n;apply()})
    p.section('一起玩')
    toggle('校园券不限量',h.unlimited,()=>h.unlimited=!h.unlimited)
    toggle('附近同学一起跳舞',rules.party,()=>{rules.party=!rules.party;partyTime=0;h.call('friend:dance',rules.party)})
    p.row(['物件箱',()=>h.open('objects')],['召唤载具',()=>h.open('workshop')],['自由动作',()=>h.open('stunts')])
    p.button('重置实验室全部效果',()=>{reset();p.refresh();h.say('已恢复默认规则')})
  })
  return {reset,tick(dt,t){
    if(last!==ranked())apply()
    if(last||!h.playable)return
    if(meal){
      meal.left-=dt
      if(meal.left<=0){meal=null;apply()}
      else if(t%10<1.65)h.status(meal.label,'补给剩余 '+Math.ceil(meal.left)+' 秒',undefined,5)
    }
    if(rules.party&&t>=partyTime){
      partyTime=t+2.2
      h.call('friend:react',h.pos,'dance',17)
    }
    if(!g.fleet.active)return
    const gravity=h.call<ActionFlags|undefined>('action:flags')?.gravity??1
    if(!rules.stunt&&gravity>=1)return
    if(h.hit('Digit1'))h.call('car:jump',rules.height)
    if(rules.stunt&&h.hit('Digit2'))h.call('car:roll',h.down('KeyA')?-.5:h.down('KeyD')?.5:h.down('KeyW')?.75:h.down('KeyS')?-.75:1)
  }}
}
