import {abs,clamp,max,min} from './math'

export const materials={flour:'糯米粉',fruit:'鲜果',tea:'茶叶',herb:'露草'}
export type Material=keyof typeof materials
export const provisions={
  juice:['冰果茶',1.08,1,90,0],
  cocoa:['热豆乳',1,1.1,90,1],
  snack:['海苔饭团',1.06,1.06,120,2],
  roll:['春茶米糕',1.14,1.04,160,1],
  tart:['蜜橘酥',1.1,1.12,160,0],
  mochi:['青梨团子',1.04,1.18,160,2],
  cloud:['云步丸',1.18,1.06,120,2],
  dew:['踏叶露',1.05,1.23,120,0],
  rainbow:['轻霞丹',1.13,1.15,120,1]
} as const
export type Food=keyof typeof provisions
export const recoveryHP={drink:15,tea:20,meal:30,snack:15} as const
export type FoodKind=keyof typeof recoveryHP
export const foodKind:Partial<Record<Food,FoodKind>>={
  juice:'drink',cocoa:'drink',snack:'snack',roll:'snack',tart:'snack',mochi:'snack'
}
export type Recipe={
  id:Food
  shop:'kitchen'|'alchemy'
  need:Partial<Record<Material,number>>
  stages:string[]
  goals:number[]
}
export const recipes:Recipe[]=[
  {id:'roll',shop:'kitchen',need:{flour:2,tea:1},stages:['温茶','蒸糕','焖香'],goals:[35,78,48]},
  {id:'tart',shop:'kitchen',need:{flour:1,fruit:2},stages:['熬果馅','烘酥皮','回温'],goals:[59,84,42]},
  {id:'mochi',shop:'kitchen',need:{flour:1,fruit:1,tea:1},stages:['煮茶汤','下团子','淋梨汁'],goals:[80,60,31]},
  {id:'cloud',shop:'alchemy',need:{herb:2,tea:1},stages:['露草汁','茶末','云气'],goals:[45,73,35]},
  {id:'dew',shop:'alchemy',need:{herb:1,fruit:2},stages:['果露','草粉','月华'],goals:[65,28,83]},
  {id:'rainbow',shop:'alchemy',need:{herb:1,fruit:1,tea:1},stages:['茶露','鲜果浆','霞光'],goals:[78,38,57]}
]

// One fixed-step round. Heat carries across stages. Each dose is measured
// separately on release and a missed dose can be poured again.
export class Craft{
  readonly cooking:boolean
  private stage=0
  private elapsed=0
  private waiting=0
  private fill=false
  private inside=0
  private error=0
  private points=0
  private misses=0
  private released=true
  private running=false
  value=0
  result:number|undefined
  constructor(readonly recipe:Recipe){
    this.cooking=recipe.shop==='kitchen'
    if(this.cooking)this.value=15
  }
  get step(){return this.stage+1}
  get target(){return this.recipe.goals[this.stage]}
  get range(){return this.cooking?12:10}
  get label(){return this.recipe.stages[this.stage]}
  get countdown(){return Math.ceil(14-this.elapsed)}
  get progress(){return min(100,Math.floor(this.inside*50))}
  get ready(){return abs(Math.round(this.value)-this.target)<=this.range}
  hint(key:string){
    if(this.waiting>0)return this.fill?'偏差过大 · 松开再试':'下一步 · '+this.label
    if(!this.running)return '按住 '+key+(this.cooking?' 加热，松开降温':' 注入，对准刻度后松开')
    const band=(this.target-this.range)+'～'+(this.target+this.range)
    const action=this.cooking?this.value<this.target?'按住升温':'松开降温':
      !this.released?'先松开':this.ready?'现在松开':'按住注入'
    return (this.cooking?'火候 ':'剂量 ')+Math.round(this.value)+' / '+band+' · '+key+' '+action
  }
  update(dt:number,down:boolean){
    if(this.result!==undefined)return
    if(!down)this.released=true
    if(this.waiting>0){
      this.waiting-=dt
      if(this.waiting<=0)this.fill=false
      return
    }
    if(!this.running){
      if(!this.released||!down)return
      this.running=true
    }
    if((this.elapsed+=dt)>14){
      this.result=0
      return 'miss'
    }
    if(this.cooking){
      this.value=clamp(this.value+dt*(down?36:-23),0,100)
      if(!this.ready)return
      this.inside+=dt
      this.error+=abs(this.value-this.target)*dt
      if(this.inside<2)return
      this.points+=max(0,100-this.error*1.6-max(0,this.elapsed-5)*3)
      this.inside=this.error=0
    }else{
      if(!this.released)return
      if(down){
        this.fill=true
        this.value=min(100,this.value+dt*(38+this.stage*7))
        if(this.value<100)return
      }else if(!this.fill)return
      const hit=this.ready
      if(hit)this.points+=100-3*abs(this.value-this.target)
      this.value=0
      this.released=!down
      if(!hit){
        this.waiting=.65
        if(++this.misses>=3)this.result=0
        return 'miss'
      }
    }
    this.stage++
    this.fill=false
    this.elapsed=0
    this.waiting=.63
    if(this.stage===3)this.result=clamp(Math.round(this.points/3)-this.misses*9,1,100)
    return 'hit'
  }
}
