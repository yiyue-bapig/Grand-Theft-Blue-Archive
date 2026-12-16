import type {RushSpec} from './rush-api'
import {courts} from './rush-arena-stage'
import {LastCar} from './rush-arena-last'
import {CargoArena} from './rush-arena-cargo'
import {Soccer} from './rush-arena-soccer'

function survivor(id:'last'|'last-tower'|'last-tea',name:string,area:string,rule:string):RushSpec{
  const q=courts[id]
  return {
    id,title:'最后一辆车 · '+name,area,at:q.at,
    description:'12 辆车争夺不断缩小的安全圈。圈外累计 1.85 秒、落台或车损失控会出局。'+rule+' 前六名有奖，最后留在场上拿三星。',
    start:s=>new LastCar(s,q)
  }
}
const events:RushSpec[]=[
  survivor('last','白虎公园','白虎公园北桥','莲台四周没有护栏，收集金色电池可以补满氮气。'),
  survivor('last-tower','六和阁','六和阁东岸直道','海上赛台更窄，护栏反弹，蓝圈会来回移动。'),
  survivor('last-tea','茶园','茶园北坡环线','木台抓地力低，带速驶入绿色弹跳垫可以越过车阵。'),
  {
    id:'cargo',title:'移动目标争夺',area:'南埠旧街西段',at:courts.cargo.at,
    description:'蓝、橙、紫三队各两车。靠近移动货箱收取，碰撞持箱车抢夺，靠近队友可以传递。把货箱送进随机黄圈，失车自动补车。先送 3 箱或 95 秒内送得最多获胜，同分看持箱时长。',
    start:s=>new CargoArena(s)
  },
  {
    id:'soccer',title:'汽车足球',area:'南埠桥南口',group:'arena',at:courts.soccer.at,
    description:'蓝队对橙队，需亲自触球。把球撞进橙门，靠近足球可起跳争顶。75 秒内多进球，先得 4 分提前取胜。平分加时 15 秒，仍平分看球留在对方半场的时长。',
    start:s=>new Soccer(s)
  }
]
export default events
