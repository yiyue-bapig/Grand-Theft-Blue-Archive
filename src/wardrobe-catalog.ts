export type Piece={name:string;cost:number;note:string;color?:number;print?:number}
export const sections=['衣料','肩颈','挎包','帽饰','镜框','挂件']
const off=(name:string):Piece=>({name,cost:0,note:'保留原貌'})
export const rack:Piece[][]=[
  [
    off('原款衣料'),
    {name:'湖蓝水手领',cost:0,color:0x3074ba,print:1,note:'雾白上衣色块与双道裙边'},
    {name:'雾松格纹',cost:5,color:0x468d81,print:2,note:'松绿底色，细金格纹'},
    {name:'绯樱晨课',cost:6,color:0xcc729c,print:1,note:'樱色袖口，奶白双线'},
    {name:'暮色合唱团',cost:7,color:0x8762af,print:3,note:'鸢尾紫与浅色袖口'},
    {name:'柿子晚霞',cost:6,color:0xeb8554,print:2,note:'橙红格纹与深色裙摆'},
    {name:'靛青晨读',cost:7,color:0x36589a,print:3,note:'深蓝衣料，浅色折领线'}
  ],[
    off('不加肩饰'),
    {name:'晴空领结',cost:0,color:0x499ed1,note:'湖蓝缎带，珍珠扣'},
    {name:'秋日针织领',cost:4,color:0xb54448,note:'绯红围脖与浅金穗边'},
    {name:'月白披肩',cost:8,color:0xe7edff,note:'短斗篷，蓝色滚边和领扣'},
    {name:'松风披肩',cost:8,color:0x326c6d,note:'墨绿短披肩，双排金边'}
  ],[
    off('原款挎包'),
    {name:'浅滩蓝',cost:0,color:0x6dbde3,note:'同色挎包与背带'},
    {name:'琥珀糖',cost:3,color:0xc88548,note:'暖棕色皮革'},
    {name:'葡萄汽水',cost:3,color:0xb58ccb,note:'清浅的紫色'},
    {name:'雪中松',cost:3,color:0x448785,note:'低饱和青绿'}
  ],[
    off('不加帽饰'),
    {name:'雏菊别针',cost:0,color:0xfff9ee,note:'两朵小白花'},
    {name:'梅花枝',cost:4,color:0xd4476c,note:'粉红梅瓣与金蕊'},
    {name:'星河缎带',cost:5,color:0x5784df,note:'双层湖蓝蝴蝶结'}
  ],[
    off('不戴眼镜'),
    {name:'阅读社',cost:4,color:0xa87439,note:'细边金丝圆框'},
    {name:'天文社',cost:4,color:0x334566,note:'藏蓝色多边镜框'}
  ],[
    off('不加挂件'),
    {name:'柠檬铃',cost:2,color:0xeab544,note:'黄铜小铃与新绿叶片'},
    {name:'青瓷结',cost:3,color:0x78cfd2,note:'结绳与青釉坠饰'},
    {name:'梅花流苏',cost:4,color:0xe36280,note:'梅花与两束短穗'}
  ]
]

export type Look=number[]
export const original=()=>sections.map(()=>0)
export const key=(group:number,item:number)=>group+'-'+item
export type Closet={owned:string[];current:Look;book:(Look|null)[]}
export function loadCloset(stored:Partial<Closet>|null){
  const owned:string[]=[]
  for(let g=0;g<rack.length;g++){
    for(let i=0;i<rack[g].length;i++){
      const id=key(g,i)
      if(!rack[g][i].cost||Array.isArray(stored?.owned)&&stored.owned.includes(id))owned.push(id)
    }
  }
  const clean=(look?:Look|null)=>rack.map((row,g)=>{
    const i=Array.isArray(look)?look[g]:0
    return Number.isInteger(i)&&row[i]&&owned.includes(key(g,i))?i:0
  })
  const book=Array.from({length:3},(_,i)=>{
    const v=stored?.book?.[i]
    return Array.isArray(v)?clean(v):null
  })
  return {owned,current:clean(stored?.current),book}
}
export const price=(c:Closet,look:Look)=>look.reduce((n,i,g)=>
  n+(c.owned.includes(key(g,i))?0:rack[g][i].cost),0)
export const describe=(look:Look)=>look.map((i,g)=>!i&&g?'':rack[g][i].name).filter(Boolean).join(' · ')
