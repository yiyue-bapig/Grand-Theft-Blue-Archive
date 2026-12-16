import type {Pt} from './math'

export type LeisureId='feed'|'vend'|'kick'|'food'|'goods'|'claw'|'fish'|'skip'|'view'|'bell'|'paint'|'prism'|'chime'|'tea'
export interface LeisureSite {
  id:LeisureId
  zone:number
  title:string
  description:string
  pos:Pt
  yaw:number
  radius:number
}

const pi=Math.PI,half=pi/2
// The directory and proximity checks both target the actual standing point.
// Local +Z faces the attraction, +X is to the player's left.
function site(id:LeisureId,zone:number,title:string,pos:Pt,yaw:number,radius:number,description:string):LeisureSite{
  return {id,zone,title,description,pos,yaw,radius}
}
const lab=-Math.atan2(2,3)
export const leisureSites:LeisureSite[]=[
  site('feed',1,'广场喂鸽',[-25.98,.041,-31.23],0,2.26,'在桃树旁撒下谷粒，等鸽子们围过来。'),
  site('vend',1,'自助饮料机',[-29.76,.041,-40.08],-half,1.87,'用校园券选一罐冷饮，喝完恢复 15 点生命。'),
  site('kick',1,'公园点球',[-39.87,.041,-26.9],-half,2.09,'在西侧草坪瞄准移动靶，踢出三记点球。'),
  site('food',2,'蜀香小馆',[31.8,.125,-81.15],pi,1.96,'可免费试吃，用校园券点餐后恢复 30 点生命。'),
  site('goods',2,'珍宝斋鉴赏',[56.1,.125,-111.04],pi,2.01,'转动展品，在细节中找出三枚藏印。'),
  site('claw',3,'灯市抓娃娃',[-48.28,0,-109.93],pi,1.96,'移动机械爪，带走喜欢的布偶。'),
  site('fish',4,'水巷垂钓',[105.24,0,-106.8],half,1.84,'看浮漂沉浮，咬钩时提竿，再控制鱼线松紧。'),
  site('skip',4,'飞瀑打水漂',[105.24,0,-86.97],half,1.82,'蓄力投出扁石，在每次触水前轻点接力。'),
  site('view',5,'倚栏远眺',[167.91,21.6,-7.52],-half,1.78,'沿观景层的金栏远眺，找出三处地标。'),
  site('bell',5,'六和晚钟',[169.65,21.6,-14.38],-half,1.88,'听钟声余韵，在回声重合时再敲一记。'),
  site('paint',6,'梅花写生',[-110.1,.076,-4.17],0,1.89,'选择花色，顺着枝头落笔，画一幅梅花小品。'),
  site('prism',7,'灵光实验台',[-111-3.77*Math.cos(lab),.148,107+3.77*Math.sin(lab)],lab-half,1.87,'调节三色晶灯，混出目标色的灵光。'),
  site('chime',8,'竹径风铃',[14.4,.129,130.38],0,1.93,'拨动风铃，录下八拍旋律，听竹风重奏。'),
  site('tea',9,'松风茶席',[-166.49,10.189,-109.26],0,1.91,'选一款新茶，注水、候汤、出杯。品茶恢复 20 点生命。')
]
