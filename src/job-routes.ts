import type {City} from './city'
import type {Checkpoint,Course} from './challenges'
import {atan2,type Pt,type XZ} from './math'
import {Circuit,lanePoint} from './motors-roads'
import {WATER} from './render'

type Stop=[x:number,z:number,label:string,level?:number]
type Sector=[metres:number,label:string]

// Sample the same lane as traffic. Spacing tightens through each apex, with
// a full straight between the start position and the first active checkpoint.
function lap(city:City,track:Circuit,[x,z]:XZ,sectors:Sector[],finish:string){
  const first=track.nearest({x,z})
  const sample=(m:number)=>track.at(first+m,1,-1.4,lanePoint())
  const {x:u,z:v,yaw}=sample(0)
  const start=floor(city,u,v)
  const radius=3.35
  const points=sectors.map(([m,label])=>{
    const p=sample(m)
    return {pos:floor(city,p.x,p.z),radius,label}
  })
  points.push({pos:[...start],radius,label:finish})
  return {start,yaw,points}
}

function floor(city:City,x:number,z:number,level=0):Pt{
  return [x,city.space.ground(x,z,level+.45,undefined,false).height,z]
}

export function routes(city:City):Course[]{
  // Same ring-road order as Roads.circuits, before the connecting express route.
  const [west,east]=city.roads.filter(road=>road.loop).map(road=>new Circuit(road.points))
  function route(start:XZ,stops:Stop[],radius:number,water=false){
    const at=(x:number,z:number,level?:number):Pt=>water?[x,WATER,z]:floor(city,x,z,level)
    const points:Checkpoint[]=stops.map(([x,z,label,level])=>({pos:at(x,z,level),radius,label}))
    return {start:at(...start),yaw:atan2(stops[0][0]-start[0],stops[0][1]-start[1]),points}
  }

  return [
    {
      id:'avenue',kind:'race',vehicle:'sedan',name:'山海大道冲刺',gold:7.5,silver:10.5,
      description:'从西市向东直冲，点按氮气键强推（默认 Shift）。过终点就收油，前方是六和阁路口。',
      ...route([-73,-62.2],[
        [-52,-62.2,'西市街口'],[-30,-62.2,'商会西廊'],[-4.7,-62.2,'玄武商会'],
        [16,-62.2,'东廊'],[38,-62.2,'翔鹤庭'],[60,-62.2,'水巷西口'],
        [81,-62.2,'飞瀑直道'],[98,-62.2,'东桥桥头']
      ],3.85)
    },
    {
      id:'west',kind:'race',vehicle:'mini',name:'西岸环线',gold:42,silver:59,
      description:'穿过西市，绕茶园回到梅花园。北端是急弯，入弯前先减速。',
      ...lap(city,west,[-86,-24],[
        [19,'梅花园北口'],[31,'大道左弯'],[42,'西市入口'],[55,'长街南弯'],
        [68,'西市上街'],[80,'西市直道'],[100,'长街西口'],[120,'北街出口'],
        [136,'茶园岔口'],[151,'北坡右弯'],[161,'发夹弯入口'],[171,'北岭弯心'],
        [181,'北岭出弯'],[195,'茶园北路'],[215,'山脊长弯'],[232,'茶园西北角'],
        [250,'西岭松林'],[269,'测风站外弯'],[290,'西岸长坡'],[309,'坡底弯前'],
        [322,'西岸转角'],[337,'木桥入口'],[358,'斜跨栈桥'],[378,'栈桥出口'],
        [395,'西渡口北弯'],[410,'南埠路口'],[421,'南埠左弯'],[432,'旧街北口'],
        [450,'南埠直道'],[467,'梅花园南口'],[479,'园外回弯'],[490,'最后直道']
      ],'梅花园东门')
    },
    {
      id:'outer',kind:'race',vehicle:'sedan',name:'六和阁外环',gold:30,silver:43,
      description:'沿东岸顺时针绕行。过南院转向玄龙门，在阁外大路跑完全程。',
      ...lap(city,east,[207,-39],[
        [21,'东岸长直道'],[42,'东岸南段'],[60,'南院弯前'],[71,'南院入弯'],
        [81,'书局外弯'],[92,'南院出弯'],[111,'廊桥下'],[130,'西南角'],
        [141,'星桥弯心'],[152,'玄龙门南侧'],[169,'阁前直道'],[190,'玄龙门外'],
        [211,'水巷东岸'],[231,'大道路口'],[243,'银幕馆弯前'],[254,'北端右弯'],
        [265,'北路入口'],[279,'银幕馆北侧'],[298,'北岸直道'],[311,'东北弯前'],
        [322,'海岸弯心'],[334,'东岸出弯'],[346,'管廊直道']
      ],'东岸管廊')
    },
    {
      id:'lotus',kind:'race',vehicle:'cycle',name:'白虎公园八桥赛',gold:29,silver:42,
      description:'沿四座小岛的铺石路绕池一周。弯前松开加速，出弯对准小桥。',
      ...route([0,-34],[
        [13,-34,'东北小桥'],[24,-34,'花台入弯'],[32,-28,'东园转角'],[34,-16,'东园桥头'],
        [34,0,'听荷榭路口'],[34,13,'东南小桥'],[34,24,'柳荫入弯'],[28,32,'南园转角'],
        [16,34,'南园桥头'],[0,34,'望竹台路口'],[-13,34,'西南小桥'],[-24,34,'桃枝入弯'],
        [-32,28,'西园转角'],[-34,16,'西园桥头'],[-34,0,'西岸索桥口'],[-34,-13,'西北小桥'],
        [-34,-24,'松荫入弯'],[-28,-32,'北园转角'],[-16,-34,'北园桥头'],[0,-34,'公园北桥']
      ],1.8)
    },
    {
      id:'bay',kind:'race',vehicle:'boat',name:'竹林绕湾赛',gold:56,silver:76,
      description:'从望竹台东侧出发，贴着竹林西滩绕过南岸，在南院外水域冲线。',
      ...route([35,79],[
        [22,84,'东湾入口'],[9,91,'码头外侧'],[0,93.65,'望竹台外湾'],[-11,91,'莲池出口'],
        [-28,84,'西湾航道'],[-42,84,'浅滩弯前'],[-56,92,'西滩入弯'],[-67,108,'竹林西滩'],
        [-76,125,'南埠水道'],[-81,143,'西岬弯心'],[-77,158,'西岬出弯'],[-62,172,'南湾入口'],
        [-40,182,'南湾西段'],[-20,188,'南岸竹影'],[6,189,'南湾中段'],[30,186,'听篁亭外'],
        [54,182,'南湾东段'],[76,176,'东滩入弯'],[96,166,'竹林东滩'],[114,155,'东滩出口'],
        [122,145,'南院外湾'],[142,137,'东岸水道'],[159,119,'南院转角'],[174,101,'南院外港']
      ],4.1,true)
    },
    {
      id:'steps',kind:'trail',vehicle:'foot',name:'西市登廊',gold:25,silver:38,
      description:'穿过西市长街，右转上木梯。到二楼后左转，沿檐廊跑上玄武商会门楼。',
      ...route([-101,-107],[
        [-83,-107,'长街十字口'],[-70,-107,'面馆门前'],[-57,-107,'茶铺门前'],
        [-46.2,-105,'右转进巷'],[-46.2,-92,'长梯下方'],[-46.2,-86.6,'登上长梯',2.8],
        [-46.2,-80,'二楼左转',5.4],[-34,-80,'西市檐廊',5.4],[-23,-80,'商会西廊',5.4],
        [-13.1,-80,'门楼短梯',5.4],[-6.8,-80,'牌匾上方',7.68],[0,-80,'商会廊桥',7.68]
      ],1.29)
    },
    {
      id:'gazette',kind:'delivery',vehicle:'foot',name:'东院送刊',cargo:'新刊',gold:16,silver:24,
      description:'从栖书阁外出发，沿集珍廊跑到春和堂，再右转把最后一份送到茶铺。',
      ...route([37.5,-106.5],[
        [56,-107,'珍宝斋门前'],[76.5,-106.5,'春和堂街口'],[75.3,-90,'雨前茶铺旁']
      ],1.8)
    },
    {
      id:'herbs',kind:'delivery',vehicle:'cycle',name:'南埠药材专送',cargo:'药材包',gold:17,silver:26,
      description:'从南埠旧街骑到桥口，过木桥后把最后一包送到炼丹术研究所北门。',
      ...route([-146,34.8],[
        [-119,35,'旧街十字口'],[-119,64,'南埠桥头'],[-119,91,'研究所北门']
      ],2.25)
    },
    {
      id:'ferry',kind:'delivery',vehicle:'boat',name:'水上快递',cargo:'防水邮包',gold:20,silver:31,
      description:'从南埠外港开往竹林西滩，再去望竹台码头。两处都在水上交件。',
      ...route([-117,145],[
        [-53,99,'竹林西滩外'],[-6,89,'望竹台码头西侧']
      ],3.55,true)
    }
  ]
}
