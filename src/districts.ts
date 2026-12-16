import type {LocalGame} from './challenges'
import type {Pt} from './math'

// Directory, nearest-site prompts, and the activity board point to the same stations.
// An interior belongs to its own campus institution even near a district boundary.
export const districts=[
  {rooms:[],about:'学生们常在莲池边的广场公园休息。每天清晨，爱运动的同学都会在白虎石雕前集合，跟着节拍做体操。',hint:'早上 6 至 9 点集体晨练，其余时段可单练。'},
  {rooms:['玄武珍藏馆'],about:'香料的气味从街头飘到巷尾。玄武商会的中餐名扬校外，商会成员还在馆内展售各地搜罗的珍藏。',hint:'到中庭东侧的百味香行试配香料。'},
  {rooms:['鱼跃面馆'],about:'西市长街沿着朱红店铺向山脚延伸。面馆、果摊和灯市挤在一条街上，转进檐下就能找到套圈摊。',hint:'看准摊位上的奖品，控制方向和力道。'},
  {rooms:[],about:'瀑布沿石壁落入水巷，岸边铺着栈道。顺着流声走，可以看到给河岸引水的水轮。',hint:'转动水槽，把泉水引向水轮。'},
  {rooms:['六和阁大厅','六和阁观景层'],about:'山海经高级中学的学生会「玄龙门」驻在六和阁。穿过正厅，绕过浑天仪可乘电梯登上观景层。',hint:'沿正阶直接入阁，左侧值守处可自愿登记。'},
  {rooms:['梅花园教室'],about:'山海经的学生在梅花园主楼上课。学院重视教育，园务由教师独立处理，就连玄龙门的干部也不能随意干涉。',hint:'到教室黑板前的讲桌，试试识物翻牌。'},
  {rooms:['炼丹术研究所','丹鼎观测室'],about:'炼丹术研究会的成员在这栋老建筑里钻研炼丹术。门前常有一股刺鼻的怪味，路过的学生大多会绕开。',hint:'二层丹鼎观测室的悬鼎旁可以试调炉火。'},
  {rooms:[],about:'昆仑山入口的竹林里岔路密布，容易迷路。偶有人来这里倾诉难以启齿的秘密，或听一阵竹风，让心绪慢慢平静。',hint:'沿幽径找一处僻静的竹席，听风辨音。'},
  {rooms:[],about:'大片茶垄顺着山势起伏。这里采收的山海经特产茶叶会装箱运往圣三一综合学院和基沃托斯各地。',hint:'石径边有新发的茶梢，寻找一芽两叶。'}
]
export const home:Pt=[0,0,5]
export const stations:LocalGame[]=[
  {id:'exercise',zone:1,title:'虎步晨操',description:'跟着节拍，在方向符经过金框时出招。',pos:[-21,.063,-40],yaw:0,radius:2.85},
  {id:'spices',zone:2,title:'商会调香',description:'记住三张香料单，依次配齐每一味。',pos:[17.2,0,-91.15],yaw:Math.PI,radius:1.93},
  {id:'rings',zone:3,title:'灯市套圈',description:'调准方向和力道，用五只圈套取奖品。',pos:[-62.57,0,-107.66],yaw:-2.897,radius:2.06},
  {id:'canal',zone:4,title:'飞瀑引水',description:'旋转水槽，让泉水一路流到水轮。',pos:[103.54,0,-90.98],yaw:Math.PI/2,radius:1.9},
  {id:'seal',zone:5,title:'六和钤印',description:'把印心对准金框，稳稳盖下三枚印章。',pos:[144.05,0,-11.58],yaw:Math.PI/2,radius:1.67},
  {id:'cards',zone:6,title:'梅花识物',description:'翻开课桌上的图卡，配齐六对物品。',pos:[-122.75,.161,-33.435],yaw:-Math.PI/2,radius:1.56},
  {id:'kiln',zone:7,title:'灵炉候火',description:'调节风门，让灵火保持在金色温区。',pos:[-114.417,5.068,108.6641],yaw:2.55359,radius:2.03},
  {id:'pipes',zone:8,title:'竹林听风',description:'听竹管响起的五个音，复奏三句旋律。',pos:[27.82,.10,134.41],yaw:0,radius:1.65},
  {id:'leaves',zone:9,title:'茶垄寻春',description:'从茶树上辨认一芽两叶，采满一篓新茶。',pos:[-160.4,10.15,-114.8],yaw:.53,radius:1.86}
]
export const allStations:LocalGame[]=[...stations,
  {...stations[1],pos:[-17.2,0,-91.15]},
  {...stations[8],pos:[-158.63,7.095,-125.5],yaw:-Math.PI/2},
  {...stations[8],pos:[-169.38,7.812,-94.38],yaw:-Math.PI/2}
]
export const registrar:Pt=[144.2,.105,-15.42]
export const permitDesk:Pt[]=[registrar,[157.75,3.6,-15.42]]
export function restricted(x:number,y:number,z:number){
  return y>=-.23&&(
    x>=147.57&&x<156.2&&z> -18.31&&z< -1.69||
    x>=156.2&&x<198.23&&z> -26.5&&z<6.6&&y>=2.78||
    x>=146.4&&x<164.1&&z>18.4&&z<28.56&&y>.18||
    x>=162&&x<183&&z>3&&z<33&&y>15.82)
}
