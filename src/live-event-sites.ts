import type {Campus} from './campus-api'
import type {Car} from './motors-chassis'
import {abs,atan2,cos,hypot,sin,vec} from './math'
import {WATER} from './render'

// Coordinates are [x, z, floor hint]. Use the same height query as the trail
// courses, including the separate decks above the play yard and tea paths.
type Stop=[number,number,number?]
export interface EventSpec {
  id:string;name:string;place:string;how:string;limit:number
  at:Stop;points:Stop[]
}
export const events:EventSpec[]=[
  {id:'fruit',name:'水果车翻倒',place:'西市长街',how:'把散落的三只水果逐个带回翻倒的小车。先找最近的那只。',limit:70,
    at:[-78,-106],points:[[-82,-104.5],[-73,-106.8],[-86,-107]]},
  {id:'taxi',name:'单车故障接送',place:'山海大道西段',how:'开车在路口接上骑车同学，沿大道送至东桥。缓刹、少磕碰。',limit:95,
    at:[-69,-59],points:[[-69,-62.4],[-37,-62.5],[9,-62.5],[52,-62.5],[86,-62]]},
  {id:'cat',name:'屋顶救猫',place:'梅花园彩阶',how:'沿彩阶攀上雨棚，慢慢靠近小猫，抱回阶下的猫窝。',limit:90,
    at:[-100.28,-14.8],points:[[-100.28,-20.52,1.57],[-100.28,-24.7,3.374],[-114.86,-24.7,3.374]]},
  {id:'sale',name:'商会限时促销',place:'集珍廊',how:'记住特价顺序，依次给三家摊位盖章。错盖扣分，完成可获商会采购补贴。',limit:44,
    at:[44,-106.5],points:[[37,-106.5],[52,-106.6],[64,-106.6]]},
  {id:'race',name:'街头折返赛',place:'山海大道',how:'驾车等绿灯起跑，在大道东头调头，沿另一侧返回。抢跑和碰撞扣分。',limit:65,
    at:[-39,-62.4],points:[[-14,-62.4],[26,-62.4],[60,-62.4],[87,-62.4],[95,-64],[87,-65.6],[48,-65.6],[6,-65.6],[-39,-65.6]]},
  {id:'rescue',name:'抛锚救援',place:'路边停车带',how:'拾取维修箱，在车边依次检查两侧，按提示在绿区接通电源。',limit:62,
    at:[82,-58.6],points:[]},
  {id:'works',name:'临时施工',place:'南埠旧街',how:'搬运两道路障到黄色施工线，摆好后再去路边立起绕行牌。',limit:75,
    at:[-139,35],points:[[-143,34.1],[-135,35.8],[-129,34.7],[-126,34.7],[-123.5,36]]},
  {id:'bag',name:'寻找书包',place:'梅花园操场',how:'找到指定颜色的书包，亲手送还。每回遗落的位置不同。',limit:60,
    at:[-103,-10],points:[[-110,-13],[-97,-14],[-103,-16]]},
  {id:'ball',name:'球场回收',place:'白虎公园',how:'把篮球和足球放回球框。可以拿回来，也可以从远处投进框里。',limit:68,
    at:[-28,-34],points:[[-34,-29],[-18,-34]]},
  {id:'rain',name:'暴雨共享伞',place:'商会檐下',how:'从伞架拿伞，分别递给长街两头的同学。尽量让大家少淋雨。',limit:64,
    at:[-46.2,-106],points:[[-55,-106.5],[-36,-106.4]]},
  {id:'boat',name:'回收漂船',place:'南埠码头',how:'驾驶游船，减速接上漂船，保持低速拖回港外浮标。转弯太快容易脱缆。',limit:115,
    at:[-124,128.5],points:[[-108,168,WATER],[-132,143,WATER]]},
  {id:'tea',name:'茶园丰收',place:'西岭石径',how:'沿茶垄摘下三簇嫩芽，等叶子舒展时采摘品质更高，再送回收运棚。',limit:75,
    at:[-151.8,-130.4,8.92],points:[[-151.56,-122.23,7.54],[-156.58,-117.39,9.22],[-165,-112,10.2]]},
  {id:'music',name:'街头演出',place:'莲池广场',how:'站在鼓前跟拍，光环收拢时敲鼓。六拍中命中四拍就能完成。',limit:30,
    at:[3,3],points:[]},
  {id:'food',name:'外卖临单',place:'西市面馆',how:'拿起热餐，送到茶铺与糖铺。先送哪份由你决定，越烫越高分。',limit:62,
    at:[-68,-106.5],points:[[-46.2,-106.6],[-90,-106]]},
  {id:'paper',name:'风吹文件',place:'白虎公园北桥',how:'追上被风卷走的四页文件，趁落下时接住。风越强，纸飘得越远。',limit:54,
    at:[0,-34],points:[[-6,-34],[3,-30],[8,-34],[1,-40]]},
  {id:'light',name:'夜市灯会',place:'西市北街',how:'记住灯串顺序，按颜色点亮三盏灯笼。点错需重试这一盏。',limit:45,
    at:[-96,-106.5],points:[[-102,-106.5],[-93,-106.4],[-84,-106.4]]},
  {id:'cycle',name:'学生骑行',place:'南埠旧街',how:'骑单车参加定速巡游。保持蓝区巡航速度，通过标志后在研究所停稳。',limit:65,
    at:[-146,34.8],points:[[-132,35],[-119,35],[-119,48],[-119,64],[-119,79],[-119,91]]},
  {id:'run',name:'晨间运动',place:'白虎公园西桥',how:'沿西桥慢跑，按跳跃键越过两道矮栏，再跑到桥头。',limit:52,
    at:[-34,-19],points:[[-34,-11],[-34,-1],[-34,10],[-34,21],[-29,30]]},
  {id:'fish',name:'稀有鱼群',place:'南埠外港',how:'乘船靠近三片金鳞水纹，减速等待鱼跃，在跃出水面时收竿。',limit:115,
    at:[-124,128.5],points:[[-116,145,WATER],[-95,148,WATER],[-80,135,WATER]]},
  {id:'star',name:'流星雨',place:'莲池南桥',how:'站在观星台，抬头跟随流星，移到画面中央后记录三颗。',limit:60,
    at:[0,40],points:[]}
]

export function anchored(h:Campus,[x,z,y=0]:Stop){
  if(y===WATER)return vec(x,y,z)
  const ground=h.g.city.space.ground(x,z,y+.41,undefined,false)
  return vec(x,ground.body?ground.height:y,z)
}
export function liveSite(h:Campus,s:EventSpec){
  const pts=s.points.map(p=>anchored(h,p))
  let at=anchored(h,s.at),car:Car|undefined
  // Borrow only the location of a stationary car. Never move, slow or
  // artificially damage it. Keep both service points clear of street props.
  if(s.id==='rescue'){
    let best=Infinity
    for(const c of h.g.fleet.all){
      if(!c.body.active||c.traffic||c.police||c===h.g.fleet.active||c===h.g.fleet.transferCar||
          abs(c.speed)>.12||c.wear.disabled||c.pos.y<WATER+1)continue
      const d=c.pos.distanceTo(h.pos)+120*c.wear.integrity
      if(d>=best)continue
      const {x,y,z}=c.pos,dx=cos(c.yaw),dz=-sin(c.yaw)
      const point=(u:number,v:number)=>anchored(h,[x+dx*u-dz*v,z+dz*u+dx*v,y])
      const a=c.body.hw+.72,left=point(-a,.72),right=point(a,.72)
      const box=point(a,-1.36),meet=point(a+.5,-2.72)
      if([left,right,box,meet].some(q=>abs(q.y-y)>.5||h.g.city.space.obstacle(q.x,q.y+.2,q.z,.26,1.4)))continue
      best=d;car=c;at=meet;pts.splice(0,pts.length,box,left,right,c.pos.clone())
    }
    if(!car)return
  }
  const yaw=s.id==='star'?0:s.id==='taxi'?Math.PI/2:
    pts.length?atan2(pts[0].x-at.x,pts[0].z-at.z):Math.PI
  return {s,at,pts,car,yaw}
}
export type Site=NonNullable<ReturnType<typeof liveSite>>

// Clock and weather constrain only spontaneous events. A requested practice
// never rewrites world time, rain, the player's saved settings or inventory.
export function odds(h:Campus,s:EventSpec,impact:boolean,lastJob:string){
  const {studio:{hour},climate,active,walker}=h.g,night=hour<5||hour>=18
  const id=s.id,wet=climate.rain>.34,snow=climate.mode===7
  if(id==='rain'&&!wet||id==='paper'&&climate.windStrength<.35||
    id==='run'&&(hour<5||hour>=10||wet)||id==='tea'&&(night||wet)||
    id==='star'&&(!night||wet||climate.cloudCover>.55)||id==='light'&&!night||
    id==='sale'&&(hour<8||hour>=21)||id==='cycle'&&wet||id==='music'&&wet||
    snow&&(id==='run'||id==='tea'||id==='cycle'||id==='star'))return 0
  const pos=h.pos,d=hypot(pos.x-s.at[0],pos.z-s.at[1])
  const zone=h.zone&&s.place.includes(h.zone)?1.8:1
  let w=zone/(1+(d/53)**2)
  if(id==='rescue'&&impact)w=4
  if(id==='works'&&impact)w*=6
  if(id==='fruit'&&impact)w*=3
  if(id==='rain')w*=9
  if(id==='run'||id==='star'||id==='light'||id==='paper')w*=3
  if(id==='food'&&(hour>=11&&hour<=13.5||hour>=17&&hour<20))w*=3
  if(id==='fish'&&(hour<9||night||climate.wetness>.7))w*=2
  if(h.g.fleet.active&&(id==='taxi'||id==='race'))w*=4
  if(active?.kind==='cycle'&&id==='cycle'||active?.kind==='boat'&&(id==='boat'||id==='fish'))w*=8
  if(!active&&walker.vel.lengthSq()>12&&(id==='cat'||id==='paper'||id==='run'))w*=2
  if(lastJob===id||lastJob==='supply'&&id==='sale'||lastJob==='repair'&&id==='works')w*=3
  return w
}
