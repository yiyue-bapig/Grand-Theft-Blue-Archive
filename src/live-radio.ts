import type {Campus,Module} from './campus-api'
import {audioFile,carRadio,order,Receiver,title,tunes} from './radio-receiver'
import {clamp} from './math'

type Settings={volume:number;order:number;carOnly:boolean}
const listSize=8
const format=(seconds:number)=>Math.floor(seconds/60)+'分'+Math.floor(seconds%60)+'秒'

export default function(h:Campus):Module{
  const player=new Receiver(text=>h.say(text))
  const saved=h.read<Partial<Settings>>('radio',{})
  if(typeof saved?.volume==='number'&&Number.isFinite(saved.volume))player.volume=clamp(Math.round(saved.volume),0,100)
  if(typeof saved?.order==='number'&&Number.isInteger(saved.order)&&order[saved.order])player.order=saved.order
  player.carOnly=saved?.carOnly===true
  const {sound}=h.g
  sound.radio=player
  const waitingForCar=()=>player.carOnly&&!carRadio(h.g.fleet.active?.kind)
  let offset=0,serial=0,dirty=false
  h.on('page:leave',(id:string)=>{
    if(id==='radio'&&dirty){
      const {volume,order,carOnly}=player
      h.save('radio',{volume,order,carOnly})
      dirty=false
    }
  })
  window.addEventListener('pagehide',e=>{
    player.pause()
    if(!e.persisted)player.clear()
  })
  const listen=()=>{
    sound.unlock()
    player.playing=true
    h.resume()
    const silent=!h.g.opt.volume||!h.g.opt.music||!player.volume
    if(!silent&&player.local&&!waitingForCar())sound.primeRadio?.()
    h.say(silent?'当前静音，可在电台和「画面与声音」调节音量。':
      waitingForCar()?'上车后自动播放「'+player.name+'」':'正在收听「'+player.name+'」')
  }
  function choose(){
    const input=document.createElement('input')
    input.type='file'
    input.multiple=true
    input.accept='.mp3,.ogg,.oga,.opus,.wav,.flac,.aac,.m4a'
    input.onchange=async()=>{
      const files=input.files
      if(!files?.length)return
      const token=++serial,first=player.files.length
      const known=new Set(player.files.map(f=>f.name+'|'+f.size+'|'+f.lastModified))
      const added:File[]=[]
      for(const file of files){
        const id=file.name+'|'+file.size+'|'+file.lastModified
        if(!known.has(id)&&await audioFile(file)){
          known.add(id)
          added.push(file)
        }
        if(token!==serial)return
      }
      if(!added.length){h.say('未找到可添加的新歌曲，请检查音频格式或重复文件。');return}
      for(const track of added)player.files.push(track)
      offset=Math.floor(first/listSize)*listSize
      if(h.call('page')==='radio')h.refresh()
      h.say('已添加 '+added.length+' 首本机歌曲'+(added.length<files.length?'，已跳过重复或不支持的文件。':'。'))
    }
    input.click()
  }
  h.app('radio','校园电台','车载音响、随身听和本机歌单',p=>{
    const local=player.local,n=player.files.length,waiting=waitingForCar()
    const label=!player.playing?'电台暂停，播放游戏原声':waiting?'上车后继续播放':'回到游戏后继续播放'
    p.title(player.name,label+' · '+(local?'本机歌单':'校园原声')+' · '+order[player.order])
    if(local&&Number.isFinite(player.duration)&&player.duration>1){
      p.range('进度（秒）',Math.floor(player.time),0,Math.floor(player.duration),1,n=>player.seek(n))
      p.text(format(player.time)+' / '+format(player.duration))
    }
    p.row(['上一首',()=>{player.next(-1);listen()}],
      [player.playing?'暂停':'播放',()=>{
        if(!player.playing){listen();return}
        player.playing=false
        player.pause()
        p.refresh()
      },player.playing],
      ['下一首',()=>{player.next();listen()}])
    const car=(on:boolean)=>{player.carOnly=on;dirty=true;p.refresh()}
    p.row(['随身听',()=>car(false),!player.carOnly],['仅车载',()=>car(true),player.carOnly])
    const modes=order.map((name,i):[string,()=>void,boolean]=>[name,()=>{player.order=i;dirty=true;p.refresh()},i===player.order])
    p.row(...modes.slice(0,3))
    p.row(...modes.slice(3))
    if(player.order===4)p.text(local?'本机歌单按顺序播放，开车时保留你的选曲。':
      '慢行时听「莲池初晴」，加速或追逐时切到「穿行长街」，夜间和雨天慢行听「月下回廊」。')
    p.range('电台音量',player.volume,0,100,1,v=>{player.volume=v;dirty=true})
    p.text(player.carOnly?'下车时淡出，上车后从原处继续。':'骑行和步行时也能收听，上车后自动切换车内音效。')
    if(!h.g.opt.music||!h.g.opt.volume)p.item('主音量或背景音乐已静音','前往声音设置调整',()=>h.g.mode('menu','tuning'))
    p.section('穿过莲影 · 校园原声')
    tunes.forEach((name,i)=>{
      p.item(name,['琴弦与轻柔琶音','明快的拨弦与和声','夜色中的柔和琴声'][i],()=>{player.select(i);listen()},
        player.index===i?'已选':'收听')
    })
    p.section('本机歌单'+(n?' · '+n+' 首':''))
    p.item('添加本机音频','可多选 MP3、M4A、WAV、FLAC、Ogg 等格式。仅在本次游玩中读取所选歌曲，歌单不存档。',choose,'选择')
    if(!n)return
    for(let i=offset;i<Math.min(n,offset+listSize);i++){
      const f=player.files[i],which=i+tunes.length
      p.item(title(f),'第 '+(i+1)+' 首',()=>{player.select(which);listen()},player.index===which?'已选':'收听')
    }
    if(n>listSize)p.row(['上一页',()=>{offset-=listSize;p.refresh()},false,offset===0],
      ['下一页',()=>{offset+=listSize;p.refresh()},false,offset+listSize>=n])
    p.button('清空临时歌单',()=>{
      serial++
      player.clear()
      offset=0
      p.refresh()
      h.say('已清空本次歌单，本机文件保持原样。')
    })
  })
  return {}
}
