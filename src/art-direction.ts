/** Presentation only. Slots never enter saved games or affect collisions. */
export type ArtTune={
  strength:number
  line:number
  softness:number
  detail:number
  ao:number
  bloom:number
  shafts:number
  reflection:number
}
type Direction={
  name:string
  description:string
  defaults:ArtTune
  // Ratios for the key light and the hemispheric fill. Cloud colour and
  // atmospheric extinction are evaluated along each camera ray in GLSL.
  sun:[number,number,number]
  shade:[number,number,number]
}
function tune(line:number,softness:number,detail:number,ao:number,bloom:number,shafts:number,reflection=1):ArtTune{
  return {strength:1,line,softness,detail,ao,bloom,shafts,reflection}
}
export const artStyles:readonly Direction[]=[
  {name:'精致半写实',description:'细亮边勾出朱漆与铜饰，石阶和檐下保留柔和的冷色反光。',defaults:tune(.44,.58,.78,.61,.46,.55),
    sun:[1.022,1.009,.996],shade:[.965,1.006,1.046]},
  {name:'明亮赛璐璐',description:'清晰的亮面与暗面，彩色线条勾出发梢、衣褶和屋脊。',defaults:tune(.83,.18,.26,.28,.34,.28),
    sun:[1.038,1.049,1.068],shade:[1.095,1.094,1.154]},
  {name:'动画电影',description:'云隙光掠过街巷，逆光下的树梢和水面映出细碎亮光。',defaults:tune(.37,.52,.63,.52,.81,.92),
    sun:[1.062,1.021,.978],shade:[.986,1.014,1.098]},
  {name:'青绿山水',description:'石青石绿顺山势皴染，朱砂点檐，云水之间留白。',defaults:tune(.78,.65,.55,.44,.23,.51),
    sun:[1.016,1.039,.974],shade:[.973,1.103,1.036]},
  {name:'手绘水彩',description:'颜料沿树影和墙角积聚，日光从薄涂的色块里透出来。',defaults:tune(.32,.94,.36,.32,.29,.46),
    sun:[1.044,1.023,.959],shade:[1.144,1.116,1.039]},
  {name:'极致写实',description:'随视角变化的自然反射，分清干湿石板、铜件与车漆的质感。',defaults:tune(.09,.77,.96,.81,.35,.61,2),
    sun:[1.034,1.041,1.054],shade:[.986,.979,.966]},
  {name:'柔光三渲二',description:'暖阳透过檐下，发束泛起柔亮光泽，脸颊与衣褶映出庭院的反光。',defaults:tune(.50,1,.50,.50,1,1),
    sun:[1.081,1.034,.965],shade:[.974,.932,1.046]},
  {name:'朱墨写意',description:'工笔淡彩勾衣褶，淡墨分远山，白墙黛瓦间点一抹朱红。',defaults:tune(.67,.54,.57,.23,.12,.18),
    sun:[.985,1.008,1.046],shade:[.938,.891,.818]}
]
// Day and night offsets for the horizon, followed by the two zenith
// offsets. Evaluate only when the sun or art direction changes. The
// same two RGB endpoints feed the clouds, air, glass and wet surfaces.
const skyStops=[
  [.018,-.007,-.029,-.016,-.021,-.028,.011,-.016,-.034,.004,.006,.012],
  [-.116,.017,.021,.021,.046,.108,-.068,.069,.175,.012,.023,.093],
  [.084,.015,-.023,.015,-.005,.046,-.072,-.079,.033,-.006,-.009,.032],
  [.096,-.031,-.213,.091,.081,-.039,.035,.079,-.182,-.003,.045,.012],
  [.154,-.002,-.164,.133,.097,.046,.289,.242,.089,.072,.086,.093],
  [.042,-.022,-.058,-.069,-.103,-.186,.033,-.064,-.122,-.011,-.021,-.055],
  [.084,.022,-.032,.055,.036,.043,.112,.143,.107,.013,.016,.061],
  [.139,.024,-.082,.079,.016,-.116,.625,.325,.012,.055,.044,-.014]
] as const
export function skyChannel(style:number,amount:number,dusk:number,night:number,blackout:number,
  index:number,origin:number){
  const top=index>=3,i=top?index+3:index,stops=skyStops[style]
  const tint=stops[i]*(1-night)+stops[i+3]*night
  const factor=amount*(1-.43*dusk)*(top?1:1-.28*blackout)
  const value=Math.min(1,Math.max(.006,origin+tint*factor))
  return top?value*(1-.06*blackout*amount):value
}
const clamp=(n:number,hi=1)=>Math.min(hi,Math.max(0,n))
export function artIndex(n:unknown){
  return typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<artStyles.length?n:0
}
export function readPalette(index?:unknown,raw?:unknown){
  // Both the six- and eight-entry layouts keep realism at index 5. Before
  // that, slot 5 was retired and slot 6 contained realism. Never import
  // its values a second time as the new character treatment.
  const count=Array.isArray(raw)?raw.length:0
  const current=count===artStyles.length
  const legacy=!current&&(count!==6||index===6)
  const style=legacy&&index===6?5:legacy&&index===5||!current&&index===7?0:artIndex(index)
  return {style,styles:readStyles(raw,legacy)}
}
export function readStyles(raw?:unknown,legacy=Array.isArray(raw)&&raw.length===7):ArtTune[]{
  const saved=Array.isArray(raw)?raw:[]
  return artStyles.map(({defaults},i)=>{
    const copy={...defaults},entry=legacy&&i>5?undefined:saved[legacy&&i===5?6:i]
    if(entry&&typeof entry==='object'&&!Array.isArray(entry)){
      for(const key of Object.keys(copy) as (keyof ArtTune)[]){
        const value=entry[key]
        if(typeof value==='number'&&Number.isFinite(value))copy[key]=key==='reflection'?
          Math.round(clamp(value,2)):Math.round(clamp(value)*100)/100
      }
    }
    return copy
  })
}
export function artUniforms(){
  const a=artStyles[0].defaults
  return {
    artStyle:{value:0},artMix:{value:a.strength},artInk:{value:a.line},artShade:{value:a.softness},
    artSurface:{value:a.detail},artAO:{value:a.ao},artGlow:{value:a.bloom},artAir:{value:a.shafts},
    artMirror:{value:a.reflection*.5},artQuality:{value:.5}
  }
}
export type ArtUniforms=ReturnType<typeof artUniforms>
const map={artMix:'strength',artInk:'line',artShade:'softness',artSurface:'detail',
  artAO:'ao',artGlow:'bloom',artAir:'shafts',artMirror:'reflection'} as const
const names=Object.keys(map) as (keyof typeof map)[]
export function applyStyle(u:ArtUniforms,index:number,tuning?:ArtTune){
  const id=artIndex(index),defaults=artStyles[id].defaults
  let changed=u.artStyle.value!==id
  u.artStyle.value=id
  for(const field of names){
    const key=map[field],stored=tuning?.[key]
    const v=typeof stored==='number'&&Number.isFinite(stored)?stored:defaults[key]
    const n=key==='reflection'?Math.round(clamp(v,2))*.5:clamp(v)
    if(n!==u[field].value){u[field].value=n;changed=true}
  }
  return changed
}
