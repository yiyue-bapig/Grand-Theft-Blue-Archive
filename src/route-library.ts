import type {City} from './city'
import type {Checkpoint,Course} from './challenges'
import {atan2,half,type Pt,type XZ} from './math'
import {Circuit,lanePoint} from './motors-roads'
import {WATER} from './render'

// A height hint selects a walkable storey. Take the exact height from the
// collision mesh so the decals follow steps and the sloping tea trail.
type Stop=[x:number,z:number,label:string,height?:number,options?:Partial<Checkpoint>]
export function extraRoutes(city:City):Course[]{
  const west=new Circuit(city.roads.find(r=>r.loop)!.points)
  const ground=(x:number,z:number,y=0):Pt=>[x,city.space.ground(x,z,y+.4,undefined,false).height,z]
  function route(start:XZ|Pt,stops:Stop[],radius:number,water=false){
    const at=(x:number,z:number,y?:number):Pt=>water?[x,WATER,z]:ground(x,z,y)
    const p=start.length===3?at(start[0],start[2],start[1]):at(...start)
    const points:Checkpoint[]=stops.map(([x,z,label,y,props])=>({pos:at(x,z,y),label,radius,...props}))
    return {start:p,yaw:atan2(stops[0][0]-p[0],stops[0][1]-p[2]),points}
  }
  // Arc lengths on the smoothed west loop. Use the opposite lane when
  // descending the ridge in reverse, away from the cars parked on the verge.
  function segment(start:number,sectors:[number,string,lane?:number][],radius:number){
    const dir=sectors[0][0]>start?1:-1
    const sample=(m:number,lane=-.67)=>west.at(m,dir,lane,lanePoint())
    const p=sample(start)
    return {start:ground(p.x,p.z),yaw:p.yaw,points:sectors.map(([m,label,lane])=>{
      const {x,z}=sample(m,lane)
      return {pos:ground(x,z),label,radius}
    })}
  }
  const park=(x:number,z:number,label:string,yaw:number,reverse=false):Stop=>[x,z,label,0,{parking:{yaw,reverse}}]
  const photo=(x:number,z:number,label:string,subject:Pt):Stop=>[x,z,label,0,{subject}]
  const via={through:true}
  return [
    {
      id:'ridge',name:'西岭下山赛',kind:'race',vehicle:'sedan',gold:22,silver:32,
      description:'从斜桥反向上西岭。松林外是连续长弯，过北端发夹弯后直下西市。',
      ...segment(303,[
        [286,'松林桥头'],[273,'山脚右弯'],[260,'西坡出弯'],[242,'测风站西侧'],
        [222,'西岭松林'],[204,'茶园外坡'],[185,'山脊大弯'],[166,'茶园北口'],
        [148,'北岭直道'],[136,'发夹弯前'],[126,'发夹弯心'],[116,'发夹弯出口'],
        [103,'岭下缓弯'],[89,'山脚岔口'],[74,'西市北街',-1.7],[53,'西市灯街口',-2.46]
      ],3.45)
    },
    {
      id:'coast',name:'长街跨城赛',kind:'race',vehicle:'mini',gold:26,silver:37,
      description:'从西市南下，沿山海大道冲过东桥。桥尾减速右转，沿六和阁外环跑到南院。',
      ...route([-119.1,-122],[
        [-119.2,-104,'西市后街'],[-119.6,-89,'南市入口'],[-115,-77,'南弯'],
        [-106,-69,'商街转角'],[-93,-64.7,'大道入口'],[-70,-62.6,'西市廊下'],
        [-43,-62.6,'西廊牌坊'],[-15,-62.6,'商会西侧'],[13,-62.6,'商会东侧'],
        [41,-62.6,'翔鹤庭'],[70,-62.6,'水巷路口'],[96,-62.6,'东桥入口'],
        [116,-62.6,'东桥出口'],[128,-61.2,'减速右转'],[132,-54,'阁外大道'],
        [132,-36,'临水直道'],[132,-12,'玄龙门外'],[133,10,'星桥直道'],[138,30,'南院北口']
      ],3.48)
    },
    {
      id:'breakers',name:'南湖浮标回旋',kind:'race',vehicle:'boat',gold:34,silver:50,
      description:'在竹林外海穿越交错浮标。提前收舵，绕过南端的回头弯，贴近岸线冲线。',
      ...route([-52,179],[
        [-39,189,'一号浮标'],[-22,192,'白浪门'],[-9,204,'二号浮标'],[11,209,'外海弧线'],
        [26,203,'三号浮标'],[41,190,'四号浮标'],[60,186,'外湾直道'],[77,195,'金色浮标'],
        [77,208,'回旋弯心'],[65,217,'回旋出口'],[44,216,'返航门'],[27,219,'南湖终点']
      ],4.3,true)
    },
    {
      id:'drift',name:'西市弯道漂移',kind:'race',rule:'drift',vehicle:'mini',gold:275,silver:140,
      description:'带速转向，入弯点按手刹甩尾。沿路线侧滑才得分，接续漂移可叠加倍率。至少拿到 15 分再冲线。',
      ...segment(465,[
        [485,'西市起弯'],[498,'长街左弯'],[507,'巷口弯心'],[8,'大道出弯'],
        [20,'南街右弯'],[32,'南街出口'],[50,'西市中段'],[70,'北街直道'],
        [85,'茶园右弯'],[99,'山脚折弯'],[112,'北岭入弯'],[123,'发夹弯心'],
        [134,'北岭出口'],[150,'茶园冲线']
      ],3.85)
    },
    {
      id:'cones',name:'山海大道绕桩',kind:'race',rule:'slalom',vehicle:'mini',gold:19.5,silver:27,
      description:'穿过路锥之间的黄线，左右交替绕行。切勿直冲中线，漏过的门需折返补过。',
      ...route([-70,-64],[
        [-54,-66,'左 01'],[-38,-62,'右 02'],[-22,-66,'左 03'],[-6,-62,'右 04'],
        [10,-66,'左 05'],[26,-62,'右 06'],[42,-66,'左 07'],[58,-62,'右 08'],
        [74,-66,'左 09'],[90,-62,'右 10'],[108,-64,'桥头终点',0,{radius:2.8}]
      ],1.58)
    },
    {
      id:'parking',name:'东岸精准停车',kind:'race',rule:'parking',vehicle:'mini',gold:19,silver:30,
      description:'沿海岸路交替换道停三次。按地面箭头摆正车头，车身居中后拉手刹停稳 1 秒。',
      ...route([205.4,-52],[
        park(205.4,-31,'沿海一号位',0),park(208.6,-8,'临海二号位',0),park(205.4,16,'沿海三号位',0)
      ],2.2)
    },
    {
      id:'reverse',name:'商会门前倒车入位',kind:'race',rule:'parking',vehicle:'sedan',gold:24,silver:35,
      description:'车头始终朝东。先前进停稳，再倒车换道。最后沿直线前进、倒车各一次。每格停 1 秒。',
      ...route([-48,-65.6],[
        park(-18,-65.6,'东向前进位',half),park(-40,-62.4,'倒车换道位',half,true),
        park(-11,-62.4,'回正前进位',half),park(-27,-62.4,'直线倒车位',half,true)
      ],2.2)
    },
    {
      id:'porcelain',name:'青瓷稳送',kind:'delivery',rule:'porcelain',vehicle:'cycle',cargo:'青瓷瓶',gold:910,silver:740,
      description:'骑车运送青瓷，转弯前先滑行减速。急刹和碰撞会损伤瓷器。慢速进站签收，按完好度和用时评分。',
      ...route([75.3,-90],[
        [75.3,-106.6,'春和堂转角'],[65,-106.7,'集珍廊东口',0,via],[55.8,-106.7,'珍宝斋'],
        [45.2,-106.7,'西廊柱廊',0,via],[34,-106.5,'栖书阁']
      ],2.35)
    },
    {
      id:'tea',name:'西岭鲜茶接力',kind:'delivery',rule:'tea',vehicle:'foot',cargo:'鲜茶篓',gold:15,silver:24,
      description:'从鲜叶收运棚旁取篓，沿山脊石径跑下西坡。穿过路标，在采摘点、松风台、山腰和坡底交茶。',
      ...route([-151.8,8.92,-130.4],[
        [-151.32,-126.67,'收运棚东侧',8.83,via],[-151.56,-122.23,'茶园石径',7.54,via],
        [-156.58,-117.39,'上坡弯口',9.22,via],[-160.4,-114.8,'春茶采摘点',10.15],
        [-166,-112,'松风台',10.2],[-171,-112,'西坡石径',10.15,via],[-176,-107,'茶垄转角',7.54],
        [-182,-106,'山腰石阶',3.09,via],[-187.4,-109.56,'松林坡脚',0,via],[-193,-113,'西岭收运点']
      ],1.55)
    },
    {
      id:'lunch',name:'西市热餐接单',kind:'delivery',rule:'meal',vehicle:'foot',cargo:'热食盒',gold:865,silver:700,
      description:'沿长街分送五份热餐。每份按签收时的温度计分，开局先别急着取件，认准下一站再起跑。',
      ...route([-99.5,-106.6],[
        [-90,-106,'糖铺门口'],[-74.3,-105.8,'点心铺'],[-62,-107.6,'灯市套圈摊'],
        [-46.2,-106.5,'茶铺路口'],[-32,-106.6,'鲜果铺']
      ],1.65)
    },
    {
      id:'ice',name:'竹林冰饮专船',kind:'delivery',rule:'ice',vehicle:'boat',cargo:'冰饮箱',gold:810,silver:680,
      description:'给三处水上站送冰饮。每站签收后补冰，按各段剩余冰量计分。减速到靠岸速度再交件。',
      ...route([-113,146],[
        [-84,126,'竹林西口',0,via],[-55,100,'竹林西滩'],[-35,86,'浅滩水道',0,via],
        [-5,93.7,'望竹台码头'],[7,93,'泊船外侧',0,via],[17,87,'湾口航道',0,via],[38,80,'竹林东湾']
      ],3.6,true)
    },
    {
      id:'roof',name:'梅花园雨棚飞跃',kind:'trail',rule:'parkour',vehicle:'foot',gold:14,silver:24,
      description:'踩上三层彩阶，攀上条纹棚顶。奔跑时起跳穿过两道腾空标记，再攀上风铃露台。',
      ...route([-100.28,-14.8],[
        [-100.28,-20.52,'彩阶攀爬',1.57,{tip:'朝彩阶前进，按跳跃攀上'}],
        [-100.28,-24.7,'蓝顶雨棚',3.374,{tip:'攀上棚顶，向左转'}],
        [-106.25,-24.7,'腾空门 01',3.374,{airborne:true}],
        [-114.86,-24.7,'腾空门 02',3.374,{airborne:true}],
        [-121.1,-24.7,'平台边缘',3.374],[-124.4,-24.55,'露台入口',4.48,{tip:'扶住边沿后再按跳跃攀上'}],
        [-124.85,-17.7,'风铃露台',4.48]
      ],1.04)
    },
    {
      id:'awning',name:'西市货架登顶',kind:'trail',rule:'parkour',vehicle:'foot',gold:12,silver:21,
      description:'正对货箱连续攀爬，经青棚、红棚翻上二层。沿栏杆转向西侧露台，穿过腾空门抵达终点。',
      ...route([-60.1,-68.3],[
        [-60.1,-72.94,'木车货板',1.57,{tip:'朝货架前进，连按跳跃攀爬'}],
        [-60.1,-75.83,'红棚屋面',3.5,{tip:'沿棚面连续向上攀爬'}],
        [-60.1,-79.78,'二楼栏杆缺口',5.4,{tip:'继续攀上晾台和檐廊'}],
        [-67.5,-80,'檐廊转角',5.4],[-67.58,-72.1,'露台转角',5.4],
        [-72.94,-72.17,'露台腾空门',5.4,{airborne:true}],[-77.7,-72.17,'西市望湖台',5.4]
      ],1.04)
    },
    {
      id:'album',name:'镜头里的白虎公园',kind:'trail',rule:'photo',vehicle:'foot',gold:365,silver:305,
      description:'步行至金圈，移动镜头把地标框在正中，按互动键拍摄。每张满分 100，构图越准分数越高。',
      ...route([-31,-34],[
        photo(-21,-35,'白虎石屏',[-21,3.05,-47.14]),
        photo(0,-34,'玄武商会门楼',[0,7,-80]),
        photo(32,-33,'鹤汀承露',[44,2.89,-43.65]),
        photo(34,0,'听荷水榭',[64,3.1,0])
      ],2.32)
    },
    {
      id:'signs',name:'长街招牌摄影',kind:'trail',rule:'photo',vehicle:'foot',gold:370,silver:310,
      description:'在西市拍四张街景。到金圈后按方向提示转动镜头，对准招牌或灯饰，再按互动键拍摄。',
      ...route([-101,-107],[
        photo(-91,-106.5,'桂花糖水',[-91.208,3.23,-112.665]),
        photo(-75,-106.4,'鱼跃面馆',[-71.5,3.83,-112.39]),
        photo(-62,-106.2,'灯市套圈',[-63.04,1.45,-109.55]),
        photo(-52,-106.5,'春山茶社',[-57.776,3.24,-102.35])
      ],2.18)
    }
  ]
}
