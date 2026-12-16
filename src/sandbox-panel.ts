import './sandbox-panel.css'
import {icon} from './sandbox-art'
import {models,type Model} from './automobile-models'
import {tunes,type ExtraRide} from './rides-motion'
import {readSlot,worldModes,type Options,type WorldMode} from './options'
import type {CarKind} from './city'
import {weatherNames} from './climate-presets'

export const modes:Record<WorldMode,{name:string;glyph:string;description:string}>={
  daily:{name:'校园日常',glyph:'book',description:'跟着同学的作息，感受不同时段的校园生活。'},
  free:{name:'自由',glyph:'wind',description:'路人平时和平相处，受到干扰才会回应或避让。'},
  chaos:{name:'全员纷争',glyph:'bolt',description:'开启后，附近的路人会主动互相挑起争执。'},
  peace:{name:'和平',glyph:'leaf',description:'关闭冲突，安静逛校园、拍照和看风景。'}
}
export const skies=weatherNames
const weatherGlyphs=['sun','drop','rain','clouds','cloud','drizzle','fog','snow','wind']
export const grades=['原色','电影','琥珀','青瓷']
export const cars:Record<CarKind,string>={mini:'糖果小车',sedan:'巡游轿车',boat:'游船',cycle:'自行车',patrol:'巡逻车'}
const times=[7.25,14.6,17.85,21.3]
const seasons=['清晨','晴昼','夕照','夜色']
export const mood=(hour:number)=>hour<5.35||hour>=18.97?3:hour<9?0:hour<16.74?1:2
const pad=(n:number)=>String(n).padStart(2,'0')
export function clockTime(hour:number){
  const total=Math.floor(hour*60+.001)
  return pad(Math.floor(total/60)%24)+':'+pad(total%60)
}
export const weatherIcon=(weather:number,hour:number)=>icon(weather===0&&mood(hour)===3?'moon':weatherGlyphs[weather])
export const escapeText=(raw:string)=>String(raw??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const kbd=(text:string)=>'<kbd>'+escapeText(text)+'</kbd>'
export const button=(action:string,name:string,glyph:string,arg='')=>
  '<button class="menu-link" data-action="'+action+'" data-arg="'+arg+'">'+icon(glyph)+name+'</button>'
export const group=(label:string,html:string,extra='')=>
  '<section class="setting"><h3 class="set-label">'+label+extra+'</h3>'+html+'</section>'
export const choices=(data:string[],value:number,act:string)=>
  '<div class="choices '+act+'">'+data.map((s,i)=>'<button data-'+act+'="'+i+'" aria-pressed="'+(value===i)+'">'+s+'</button>').join('')+'</div>'
export function vehicles(full=false){
  const quick=(['mini','sedan','cycle','boat'] as const).map(k=>button('spawn',cars[k],k,k)).join('')
  const grid=(items:string)=>'<div class="two vehicles">'+items+'</div>'
  if(!full)return grid(quick)+'<button class="route-link" data-go="garage">'+icon('sedan')+'<span>全部载具</span>'+icon('arrow')+'</button>'
  const section=(name:string,items:string[])=>'<details class="vehicle-list"><summary>'+name+
    '<span>'+items.length+'</span></summary>'+grid(items.join(''))+'</details>'
  const rides=(water:boolean)=>(Object.keys(tunes) as ExtraRide[]).filter(k=>tunes[k].water===water)
    .map(k=>button('spawn',tunes[k].name,water?'boat':'cycle',k))
  return grid(quick)+section('更多汽车',[button('spawn',cars.patrol,'sedan','patrol'),
    ...(Object.keys(models) as Model[]).map(k=>button('spawn',models[k].name,'sedan',k))])+
    section('轻型载具',rides(false))+section('水上载具',rides(true))+
    '<div class="two garage-tools">'+button('spawn','呼叫直升机','wind','heli')+button('phone','空中漫游','map','flight')+'</div>'
}

type BoolOption={[K in keyof Options]:Options[K] extends boolean?K:never}[keyof Options]
type RangeOption='timeScale'|'volume'|'music'|'motionBlur'|'shake'|'sensitivity'|'traffic'|'density'|'renderScale'|'bloom'|'bloomLow'
function switchButton(label:string,k:BoolOption|'hud',active:boolean){
  return '<button aria-label="'+label+'" class="switch" data-toggle="'+k+'" aria-pressed="'+active+'"><i></i></button>'
}
export function toggleRow(opt:Options,label:string,k:BoolOption){
  return '<div class="pair"><span>'+label+'</span>'+switchButton(label,k,opt[k])+'</div>'
}
export const hudSwitch=(visible:boolean)=>'<div class="pair"><span>显示游戏界面</span>'+switchButton('显示游戏界面','hud',visible)+'</div>'
export const rangeText=(key:string,v:number)=>key==='timeScale'?v.toFixed(2)+'×':
  (key==='bloom'||key==='bloomLow')?(v===0?'关闭':Math.round(v*1000)/10+'%'):Math.round(v*100)+'%'
export function slider(opt:Options,label:string,k:RangeOption,lo=0,hi=1,step=.01){
  // Both quality slots keep the existing 0–2 renderer/storage scale.
  const v=(k==='bloom'||k==='bloomLow')?opt[k]/2:opt[k],text=rangeText(k,v)
  return '<label class="pair"><span>'+label+'</span>'+
    '<input aria-label="'+label+'" type="range" data-opt="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+v+
    '" aria-valuetext="'+text+'" style="--progress:'+((v-lo)/(hi-lo)*100).toFixed(2)+'%"><output>'+text+'</output></label>'
}

export function atmosphere(opt:Options,hour:number){
  const clock=clockTime(hour)
  const presets=seasons.map((s,i)=>'<button data-action="preset" data-arg="'+times[i]+'" aria-pressed="'+(mood(hour)===i)+'">'+s+'</button>')
  const weather=skies.map((s,i)=>'<button data-weather="'+i+'" aria-pressed="'+(opt.weather===i)+'">'+weatherIcon(i,hour)+s+'</button>')
  return group('时段','<div class="choices times">'+presets.join('')+'</div>'+
    '<input class="sunRange" aria-label="时刻" aria-valuetext="'+clock+'" type="range" min="0" max="23.99" step=".01" value="'+hour+'" data-opt="time">'+
    '<div class="time-ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>',
    '<b id="localTime">'+clock+'</b><span class="set-context">时间流动</span>'+switchButton('时间流动','autoCycle',opt.autoCycle))+
    group('天气','<div class="choices weather">'+weather.join('')+'</div>',
      '<span class="set-context">自动天气</span>'+switchButton('自动天气','autoWeather',opt.autoWeather))
}

export function saveButtons(){
  const saved=readSlot()
  return '<div class="two">'+button('save','保存进度','save')+
    (saved?button('load','读取存档','load'):'<button class="menu-link" data-action="load" disabled>'+icon('load')+'暂无存档</button>')+'</div>'+
    (saved?'<div class="file-info">'+icon('pin')+escapeText(saved.area)+' · '+clockTime(saved.hour)+'<time>'+escapeText(saved.date)+'</time></div>':'')
}
export const saves=(opt:Options)=>group('本地存档','<div id="save-buttons">'+saveButtons()+'</div>'+toggleRow(opt,'重新进入时继续上次漫游','remember'))

export function sandboxPanel(opt:Options,hour:number,hudVisible:boolean,wanted=0){
  const modeButtons=worldModes.map(k=>'<button data-world-mode="'+k+'" aria-pressed="'+(opt.worldMode===k)+'">'+
    icon(modes[k].glyph)+modes[k].name+'</button>').join('')
  return group('世界模式','<div class="choices world-mode">'+modeButtons+'</div>'+
    '<p id="mode-note" class="explain" aria-live="polite">'+modes[opt.worldMode].description+'</p>')+
    group('世界规则',slider(opt,'游戏速度','timeScale',.25,2,.05)+
      '<div class="two quick-toggles">'+toggleRow(opt,'无敌模式','invincible')+hudSwitch(hudVisible)+'</div>'+
      toggleRow(opt,'倒下或被捕扣除校园券','penalties'))+
    group('通缉','<div class="choices heat-choices">'+['结束','一星','二星','三星','四星','五星'].map((s,i)=>'<button data-action="pursuit" data-arg="'+i+'" aria-pressed="'+(wanted===i)+'">'+s+'</button>').join('')+'</div>'+
      '<p class="explain">换车、步行和飞行时追逐继续。自由漫游中可在此手动开始或结束追逐。</p>'+toggleRow(opt,'严重交通事故和街头冲突会引来巡逻','flow'))+
    '<div class="two sandbox-shortcuts">'+button('phone','极限挑战','surge','rush')+button('phone','世界玩法','sandbox','chaos')+'</div>'+
    group('街道',slider(opt,'行人密度','density')+slider(opt,'车流密度','traffic'))+
    '<div class="two garage-tools">'+button('repairVehicle','修复车辆','repair')+button('recover','脱离卡位','load')+button('map','切换地点','map')+'</div>'+
    atmosphere(opt,hour)+
    group('场景管理','<div class="two">'+button('resetProps','重置场景物品','reset')+button('photo','自由摄影','photo')+'</div>')+
    group('快速换乘','<div class="quick-rides">'+vehicles()+'</div>')+
    saves(opt)
}
