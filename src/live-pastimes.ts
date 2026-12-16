import type {Campus,Module,Page} from './campus-api'
import type {Round} from './pastime-display'
import {Pinball,Breakers} from './pastime-arcade'
import {Five,Pairs} from './pastime-table'
import {cabinet} from './pastime-panel'

const games=[
  ['pin','流星弹珠台','用左右挡板击球，点亮三盏灯触发双倍得分。','左右方向键拨板，空格发球或轻推。也可按住球台左半或右半。至少回击一次，750 / 1900 / 4000 分评星。',Pinball],
  ['brick','云海击砖','移板接球，连破彩砖。宽字砖加长球拍，护字砖保底一次。','左右方向键或拖动移板，空格发球。至少接球一次，320 / 880 / 1800 分评星。',Breakers],
  ['pairs','青瓷连对','同花色瓷片之间的空路最多转两弯，可绕外圈。','点选两片，或用方向键和空格。H 提示扣 4 秒，4 秒内连续配对有加分。完成 7 / 13 / 18 对评星。',Pairs],
  ['five','茶席连珠','执黑先行，横、竖、斜先连五子的一方获胜。','点交叉点落子，或用方向键和空格。H 提示，U 悔棋，最多悔两次。和棋一星，辅助取胜两星，独立取胜三星。',Five]
] as const
type RecordEntry={count:number,score:number,stars:number}
const valid=(n:number,limit=999999)=>Number.isSafeInteger(n)&&n>0?Math.min(limit,n):0

export default function(h:Campus):Module{
  const records={} as Record<Round['kind'],RecordEntry>
  const saved=h.read('pastimes',records)
  for(const [id] of games){
    const e=saved?.[id]
    records[id]={count:valid(e?.count),score:valid(e?.score),stars:valid(e?.stars,3)}
  }
  let selected=-1
  let dispose:(()=>void)|undefined
  const close=()=>{dispose?.();dispose=undefined}
  function grant(game:Round){
    const {kind,stars,score}=game,r=records[kind]
    const better=score>r.score
    r.count++
    r.stars=Math.max(stars,r.stars)
    r.score=Math.max(score,r.score)
    h.save('pastimes',records)
    const amount=stars?h.earn(stars*2):0
    h.call('award','pastimes:'+kind,stars,amount,score)
    return (better?'新纪录 · ':'')+(amount?'校园券 +'+amount:stars?'校园券已满':'再试一次')
  }
  function draw(p:Page){
    close()
    const choice=selected
    selected=-1
    if(choice>=0&&h.free){
      const [id,name,,how,Game]=games[choice],r=records[id]
      p.title(name,'最佳 '+r.score+' 分 · 已玩 '+r.count+' 局 · P 暂停')
      const root=document.createElement('div')
      root.className='pastime'
      p.node(root)
      dispose=cabinet(root,name,()=>new Game(Math.floor(Math.random()*0x7fffffff)),grant,()=>{
        close()
        selected=-1
        p.refresh(true)
      })
      p.text(how)
      return
    }
    p.title('游艺与棋桌','每星奖励 2 张校园券。离开当前页会结束本局，未完成的局不计成绩。')
    if(!h.free)p.text('请先结束当前活动，再开始新的一局。')
    for(const [i,[id,title,desc]] of games.entries()){
      if(i%2===0)p.section(i?'春山茶楼':'星光游戏厅')
      if(i===2&&h.call('venue:inside')==='tea'&&!h.g.life?.staff?.closed?.('tea')&&h.g.combat?.hp>0&&h.g.combat.hp<100){
        p.item('春山新茶','热茶一盏，恢复 20 点生命。',()=>{
          if(h.g.life?.staff?.closed?.('tea')){h.say('春山茶楼 · 暂停营业');return}
          if(!h.free||h.call('venue:inside')!=='tea'||h.g.combat.hp<=0||h.g.combat.hp>=100||!h.pay(1))return
          const amount=h.call<number>('care:food','tea')
          h.cue('room:cup',h.pos,.5)
          p.refresh()
          h.say('春山新茶 · 生命 +'+amount)
        },'1 券',!h.free)
      }
      const r=records[id]
      p.item(title,desc,()=>{selected=i;p.refresh(true)},r.count?('★'.repeat(r.stars)+' '+r.score+' 分'):'开局',!h.free)
    }
  }
  h.app('pastimes','游艺与棋桌','星光游戏厅和春山茶楼的四款小游戏',draw)
  h.on('venue:use',(id:string,key:string)=>{
    if(id!=='arcade'&&id!=='tea')return
    selected=key==='left'||key==='right'?(id==='tea'?2:0)+Number(key==='right'):-1
    h.open('pastimes')
    return true
  })
  h.on('page:leave',(id:string)=>{if(id==='pastimes')close()})
  return {reset:close}
}
